import { ArrowLeft, QrCode, WifiOff } from 'lucide-react';

interface MobileHeaderProps {
  title: string;
  showBack: boolean;
  onBack: () => void;
  onOpenScanner: () => void;
  isOnline: boolean;
}

export function MobileHeader({ title, showBack, onBack, onOpenScanner, isOnline }: MobileHeaderProps) {
  return (
    <header className="lg:hidden sticky top-0 z-30 bg-[#161819] border-b border-[#292C2D] pt-[env(safe-area-inset-top)]">
      <div className="flex items-center justify-between px-4 h-13">
        <div className="flex items-center gap-3 min-w-0">
          {showBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center w-9 h-9 -ml-1.5 text-[#F4F4F0] active:bg-[#202324] rounded-sm cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <img src="/avorria-mark.svg" alt="Avorria" className="w-7 h-7 rounded-sm shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-sm font-semibold tracking-tight text-[#F4F4F0] truncate">
              {title}
            </div>
            {!showBack && (
              <div className="text-[9px] uppercase tracking-[0.18em] text-[#89917A]">
                Avorria Performance
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenScanner}
            className="w-9 h-9 flex items-center justify-center border border-[#292C2D] bg-[#202324] text-[#89917A] active:bg-[#292C2D] cursor-pointer"
            aria-label="Scan QR Code"
          >
            <QrCode className="w-4 h-4" />
          </button>

          {!isOnline ? (
            <span className="inline-flex items-center gap-1 px-2 py-1 border border-amber-500/40 bg-amber-500/10 text-[10px] uppercase tracking-wider text-amber-200">
              <WifiOff className="w-3 h-3" />
              Offline
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#F4F4F0]/45"
              title="Connected to Supabase"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#89917A]" />
              Live
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
