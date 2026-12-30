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
    <header className="lg:hidden sticky top-0 z-30 bg-[#E8E8E5]/90 backdrop-blur-md border-b border-[#161819]/[0.06] pt-[env(safe-area-inset-top)]">
      <div className="flex items-center justify-between px-4 h-14">
        <div className="flex items-center gap-3 min-w-0">
          {showBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F8F8F6] border border-[#161819]/[0.08] text-[#161819] cursor-pointer"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <span className="text-[13px] font-semibold tracking-[0.24em] text-[#161819] uppercase shrink-0">
              AVORRIA
            </span>
          )}
          <div className="min-w-0">
            <div className="text-sm font-normal tracking-tight text-[#161819] truncate">
              {showBack ? title : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenScanner}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-[#F8F8F6] border border-[#161819]/[0.08] text-[#161819]/80 cursor-pointer"
            aria-label="Scan QR Code"
          >
            <QrCode className="w-4 h-4" />
          </button>

          {!isOnline ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-amber-600/30 bg-amber-500/15 text-[10px] font-medium text-amber-800">
              <WifiOff className="w-3 h-3" />
              Offline
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F8F6] border border-[#161819]/[0.06] text-[10px] text-[#5C5E5B]"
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
