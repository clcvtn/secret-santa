import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { playDrawCompleteFanfare, playShuffleChime } from '../utils/soundEffects';

interface DrawCeremonyModalProps {
  open: boolean;
  participantNames: string[];
  soundEnabled: boolean;
  onComplete: () => void;
}

const SPARKLES = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2;
  const dist = 70 + (i % 3) * 34;
  return {
    id: i,
    tx: Math.cos(angle) * dist,
    ty: Math.sin(angle) * dist - 14,
    size: i % 2 === 0 ? 9 : 6,
    color: i % 3 === 0 ? '#EAB308' : i % 3 === 1 ? '#FDE68A' : '#FCA5A5',
    delay: (i % 4) * 0.04,
  };
});

export function DrawCeremonyModal({
  open,
  participantNames,
  soundEnabled,
  onComplete,
}: DrawCeremonyModalProps) {
  const [phase, setPhase] = useState<'mixing' | 'sealed'>('mixing');
  const [tickerIndex, setTickerIndex] = useState(0);

  const displayPool = useMemo(() => {
    if (participantNames.length === 0) return ['Moș Crăciun'];
    return [...participantNames].sort(() => Math.random() - 0.5);
  }, [participantNames, open]);

  useEffect(() => {
    if (!open) {
      setPhase('mixing');
      setTickerIndex(0);
      return;
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPhase('sealed');
      playDrawCompleteFanfare(soundEnabled);
      const t = window.setTimeout(onComplete, 700);
      return () => window.clearTimeout(t);
    }

    setPhase('mixing');
    let step = 0;
    const interval = window.setInterval(() => {
      step += 1;
      setTickerIndex(step);
      playShuffleChime(soundEnabled, step);
    }, 190);

    const sealTimer = window.setTimeout(() => {
      window.clearInterval(interval);
      setPhase('sealed');
      playDrawCompleteFanfare(soundEnabled);
    }, 2200);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 3550);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(sealTimer);
      window.clearTimeout(doneTimer);
    };
  }, [open, soundEnabled, onComplete]);

  if (!open) return null;

  const sampleA = displayPool[tickerIndex % displayPool.length];
  const sampleB = displayPool[(tickerIndex + 1) % displayPool.length];
  const sampleC = displayPool[(tickerIndex + 2) % displayPool.length];

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D261B]/82 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Se amestecă bilețelele Secret Santa"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="relative max-w-md w-full rounded-2xl bg-[#133224] border border-[#C8973E]/35 px-8 py-10 text-center text-[#FAF6EE] shadow-2xl overflow-hidden"
      >
        {/* Soft candlelit radial backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 50% 38%, rgba(234, 179, 8, 0.16), transparent 62%)',
          }}
        />

        <div className="relative h-44 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {phase === 'mixing' ? (
              <motion.div
                key="mixing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="relative w-full h-full flex items-center justify-center"
              >
                {/* Floating folded paper tickets orbiting above the hat */}
                {[
                  { name: sampleA, left: '16%', top: '18%', dur: '1.15s', delay: '0s' },
                  { name: sampleB, left: '42%', top: '6%', dur: '1.35s', delay: '0.2s' },
                  { name: sampleC, left: '62%', top: '22%', dur: '1.2s', delay: '0.45s' },
                ].map((ticket, idx) => (
                  <div
                    key={idx}
                    style={
                      {
                        left: ticket.left,
                        top: ticket.top,
                        '--orbit-duration': ticket.dur,
                        '--orbit-delay': ticket.delay,
                      } as CSSProperties
                    }
                    className="animate-ticket absolute px-3 py-1.5 bg-[#FAF4E8] text-[#1A1F1C] rounded shadow-md border border-[#D8CBB3] text-xs font-display font-medium max-w-[110px] truncate"
                  >
                    <span className="blur-[1.2px] select-none">{ticket.name}</span>
                  </div>
                ))}

                {/* Illustrated nostalgic Santa hat bowl (upside down) */}
                <motion.svg
                  viewBox="0 0 180 120"
                  className="w-44 h-28 mt-14 drop-shadow-lg"
                  animate={{ rotate: [-3.5, 3.5, -2.5, 2.5, 0] }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                >
                  {/* Back rim */}
                  <ellipse cx="90" cy="30" rx="64" ry="15" fill="#6E0F17" />
                  {/* Velvet crimson hat body hanging down like a draw bowl */}
                  <path
                    d="M 28 32 C 30 78 58 106 96 106 C 122 106 144 92 152 32 Z"
                    fill="#A31621"
                  />
                  <path
                    d="M 42 38 C 46 72 68 96 96 96 C 110 96 124 90 132 76"
                    stroke="#C42532"
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.55"
                  />
                  {/* Fluffy ivory wool trim */}
                  <path
                    d="M 20 29 C 20 18 38 14 55 17 C 72 12 108 12 125 17 C 142 14 160 18 160 29 C 160 40 140 44 122 41 C 102 45 78 45 58 41 C 40 44 20 40 20 29 Z"
                    fill="#F6F0E4"
                    stroke="#DDD3BE"
                    strokeWidth="1.5"
                  />
                  {/* Little gold star on hat */}
                  <path
                    d="M 90 56 L 92.6 62 L 99 62.6 L 94 66.8 L 95.5 73 L 90 69.6 L 84.5 73 L 86 66.8 L 81 62.6 L 87.4 62 Z"
                    fill="#F2C86B"
                  />
                  {/* Pom-pom */}
                  <circle cx="136" cy="96" r="10" fill="#F6F0E4" stroke="#DDD3BE" strokeWidth="1.5" />
                </motion.svg>
              </motion.div>
            ) : (
              <motion.div
                key="sealed"
                initial={{ scale: 0.65, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                className="relative flex items-center justify-center"
              >
                {/* Golden burst of stars & flakes */}
                {SPARKLES.map((s) => (
                  <motion.span
                    key={s.id}
                    aria-hidden="true"
                    initial={{ x: 0, y: 0, opacity: 1, scale: 0.4 }}
                    animate={{ x: s.tx, y: s.ty, opacity: 0, scale: 1.25 }}
                    transition={{ duration: 0.95, delay: s.delay, ease: [0.16, 1, 0.3, 1] }}
                    style={{
                      width: s.size,
                      height: s.size,
                      backgroundColor: s.color,
                    }}
                    className="absolute rounded-full pointer-events-none"
                  />
                ))}

                {/* Wax-sealed vintage emblem */}
                <div className="w-24 h-24 rounded-full bg-[#A31621] border-4 border-[#811019] shadow-xl flex items-center justify-center">
                  <svg viewBox="0 0 48 48" className="w-12 h-12 text-[#F5DFB0]" fill="none">
                    <path
                      d="M24 7L14 21H19L11 32H21V40H27V32H37L29 21H34L24 7Z"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <h2 className="relative font-display text-2xl sm:text-3xl font-semibold text-[#FAF6EE] mt-2 text-balance">
          {phase === 'mixing'
            ? 'Amestecăm bilețelele în căciulă…'
            : 'Plicurile secrete au fost sigilate!'}
        </h2>
        <p className="relative text-sm text-[#D8E2DC] mt-2.5 leading-relaxed">
          {phase === 'mixing'
            ? `Ne asigurăm că niciuna dintre cele ${participantNames.length} persoane nu se extrage pe sine.`
            : 'Fiecare își poate deschide acum propriul plic sau poate primi linkul pe WhatsApp.'}
        </p>
      </motion.div>
    </div>
  );
}
