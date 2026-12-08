import { LIMITS, type SecretSantaState } from '../types';
import { clampBudget, sanitizePin, sanitizeWishlistItems } from './secretSanta';

const STORAGE_KEY = 'secret_santa_state_v1';
const LEGACY_TEST_STORAGE_KEY = 'mos_secret_holiday_state_v2';

export function createDefaultState(): SecretSantaState {
  return {
    title: 'Secret Santa 2026',
    description: 'Fiecare își poate adăuga opțional idei de cadouri. Ne vedem lângă brad cu zâmbete și mandarine!',
    budgetMdl: LIMITS.DEFAULT_BUDGET_MDL,
    exchangeDate: '2026-12-24',
    location: '',
    status: 'open',
    participants: [],
    exclusions: [],
    assignments: [],
    drawnAt: null,
    snowEnabled: true,
    soundEnabled: true,
  };
}

export function loadState(): SecretSantaState {
  try {
    if (window.localStorage.getItem(LEGACY_TEST_STORAGE_KEY) !== null) {
      window.localStorage.removeItem(LEGACY_TEST_STORAGE_KEY);
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<SecretSantaState>;
    const base = createDefaultState();

    const participants = Array.isArray(parsed.participants)
      ? parsed.participants.slice(0, LIMITS.MAX_PARTICIPANTS).map((p) => ({
          id: String(p.id || ''),
          name: String(p.name || '').slice(0, LIMITS.PARTICIPANT_NAME_MAX),
          note: String(p.note || '').slice(0, LIMITS.PARTICIPANT_NOTE_MAX),
          pin: sanitizePin(String(p.pin || '')),
          wishlistNote: String(p.wishlistNote || '').slice(0, LIMITS.WISHLIST_NOTE_MAX),
          wishlistItems: Array.isArray(p.wishlistItems) ? sanitizeWishlistItems(p.wishlistItems) : [],
          hasOpened: Boolean(p.hasOpened),
        })).filter((p) => p.id && p.name)
      : [];

    const validIds = new Set(participants.map((p) => p.id));

    const exclusions = Array.isArray(parsed.exclusions)
      ? parsed.exclusions.filter(
          (ex) =>
            ex &&
            validIds.has(ex.giverId) &&
            validIds.has(ex.blockedId) &&
            ex.giverId !== ex.blockedId,
        )
      : [];

    const assignments = Array.isArray(parsed.assignments)
      ? parsed.assignments.filter(
          (a) =>
            a &&
            validIds.has(a.giverId) &&
            validIds.has(a.recipientId) &&
            a.giverId !== a.recipientId,
        )
      : [];

    const status =
      parsed.status === 'drawn' && assignments.length === participants.length && participants.length >= 2
        ? 'drawn'
        : 'open';

    return {
      title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.slice(0, LIMITS.EVENT_TITLE_MAX) : base.title,
      description: typeof parsed.description === 'string' ? parsed.description.slice(0, LIMITS.EVENT_DESCRIPTION_MAX) : base.description,
      budgetMdl: clampBudget(typeof parsed.budgetMdl === 'number' ? parsed.budgetMdl : base.budgetMdl),
      exchangeDate: typeof parsed.exchangeDate === 'string' ? parsed.exchangeDate : base.exchangeDate,
      location: typeof parsed.location === 'string' ? parsed.location.slice(0, LIMITS.EVENT_LOCATION_MAX) : '',
      status,
      participants,
      exclusions,
      assignments: status === 'drawn' ? assignments : [],
      drawnAt: status === 'drawn' && typeof parsed.drawnAt === 'number' ? parsed.drawnAt : null,
      snowEnabled: typeof parsed.snowEnabled === 'boolean' ? parsed.snowEnabled : true,
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
    };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: SecretSantaState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues silently
  }
}
