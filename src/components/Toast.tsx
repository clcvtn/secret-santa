import { X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)]"
    >
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === 'error'
            ? 'bg-[#86111B] text-[#FFFDF9] border-[#A31621]'
            : toast.tone === 'success'
              ? 'bg-[#153B2B] text-[#FFFDF9] border-[#1E4F3A]'
              : 'bg-[#1A1F1C] text-[#FFFDF9] border-[#2C332F]';

        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start justify-between gap-3 px-4 py-3 rounded-xl border shadow-xl text-sm leading-snug ${toneClasses}`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Închide notificarea"
              className="p-0.5 text-white/75 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
