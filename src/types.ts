export const LIMITS = {
  MIN_BUDGET_MDL: 1,
  MAX_BUDGET_MDL: 300,
  DEFAULT_BUDGET_MDL: 300,
  MIN_PARTICIPANTS: 2,
  MAX_PARTICIPANTS: 50,
  EVENT_TITLE_MIN: 2,
  EVENT_TITLE_MAX: 100,
  EVENT_DESCRIPTION_MAX: 400,
  EVENT_LOCATION_MAX: 120,
  PARTICIPANT_NAME_MAX: 80,
  PARTICIPANT_NOTE_MAX: 100,
  WISHLIST_NOTE_MAX: 300,
  WISHLIST_MAX_ITEMS: 8,
  WISHLIST_ITEM_TITLE_MAX: 100,
  WISHLIST_ITEM_URL_MAX: 300,
  WISHLIST_ITEM_NOTE_MAX: 160,
  PIN_LENGTH: 4,
} as const;

export const BUDGET_PRESETS_MDL = [100, 150, 200, 250, 300] as const;

export const GENERATED_ASSETS = {
  heroWindow: '/src/assets/images/childhood_christmas_window_1796733147088.jpg',
  vintageLetter: '/src/assets/images/vintage_christmas_letter_1796733148057.jpg',
} as const;

export type EventStatus = 'open' | 'drawn';
export type GiftStatus = 'pending' | 'bought' | 'wrapped';

export interface WishlistItem {
  id: string;
  title: string;
  priceMdl: number; // 0 means unspecified, max 300
  url: string;
  note: string;
}

export interface Participant {
  id: string;
  name: string;
  note: string;
  pin: string; // optional 4-digit PIN for pass-the-device reveal
  wishlistNote: string;
  wishlistItems: WishlistItem[];
  hasOpened: boolean;
}

export interface ExclusionRule {
  id: string;
  giverId: string;
  blockedId: string;
  mutual: boolean;
}

export interface Assignment {
  giverId: string;
  giverName: string;
  recipientId: string;
  recipientName: string;
  giftStatus: GiftStatus;
  openedAt: number | null;
}

export interface SecretSantaState {
  title: string;
  description: string;
  budgetMdl: number;
  exchangeDate: string;
  location: string;
  status: EventStatus;
  participants: Participant[];
  exclusions: ExclusionRule[];
  assignments: Assignment[];
  drawnAt: number | null;
  snowEnabled: boolean;
  soundEnabled: boolean;
}

export interface SharedEnvelopePayload {
  v: 1;
  eventTitle: string;
  eventDescription: string;
  budgetMdl: number;
  exchangeDate: string;
  location: string;
  giverName: string;
  recipientName: string;
  recipientNote: string;
  wishlistNote: string;
  wishlistItems: WishlistItem[];
  pin?: string;
}

export interface SharedWishlistInvite {
  v: 1;
  participantId: string;
  participantName: string;
  eventTitle: string;
  budgetMdl: number;
  exchangeDate: string;
  location: string;
}

export interface SharedWishlistReply {
  v: 1;
  participantId: string;
  participantName: string;
  wishlistNote: string;
  wishlistItems: WishlistItem[];
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

export function formatGiftStatus(status: GiftStatus): string {
  switch (status) {
    case 'pending':
      return 'De căutat';
    case 'bought':
      return 'Cumpărat';
    case 'wrapped':
      return 'Împachetat';
  }
}

export function formatDateRo(dateStr: string): string {
  if (!dateStr || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateStr)) {
    return 'Data nestabilită';
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('ro-MD', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatMdl(amount: number): string {
  const safe = Math.max(0, Math.min(LIMITS.MAX_BUDGET_MDL, Math.round(amount)));
  return `${safe} MDL`;
}
