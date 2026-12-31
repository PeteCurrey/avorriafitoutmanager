import { useEffect, useRef, useState } from 'react';
import { Camera, Search, X } from 'lucide-react';
import { errorMessage } from '../lib/errors';
import type { FitoutAsset, FitoutLocation } from '../types/fitout';

type Decoder = (video: HTMLVideoElement) => Promise<string | null>;

interface NativeDetector {
  detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
}

interface NativeDetectorClass {
  new (opts: { formats: string[] }): NativeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

/** Uses the browser's own scanner where it has one, otherwise (iPhone Safari) reads frames with jsQR. */
async function createDecoder(): Promise<Decoder> {
  const Native = (window as unknown as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
  const formats = await Native?.getSupportedFormats?.().catch((): string[] => []);
  if (Native && formats?.includes('qr_code')) {
    const detector = new Native({
      formats: ['qr_code', 'code_128', 'ean_13'].filter((f) => formats.includes(f)),
    });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }

  const { default: jsQR } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return async (video) => {
    if (!ctx || !video.videoWidth) return null;
    const scale = Math.min(1, 640 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(frame.data, frame.width, frame.height)?.data || null;
  };
}

interface QrScannerModalProps {
  open: boolean;
  assets: FitoutAsset[];
  locations: FitoutLocation[];
  onClose: () => void;
  onSelectAsset: (assetId: string) => void;
  onSelectLocation: (locationId: string) => void;
}

export function QrScannerModal({
  open,
  assets,
  locations,
  onClose,
  onSelectAsset,
  onSelectLocation,
}: QrScannerModalProps) {
  const [query, setQuery] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const openRef = useRef(open);
  openRef.current = open;

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setQuery('');
      setCameraError(null);
    }
    return stopCamera;
  }, [open]);

  const handleMatchCode = (raw: string) => {
    const code = raw.trim().toLowerCase();
    if (!code) return false;

    const matchedAsset = assets.find(
      (a) =>
        a.qr_code?.toLowerCase() === code ||
        a.asset_tag.toLowerCase() === code ||
        `ast:${a.asset_tag.toLowerCase()}` === code ||
        a.serial_number?.toLowerCase() === code
    );
    if (matchedAsset) {
      stopCamera();
      onSelectAsset(matchedAsset.id);
      onClose();
      return true;
    }

    const matchedLoc = locations.find(
      (l) =>
        l.qr_code?.toLowerCase() === code ||
        l.reference_code.toLowerCase() === code ||
        `loc:${l.reference_code.toLowerCase()}` === code
    );
    if (matchedLoc) {
      stopCamera();
      onSelectLocation(matchedLoc.id);
      onClose();
      return true;
    }

    return false;
  };

  const matchRef = useRef(handleMatchCode);
  matchRef.current = handleMatchCode;

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('This browser can’t use the camera. Type the code below instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (!openRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraError('The camera couldn’t be opened. Allow camera access, or type the code below.');
    }
  };

  // Runs once the <video> is on the page, which is when the picture can be attached to it.
  useEffect(() => {
    const video = videoRef.current;
    if (!cameraActive || !video || !streamRef.current) return;
    let live = true;
    let timer = 0;

    const run = async () => {
      video.srcObject = streamRef.current;
      await video.play();
      const decode = await createDecoder();
      const tick = async () => {
        if (!live) return;
        const code = await decode(video).catch(() => null);
        if (!live) return;
        if (code) {
          if (matchRef.current(code)) return;
          setCameraError(`“${code}” isn’t in your assets or locations.`);
        }
        timer = window.setTimeout(() => void tick(), 250);
      };
      await tick();
    };
    run().catch((err) => {
      if (live) setCameraError(errorMessage(err, 'The scanner couldn’t start. Type the code below instead.'));
    });

    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [cameraActive]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const assetMatches = q
    ? assets.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.asset_tag.toLowerCase().includes(q) ||
          (a.qr_code?.toLowerCase().includes(q) ?? false) ||
          (a.serial_number?.toLowerCase().includes(q) ?? false)
      )
    : [];
  const locationMatches = q
    ? locations.filter(
        (l) =>
          l.name.toLowerCase().includes(q) ||
          l.reference_code.toLowerCase().includes(q) ||
          (l.qr_code?.toLowerCase().includes(q) ?? false)
      )
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="fixed inset-0 bg-black/35 backdrop-blur-[1px]" onClick={onClose} />
      <div className="relative z-10 w-full sm:max-w-md bg-[#F8F8F6] border border-[#DEDEDA] rounded-t-2xl sm:rounded-2xl max-h-[90vh] flex flex-col shadow-xl pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#161819]/[0.06]">
          <h2 className="text-sm font-medium text-[#161819]">QR Scan &amp; Quick Lookup</h2>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-[#F0F0ED] flex items-center justify-center text-[#5C5E5B] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {!cameraActive ? (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="w-full flex items-center justify-center gap-2 min-h-[46px] av-btn-primary text-xs cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              Open Camera Scanner
            </button>
          ) : (
            <div className="space-y-2">
              <div className="relative bg-black rounded-xl overflow-hidden aspect-video">
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              </div>
              <button
                type="button"
                onClick={stopCamera}
                className="w-full py-2 av-btn-secondary text-xs cursor-pointer"
              >
                Stop Camera
              </button>
            </div>
          )}

          {cameraError && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800">
              {cameraError}
            </div>
          )}

          <div className="relative">
            <Search className="w-4 h-4 text-[#848682] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter Asset Tag, QR code, serial or location…"
              className="w-full min-h-[44px] av-input pl-10 pr-3 text-sm"
            />
          </div>

          {(assetMatches.length > 0 || locationMatches.length > 0) && (
            <div className="av-card-muted divide-y divide-[#161819]/[0.06] max-h-60 overflow-y-auto">
              {assetMatches.slice(0, 8).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    onSelectAsset(a.id);
                    onClose();
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-white/70 cursor-pointer"
                >
                  <div className="text-xs font-medium text-[#161819]">{a.name}</div>
                  <div className="text-[11px] text-[#4b523f]">Asset &middot; {a.asset_tag}</div>
                </button>
              ))}
              {locationMatches.slice(0, 8).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onSelectLocation(l.id);
                    onClose();
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-white/70 cursor-pointer"
                >
                  <div className="text-xs font-medium text-[#161819]">{l.name}</div>
                  <div className="text-[11px] text-[#4b523f]">Location &middot; {l.reference_code}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
