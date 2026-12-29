import { AlertCircle, CheckCircle2 } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export function ToastBanner({ toast }: { toast: ToastMessage | null }) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed left-4 right-4 sm:left-auto sm:right-6 sm:w-80 z-50 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6 border px-3.5 py-2.5 flex items-center gap-2.5 text-xs shadow-lg ${
        toast.type === 'success'
          ? 'bg-[#202324] border-[#89917A] text-[#F4F4F0]'
          : 'bg-[#202324] border-rose-500/60 text-rose-200'
      }`}
    >
      {toast.type === 'success' ? (
        <CheckCircle2 className="w-4 h-4 text-[#89917A] shrink-0" />
      ) : (
        <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
      )}
      <span className="leading-snug">{toast.text}</span>
    </div>
  );
}
