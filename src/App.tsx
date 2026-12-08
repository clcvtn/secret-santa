import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Gift,
  LayoutGrid,
  Link2,
  List,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Shuffle,
  Snowflake,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BulkAddModal } from './components/BulkAddModal';
import { ConfirmModal } from './components/ConfirmModal';
import { DrawCeremonyModal } from './components/DrawCeremonyModal';
import { EnvelopeReveal } from './components/EnvelopeReveal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FairyLights } from './components/FairyLights';
import { PrintSlipsModal } from './components/PrintSlipsModal';
import { SnowfallCanvas } from './components/SnowfallCanvas';
import { StandaloneEnvelopePage } from './components/StandaloneEnvelopePage';
import { StandaloneWishlistPage } from './components/StandaloneWishlistPage';
import { ToastStack } from './components/Toast';
import { WishlistModal } from './components/WishlistModal';
import {
  BUDGET_PRESETS_MDL,
  GENERATED_ASSETS,
  LIMITS,
  formatDateRo,
  formatMdl,
  type Assignment,
  type GiftStatus,
  type Participant,
  type SecretSantaState,
  type ToastMessage,
  type WishlistItem,
} from './types';
import {
  buildParticipantsCsv,
  buildPrivateShareMessage,
  buildSecretEnvelopeUrl,
  clampBudget,
  computeSecretSantaDraw,
  decodeSecretEnvelope,
  decodeWishlistInvite,
  generateSafeId,
  sanitizeWishlistItems,
} from './utils/secretSanta';
import { playBellTick } from './utils/soundEffects';
import { createDefaultState, loadState, saveState } from './utils/storage';

type StepView = 'participants' | 'draw' | 'envelopes';
type ParticipantFilter = 'all' | 'with_wishlist' | 'surprise';

