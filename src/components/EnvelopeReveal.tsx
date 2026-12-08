import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ExternalLink, EyeOff, Lock } from 'lucide-react';
import {
  GENERATED_ASSETS,
  LIMITS,
  formatDateRo,
  formatGiftStatus,
  formatMdl,
  type GiftStatus,
  type WishlistItem,
} from '../types';
import { sanitizePin } from '../utils/secretSanta';
import { playWaxSealOpen } from '../utils/soundEffects';

interface EnvelopeRevealProps {
  eventTitle: string;
  eventDescription?: string;
  budgetMdl: number;
  exchangeDate: string;
  location: string;
  giverName: string;
  recipientName: string;
  recipientNote: string;
  wishlistItems: WishlistItem[];
  wishlistNote: string;
  requiredPin?: string;
  alreadyOpened?: boolean;
  giftStatus?: GiftStatus;
  soundEnabled: boolean;
  onOpened?: () => void;
  onChangeGiftStatus?: (status: GiftStatus) => void;
  onClose?: () => void;
}

const STATUS_LIST: GiftStatus[] = ['pending', 'bought', 'wrapped'];

const SPARKS = [
  { x: -78, y: -22, c: '#FACC15', s: 7 },
  { x: -56, y: -62, c: '#FEF08A', s: 5 },
  { x: -18, y: -82, c: '#FFFFFF', s: 6 },
  { x: 24, y: -78, c: '#FACC15', s: 7 },
  { x: 64, y: -56, c: '#FEF08A', s: 5 },
  { x: 84, y: -14, c: '#FFFFFF', s: 6 },
  { x: 70, y: 34, c: '#FACC15', s: 5 },
  { x: 32, y: 58, c: '#FEF08A', s: 6 },
  { x: -30, y: 56, c: '#FFFFFF', s: 5 },
  { x: -68, y: 28, c: '#FACC15', s: 6 },
  { x: -42, y: -38, c: '#FCA5A5', s: 5 },
  { x: 46, y: -34, c: '#FCA5A5', s: 5 },
];

