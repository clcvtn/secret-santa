import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Link2, Plus, Trash2, X } from 'lucide-react';
import { LIMITS, formatMdl, type Participant, type WishlistItem } from '../types';
import {
  SUGGESTED_WISH_IDEAS_MDL,
  buildWishlistInviteUrl,
  decodeWishlistReplyCode,
  generateSafeId,
  sanitizePin,
  sanitizeUrl,
} from '../utils/secretSanta';

interface WishlistModalProps {
  open: boolean;
  participant: Participant | null;
  eventTitle: string;
  budgetMdl: number;
  exchangeDate: string;
  location: string;
  onClose: () => void;
  onSave: (updated: {
    id: string;
    name: string;
    note: string;
    pin: string;
    wishlistNote: string;
    wishlistItems: WishlistItem[];
  }) => void;
}

export function WishlistModal({
  open,
  participant,
  eventTitle,
  budgetMdl,
  exchangeDate,
  location,
  onClose,
  onSave,
}: WishlistModalProps) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState('');
  const [wishlistNote, setWishlistNote] = useState('');
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [replyCode, setReplyCode] = useState('');
  const [showRemoteShare, setShowRemoteShare] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !participant) return;
    setName(participant.name);
    setNote(participant.note);
    setPin(participant.pin);
    setWishlistNote(participant.wishlistNote);
    setItems(participant.wishlistItems.map((item) => ({ ...item })));
    setReplyCode('');
    setShowRemoteShare(false);
    setCopiedLink(false);
    setError('');
  }, [open, participant]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !participant) return null;

  const handleAddItem = () => {
    if (items.length >= LIMITS.WISHLIST_MAX_ITEMS) return;
    setItems((prev) => [
      ...prev,
      { id: generateSafeId('w'), title: '', priceMdl: 0, url: '', note: '' },
    ]);
  };

  const handleAddSuggestion = (s: { title: string; priceMdl: number; note: string }) => {
    if (items.length >= LIMITS.WISHLIST_MAX_ITEMS) return;
    if (items.some((i) => i.title.trim().toLowerCase() === s.title.toLowerCase())) return;
    setItems((prev) => [
      ...prev,
      {
        id: generateSafeId('w'),
        title: s.title,
        priceMdl: Math.min(budgetMdl, s.priceMdl),
        url: '',
        note: s.note,
      },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateItem = (id: string, patch: Partial<WishlistItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handleCopyInviteLink = async () => {
    const link = buildWishlistInviteUrl({
      v: 1,
      participantId: participant.id,
      participantName: name.trim() || participant.name,
      eventTitle,
      budgetMdl,
      exchangeDate,
      location,
    });
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setError('Nu am putut copia linkul în clipboard.');
    }
  };

  const handleImportReplyCode = () => {
    setError('');
    const decoded = decodeWishlistReplyCode(replyCode);
    if (!decoded) {
      setError('Codul wishlist nu este valid. Verifică să fie copiat complet (începe cu WISH-).');
      return;
    }
    setItems(decoded.wishlistItems);
    setWishlistNote(decoded.wishlistNote);
    setReplyCode('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Numele participantului este obligatoriu.');
      return;
    }
    if (pin.length > 0 && pin.length < 4) {
      setError('Codul PIN opțional trebuie să aibă exact 4 cifre (sau lasă gol).');
      return;
    }
    for (const item of items) {
      if (item.title.trim() && item.url.trim() && !sanitizeUrl(item.url)) {
        setError(`Link invalid la „${item.title.trim()}”. Folosește un link care începe cu https://`);
        return;
      }
    }
    onSave({
      id: participant.id,
      name: cleanName,
      note,
      pin: sanitizePin(pin),
      wishlistNote,
      wishlistItems: items,
    });
    onClose();
  };

  const quickIdeas = SUGGESTED_WISH_IDEAS_MDL.filter((s) => s.priceMdl <= budgetMdl);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end bg-[#0D261B]/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wl-title"
    >
      <div className="bg-[#FFFDF9] border-l border-[#E0D9CC] w-full max-w-xl h-full flex flex-col shadow-2xl">
        <div className="px-6 py-5 border-b border-[#E0D9CC] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id="wl-title" className="font-display text-2xl font-semibold text-[#1A1F1C] truncate">
              Wishlist — {participant.name}
            </h2>
            <p className="text-xs text-[#565E59] mt-1">
              Opțional (la dorință) <span aria-hidden="true">·</span> Buget grup:{' '}
              <span className="font-mono tabular-nums font-medium text-[#153B2B]">
                până la {formatMdl(budgetMdl)}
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-6 space-y-6 flex-1">
            {error && (
              <div className="px-4 py-3 text-sm text-[#86111B] bg-[#FFF1F2] border border-[#FECDD3] rounded-lg">
                {error}
              </div>
            )}

            {/* Profile row */}
            <div className="grid sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label htmlFor="wl-name" className="block text-xs font-medium text-[#565E59] mb-1">
                  Nume *
                </label>
                <input
                  id="wl-name"
                  type="text"
                  required
                  maxLength={LIMITS.PARTICIPANT_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="wl-note" className="block text-xs font-medium text-[#565E59] mb-1">
                  Echipă / indiciu
                </label>
                <input
                  id="wl-note"
                  type="text"
                  maxLength={LIMITS.PARTICIPANT_NOTE_MAX}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Opțional"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="wl-pin" className="block text-xs font-medium text-[#565E59] mb-1">
                  PIN plic (opțional)
                </label>
                <input
                  id="wl-pin"
                  type="text"
                  inputMode="numeric"
                  maxLength={LIMITS.PIN_LENGTH}
                  value={pin}
                  onChange={(e) => setPin(sanitizePin(e.target.value))}
                  placeholder="4 cifre"
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                />
              </div>
            </div>

            {/* Optional remote wishlist link toggle */}
            <div className="border-y border-[#E7DFD0] py-3">
              <button
                type="button"
                onClick={() => setShowRemoteShare((v) => !v)}
                className="inline-flex items-center gap-2 text-xs font-medium text-[#153B2B] hover:underline underline-offset-4"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>
                  {showRemoteShare
                    ? 'Ascunde opțiunea de trimitere pe WhatsApp'
                    : `Trimite link lui ${participant.name} să completeze singur(ă)`}
                </span>
              </button>

              {showRemoteShare && (
                <div className="mt-3 p-4 bg-[#F6F4EF] rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[#565E59]">
                      1. Trimite linkul (fără cont). 2. Lipește aici codul primit înapoi.
                    </p>
                    <button
                      type="button"
                      onClick={handleCopyInviteLink}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg whitespace-nowrap"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'Link copiat' : 'Copiază link wishlist'}</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={replyCode}
                      onChange={(e) => setReplyCode(e.target.value)}
                      placeholder="Lipește codul WISH-… primit de la coleg"
                      className="flex-1 h-9 px-3 text-xs font-mono bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!replyCode.trim()}
                      onClick={handleImportReplyCode}
                      className="h-9 px-3 text-xs font-medium text-[#1A1F1C] bg-white border border-[#C9BFA9] hover:bg-[#ECE8DF] rounded-lg whitespace-nowrap disabled:opacity-45"
                    >
                      Importă
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Quick seasonal ideas */}
            {quickIdeas.length > 0 && items.length < LIMITS.WISHLIST_MAX_ITEMS && (
              <div>
                <p className="text-xs font-medium text-[#565E59] mb-2">
                  Sugestii rapide de Crăciun (un click pentru adăugare):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {quickIdeas.map((s) => (
                    <button
                      key={s.title}
                      type="button"
                      onClick={() => handleAddSuggestion(s)}
                      className="px-2.5 py-1 text-xs text-[#153B2B] bg-[#F6F4EF] hover:bg-[#ECE8DF] border border-[#E0D9CC] rounded-lg transition-colors whitespace-nowrap"
                    >
                      + {s.title} ({s.priceMdl} MDL)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Items list */}
            <div>
              <div className="flex items-center justify-between gap-3 mb-3">
                <h3 className="text-sm font-semibold text-[#1A1F1C]">
                  Idei de cadouri{' '}
                  <span className="font-mono tabular-nums text-xs font-normal text-[#565E59]">
                    ({items.length}/{LIMITS.WISHLIST_MAX_ITEMS})
                  </span>
                </h3>
                {items.length < LIMITS.WISHLIST_MAX_ITEMS && (
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#153B2B] border border-[#153B2B]/30 hover:bg-[#153B2B]/5 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adaugă idee</span>
                  </button>
                )}
              </div>

              {items.length === 0 ? (
                <div className="py-7 px-4 border border-dashed border-[#C9BFA9] rounded-xl text-center">
                  <p className="text-sm text-[#565E59]">
                    Fără dorințe — va primi o surpriză de la Moșul secret.
                  </p>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="mt-2.5 text-xs font-semibold text-[#A31621] hover:underline underline-offset-4"
                  >
                    + Scrie prima dorință
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E7DFD0] border-y border-[#E7DFD0]">
                  {items.map((item, idx) => {
                    const overBudget = item.priceMdl > budgetMdl;
                    return (
                      <div key={item.id} className="py-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono tabular-nums text-[#6B6253]">
                            Ideea #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            className="inline-flex items-center gap-1 text-xs text-[#565E59] hover:text-[#A31621]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Elimină</span>
                          </button>
                        </div>

                        <div className="grid sm:grid-cols-12 gap-2.5">
                          <input
                            type="text"
                            maxLength={LIMITS.WISHLIST_ITEM_TITLE_MAX}
                            value={item.title}
                            onChange={(e) => handleUpdateItem(item.id, { title: e.target.value })}
                            placeholder="Ex: Cană ceramică, carte, ceai, lumânare…"
                            className="sm:col-span-8 h-10 px-3 text-sm bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                          />
                          <div className="sm:col-span-4 relative">
                            <input
                              type="number"
                              min={0}
                              max={LIMITS.MAX_BUDGET_MDL}
                              value={item.priceMdl === 0 ? '' : item.priceMdl}
                              onChange={(e) => {
                                const raw = e.target.value === '' ? 0 : Number(e.target.value);
                                handleUpdateItem(item.id, {
                                  priceMdl: Number.isFinite(raw)
                                    ? Math.max(0, Math.min(LIMITS.MAX_BUDGET_MDL, Math.round(raw)))
                                    : 0,
                                });
                              }}
                              placeholder="Preț"
                              className="w-full h-10 pl-3 pr-11 text-sm font-mono tabular-nums text-right bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                            />
                            <span className="text-xs font-mono text-[#7D7568] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                              MDL
                            </span>
                          </div>
                        </div>

                        {overBudget && (
                          <p className="text-xs text-[#B45309]">
                            Depășește bugetul ales pentru grup ({budgetMdl} MDL).
                          </p>
                        )}

                        <div className="grid sm:grid-cols-2 gap-2.5">
                          <input
                            type="text"
                            maxLength={LIMITS.WISHLIST_ITEM_URL_MAX}
                            value={item.url}
                            onChange={(e) => handleUpdateItem(item.id, { url: e.target.value })}
                            placeholder="Link magazin (opțional, https://…)"
                            className="h-9 px-3 text-xs bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                          />
                          <input
                            type="text"
                            maxLength={LIMITS.WISHLIST_ITEM_NOTE_MAX}
                            value={item.note}
                            onChange={(e) => handleUpdateItem(item.id, { note: e.target.value })}
                            placeholder="Culoare, mărime, detalii (opțional)"
                            className="h-9 px-3 text-xs bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="wl-general" className="block text-sm font-semibold text-[#1A1F1C] mb-1.5">
                Preferințe generale / Ce evit (opțional)
              </label>
              <textarea
                id="wl-general"
                rows={3}
                maxLength={LIMITS.WISHLIST_NOTE_MAX}
                value={wishlistNote}
                onChange={(e) => setWishlistNote(e.target.value)}
                placeholder="Ex: Îmi place mirosul de brad și mandarine. Evit parfumurile dulci sau alunele."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none resize-none"
              />
            </div>
          </div>

          <div className="px-6 py-4 border-t border-[#E0D9CC] bg-[#F6F4EF] flex items-center justify-end gap-3 sticky bottom-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#1A1F1C] bg-white border border-[#E0D9CC] hover:bg-[#ECE8DF] rounded-lg transition-colors whitespace-nowrap"
            >
              Anulează
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm font-semibold text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg transition-colors whitespace-nowrap"
            >
              Salvează
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
