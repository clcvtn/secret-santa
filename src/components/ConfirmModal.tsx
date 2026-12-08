import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Anulează',
  danger = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D261B]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="bg-[#FFFDF9] border border-[#E0D9CC] rounded-2xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-2.5">
          <h3 id="confirm-modal-title" className="font-display text-xl font-semibold text-[#1A1F1C]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Închide"
            className="p-1.5 text-[#565E59] hover:text-[#1A1F1C] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-[#565E59] leading-relaxed mb-6">{description}</p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[#1A1F1C] bg-white border border-[#E0D9CC] hover:bg-[#ECE8DF] rounded-lg whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-semibold text-white rounded-lg whitespace-nowrap ${
              danger ? 'bg-[#A31621] hover:bg-[#86111B]' : 'bg-[#153B2B] hover:bg-[#0D261B]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
