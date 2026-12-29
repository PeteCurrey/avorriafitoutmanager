import { useEffect, useRef, useState } from 'react';
import { Camera, Search, X } from 'lucide-react';
import type { FitoutAsset, FitoutLocation } from '../types/fitout';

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
  }, [open]);

  const handleMatchCode = (raw: string) => {
    const code = raw.trim().toLowerCase();
    if (!code) return false;

    const matchedAsset = assets.find(
      (a) =>
        a.qr_code?.toLowerCase() === code ||
        a.asset_tag.toLowerCase() === code ||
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
        l.reference_code.toLowerCase() === code
    );
    if (matchedLoc) {
      stopCamera();
      onSelectLocation(matchedLoc.id);
      onClose();
      return true;
    }

    return false;
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser. Use manual lookup below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (el: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
          };
        }
      ).BarcodeDetector;

      if (BarcodeDetectorCtor) {
        const detector = new BarcodeDetectorCtor({
          formats: ['qr_code', 'code_128', 'ean_13'],
        });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && handleMatchCode(codes[0].rawValue)) {
              return;
            }
          } catch {
            // ignore frame detection error
          }
          if (streamRef.current) {
            window.setTimeout(tick, 350);
          }
        };
        window.setTimeout(tick, 400);
      } else {
        setCameraError('Live QR auto-decode is unavailable on this browser; type the code below.');
      }
    } catch {
      setCameraError('Unable to access camera. Check permissions or use manual lookup below.');
    }
  };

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
      <div className="fixed inset-0 bg-black/80" onClick={onClose} />
      <div className="relative z-10 w-full sm:max-w-md bg-[#202324] border-t sm:border border-[#292C2D] rounded-t-lg sm:rounded-none max-h-[90vh] flex flex-col pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#292C2D] bg-[#161819]">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#F4F4F0]">
            QR Scan &amp; Quick Lookup
          </h2>
          <button type="button" onClick={onClose} className="p-1 text-[#F4F4F0]/60 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {!cameraActive ? (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="w-full flex items-center justify-center gap-2 min-h-[46px] border border-[#89917A]/60 bg-[#161819] text-xs font-semibold uppercase tracking-wider text-[#89917A] cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              Open Camera Scanner
            </button>
          ) : (
            <div className="space-y-2">
              <div className="relative bg-black border border-[#292C2D] aspect-video overflow-hidden">
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              </div>
              <button
                type="button"
                onClick={stopCamera}
                className="w-full py-2 border border-[#292C2D] text-xs uppercase text-[#F4F4F0]/75 cursor-pointer"
              >
                Stop Camera
              </button>
            </div>
          )}

          {cameraError && (
            <div className="border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              {cameraError}
            </div>
          )}

          <div className="relative">
            <Search className="w-4 h-4 text-[#F4F4F0]/40 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter Asset Tag, QR code, serial or location…"
              className="w-full min-h-[44px] bg-[#161819] border border-[#292C2D] pl-9 pr-3 text-sm text-[#F4F4F0] focus:outline-none focus:border-[#89917A]"
            />
          </div>

          {(assetMatches.length > 0 || locationMatches.length > 0) && (
            <div className="border border-[#292C2D] bg-[#161819] divide-y divide-[#292C2D] max-h-60 overflow-y-auto">
              {assetMatches.slice(0, 8).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    onSelectAsset(a.id);
                    onClose();
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[#202324] cursor-pointer"
                >
                  <div className="text-xs font-medium text-[#F4F4F0]">{a.name}</div>
                  <div className="text-[11px] text-[#89917A]">
                    Asset &middot; {a.asset_tag}
                  </div>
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
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[#202324] cursor-pointer"
                >
                  <div className="text-xs font-medium text-[#F4F4F0]">{l.name}</div>
                  <div className="text-[11px] text-[#89917A]">
                    Location &middot; {l.reference_code}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
