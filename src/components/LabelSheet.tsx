import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';

export interface QrLabel {
  code: string;
  title: string;
  reference: string;
}

interface LabelSheetProps {
  labels: QrLabel[];
  onClose: () => void;
}

export function LabelSheet({ labels, onClose }: LabelSheetProps) {
  const [images, setImages] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    import('qrcode-generator')
      .then(({ default: qrcode }) => {
        const next = labels.map((l) => {
          const qr = qrcode(0, 'M');
          qr.addData(l.code);
          qr.make();
          return `data:image/svg+xml;utf8,${encodeURIComponent(qr.createSvgTag({ cellSize: 4, margin: 8 }))}`;
        });
        if (live) setImages(next);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [labels]);

  // Lets the print styles hide the app behind the sheet.
  useEffect(() => {
    document.body.classList.add('printing-labels');
    return () => document.body.classList.remove('printing-labels');
  }, []);

  return createPortal(
    <div className="label-sheet fixed inset-0 z-[60] bg-white overflow-y-auto">
      <div className="print:hidden sticky top-0 bg-[#F8F8F6] border-b border-[#DEDEDA] px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-[#161819]">QR labels ({labels.length})</h2>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={!images}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 av-btn-primary text-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close labels"
            className="w-10 h-10 rounded-full bg-[#F0F0ED] flex items-center justify-center text-[#5C5E5B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {failed && (
        <p className="p-6 text-sm text-rose-800">The labels couldn’t be created. Check your connection and try again.</p>
      )}

      <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3 print:grid-cols-3 print:p-0">
        {images &&
          labels.map((l, i) => (
            <div key={l.code} className="border border-[#DEDEDA] rounded-xl p-3 text-center break-inside-avoid">
              <img src={images[i]} alt={`QR code ${l.code}`} className="w-28 h-28 mx-auto" />
              <div className="text-[11px] font-medium text-[#161819] leading-snug mt-1 line-clamp-2">{l.title}</div>
              <div className="text-[11px] font-mono text-[#5C5E5B]">{l.reference}</div>
            </div>
          ))}
      </div>
    </div>,
    document.body
  );
}
