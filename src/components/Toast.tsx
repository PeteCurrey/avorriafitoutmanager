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
      className={`fixed left-4 right-4 sm:left-auto sm:right-6 sm:w-80 z-50 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] lg:bottom-6 av-card px-4 py-3 flex items-center gap-2.5 text-xs ${
        toast.type === 'success' ? 'text-[#161819]' : 'border-rose-500/40 text-rose-800'
      }`}
    >
      {toast.type === 'success' ? (
        <CheckCircle2 className="w-4 h-4 text-[#89917A] shrink-0" />
      ) : (
        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
      )}
      <span className="leading-snug">{toast.text}</span>
    </div>
  );
}
