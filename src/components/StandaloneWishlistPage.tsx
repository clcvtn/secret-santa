import { useState, type FormEvent } from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import {
  LIMITS,
  formatDateRo,
  formatMdl,
  type SharedWishlistInvite,
  type WishlistItem,
} from '../types';
import {
  SUGGESTED_WISH_IDEAS_MDL,
  encodeWishlistReplyCode,
  generateSafeId,
  sanitizeUrl,
  sanitizeWishlistItems,
} from '../utils/secretSanta';
import { FairyLights } from './FairyLights';
import { SnowfallCanvas } from './SnowfallCanvas';

interface StandaloneWishlistPageProps {
  invite: SharedWishlistInvite;
  onStartOwn: () => void;
}

export function StandaloneWishlistPage({ invite, onStartOwn }: StandaloneWishlistPageProps) {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [wishlistNote, setWishlistNote] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const addEmptyItem = () => {
    if (items.length >= LIMITS.WISHLIST_MAX_ITEMS) return;
    setItems((prev) => [
      ...prev,
      { id: generateSafeId('w'), title: '', priceMdl: 0, url: '', note: '' },
    ]);
  };

  const addSuggestion = (s: { title: string; priceMdl: number; note: string }) => {
    if (items.length >= LIMITS.WISHLIST_MAX_ITEMS) return;
    if (items.some((i) => i.title.toLowerCase() === s.title.toLowerCase())) return;
    setItems((prev) => [
      ...prev,
      {
        id: generateSafeId('w'),
        title: s.title,
        priceMdl: Math.min(invite.budgetMdl, s.priceMdl),
        url: '',
        note: s.note,
      },
    ]);
  };

  const updateItem = (id: string, patch: Partial<WishlistItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    for (const it of items) {
      if (it.title.trim() && it.url.trim() && !sanitizeUrl(it.url)) {
        setError(`Link invalid la „${it.title.trim()}”. Folosește un link care începe cu https://`);
        return;
      }
    }
    const clean = sanitizeWishlistItems(items);
    const code = encodeWishlistReplyCode({
      v: 1,
      participantId: invite.participantId,
      participantName: invite.participantName,
      wishlistNote: wishlistNote.trim().slice(0, LIMITS.WISHLIST_NOTE_MAX),
      wishlistItems: clean,
    });
    setGeneratedCode(code);
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!generatedCode) return;
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Selectează și copiază manual codul de mai jos.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#1A1F1C] flex flex-col">
      <SnowfallCanvas enabled density="subtle" />

      <div className="bg-[#153B2B] text-[#FAF6EE]">
        <FairyLights />
        <div className="max-w-2xl mx-auto px-6 pt-3 pb-10">
          <p className="text-xs text-[#E5D7B6]">
            {invite.eventTitle} <span aria-hidden="true">·</span> Buget maxim{' '}
            <span className="font-mono tabular-nums">{formatMdl(invite.budgetMdl)}</span>
            {invite.exchangeDate ? ` · ${formatDateRo(invite.exchangeDate)}` : ''}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold mt-2 text-balance">
            Salut, {invite.participantName}!
          </h1>
          <p className="text-sm text-[#D6E1DB] mt-2 leading-relaxed">
            Scrie câteva idei opționale pentru Moșul tău secret (sau lasă gol dacă preferi o
            surpriză), apoi trimite codul generat organizatorului.
          </p>
        </div>
      </div>

      <main className="max-w-2xl w-full mx-auto px-4 sm:px-6 -mt-5 pb-16 flex-1 relative z-10">
        <form
          onSubmit={handleGenerate}
          className="bg-white border border-[#E0D9CC] rounded-2xl p-6 sm:p-8 shadow-lg space-y-6"
        >
          {error && (
            <div className="px-4 py-3 text-sm text-[#86111B] bg-[#FFF1F2] border border-[#FECDD3] rounded-lg">
              {error}
            </div>
          )}

          {/* Quick suggestions */}
          <div>
            <p className="text-xs font-medium text-[#565E59] mb-2">
              Idei rapide de iarnă (sub {formatMdl(invite.budgetMdl)}):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_WISH_IDEAS_MDL.filter((s) => s.priceMdl <= invite.budgetMdl).map((s) => (
                <button
                  key={s.title}
                  type="button"
                  disabled={items.length >= LIMITS.WISHLIST_MAX_ITEMS}
                  onClick={() => addSuggestion(s)}
                  className="px-2.5 py-1.5 text-xs text-[#153B2B] bg-[#F6F4EF] hover:bg-[#ECE8DF] border border-[#E0D9CC] rounded-lg transition-colors whitespace-nowrap disabled:opacity-40"
                >
                  + {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E0D9CC]">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h2 className="text-sm font-semibold text-[#1A1F1C]">
                Dorințele tale{' '}
                <span className="font-mono tabular-nums text-xs font-normal text-[#565E59]">
                  ({items.length}/{LIMITS.WISHLIST_MAX_ITEMS})
                </span>
              </h2>
              {items.length < LIMITS.WISHLIST_MAX_ITEMS && (
                <button
                  type="button"
                  onClick={addEmptyItem}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#153B2B] hover:underline underline-offset-4"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adaugă idee</span>
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="py-7 px-4 border border-dashed border-[#C9BFA9] rounded-xl text-center">
                <p className="text-sm text-[#565E59]">
                  Nicio dorință adăugată încă. Poți alege una din ideile de mai sus sau adăuga ceva
                  propriu.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E7DFD0] border-y border-[#E7DFD0]">
                {items.map((item, idx) => (
                  <div key={item.id} className="py-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono tabular-nums text-[#6B6253]">
                        Ideea #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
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
                        onChange={(e) => updateItem(item.id, { title: e.target.value })}
                        placeholder="Ce ți-ar plăcea să primești?"
                        className="sm:col-span-8 h-10 px-3 text-sm border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                      />
                      <div className="sm:col-span-4 relative">
                        <input
                          type="number"
                          min={0}
                          max={LIMITS.MAX_BUDGET_MDL}
                          value={item.priceMdl === 0 ? '' : item.priceMdl}
                          onChange={(e) => {
                            const raw = e.target.value === '' ? 0 : Number(e.target.value);
                            updateItem(item.id, {
                              priceMdl: Number.isFinite(raw)
                                ? Math.max(0, Math.min(LIMITS.MAX_BUDGET_MDL, Math.round(raw)))
                                : 0,
                            });
                          }}
                          placeholder="Preț"
                          className="w-full h-10 pl-3 pr-11 text-sm font-mono tabular-nums text-right border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                        />
                        <span className="text-xs font-mono text-[#7D7568] absolute right-3 top-1/2 -translate-y-1/2">
                          MDL
                        </span>
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        maxLength={LIMITS.WISHLIST_ITEM_URL_MAX}
                        value={item.url}
                        onChange={(e) => updateItem(item.id, { url: e.target.value })}
                        placeholder="Link (opțional, https://…)"
                        className="h-9 px-3 text-xs border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={LIMITS.WISHLIST_ITEM_NOTE_MAX}
                        value={item.note}
                        onChange={(e) => updateItem(item.id, { note: e.target.value })}
                        placeholder="Mărime, culoare, detalii (opțional)"
                        className="h-9 px-3 text-xs border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="sw-note" className="block text-sm font-semibold text-[#1A1F1C] mb-1.5">
              Preferințe generale / Ce evit (opțional)
            </label>
            <textarea
              id="sw-note"
              rows={3}
              maxLength={LIMITS.WISHLIST_NOTE_MAX}
              value={wishlistNote}
              onChange={(e) => setWishlistNote(e.target.value)}
              placeholder="Ex: Îmi plac lumânările și ceaiul de plante. Fără dulciuri cu alune."
              className="w-full px-3.5 py-2.5 text-sm border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 px-5 text-sm font-semibold text-white bg-[#A31621] hover:bg-[#86111B] rounded-lg transition-colors"
          >
            Generează codul de trimis organizatorului
          </button>

          {generatedCode && (
            <div className="p-5 bg-[#F6F4EF] border border-[#DFD5C3] rounded-xl space-y-3">
              <p className="text-sm font-semibold text-[#153B2B]">
                Gata! Copiază codul și trimite-l organizatorului pe WhatsApp / Telegram:
              </p>
              <textarea
                readOnly
                rows={3}
                value={generatedCode}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full p-2.5 text-xs font-mono bg-white border border-[#E0D9CC] rounded-lg break-all resize-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Cod copiat!' : 'Copiază codul wishlist'}</span>
              </button>
            </div>
          )}
        </form>

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={onStartOwn}
            className="text-xs text-[#565E59] hover:text-[#1A1F1C] hover:underline underline-offset-4"
          >
            Înapoi la generatorul Secret Santa
          </button>
        </div>
      </main>
    </div>
  );
}