function MainApp() {
  // Check standalone zero-login share links (?secret-santa=...&plic=... or ?wishlist=...&cod=..., plus legacy ?plic= / ?wish=)
  const [standaloneRoute, setStandaloneRoute] = useState<{
    envelope: ReturnType<typeof decodeSecretEnvelope>;
    wishInvite: ReturnType<typeof decodeWishlistInvite>;
  }>(() => {
    const params = new URLSearchParams(window.location.search);
    const plic = params.get('plic');
    const wish = params.get('wish') ?? (params.has('wishlist') ? params.get('cod') : null);
    return {
      envelope: plic ? decodeSecretEnvelope(plic) : null,
      wishInvite: wish ? decodeWishlistInvite(wish) : null,
    };
  });

  const [state, setState] = useState<SecretSantaState>(() => loadState());
  const [step, setStep] = useState<StepView>(() =>
    loadState().status === 'drawn' ? 'envelopes' : 'participants',
  );

  // Inputs & UI state
  const [newName, setNewName] = useState('');
  const [newNote, setNewNote] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<ParticipantFilter>('all');
  const [envelopeSearch, setEnvelopeSearch] = useState('');
  const [envelopeLayout, setEnvelopeLayout] = useState<'grid' | 'list'>('grid');

  // Optional exclusions accordion (hidden by default to stay super simple!)
  const [showExclusions, setShowExclusions] = useState(false);
  const [exGiver, setExGiver] = useState('');
  const [exBlocked, setExBlocked] = useState('');
  const [exMutual, setExMutual] = useState(true);

  // Optional event details drawer/inline toggle
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Modals
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [wishlistParticipant, setWishlistParticipant] = useState<Participant | null>(null);
  const [pendingDrawAssignments, setPendingDrawAssignments] = useState<Assignment[] | null>(null);
  const [showCeremony, setShowCeremony] = useState(false);
  const [activeEnvelopeId, setActiveEnvelopeId] = useState<string | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Persist automatically in localStorage
  useEffect(() => {
    saveState(state);
  }, [state]);

  const notify = useCallback((text: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
    const id = generateSafeId('t', 6);
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const exitStandalone = () => {
    const url = new URL(window.location.origin + '/');
    window.history.replaceState({}, '', url.toString());
    setStandaloneRoute({ envelope: null, wishInvite: null });
  };

  // Close active envelope modal with Escape
  useEffect(() => {
    if (!activeEnvelopeId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveEnvelopeId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeEnvelopeId]);

  const participantsById = useMemo(
    () => new Map(state.participants.map((p) => [p.id, p])),
    [state.participants],
  );

  const remainingSlots = Math.max(0, LIMITS.MAX_PARTICIPANTS - state.participants.length);
  const progressPct = Math.min(100, Math.round((state.participants.length / LIMITS.MAX_PARTICIPANTS) * 100));

  const withWishlistCount = useMemo(
    () =>
      state.participants.filter(
        (p) => p.wishlistItems.length > 0 || p.wishlistNote.trim().length > 0,
      ).length,
    [state.participants],
  );

  const openedCount = useMemo(
    () => state.participants.filter((p) => p.hasOpened).length,
    [state.participants],
  );

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.participants.filter((p) => {
      const hasWish = p.wishlistItems.length > 0 || p.wishlistNote.trim().length > 0;
      if (filterMode === 'with_wishlist' && !hasWish) return false;
      if (filterMode === 'surprise' && hasWish) return false;
      if (q && !`${p.name} ${p.note}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [state.participants, searchQuery, filterMode]);

  const filteredAssignments = useMemo(() => {
    const q = envelopeSearch.trim().toLowerCase();
    const sorted = [...state.assignments].sort((a, b) =>
      a.giverName.localeCompare(b.giverName, 'ro'),
    );
    if (!q) return sorted;
    return sorted.filter((a) => a.giverName.toLowerCase().includes(q));
  }, [state.assignments, envelopeSearch]);

  const drawCheck = useMemo(() => {
    if (state.participants.length < LIMITS.MIN_PARTICIPANTS) {
      return {
        ok: false as const,
        reason: 'Adaugă cel puțin 2 persoane ca să putem amesteca bilețelele.',
      };
    }
    return computeSecretSantaDraw(state.participants, state.exclusions);
  }, [state.participants, state.exclusions]);

  const copyToClipboard = async (key: string, text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      notify(msg, 'success');
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    } catch {
      notify('Nu am putut copia automat.', 'error');
    }
  };

  // Standalone friend routes (ZERO login)
  if (standaloneRoute.envelope) {
    return (
      <StandaloneEnvelopePage payload={standaloneRoute.envelope} onStartOwn={exitStandalone} />
    );
  }
  if (standaloneRoute.wishInvite) {
    return (
      <StandaloneWishlistPage invite={standaloneRoute.wishInvite} onStartOwn={exitStandalone} />
    );
  }

  // Participant actions
  const handleAddSingle = (e: FormEvent) => {
    e.preventDefault();
    const clean = newName.trim().slice(0, LIMITS.PARTICIPANT_NAME_MAX);
    if (!clean) return;
    if (remainingSlots <= 0) {
      notify(`Ai atins limita maximă de ${LIMITS.MAX_PARTICIPANTS} persoane.`, 'error');
      return;
    }
    if (state.participants.some((p) => p.name.trim().toLowerCase() === clean.toLowerCase())) {
      notify(`„${clean}” este deja în listă.`, 'error');
      return;
    }
    const person: Participant = {
      id: generateSafeId('p'),
      name: clean,
      note: newNote.trim().slice(0, LIMITS.PARTICIPANT_NOTE_MAX),
      pin: '',
      wishlistNote: '',
      wishlistItems: [],
      hasOpened: false,
    };
    setState((prev) => ({
      ...prev,
      participants: [...prev.participants, person],
    }));
    playBellTick(state.soundEnabled);
    setNewName('');
    setNewNote('');
  };

  const handleBulkImport = (entries: Array<{ name: string; note: string }>) => {
    const added: Participant[] = entries.slice(0, remainingSlots).map((entry) => ({
      id: generateSafeId('p'),
      name: entry.name,
      note: entry.note,
      pin: '',
      wishlistNote: '',
      wishlistItems: [],
      hasOpened: false,
    }));
    if (added.length === 0) return;
    setState((prev) => ({
      ...prev,
      participants: [...prev.participants, ...added],
    }));
    playBellTick(state.soundEnabled);
    notify(
      `Au fost adăugate ${added.length} ${added.length === 1 ? 'persoană' : 'persoane'}.`,
      'success',
    );
  };

  const handleSaveWishlist = (updated: {
    id: string;
    name: string;
    note: string;
    pin: string;
    wishlistNote: string;
    wishlistItems: WishlistItem[];
  }) => {
    const cleanItems = sanitizeWishlistItems(updated.wishlistItems);
    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === updated.id
          ? {
              ...p,
              name: updated.name,
              note: updated.note.trim().slice(0, LIMITS.PARTICIPANT_NOTE_MAX),
              pin: updated.pin,
              wishlistNote: updated.wishlistNote.trim().slice(0, LIMITS.WISHLIST_NOTE_MAX),
              wishlistItems: cleanItems,
            }
          : p,
      ),
      assignments: prev.assignments.map((a) => ({
        ...a,
        giverName: a.giverId === updated.id ? updated.name : a.giverName,
        recipientName: a.recipientId === updated.id ? updated.name : a.recipientName,
      })),
    }));
    playBellTick(state.soundEnabled);
    notify(`Wishlist-ul pentru ${updated.name} a fost salvat.`, 'success');
  };

  const handleRemoveParticipant = (p: Participant) => {
    setState((prev) => ({
      ...prev,
      participants: prev.participants.filter((x) => x.id !== p.id),
      exclusions: prev.exclusions.filter((ex) => ex.giverId !== p.id && ex.blockedId !== p.id),
    }));
    notify(`„${p.name}” a fost scos din listă.`, 'neutral');
  };

  const handleAddExclusion = (e: FormEvent) => {
    e.preventDefault();
    if (!exGiver || !exBlocked || exGiver === exBlocked) return;
    const exists = state.exclusions.some(
      (ex) =>
        (ex.giverId === exGiver && ex.blockedId === exBlocked) ||
        (ex.mutual && ex.giverId === exBlocked && ex.blockedId === exGiver),
    );
    if (exists) {
      notify('Această regulă există deja.', 'error');
      return;
    }
    setState((prev) => ({
      ...prev,
      exclusions: [
        ...prev.exclusions,
        { id: generateSafeId('ex'), giverId: exGiver, blockedId: exBlocked, mutual: exMutual },
      ],
    }));
    setExGiver('');
    setExBlocked('');
    notify('Regula de excludere a fost adăugată.', 'success');
  };

  const handleStartDraw = () => {
    const result = computeSecretSantaDraw(state.participants, state.exclusions);
    if (!result.ok) {
      notify(result.reason, 'error');
      return;
    }
    const newAssignments: Assignment[] = result.pairings.map((pair) => ({
      giverId: pair.giver.id,
      giverName: pair.giver.name,
      recipientId: pair.recipient.id,
      recipientName: pair.recipient.name,
      giftStatus: 'pending',
      openedAt: null,
    }));
    setPendingDrawAssignments(newAssignments);
    setShowCeremony(true);
  };

  const handleFinishCeremony = useCallback(() => {
    setShowCeremony(false);
    setPendingDrawAssignments((draft) => {
      if (!draft) return null;
      setState((prev) => ({
        ...prev,
        status: 'drawn',
        assignments: draft,
        drawnAt: Date.now(),
        participants: prev.participants.map((p) => ({ ...p, hasOpened: false })),
      }));
      setStep('envelopes');
      return null;
    });
  }, []);

  const handleRequestRedraw = () => {
    setConfirmState({
      title: 'Amesteci bilețelele din nou?',
      description:
        'Perechile actuale vor fi anulate și te vei întoarce la listă pentru a putea adăuga persoane noi sau a porni o nouă extragere.',
      confirmLabel: 'Da, redeschide lista',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          status: 'open',
          assignments: [],
          drawnAt: null,
          participants: prev.participants.map((p) => ({ ...p, hasOpened: false })),
        }));
        setActiveEnvelopeId(null);
        setStep('participants');
        setConfirmState(null);
        notify('Lista a fost redeschisă. Poți amesteca din nou când ești gata.', 'neutral');
      },
    });
  };

  const handleRequestResetAll = () => {
    setConfirmState({
      title: 'Începi un grup complet nou?',
      description:
        'Lista actuală de participanți, dorințele și plicurile din acest browser vor fi șterse.',
      confirmLabel: 'Șterge și începe de la zero',
      danger: true,
      onConfirm: () => {
        const fresh = createDefaultState();
        fresh.snowEnabled = state.snowEnabled;
        fresh.soundEnabled = state.soundEnabled;
        setState(fresh);
        setStep('participants');
        setActiveEnvelopeId(null);
        setConfirmState(null);
        notify('Grupul a fost resetat.', 'neutral');
      },
    });
  };

  const handleMarkOpened = (giverId: string) => {
    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === giverId ? { ...p, hasOpened: true } : p,
      ),
      assignments: prev.assignments.map((a) =>
        a.giverId === giverId ? { ...a, openedAt: a.openedAt ?? Date.now() } : a,
      ),
    }));
  };

  const handleChangeGiftStatus = (giverId: string, giftStatus: GiftStatus) => {
    setState((prev) => ({
      ...prev,
      assignments: prev.assignments.map((a) =>
        a.giverId === giverId ? { ...a, giftStatus } : a,
      ),
    }));
  };

  const handleCopySecretLink = (a: Assignment) => {
    const giver = participantsById.get(a.giverId);
    const recipient = participantsById.get(a.recipientId);
    if (!recipient) return;
    const url = buildSecretEnvelopeUrl({
      v: 1,
      eventTitle: state.title,
      eventDescription: state.description,
      budgetMdl: state.budgetMdl,
      exchangeDate: state.exchangeDate,
      location: state.location,
      giverName: a.giverName,
      recipientName: recipient.name,
      recipientNote: recipient.note,
      wishlistNote: recipient.wishlistNote,
      wishlistItems: recipient.wishlistItems,
      pin: giver?.pin || '',
    });
    void copyToClipboard(
      `link-${a.giverId}`,
      url,
      `Linkul secret pentru ${a.giverName} a fost copiat! Trimite-l pe WhatsApp fără să te uiți.`,
    );
  };

  const handleCopySecretMessage = (a: Assignment) => {
    const recipient = participantsById.get(a.recipientId);
    if (!recipient) return;
    const msg = buildPrivateShareMessage({
      eventTitle: state.title,
      giverName: a.giverName,
      recipient,
      budgetMdl: state.budgetMdl,
      exchangeDate: state.exchangeDate ? formatDateRo(state.exchangeDate) : '',
      location: state.location,
    });
    void copyToClipboard(
      `msg-${a.giverId}`,
      msg,
      `Mesajul secret pentru ${a.giverName} a fost copiat.`,
    );
  };

  const handleExportCsv = () => {
    const csv = buildParticipantsCsv(state.participants, state.budgetMdl);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'secret-santa-lista.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('Lista CSV a fost descărcată.', 'success');
  };

  const activeAssignment = activeEnvelopeId
    ? state.assignments.find((a) => a.giverId === activeEnvelopeId) ?? null
    : null;
  const activeGiver = activeAssignment ? participantsById.get(activeAssignment.giverId) : null;
  const activeRecipient = activeAssignment
    ? participantsById.get(activeAssignment.recipientId)
    : null;

  const isDrawn = state.status === 'drawn';

  return (
    <div className="min-h-screen bg-[#F6F4EF] text-[#1A1F1C] flex flex-col relative">
      <SnowfallCanvas enabled={state.snowEnabled} density="subtle" />

      {/* Strict 3-zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-30 bg-[#0D261B]/95 backdrop-blur-md border-b border-white/10 text-[#FAF6EE]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-15 flex md:grid md:grid-cols-[1fr_auto_1fr] items-center justify-between gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => setStep('participants')}
            className="font-display text-xl font-semibold tracking-tight text-[#F5DFB0] whitespace-nowrap shrink-0 md:justify-self-start"
          >
            Secret Santa
          </button>

          <nav
            aria-label="Pași Secret Santa"
            className="flex items-center justify-center gap-4 sm:gap-7 text-xs sm:text-sm font-medium overflow-x-auto md:justify-self-center"
          >
            <button
              type="button"
              onClick={() => setStep('participants')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                step === 'participants'
                  ? 'text-white underline underline-offset-8 decoration-[#EAB308] decoration-2'
                  : 'text-[#C6D4CC] hover:text-white'
              }`}
            >
              1. Participanți
            </button>
            <button
              type="button"
              onClick={() => setStep('draw')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                step === 'draw'
                  ? 'text-white underline underline-offset-8 decoration-[#EAB308] decoration-2'
                  : 'text-[#C6D4CC] hover:text-white'
              }`}
            >
              2. Extragere
            </button>
            <button
              type="button"
              disabled={!isDrawn}
              onClick={() => setStep('envelopes')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                step === 'envelopes'
                  ? 'text-white underline underline-offset-8 decoration-[#EAB308] decoration-2'
                  : 'text-[#C6D4CC] hover:text-white'
              }`}
            >
              3. Plicuri
            </button>
          </nav>

          <div className="hidden md:flex items-center justify-self-end shrink-0">
            {isDrawn && (
              <button
                type="button"
                onClick={handleRequestRedraw}
                className="px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[#FAF6EE] border border-white/25 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Re-extragere
              </button>
            )}
          </div>
          {isDrawn && (
            <button
              type="button"
              onClick={handleRequestRedraw}
              className="md:hidden px-3 py-1.5 text-xs font-medium text-[#FAF6EE] border border-white/25 hover:bg-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Re-extragere
            </button>
          )}
        </div>
      </header>

      {/* Nostalgic Childhood Christmas Hero Banner */}
      <section className="no-print relative bg-[#0F2A1F] text-[#FAF6EE] overflow-hidden">
        {!heroImgFailed && (
          <img
            src={GENERATED_ASSETS.heroWindow}
            alt="Fereastră de lemn înghețată în seara de Crăciun, cu crenguțe de brad, luminițe calde, mandarine, lumânare și mănuși roșii tricotate"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}
        {/* Measured warm pine twilight scrim for high WCAG AA contrast */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0B1E16]/92 via-[#0F2A1F]/76 to-[#0F2A1F]/35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D231A]/85 via-transparent to-[#0B1E16]/50"
        />

        {/* Twinkling childhood fairy lights draped across top edge */}
        <div className="relative z-10">
          <FairyLights />
        </div>

        <div className="relative z-10 max-w-[1160px] mx-auto px-4 sm:px-6 pt-3 pb-14 sm:pt-6 sm:pb-16">
          <div className="max-w-xl">
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="text-xs sm:text-sm text-[#F2DCAA]"
            >
              Fără logare <span aria-hidden="true">·</span> Până la{' '}
              <span className="font-mono tabular-nums">{LIMITS.MAX_PARTICIPANTS}</span> persoane{' '}
              <span aria-hidden="true">·</span> Buget maxim{' '}
              <span className="font-mono tabular-nums">{formatMdl(state.budgetMdl)}</span>
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.06 }}
              className="font-display font-semibold tracking-tight text-white text-balance leading-[1.08] mt-3"
              style={{ fontSize: 'clamp(2rem, 3.8vw, 3.25rem)' }}
            >
              Secret Santa, ca în serile de Crăciun din copilărie.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.12 }}
              className="mt-3.5 text-sm sm:text-base text-[#E2EAE5] leading-relaxed"
            >
              Acel fior de când trăgeam bilețele împăturite din căciulă lângă brad, cu miros de
              mandarine și cetină. Adaugi numele, fiecare își trece dorințele dacă vrea, și rupi
              sigiliul.
            </motion.p>

            {/* Quiet atmosphere toggles inside hero */}
            <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-[#E2EAE5]">
              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({ ...prev, snowEnabled: !prev.snowEnabled }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 transition-colors whitespace-nowrap"
              >
                <Snowflake className="w-3.5 h-3.5 text-[#F5DFB0]" />
                <span>{state.snowEnabled ? 'Ninsoare: pornită' : 'Ninsoare: oprită'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !state.soundEnabled;
                  setState((prev) => ({ ...prev, soundEnabled: next }));
                  if (next) playBellTick(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 transition-colors whitespace-nowrap"
              >
                {state.soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#F5DFB0]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-[#C6D4CC]" />
                )}
                <span>{state.soundEnabled ? 'Clopoței: porniți' : 'Clopoței: opriți'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <main className="no-print flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 -mt-6 pb-20 relative z-10 space-y-6">
        {/* Inline Editable Event & Budget Bar (zero hidden menus!) */}
        <section
          aria-label="Setări rapide eveniment"
          className="bg-white border border-[#E0D9CC] rounded-2xl shadow-sm p-5 sm:p-6"
        >
          <div className="grid md:grid-cols-12 gap-5 items-end">
            <div className="md:col-span-4">
              <label htmlFor="ev-name" className="block text-xs font-medium text-[#565E59] mb-1.5">
                Numele grupului
              </label>
              <input
                id="ev-name"
                type="text"
                maxLength={LIMITS.EVENT_TITLE_MAX}
                value={state.title}
                onChange={(e) => setState((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Ex: Secret Santa Familie / Birou"
                className="w-full h-10 px-3 text-sm font-medium bg-[#FBF9F5] border border-[#E0D9CC] rounded-lg focus:bg-white focus:border-[#153B2B] focus:outline-none"
              />
            </div>

            <div className="md:col-span-5">
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="ev-budget-range" className="text-xs font-medium text-[#565E59]">
                  Buget cadou (maxim {LIMITS.MAX_BUDGET_MDL} MDL)
                </label>
                <span className="font-mono tabular-nums text-xs font-semibold text-[#153B2B]">
                  {formatMdl(state.budgetMdl)}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-0.5 p-0.5 bg-[#F4F0E8] border border-[#E0D9CC] rounded-lg">
                  {BUDGET_PRESETS_MDL.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setState((prev) => ({ ...prev, budgetMdl: preset }))}
                      className={`px-2 py-1.5 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap ${
                        state.budgetMdl === preset
                          ? 'bg-white text-[#1A1F1C] font-semibold shadow-xs border border-[#DFD5C3]'
                          : 'text-[#565E59] hover:text-[#1A1F1C]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  id="ev-budget-range"
                  type="number"
                  min={LIMITS.MIN_BUDGET_MDL}
                  max={LIMITS.MAX_BUDGET_MDL}
                  value={state.budgetMdl}
                  onChange={(e) => {
                    if (e.target.value === '') return;
                    setState((prev) => ({
                      ...prev,
                      budgetMdl: clampBudget(Number(e.target.value)),
                    }));
                  }}
                  aria-label="Sumă exactă MDL"
                  className="w-20 h-9 px-2 text-xs font-mono tabular-nums text-right bg-[#FBF9F5] border border-[#E0D9CC] rounded-lg focus:bg-white focus:border-[#153B2B] focus:outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-3">
              <div className="text-left md:text-right">
                <p className="text-xs text-[#565E59]">Participanți</p>
                <p className="font-mono tabular-nums text-base font-semibold text-[#1A1F1C]">
                  {state.participants.length} / {LIMITS.MAX_PARTICIPANTS}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMoreDetails((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#565E59] hover:text-[#1A1F1C] border border-[#E0D9CC] hover:bg-[#F6F4EF] rounded-lg whitespace-nowrap"
              >
                <span>Detalii</span>
                {showMoreDetails ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Slim capacity progress bar */}
          <div className="mt-4 h-1.5 w-full bg-[#ECE8DF] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#153B2B] transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>

          {/* Collapsible optional date / location / message */}
          <AnimatePresence initial={false}>
            {showMoreDetails && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="mt-5 pt-5 border-t border-[#E7DFD0] grid sm:grid-cols-12 gap-4"
              >
                <div className="sm:col-span-3">
                  <label htmlFor="ev-date" className="block text-xs font-medium text-[#565E59] mb-1">
                    Data schimbului
                  </label>
                  <input
                    id="ev-date"
                    type="date"
                    value={state.exchangeDate}
                    onChange={(e) =>
                      setState((prev) => ({ ...prev, exchangeDate: e.target.value }))
                    }
                    className="w-full h-9 px-3 text-xs bg-[#FBF9F5] border border-[#E0D9CC] rounded-lg focus:bg-white focus:border-[#153B2B] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label htmlFor="ev-loc" className="block text-xs font-medium text-[#565E59] mb-1">
                    Locația (opțional)
                  </label>
                  <input
                    id="ev-loc"
                    type="text"
                    maxLength={LIMITS.EVENT_LOCATION_MAX}
                    value={state.location}
                    onChange={(e) => setState((prev) => ({ ...prev, location: e.target.value }))}
                    placeholder="Ex: Lângă brad, birou et. 2"
                    className="w-full h-9 px-3 text-xs bg-[#FBF9F5] border border-[#E0D9CC] rounded-lg focus:bg-white focus:border-[#153B2B] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label htmlFor="ev-msg" className="block text-xs font-medium text-[#565E59] mb-1">
                    Mesaj pe bilet (opțional)
                  </label>
                  <input
                    id="ev-msg"
                    type="text"
                    maxLength={LIMITS.EVENT_DESCRIPTION_MAX}
                    value={state.description}
                    onChange={(e) => setState((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="Ex: Aduceți cadourile împachetate!"
                    className="w-full h-9 px-3 text-xs bg-[#FBF9F5] border border-[#E0D9CC] rounded-lg focus:bg-white focus:border-[#153B2B] focus:outline-none"
                  />
                </div>
                {state.participants.length > 0 && (
                  <div className="sm:col-span-12 flex justify-end">
                    <button
                      type="button"
                      onClick={handleRequestResetAll}
                      className="text-xs text-[#A31621] hover:underline underline-offset-4"
                    >
                      Șterge tot și începe un grup nou
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* ================================================================= */}
        {/* STEP 1: PARTICIPANȚI & WISHLIST OPȚIONAL                          */}
        {/* ================================================================= */}
        {step === 'participants' && (
          <motion.section
            key="step-participants"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-5"
          >
            {isDrawn && (
              <div className="bg-[#FFFDF8] border border-[#DFD5C3] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-[#1A1F1C]">
                  Extragerea a fost făcută! Poți încă actualiza listele de dorințe, sau mergi direct
                  la plicurile secrete.
                </p>
                <button
                  type="button"
                  onClick={() => setStep('envelopes')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg whitespace-nowrap"
                >
                  Vezi plicurile ({openedCount}/{state.participants.length})
                </button>
              </div>
            )}

            {/* Quick Add Form */}
            {!isDrawn && (
              <form
                onSubmit={handleAddSingle}
                className="bg-white border border-[#E0D9CC] rounded-2xl p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[#1A1F1C]">
                      Cine participă la Secret Santa?
                    </h2>
                    <p className="text-xs text-[#565E59] mt-0.5">
                      Mai poți adăuga{' '}
                      <span className="font-mono tabular-nums font-medium text-[#153B2B]">
                        {remainingSlots}
                      </span>{' '}
                      persoane <span aria-hidden="true">·</span> Datele se salvează automat în
                      browser
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      disabled={remainingSlots === 0}
                      onClick={() => setShowBulkModal(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#153B2B] hover:underline underline-offset-4 disabled:opacity-40 whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Lipește o listă de nume</span>
                    </button>
                  </div>
                </div>

                <div className="grid sm:grid-cols-12 gap-3">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={LIMITS.PARTICIPANT_NAME_MAX}
                    disabled={remainingSlots === 0}
                    placeholder="Numele participantului *"
                    aria-label="Numele participantului"
                    className="sm:col-span-5 h-11 px-3.5 text-sm bg-[#FBF9F5] border border-[#E0D9CC] rounded-lg focus:bg-white focus:border-[#153B2B] focus:outline-none disabled:opacity-50"
                  />
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    maxLength={LIMITS.PARTICIPANT_NOTE_MAX}
                    disabled={remainingSlots === 0}
                    placeholder="Echipă / indiciu (opțional)"
                    aria-label="Echipă sau indiciu"
                    className="sm:col-span-4 h-11 px-3.5 text-sm bg-[#FBF9F5] border border-[#E0D9CC] rounded-lg focus:bg-white focus:border-[#153B2B] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={remainingSlots === 0 || !newName.trim()}
                    className="sm:col-span-3 h-11 px-4 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg transition-colors whitespace-nowrap disabled:opacity-45"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adaugă în listă</span>
                  </button>
                </div>
              </form>
            )}

            {/* Search & Filter Row */}
            {state.participants.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-full sm:w-60">
                    <Search className="w-4 h-4 text-[#7D7568] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Caută după nume…"
                      className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-[#ECE8DF] rounded-lg">
                    {(
                      [
                        ['all', `Toți (${state.participants.length})`],
                        ['with_wishlist', `Cu wishlist (${withWishlistCount})`],
                        ['surprise', `Surpriză (${state.participants.length - withWishlistCount})`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setFilterMode(key)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          filterMode === key
                            ? 'bg-white text-[#1A1F1C] shadow-xs'
                            : 'text-[#565E59] hover:text-[#1A1F1C]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium text-[#1A1F1C] bg-white border border-[#E0D9CC] hover:bg-[#ECE8DF] rounded-lg whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            )}

            {/* Participants List / Empty State */}
            <div className="bg-white border border-[#E0D9CC] rounded-2xl overflow-hidden">
              {state.participants.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  {/* Minimalist gentle swaying hand-drawn ornament SVG */}
                  <svg
                    viewBox="0 0 64 76"
                    className="animate-sway w-14 h-16 mx-auto text-[#A31621] mb-4"
                    fill="none"
                  >
                    <line x1="32" y1="0" x2="32" y2="16" stroke="#C8973E" strokeWidth="1.8" />
                    <rect x="26" y="15" width="12" height="6" rx="1.5" fill="#C8973E" />
                    <circle cx="32" cy="46" r="24" stroke="currentColor" strokeWidth="1.8" fill="#FAF4E8" />
                    <path
                      d="M32 31L24 43H28L22 52H30V58H34V52H42L36 43H40L32 31Z"
                      stroke="#153B2B"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <h3 className="font-display text-2xl font-semibold text-[#1A1F1C]">
                    Căciula lui Moș Crăciun este încă goală
                  </h3>
                  <p className="text-sm text-[#565E59] mt-2 max-w-md mx-auto leading-relaxed">
                    Scrie primul nume mai sus sau lipește o listă de până la 50 de persoane ca să
                    începeți jocul.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowBulkModal(true)}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg whitespace-nowrap"
                    >
                      Lipește o listă de nume
                    </button>
                  </div>
                </div>
              ) : filteredParticipants.length === 0 ? (
                <p className="px-6 py-12 text-center text-sm text-[#565E59]">
                  Niciun nume nu se potrivește căutării.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E0D9CC] bg-[#FBF9F5] text-xs font-medium text-[#565E59]">
                        <th className="py-3 pl-5 pr-2 w-11">#</th>
                        <th className="py-3 px-3">Participant</th>
                        <th className="py-3 px-3">Wishlist (opțional)</th>
                        <th className="py-3 pl-3 pr-5 text-right">Acțiuni</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EBE4D7] text-sm">
                      {filteredParticipants.map((p, idx) => {
                        const hasWish = p.wishlistItems.length > 0 || p.wishlistNote.trim().length > 0;
                        return (
                          <tr
                            key={p.id}
                            className="hover:bg-[#FAF7F1] transition-colors"
                          >
                            <td className="py-3 pl-5 pr-2 font-mono tabular-nums text-xs text-[#8B7D67]">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-3">
                              <p className="font-medium text-[#1A1F1C]">
                                {p.name}
                                {p.pin && (
                                  <Lock
                                    aria-label="Protejat cu PIN"
                                    className="inline w-3 h-3 text-[#8B7D67] ml-1.5 -mt-0.5"
                                  />
                                )}
                              </p>
                              {p.note && <p className="text-xs text-[#565E59]">{p.note}</p>}
                            </td>
                            <td className="py-3 px-3">
                              {hasWish ? (
                                <span className="text-xs font-medium text-[#153B2B]">
                                  {p.wishlistItems.length > 0
                                    ? `${p.wishlistItems.length} ${p.wishlistItems.length === 1 ? 'idee' : 'idei'}`
                                    : 'Preferințe scrise'}
                                  {p.wishlistItems[0] ? (
                                    <span className="font-normal text-[#6B6253] hidden md:inline">
                                      {' '}
                                      · {p.wishlistItems[0].title}
                                    </span>
                                  ) : null}
                                </span>
                              ) : (
                                <span className="text-xs text-[#8B7D67]">Surpriză (opțional)</span>
                              )}
                            </td>
                            <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => setWishlistParticipant(p)}
                                  className="text-xs font-medium text-[#153B2B] hover:text-[#A31621] hover:underline underline-offset-4"
                                >
                                  {hasWish ? 'Editează wishlist' : '+ Adaugă wishlist'}
                                </button>
                                {!isDrawn && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveParticipant(p)}
                                    aria-label={`Elimină pe ${p.name}`}
                                    className="p-1 text-[#8B7D67] hover:text-[#A31621] rounded transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Centered Primary Draw Action */}
            {!isDrawn && (
              <div className="pt-4 pb-2 flex flex-col items-center justify-center text-center gap-2.5">
                <button
                  type="button"
                  disabled={!drawCheck.ok}
                  onClick={handleStartDraw}
                  className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 text-sm sm:text-base font-semibold text-white bg-[#A31621] hover:bg-[#86111B] rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] whitespace-nowrap disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed"
                >
                  <Shuffle className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>Extrage acum</span>
                </button>
                {!drawCheck.ok && state.participants.length >= LIMITS.MIN_PARTICIPANTS ? (
                  <p className="text-xs font-medium text-[#A31621]">{drawCheck.reason}</p>
                ) : state.participants.length >= LIMITS.MIN_PARTICIPANTS ? (
                  <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#565E59]">
                    <span>
                      {state.participants.length} persoane · {withWishlistCount} cu wishlist
                    </span>
                    {state.participants.length >= 3 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setShowExclusions(true);
                            setStep('draw');
                          }}
                          className="font-medium text-[#153B2B] hover:underline underline-offset-4"
                        >
                          Setează excluderi (opțional)
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#565E59]">
                    Adaugă cel puțin {LIMITS.MIN_PARTICIPANTS} persoane pentru a începe extragerea.
                  </p>
                )}
              </div>
            )}
          </motion.section>
        )}

        {/* ================================================================= */}
        {/* STEP 2: EXTRAGERE ALEATORIE                                       */}
        {/* ================================================================= */}
        {step === 'draw' && (
          <motion.section
            key="step-draw"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-5 max-w-3xl mx-auto"
          >
            <div className="bg-white border border-[#E0D9CC] rounded-2xl p-8 sm:p-10 text-center">
              <div className="w-16 h-16 mx-auto rounded-full bg-[#FAF4E8] border border-[#E0D9CC] flex items-center justify-center mb-5">
                <Gift className="w-7 h-7 text-[#A31621]" />
              </div>

              <h2 className="font-display text-3xl font-semibold text-[#1A1F1C] text-balance">
                {isDrawn
                  ? 'Bilețelele au fost deja amestecate'
                  : 'Gata să amestecăm bilețelele?'}
              </h2>
              <p className="text-sm text-[#565E59] mt-2.5 max-w-md mx-auto leading-relaxed">
                <span className="font-mono tabular-nums font-medium text-[#1A1F1C]">
                  {state.participants.length}
                </span>{' '}
                participanți <span aria-hidden="true">·</span>{' '}
                <span className="font-mono tabular-nums font-medium text-[#1A1F1C]">
                  {withWishlistCount}
                </span>{' '}
                cu wishlist <span aria-hidden="true">·</span> buget maxim{' '}
                <span className="font-mono tabular-nums font-medium text-[#153B2B]">
                  {formatMdl(state.budgetMdl)}
                </span>
                {state.exclusions.length > 0 ? ` · ${state.exclusions.length} excluderi` : ''}.
                Nimeni nu se va extrage pe sine.
              </p>

              {!drawCheck.ok && !isDrawn && (
                <p className="mt-4 text-xs font-medium text-[#A31621]">{drawCheck.reason}</p>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {!isDrawn ? (
                  <button
                    type="button"
                    disabled={!drawCheck.ok}
                    onClick={handleStartDraw}
                    className="inline-flex items-center justify-center gap-2.5 px-8 py-3.5 text-sm sm:text-base font-semibold text-white bg-[#A31621] hover:bg-[#86111B] rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] whitespace-nowrap disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed"
                  >
                    <Shuffle className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span>Amestecă bilețelele în căciulă</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setStep('envelopes')}
                      className="px-6 py-3 text-sm font-semibold text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-xl whitespace-nowrap"
                    >
                      Deschide plicurile secrete
                    </button>
                    <button
                      type="button"
                      onClick={handleRequestRedraw}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#1A1F1C] border border-[#E0D9CC] hover:bg-[#F6F4EF] rounded-xl whitespace-nowrap"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Anulează și amestecă din nou</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Collapsible Optional Exclusions (keeps UI calm and super simple!) */}
            {!isDrawn && state.participants.length >= 3 && (
              <div className="bg-white border border-[#E0D9CC] rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowExclusions((v) => !v)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7F1] transition-colors"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#1A1F1C]">
                      Reguli de excludere (opțional)
                      {state.exclusions.length > 0 && (
                        <span className="font-mono tabular-nums text-xs font-normal text-[#153B2B] ml-2">
                          ({state.exclusions.length})
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#565E59] mt-0.5">
                      Evită ca anumite persoane (cupluri, frați) să se extragă între ele.
                    </p>
                  </div>
                  {showExclusions ? (
                    <ChevronUp className="w-4 h-4 text-[#565E59] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#565E59] shrink-0" />
                  )}
                </button>

                {showExclusions && (
                  <div className="px-6 pb-6 pt-2 border-t border-[#EBE4D7] space-y-4">
                    <form onSubmit={handleAddExclusion} className="grid sm:grid-cols-12 gap-3 items-end">
                      <div className="sm:col-span-4">
                        <label htmlFor="ex-a" className="block text-xs text-[#565E59] mb-1">
                          Persoana A
                        </label>
                        <select
                          id="ex-a"
                          value={exGiver}
                          onChange={(e) => setExGiver(e.target.value)}
                          className="w-full h-10 px-3 text-sm bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                        >
                          <option value="">Alege…</option>
                          {state.participants.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-4">
                        <label htmlFor="ex-b" className="block text-xs text-[#565E59] mb-1">
                          Nu extrage pe
                        </label>
                        <select
                          id="ex-b"
                          value={exBlocked}
                          onChange={(e) => setExBlocked(e.target.value)}
                          className="w-full h-10 px-3 text-sm bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                        >
                          <option value="">Alege…</option>
                          {state.participants
                            .filter((p) => p.id !== exGiver)
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2 flex items-center h-10">
                        <label className="inline-flex items-center gap-2 text-xs text-[#1A1F1C] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={exMutual}
                            onChange={(e) => setExMutual(e.target.checked)}
                            className="w-4 h-4 accent-[#153B2B]"
                          />
                          <span>Reciproc</span>
                        </label>
                      </div>
                      <div className="sm:col-span-2">
                        <button
                          type="submit"
                          disabled={!exGiver || !exBlocked || exGiver === exBlocked}
                          className="w-full h-10 text-xs font-semibold text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg disabled:opacity-45"
                        >
                          Adaugă
                        </button>
                      </div>
                    </form>

                    {state.exclusions.length > 0 && (
                      <ul className="divide-y divide-[#EBE4D7] border-t border-[#EBE4D7]">
                        {state.exclusions.map((ex) => (
                          <li
                            key={ex.id}
                            className="py-2.5 flex items-center justify-between gap-4 text-sm"
                          >
                            <span>
                              <strong>{participantsById.get(ex.giverId)?.name ?? '—'}</strong>
                              <span className="mx-2 text-[#6B6253]">{ex.mutual ? '↔' : '→'}</span>
                              <strong>{participantsById.get(ex.blockedId)?.name ?? '—'}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setState((prev) => ({
                                  ...prev,
                                  exclusions: prev.exclusions.filter((x) => x.id !== ex.id),
                                }))
                              }
                              className="text-xs text-[#565E59] hover:text-[#A31621]"
                            >
                              Elimină
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.section>
        )}

        {/* ================================================================= */}
        {/* STEP 3: PLICURILE SECRETE                                         */}
        {/* ================================================================= */}
        {step === 'envelopes' && isDrawn && (
          <motion.section
            key="step-envelopes"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-5"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1A1F1C]">
                  Plicurile secrete
                </h2>
                <p className="text-xs sm:text-sm text-[#565E59] mt-1">
                  Deschise pe acest ecran:{' '}
                  <span className="font-mono tabular-nums font-medium text-[#153B2B]">
                    {openedCount}/{state.assignments.length}
                  </span>{' '}
                  <span aria-hidden="true">·</span> Sau copiază linkul secret pe WhatsApp fără să
                  vezi rezultatul.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative w-full sm:w-52">
                  <Search className="w-4 h-4 text-[#7D7568] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={envelopeSearch}
                    onChange={(e) => setEnvelopeSearch(e.target.value)}
                    placeholder="Caută plicul…"
                    className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#E0D9CC] rounded-lg focus:border-[#153B2B] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-0.5 p-0.5 bg-[#ECE8DF] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setEnvelopeLayout('grid')}
                    aria-label="Vedere plicuri"
                    className={`p-1.5 rounded-md ${
                      envelopeLayout === 'grid'
                        ? 'bg-white text-[#1A1F1C] shadow-xs'
                        : 'text-[#565E59]'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnvelopeLayout('list')}
                    aria-label="Vedere listă"
                    className={`p-1.5 rounded-md ${
                      envelopeLayout === 'list'
                        ? 'bg-white text-[#1A1F1C] shadow-xs'
                        : 'text-[#565E59]'
                    }`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPrintModal(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-white bg-[#153B2B] hover:bg-[#0D261B] rounded-lg whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Printează biletele</span>
                </button>
              </div>
            </div>

            {envelopeLayout === 'grid' ? (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredAssignments.map((a, idx) => {
                  const giver = participantsById.get(a.giverId);
                  const opened = Boolean(giver?.hasOpened);
                  const linkCopied = copiedKey === `link-${a.giverId}`;
                  const msgCopied = copiedKey === `msg-${a.giverId}`;

                  return (
                    <motion.article
                      key={a.giverId}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.28, delay: Math.min(idx * 0.03, 0.35) }}
                      className="group bg-[#FFFDF9] border border-[#E0D9CC] rounded-2xl overflow-hidden shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col"
                    >
                      {/* Decorative vintage envelope top flap */}
                      <button
                        type="button"
                        onClick={() => setActiveEnvelopeId(a.giverId)}
                        className="relative h-28 w-full bg-[#F3ECE0] border-b border-[#E4DAC7] overflow-hidden text-left"
                      >
                        <svg
                          viewBox="0 0 320 112"
                          className="w-full h-full"
                          preserveAspectRatio="none"
                        >
                          <polygon
                            points="0,0 320,0 160,72"
                            fill={opened ? '#EBE3D3' : '#FAF5EB'}
                            stroke="#D8CBB3"
                            strokeWidth="1.2"
                          />
                        </svg>
                        {/* Crimson or antique-gold wax seal */}
                        <span
                          className={`absolute left-1/2 top-[68px] -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center shadow-md border transition-transform duration-200 group-hover:scale-110 ${
                            opened
                              ? 'bg-[#C8973E] border-[#A67B2E] text-white'
                              : 'bg-[#A31621] border-[#7B0F18] text-[#F5DFB0]'
                          }`}
                        >
                          {opened ? (
                            <Check className="w-5 h-5" />
                          ) : giver?.pin ? (
                            <Lock className="w-4 h-4" />
                          ) : (
                            <svg viewBox="0 0 32 32" className="w-5 h-5" fill="none">
                              <path
                                d="M16 5L9 15H13L7 23H14V28H18V23H25L19 15H23L16 5Z"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                        </span>
                      </button>

                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <div className="text-center">
                          <p className="text-xs text-[#6B6253]">
                            {opened ? 'Deschis' : 'Sigilat'}
                            {giver?.note ? ` · ${giver.note}` : ''}
                          </p>
                          <h3 className="font-display text-xl font-semibold text-[#1A1F1C] mt-1 truncate">
                            {a.giverName}
                          </h3>
                        </div>

                        <div className="mt-5 space-y-2">
                          <button
                            type="button"
                            onClick={() => setActiveEnvelopeId(a.giverId)}
                            className="w-full py-2 px-3 text-xs font-semibold text-white bg-[#A31621] hover:bg-[#86111B] rounded-lg transition-colors whitespace-nowrap"
                          >
                            {opened ? 'Vezi din nou plicul' : 'Deschide plicul aici'}
                          </button>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopySecretLink(a)}
                              className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium text-[#153B2B] bg-[#F6F4EF] hover:bg-[#ECE8DF] border border-[#E0D9CC] rounded-lg transition-colors whitespace-nowrap"
                            >
                              {linkCopied ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Link2 className="w-3 h-3" />
                              )}
                              <span>{linkCopied ? 'Copiat' : 'Link secret'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopySecretMessage(a)}
                              className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium text-[#565E59] hover:text-[#1A1F1C] bg-white hover:bg-[#F6F4EF] border border-[#E0D9CC] rounded-lg transition-colors whitespace-nowrap"
                            >
                              {msgCopied ? (
                                <Check className="w-3 h-3 text-[#153B2B]" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>{msgCopied ? 'Copiat' : 'Mesaj'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-[#E0D9CC] rounded-2xl divide-y divide-[#EBE4D7] overflow-hidden">
                {filteredAssignments.map((a) => {
                  const giver = participantsById.get(a.giverId);
                  const opened = Boolean(giver?.hasOpened);
                  const linkCopied = copiedKey === `link-${a.giverId}`;
                  const msgCopied = copiedKey === `msg-${a.giverId}`;
                  return (
                    <div
                      key={a.giverId}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm hover:bg-[#FAF7F1]"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#1A1F1C] truncate">
                          {a.giverName}
                          {giver?.pin && (
                            <Lock className="inline w-3 h-3 text-[#8B7D67] ml-1.5 -mt-0.5" />
                          )}
                        </p>
                        <p className="text-xs text-[#6B6253]">
                          <span className={opened ? 'text-[#153B2B] font-medium' : ''}>
                            {opened ? 'Deschis' : 'Sigilat'}
                          </span>
                          {giver?.note ? ` · ${giver.note}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopySecretLink(a)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#153B2B] border border-[#E0D9CC] hover:bg-[#F6F4EF] rounded-lg whitespace-nowrap"
                        >
                          {linkCopied ? <Check className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
                          <span>{linkCopied ? 'Link copiat' : 'Link secret'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopySecretMessage(a)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#565E59] border border-[#E0D9CC] hover:bg-[#F6F4EF] rounded-lg whitespace-nowrap"
                        >
                          {msgCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{msgCopied ? 'Copiat' : 'Mesaj'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveEnvelopeId(a.giverId)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-[#A31621] hover:bg-[#86111B] rounded-lg whitespace-nowrap"
                        >
                          Deschide
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.section>
        )}
      </main>

      <footer className="no-print border-t border-[#E0D9CC] bg-[#EFECE4] py-6">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#565E59]">
          <span className="font-display text-sm font-medium text-[#153B2B]">Secret Santa</span>
          <span>
            Fără cont, salvat local în browser <span aria-hidden="true">·</span> Până la 50 de
            persoane <span aria-hidden="true">·</span> Buget maxim 300 MDL
          </span>
        </div>
      </footer>

      {/* Active Envelope Modal */}
      {activeAssignment && activeGiver && (
        <div
          className="no-print fixed inset-0 z-50 bg-[#0D261B]/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Plic secret pentru ${activeAssignment.giverName}`}
        >
          <div className="relative w-full max-w-2xl my-auto">
            <button
              type="button"
              onClick={() => setActiveEnvelopeId(null)}
              aria-label="Închide plicul"
              className="absolute -top-11 right-0 inline-flex items-center gap-1 text-xs font-medium text-[#E6ECE8] hover:text-white px-2.5 py-1.5 rounded-lg bg-white/10"
            >
              <X className="w-4 h-4" />
              <span>Închide</span>
            </button>

            <EnvelopeReveal
              eventTitle={state.title}
              eventDescription={state.description}
              budgetMdl={state.budgetMdl}
              exchangeDate={state.exchangeDate}
              location={state.location}
              giverName={activeGiver.name}
              recipientName={activeRecipient?.name ?? activeAssignment.recipientName}
              recipientNote={activeRecipient?.note ?? ''}
              wishlistItems={activeRecipient?.wishlistItems ?? []}
              wishlistNote={activeRecipient?.wishlistNote ?? ''}
              requiredPin={activeGiver.pin}
              alreadyOpened={activeGiver.hasOpened}
              giftStatus={activeAssignment.giftStatus}
              soundEnabled={state.soundEnabled}
              onOpened={() => handleMarkOpened(activeGiver.id)}
              onChangeGiftStatus={(st) => handleChangeGiftStatus(activeGiver.id, st)}
              onClose={() => setActiveEnvelopeId(null)}
            />
          </div>
        </div>
      )}

      {/* Animated Santa Hat Draw Ceremony */}
      <DrawCeremonyModal
        open={showCeremony}
        participantNames={
          pendingDrawAssignments
            ? pendingDrawAssignments.map((a) => a.giverName)
            : state.participants.map((p) => p.name)
        }
        soundEnabled={state.soundEnabled}
        onComplete={handleFinishCeremony}
      />

      {/* Wishlist Drawer */}
      <WishlistModal
        open={Boolean(wishlistParticipant)}
        participant={wishlistParticipant}
        eventTitle={state.title}
        budgetMdl={state.budgetMdl}
        exchangeDate={state.exchangeDate}
        location={state.location}
        onClose={() => setWishlistParticipant(null)}
        onSave={handleSaveWishlist}
      />

      {/* Bulk Paste Modal */}
      <BulkAddModal
        open={showBulkModal}
        existingNames={state.participants.map((p) => p.name)}
        remainingSlots={remainingSlots}
        onClose={() => setShowBulkModal(false)}
        onImport={handleBulkImport}
      />

      {/* Print Paper Slips Modal */}
      <PrintSlipsModal
        open={showPrintModal}
        eventTitle={state.title}
        budgetMdl={state.budgetMdl}
        exchangeDate={state.exchangeDate}
        location={state.location}
        assignments={state.assignments}
        participantsById={participantsById}
        onClose={() => setShowPrintModal(false)}
      />

      {/* Confirmation Dialog */}
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirmă'}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
