import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { LIMITS } from '../types';

interface BulkAddModalProps {
  open: boolean;
  existingNames: string[];
  remainingSlots: number;
  onClose: () => void;
  onImport: (entries: Array<{ name: string; note: string }>) => void;
}

export function BulkAddModal({
  open,
  existingNames,
  remainingSlots,
  onClose,
  onImport,
}: BulkAddModalProps) {
  const [rawText, setRawText] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const parsed = useMemo(() => {
    const existingSet = new Set(existingNames.map((n) => n.trim().toLowerCase()));
    const seen = new Set<string>();
    const valid: Array<{ name: string; note: string }> = [];
    let duplicates = 0;

    for (const rawLine of rawText.split(/\r?\n/)) {
      const trimmed = rawLine.trim().replace(/^\d+[.)]\s*/, '');
      if (!trimmed) continue;
      const parts = trimmed.split(/\s*(?:,|—|\||;)\s*/);
      const name = (parts[0] ?? '').trim().slice(0, LIMITS.PARTICIPANT_NAME_MAX);
      const note = parts.slice(1).join(', ').trim().slice(0, LIMITS.PARTICIPANT_NOTE_MAX);
      if (!name) continue;
      const key = name.toLowerCase();
      if (existingSet.has(key) || seen.has(key)) {
        duplicates += 1;
        continue;
      }
      seen.add(key);
      valid.push({ name, note });
    }

    return {
      accepted: valid.slice(0, remainingSlots),
      duplicates,
      overflow: Math.max(0, valid.length - remainingSlots),
    };
  }, [rawText, existingNames, remainingSlots]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (parsed.accepted.length === 0) return;
    onImport(parsed.accepted);
    setRawText('');
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D261B]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-title"
    >
      <div className="bg-[#FFFDF9] border border-[#E0D9CC] rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E0D9CC] flex items-start justify-between gap-4">
          <div>
            <h2 id="bulk-title" className="font-display text-2xl font-semibold text-[#1A1F1C]">
              Adaugă mai mulți deodată
            </h2>
            <p className="text-xs text-[#565E59] mt-1">
              Locuri rămase:{' '}
              <span className="font-mono tabular-nums font-medium text-[#153B2B]">
                {remainingSlots} / {LIMITS.MAX_PARTICIPANTS}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide"
            className="p-2 text-[#565E59] hover:text-[#1A1F1C] rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="bulk-input" className="block text-sm font-medium text-[#1A1F1C] mb-1.5">
              Un nume pe fiecare linie (opțional: virgulă + echipă)
            </label>
            <textarea
              id="bulk-input"
              rows={8}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={`Ana Popescu, Design\nIon Rusu, Dezvoltare\nElena Cebotari\nVlad Munteanu, Marketing`}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#565E59]">
            <span>
              De adăugat:{' '}
              <strong className="font-mono tabular-nums text-[#1A1F1C]">
                {parsed.accepted.length}
              </strong>
            </span>
            {parsed.duplicates > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Dubluri ignorate: {parsed.duplicates}</span>
              </>
            )}
            {parsed.overflow > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#A31621]">Peste limita de 50 ({parsed.overflow} omise)</span>
              </>
            )}
          </div>

          <div className="pt-4 border-t border-[#E0D9CC] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#1A1F1C] bg-white border border-[#E0D9CC] hover:bg-[#ECE8DF] rounded-lg whitespace-nowrap"
            >
              Anulează
            </button>
            <button
              type="submit"
              disabled={parsed.accepted.length === 0}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg whitespace-nowrap disabled:opacity-45"
            >
              Adaugă {parsed.accepted.length}{' '}
              {parsed.accepted.length === 1 ? 'persoană' : 'persoane'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
