import { useState } from 'react';
import { Snowflake, Volume2, VolumeX } from 'lucide-react';
import type { SharedEnvelopePayload } from '../types';
import { EnvelopeReveal } from './EnvelopeReveal';
import { FairyLights } from './FairyLights';
import { SnowfallCanvas } from './SnowfallCanvas';

interface StandaloneEnvelopePageProps {
  payload: SharedEnvelopePayload;
  onStartOwn: () => void;
}

export function StandaloneEnvelopePage({ payload, onStartOwn }: StandaloneEnvelopePageProps) {
  const [snow, setSnow] = useState(true);
  const [sound, setSound] = useState(true);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0D261B] via-[#133425] to-[#1A2922] text-[#FAF6EE] flex flex-col relative overflow-x-hidden">
      <SnowfallCanvas enabled={snow} density="festive" />
      <FairyLights />

      <div className="relative z-10 max-w-3xl w-full mx-auto px-4 sm:px-6 pt-4 pb-16 flex-1 flex flex-col justify-center">
        <div className="flex items-center justify-between gap-4 mb-6">
          <span className="font-display text-lg font-semibold text-[#F5DFB0]">Secret Santa</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSnow((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#E6ECE8] bg-white/10 hover:bg-white/15 rounded-lg transition-colors whitespace-nowrap"
            >
              <Snowflake className="w-3.5 h-3.5" />
              <span>{snow ? 'Ninsoare oprită' : 'Pornește ninsoarea'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSound((v) => !v)}
              aria-label={sound ? 'Oprește sunetul' : 'Pornește sunetul'}
              className="p-2 text-[#E6ECE8] bg-white/10 hover:bg-white/15 rounded-lg transition-colors"
            >
              {sound ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        <EnvelopeReveal
          eventTitle={payload.eventTitle}
          eventDescription={payload.eventDescription}
          budgetMdl={payload.budgetMdl}
          exchangeDate={payload.exchangeDate}
          location={payload.location}
          giverName={payload.giverName}
          recipientName={payload.recipientName}
          recipientNote={payload.recipientNote}
          wishlistItems={payload.wishlistItems}
          wishlistNote={payload.wishlistNote}
          requiredPin={payload.pin}
          soundEnabled={sound}
        />

        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={onStartOwn}
            className="text-xs text-[#D6E1DB] hover:text-white hover:underline underline-offset-4 transition-colors"
          >
            Organizează și tu un grup Secret Santa fără cont
          </button>
        </div>
      </div>
    </div>
  );
}
