import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { formatDateRo, formatMdl, type Assignment, type Participant } from '../types';

interface PrintSlipsModalProps {
  open: boolean;
  eventTitle: string;
  budgetMdl: number;
  exchangeDate: string;
  location: string;
  assignments: Assignment[];
  participantsById: Map<string, Participant>;
  onClose: () => void;
}

export function PrintSlipsModal({
  open,
  eventTitle,
  budgetMdl,
  exchangeDate,
  location,
  assignments,
  participantsById,
  onClose,
}: PrintSlipsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0D261B]/60 flex items-center justify-center p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-title"
    >
      <div className="bg-white border border-[#E0D9CC] rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl print:border-0 print:shadow-none print:max-h-none print:max-w-none print:rounded-none">
        <div className="no-print px-6 py-4 border-b border-[#E0D9CC] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 id="print-title" className="font-display text-xl font-semibold text-[#1A1F1C]">
              Bilețele tipăribile de pus sub brad
            </h2>
            <p className="text-xs text-[#565E59] mt-0.5">
              Taie fiecare bilet și împăturește-l pe linia punctată din mijloc.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Printează ({assignments.length})</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Închide"
              className="p-2 text-[#565E59] hover:text-[#1A1F1C] rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4 print:overflow-visible print:p-0">
          {assignments.map((a) => {
            const recipient = participantsById.get(a.recipientId);
            return (
              <article
                key={a.giverId}
                className="print-slip border border-dashed border-[#A89E8B] rounded-lg grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-dashed divide-[#A89E8B] bg-[#FFFDF9]"
              >
                <div className="p-6 flex flex-col justify-between min-h-[168px]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#6B6253]">
                        {eventTitle} <span aria-hidden="true">·</span> Bilet secret
                      </p>
                      <p className="text-xs text-[#8B7D67] mt-4">Înmânează lui:</p>
                      <p className="font-display text-2xl font-semibold text-[#1A1F1C] mt-1">
                        {a.giverName}
                      </p>
                    </div>
                    <svg viewBox="0 0 32 32" className="w-7 h-7 text-[#153B2B]/65 shrink-0" fill="none">
                      <path
                        d="M16 4L9 14H13L7 22H14V28H18V22H25L19 14H23L16 4Z"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <p className="text-xs text-[#565E59] mt-4">
                    Buget maxim:{' '}
                    <span className="font-mono tabular-nums font-medium">
                      {formatMdl(budgetMdl)}
                    </span>
                    {exchangeDate ? ` · ${formatDateRo(exchangeDate)}` : ''}
                    {location ? ` · ${location}` : ''}
                  </p>
                </div>

                <div className="p-6 min-h-[168px]">
                  <p className="text-xs italic font-display text-[#6B6253]">
                    Ești Secret Santa pentru:
                  </p>
                  <p className="font-display text-2xl font-semibold text-[#153B2B] mt-0.5">
                    {recipient?.name ?? a.recipientName}
                  </p>
                  {recipient?.note && (
                    <p className="text-xs text-[#565E59] mt-0.5">{recipient.note}</p>
                  )}
                  <div className="mt-3 pt-3 border-t border-[#E0D9CC]">
                    {recipient && recipient.wishlistItems.length > 0 ? (
                      <ul className="space-y-1 text-xs text-[#1A1F1C]">
                        {recipient.wishlistItems.map((item, idx) => (
                          <li key={item.id}>
                            <span className="font-mono tabular-nums text-[#8B7D67] mr-1">
                              {idx + 1}.
                            </span>
                            <span className="font-medium">{item.title}</span>
                            {item.priceMdl > 0 && (
                              <span className="font-mono tabular-nums text-[#565E59]">
                                {' '}
                                (~{item.priceMdl} MDL)
                              </span>
                            )}
                            {item.note && <span className="text-[#565E59]"> — {item.note}</span>}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#565E59]">
                        Fără wishlist — pregătește o surpriză caldă.
                      </p>
                    )}
                    {recipient?.wishlistNote && (
                      <p className="text-xs text-[#565E59] mt-2">Notă: {recipient.wishlistNote}</p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