export function EnvelopeReveal({
  eventTitle,
  eventDescription,
  budgetMdl,
  exchangeDate,
  location,
  giverName,
  recipientName,
  recipientNote,
  wishlistItems,
  wishlistNote,
  requiredPin = '',
  alreadyOpened = false,
  giftStatus,
  soundEnabled,
  onOpened,
  onChangeGiftStatus,
  onClose,
}: EnvelopeRevealProps) {
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'open'>('sealed');
  const [pinDraft, setPinDraft] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [bgFailed, setBgFailed] = useState(false);

  const locked = requiredPin.length > 0;

  const startOpening = () => {
    setPinErr('');
    setPhase('opening');
    playWaxSealOpen(soundEnabled);
    onOpened?.();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(() => setPhase('open'), reduced ? 30 : 850);
  };

  const submitPin = (e: FormEvent) => {
    e.preventDefault();
    if (sanitizePin(pinDraft) !== requiredPin) {
      setPinErr('Cod PIN incorect.');
      return;
    }
    startOpening();
  };

  const hideAgain = () => {
    setPhase('sealed');
    setPinDraft('');
    setPinErr('');
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <AnimatePresence mode="wait">
        {phase !== 'open' ? (
          <motion.div
            key="sealed"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="bg-[#FAF7F1] border border-[#DFD5C3] rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="relative h-64 sm:h-72 bg-[#231914] flex items-center justify-center p-6 overflow-hidden">
              {!bgFailed && (
                <img
                  src={GENERATED_ASSETS.vintageLetter}
                  alt="Plic de sărbătoare sigilat cu ceară roșie și crenguță de brad"
                  referrerPolicy="no-referrer"
                  onError={() => setBgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover opacity-40 scale-105"
                />
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-[#17110D]/50 via-[#17110D]/30 to-[#17110D]/75"
              />

              <div className="envelope-perspective relative w-full max-w-[336px] h-48">
                <motion.div
                  aria-hidden="true"
                  initial={false}
                  animate={phase === 'opening' ? { y: -54, opacity: 1 } : { y: 10, opacity: 0 }}
                  transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-x-5 top-3 h-36 bg-[#FFFDF8] border border-[#E2D6BE] rounded-lg shadow-lg flex flex-col items-center justify-center px-4 text-center z-10"
                >
                  <span className="text-[11px] italic font-display text-[#7A6B55]">
                    Persoana extrasă
                  </span>
                  <span className="font-display text-lg font-semibold text-[#153B2B] mt-1">
                    {recipientName}
                  </span>
                </motion.div>

                <div className="relative w-full h-full rounded-lg bg-[#F5EFE2] border border-[#D8CBB2] shadow-2xl overflow-hidden">
                  <svg
                    viewBox="0 0 336 192"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    preserveAspectRatio="none"
                  >
                    <polygon points="0,0 168,104 0,192" fill="#EDE4D2" />
                    <polygon points="336,0 168,104 336,192" fill="#E8DEC9" />
                    <polygon
                      points="0,192 168,96 336,192"
                      fill="#F2EBDC"
                      stroke="#D9CCB4"
                      strokeWidth="1"
                    />
                  </svg>
                  <div className="absolute inset-x-0 bottom-4 text-center px-4 pointer-events-none">
                    <p className="text-[11px] text-[#6E6352]">Pentru</p>
                    <p className="font-display text-lg font-semibold text-[#1A1F1C] truncate">
                      {giverName}
                    </p>
                  </div>
                </div>

                <div
                  className={`envelope-flap absolute inset-x-0 top-0 h-[110px] z-20 pointer-events-none ${
                    phase === 'opening' ? 'envelope-flap-open' : ''
                  }`}
                >
                  <svg viewBox="0 0 336 110" className="w-full h-full" preserveAspectRatio="none">
                    <polygon
                      points="0,0 336,0 168,106"
                      fill="#FAF4E8"
                      stroke="#D5C6AB"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>

                {phase === 'opening' && (
                  <div className="absolute left-1/2 top-[96px] -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none">
                    {SPARKS.map((sp, i) => (
                      <motion.span
                        key={i}
                        initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }}
                        animate={{ x: sp.x, y: sp.y, opacity: 0, scale: 1.3 }}
                        transition={{ duration: 0.72, delay: (i % 3) * 0.04, ease: [0.16, 1, 0.3, 1] }}
                        style={{ width: sp.s, height: sp.s, backgroundColor: sp.c }}
                        className="absolute rounded-full"
                      />
                    ))}
                  </div>
                )}

                {phase === 'sealed' && !locked && (
                  <button
                    type="button"
                    onClick={startOpening}
                    aria-label={`Rupe sigiliul pentru ${giverName}`}
                    className="animate-wax absolute left-1/2 top-[96px] -translate-x-1/2 -translate-y-1/2 z-30 w-16 h-16 rounded-full bg-[#A31621] hover:bg-[#86111B] border-2 border-[#750D15] flex items-center justify-center transition-colors"
                  >
                    <svg viewBox="0 0 40 40" className="w-8 h-8 text-[#F5DFB0]" fill="none">
                      <path
                        d="M20 6L12 18H16L10 27H17.5V34H22.5V27H30L24 18H28L20 6Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                )}

                {phase === 'sealed' && locked && (
                  <div className="absolute left-1/2 top-[96px] -translate-x-1/2 -translate-y-1/2 z-30 w-15 h-15 rounded-full bg-[#86111B] border-2 border-[#5F0B12] flex items-center justify-center shadow-lg">
                    <Lock className="w-6 h-6 text-[#F5DFB0]" />
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 sm:p-8 text-center">
              <p className="text-xs text-[#6B6253]">
                {eventTitle} <span aria-hidden="true">·</span> Buget maxim{' '}
                <span className="font-mono tabular-nums font-medium text-[#153B2B]">
                  {formatMdl(budgetMdl)}
                </span>
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1A1F1C] mt-2 text-balance">
                {alreadyOpened ? `Plicul lui ${giverName}` : `Confirmi că ești ${giverName}?`}
              </h2>
              <p className="text-sm text-[#565E59] mt-2 max-w-md mx-auto leading-relaxed">
                Asigură-te că nu se uită nimeni la ecran, apoi apasă pe sigiliul de ceară pentru a
                deschide biletul.
              </p>

              {locked ? (
                <form onSubmit={submitPin} className="mt-5 max-w-xs mx-auto space-y-3">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={LIMITS.PIN_LENGTH}
                    value={pinDraft}
                    onChange={(e) => {
                      setPinDraft(sanitizePin(e.target.value));
                      setPinErr('');
                    }}
                    placeholder="Cod PIN (4 cifre)"
                    aria-label="Cod PIN"
                    className="w-full h-11 px-4 text-center font-mono tracking-[0.35em] text-base bg-white border border-[#D8CBB3] rounded-lg focus:border-[#153B2B] focus:outline-none"
                  />
                  {pinErr && <p className="text-xs text-[#A31621] font-medium">{pinErr}</p>}
                  <button
                    type="submit"
                    disabled={pinDraft.length < requiredPin.length}
                    className="w-full py-2.5 px-5 text-sm font-semibold text-white bg-[#A31621] hover:bg-[#86111B] rounded-lg transition-colors disabled:opacity-50"
                  >
                    Deblochează plicul
                  </button>
                </form>
              ) : (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={phase === 'opening'}
                    onClick={startOpening}
                    className="px-6 py-3 text-sm font-semibold text-white bg-[#A31621] hover:bg-[#86111B] rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                  >
                    {phase === 'opening' ? 'Se deschide…' : 'Rupe sigiliul'}
                  </button>
                  {onClose && (
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-3 text-sm font-medium text-[#565E59] hover:text-[#1A1F1C] whitespace-nowrap"
                    >
                      Înapoi
                    </button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.article
            key="opened"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="bg-[#FFFDF8] border border-[#DDD1BC] rounded-2xl overflow-hidden shadow-2xl"
          >
            <div className="relative bg-[#153B2B] text-[#FAF6EE] px-6 py-8 sm:px-10 sm:py-10 overflow-hidden">
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle at 85% 18%, rgba(234, 179, 8, 0.2), transparent 55%)',
                }}
              />
              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#E5D7B6]">
                    {eventTitle} <span aria-hidden="true">·</span> Pentru {giverName}
                  </p>
                  <p className="font-display italic text-base text-[#E6ECE8] mt-4">
                    Îi vei pregăti un cadou lui:
                  </p>
                  <motion.h2
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1, duration: 0.35 }}
                    className="font-display text-3xl sm:text-5xl font-semibold tracking-tight text-white mt-1.5 text-balance"
                  >
                    {recipientName}
                  </motion.h2>
                  {recipientNote && (
                    <p className="text-sm text-[#D6E1DB] mt-2">{recipientNote}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={hideAgain}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#FAF6EE] bg-white/10 hover:bg-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Ascunde</span>
                </button>
              </div>

              <div className="relative mt-7 pt-5 border-t border-white/15 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#E6ECE8]">
                <span>
                  Buget maxim:{' '}
                  <strong className="font-mono tabular-nums text-[#F7DF9F]">
                    {formatMdl(budgetMdl)}
                  </strong>
                </span>
                {exchangeDate && (
                  <span>
                    Data: <strong className="text-white">{formatDateRo(exchangeDate)}</strong>
                  </span>
                )}
                {location && (
                  <span>
                    Locația: <strong className="text-white">{location}</strong>
                  </span>
                )}
              </div>
            </div>

            <div className="p-6 sm:p-10 space-y-6">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#1A1F1C]">
                  Lista de dorințe — {recipientName}
                </h3>
                <p className="text-xs text-[#6B6253] mt-1">
                  Idei opționale lăsate pentru tine.
                </p>

                {wishlistItems.length === 0 ? (
                  <div className="mt-4 py-6 px-5 bg-[#F6F2E9] border border-[#E3DAC8] rounded-xl">
                    <p className="font-display text-base font-medium text-[#1A1F1C]">
                      Preferă o surpriză de sub brad
                    </p>
                    <p className="text-sm text-[#565E59] mt-1 leading-relaxed">
                      {recipientName} nu a adăugat dorințe. Poți alege liber un cadou frumos până la{' '}
                      <span className="font-mono tabular-nums font-medium text-[#153B2B]">
                        {formatMdl(budgetMdl)}
                      </span>
                      .
                    </p>
                  </div>
                ) : (
                  <ul className="mt-4 divide-y divide-[#E7DFD0] border-y border-[#E7DFD0]">
                    {wishlistItems.map((item, idx) => (
                      <motion.li
                        key={item.id}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.14 + idx * 0.05, duration: 0.28 }}
                        className="py-3.5"
                      >
                        <div className="flex items-baseline justify-between gap-4">
                          <p className="text-sm font-semibold text-[#1A1F1C]">
                            <span className="font-mono tabular-nums text-xs font-normal text-[#8B7D67] mr-2.5">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            {item.title}
                          </p>
                          {item.priceMdl > 0 && (
                            <span className="font-mono tabular-nums text-xs font-medium text-[#153B2B] whitespace-nowrap shrink-0">
                              ~{formatMdl(item.priceMdl)}
                            </span>
                          )}
                        </div>
                        {item.note && (
                          <p className="text-sm text-[#565E59] mt-1 pl-7 leading-relaxed">
                            {item.note}
                          </p>
                        )}
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#A31621] hover:underline underline-offset-4 mt-1.5 pl-7"
                          >
                            <span>Deschide link</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </motion.li>
                    ))}
                  </ul>
                )}

                {wishlistNote && (
                  <div className="mt-5 pt-4 border-t border-[#E7DFD0]">
                    <p className="text-xs font-medium text-[#6B6253] mb-1">
                      Preferințe / De evitat
                    </p>
                    <p className="text-sm text-[#1A1F1C] leading-relaxed">{wishlistNote}</p>
                  </div>
                )}

                {eventDescription && (
                  <div className="mt-5 pt-4 border-t border-[#E7DFD0]">
                    <p className="text-xs font-medium text-[#6B6253] mb-1">Mesajul grupului</p>
                    <p className="text-sm text-[#565E59] leading-relaxed">{eventDescription}</p>
                  </div>
                )}
              </div>

              {giftStatus && onChangeGiftStatus && (
                <div className="pt-5 border-t border-[#E7DFD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#6B6253]">Stadiul cadoului:</span>
                  <div className="flex items-center gap-1 p-1 bg-[#F2EDE3] border border-[#E0D7C5] rounded-lg">
                    {STATUS_LIST.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onChangeGiftStatus(st)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          giftStatus === st
                            ? 'bg-white text-[#1A1F1C] shadow-xs border border-[#DFD5C3]'
                            : 'text-[#565E59] hover:text-[#1A1F1C]'
                        }`}
                      >
                        {formatGiftStatus(st)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-[#E7DFD0] flex flex-wrap items-center justify-between gap-4">
                <p className="font-display italic text-xs text-[#6B6253]">
                  Păstrează secretul până la schimbul de cadouri.
                </p>
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg transition-colors whitespace-nowrap"
                  >
                    Închide și ascunde
                  </button>
                )}
              </div>
            </div>
          </motion.article>
        )}
      </AnimatePresence>
    </div>
  );
}
