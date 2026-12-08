import {
  LIMITS,
  type ExclusionRule,
  type Participant,
  type SharedEnvelopePayload,
  type SharedWishlistInvite,
  type SharedWishlistReply,
  type WishlistItem,
} from '../types';

const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const OBFUSCATION_KEY = 'MosSecretCraciun2026Moldova';

function randomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - ((maxUint32 + 1) % maxExclusive);
  const buffer = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value > limit);
  return value % maxExclusive;
}

export function generateSafeId(prefix: string, length = 10): string {
  let body = '';
  for (let i = 0; i < length; i++) {
    body += ID_ALPHABET[randomInt(ID_ALPHABET.length)];
  }
  return `${prefix}_${body}`;
}

export function sanitizeUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, LIMITS.WISHLIST_ITEM_URL_MAX);
  if (!trimmed) return '';
  if (/^https?:\/\/.+$/i.test(trimmed)) return trimmed;
  if (!trimmed.includes(':') && trimmed.includes('.')) {
    const prefixed = `https://${trimmed}`.slice(0, LIMITS.WISHLIST_ITEM_URL_MAX);
    return /^https?:\/\/.+$/i.test(prefixed) ? prefixed : '';
  }
  return '';
}

export function sanitizePin(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, LIMITS.PIN_LENGTH);
}

export function clampBudget(value: number): number {
  if (!Number.isFinite(value)) return LIMITS.DEFAULT_BUDGET_MDL;
  return Math.max(LIMITS.MIN_BUDGET_MDL, Math.min(LIMITS.MAX_BUDGET_MDL, Math.round(value)));
}

export function sanitizeWishlistItems(items: WishlistItem[]): WishlistItem[] {
  return items
    .filter((item) => item.title.trim().length > 0)
    .slice(0, LIMITS.WISHLIST_MAX_ITEMS)
    .map((item) => ({
      id: item.id || generateSafeId('w'),
      title: item.title.trim().slice(0, LIMITS.WISHLIST_ITEM_TITLE_MAX),
      priceMdl: Number.isFinite(item.priceMdl)
        ? Math.max(0, Math.min(LIMITS.MAX_BUDGET_MDL, Math.round(item.priceMdl)))
        : 0,
      url: sanitizeUrl(item.url),
      note: item.note.trim().slice(0, LIMITS.WISHLIST_ITEM_NOTE_MAX),
    }));
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export interface DrawPairing {
  giver: Participant;
  recipient: Participant;
}

export type DrawOutcome =
  | { ok: true; pairings: DrawPairing[] }
  | { ok: false; reason: string };

/**
 * Cryptographically fair Secret Santa derangement with optional mutual/one-way exclusions.
 * Handles up to 50 participants instantaneously via random restarts + MRV backtracking.
 */
export function computeSecretSantaDraw(
  participants: Participant[],
  exclusions: ExclusionRule[],
): DrawOutcome {
  const n = participants.length;
  if (n < LIMITS.MIN_PARTICIPANTS) {
    return {
      ok: false,
      reason: 'Adaugă cel puțin 2 participanți pentru a putea trage bilețelele.',
    };
  }
  if (n > LIMITS.MAX_PARTICIPANTS) {
    return {
      ok: false,
      reason: `Capacitatea maximă este de ${LIMITS.MAX_PARTICIPANTS} de persoane.`,
    };
  }

  const blocked = new Map<string, Set<string>>();
  for (const p of participants) {
    blocked.set(p.id, new Set([p.id]));
  }

  for (const rule of exclusions) {
    if (blocked.has(rule.giverId) && blocked.has(rule.blockedId)) {
      blocked.get(rule.giverId)!.add(rule.blockedId);
      if (rule.mutual) {
        blocked.get(rule.blockedId)!.add(rule.giverId);
      }
    }
  }

  const allowed = new Map<string, string[]>();
  const incomingCount = new Map<string, number>();
  for (const p of participants) incomingCount.set(p.id, 0);

  for (const giver of participants) {
    const forbidden = blocked.get(giver.id)!;
    const candidates = participants.filter((r) => !forbidden.has(r.id)).map((r) => r.id);
    if (candidates.length === 0) {
      return {
        ok: false,
        reason: `„${giver.name}” nu are pe cine să extragă din cauza regulilor de excludere.`,
      };
    }
    for (const c of candidates) {
      incomingCount.set(c, (incomingCount.get(c) ?? 0) + 1);
    }
    allowed.set(giver.id, shuffleInPlace(candidates));
  }

  for (const recipient of participants) {
    if ((incomingCount.get(recipient.id) ?? 0) === 0) {
      return {
        ok: false,
        reason: `Nimeni nu îl poate extrage pe „${recipient.name}” din cauza excluderilor.`,
      };
    }
  }

  const ids = participants.map((p) => p.id);
  const byId = new Map(participants.map((p) => [p.id, p]));

  for (let attempt = 0; attempt < 250; attempt++) {
    const receivers = shuffleInPlace([...ids]);
    let valid = true;
    for (let i = 0; i < n; i++) {
      if (blocked.get(ids[i])!.has(receivers[i])) {
        valid = false;
        break;
      }
    }
    if (valid) {
      return {
        ok: true,
        pairings: ids.map((gid, idx) => ({
          giver: byId.get(gid)!,
          recipient: byId.get(receivers[idx])!,
        })),
      };
    }
  }

  const assignment = new Map<string, string>();
  const usedRecipients = new Set<string>();
  const unassigned = new Set<string>(ids);
  let steps = 0;

  function backtrack(): boolean {
    if (unassigned.size === 0) return true;
    if (++steps > 250_000) return false;

    let bestGiver = '';
    let bestCandidates: string[] = [];
    let bestCount = Infinity;

    for (const gid of unassigned) {
      const cands = allowed.get(gid)!.filter((rid) => !usedRecipients.has(rid));
      if (cands.length === 0) return false;
      if (cands.length < bestCount) {
        bestCount = cands.length;
        bestGiver = gid;
        bestCandidates = cands;
        if (bestCount === 1) break;
      }
    }

    unassigned.delete(bestGiver);
    shuffleInPlace(bestCandidates);

    for (const rid of bestCandidates) {
      usedRecipients.add(rid);
      assignment.set(bestGiver, rid);
      if (backtrack()) return true;
      assignment.delete(bestGiver);
      usedRecipients.delete(rid);
    }

    unassigned.add(bestGiver);
    return false;
  }

  if (!backtrack()) {
    return {
      ok: false,
      reason:
        'Nu există nicio combinație posibilă cu regulile actuale. Scoate una sau două excluderi.',
    };
  }

  return {
    ok: true,
    pairings: participants.map((giver) => ({
      giver,
      recipient: byId.get(assignment.get(giver.id)!)!,
    })),
  };
}

// Lightweight XOR + UTF-8 Base64URL encoding so names are never readable in plain URLs
function encodePayload(obj: unknown): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  const keyBytes = new TextEncoder().encode(OBFUSCATION_KEY);
  const xored = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    xored[i] = bytes[i] ^ keyBytes[i % keyBytes.length] ^ ((i * 31) & 0xff);
  }
  let binary = '';
  for (let i = 0; i < xored.length; i++) {
    binary += String.fromCharCode(xored[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodePayload<T>(token: string): T | null {
  try {
    const clean = token.trim().replace(/^WISH-/, '');
    const padded = clean.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    const keyBytes = new TextEncoder().encode(OBFUSCATION_KEY);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i) ^ keyBytes[i % keyBytes.length] ^ ((i * 31) & 0xff);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

function slugifyName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[șş]/gi, 's')
    .replace(/[țţ]/gi, 't')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return normalized || 'participant';
}

type CompactWishlistTuple = [string, number?, string?, string?];

interface CompactEnvelopePayloadV2 {
  v: 2;
  t: string;
  d?: string;
  b: number;
  x?: string;
  l?: string;
  g: string;
  r: string;
  rn?: string;
  wn?: string;
  w?: CompactWishlistTuple[];
  p?: string;
}

interface CompactWishlistInviteV2 {
  v: 2;
  i: string;
  n: string;
  t: string;
  b: number;
  x?: string;
  l?: string;
}

export function buildSecretEnvelopeUrl(payload: SharedEnvelopePayload): string {
  const compact: CompactEnvelopePayloadV2 = {
    v: 2,
    t: payload.eventTitle,
    b: clampBudget(payload.budgetMdl),
    g: payload.giverName,
    r: payload.recipientName,
  };
  if (payload.eventDescription) compact.d = payload.eventDescription;
  if (payload.exchangeDate) compact.x = payload.exchangeDate;
  if (payload.location) compact.l = payload.location;
  if (payload.recipientNote) compact.rn = payload.recipientNote;
  if (payload.wishlistNote) compact.wn = payload.wishlistNote;
  if (payload.pin) compact.p = sanitizePin(payload.pin);
  if (payload.wishlistItems.length > 0) {
    compact.w = sanitizeWishlistItems(payload.wishlistItems).map((item) => {
      const tuple: CompactWishlistTuple = [item.title];
      if (item.priceMdl || item.url || item.note) tuple.push(item.priceMdl || 0);
      if (item.url || item.note) tuple.push(item.url || '');
      if (item.note) tuple.push(item.note);
      return tuple;
    });
  }

  const slug = slugifyName(payload.giverName);
  const url = new URL(window.location.origin + '/');
  url.search = `?secret-santa=${encodeURIComponent(slug)}&plic=${encodePayload(compact)}`;
  url.hash = '';
  return url.toString();
}

export function decodeSecretEnvelope(token: string): SharedEnvelopePayload | null {
  const data = decodePayload<SharedEnvelopePayload | CompactEnvelopePayloadV2>(token);
  if (!data) return null;

  if (data.v === 2 && typeof data.g === 'string' && typeof data.r === 'string') {
    const rawItems: WishlistItem[] = Array.isArray(data.w)
      ? data.w
          .filter((row): row is CompactWishlistTuple => Array.isArray(row) && typeof row[0] === 'string')
          .map((row, idx) => ({
            id: `w_${idx + 1}`,
            title: String(row[0] ?? ''),
            priceMdl: Number(row[1] ?? 0),
            url: String(row[2] ?? ''),
            note: String(row[3] ?? ''),
          }))
      : [];
    return {
      v: 1,
      eventTitle: typeof data.t === 'string' ? data.t : 'Secret Santa',
      eventDescription: typeof data.d === 'string' ? data.d : '',
      budgetMdl: clampBudget(data.b),
      exchangeDate: typeof data.x === 'string' ? data.x : '',
      location: typeof data.l === 'string' ? data.l : '',
      giverName: data.g,
      recipientName: data.r,
      recipientNote: typeof data.rn === 'string' ? data.rn : '',
      wishlistNote: typeof data.wn === 'string' ? data.wn.slice(0, LIMITS.WISHLIST_NOTE_MAX) : '',
      wishlistItems: sanitizeWishlistItems(rawItems),
      pin: typeof data.p === 'string' ? sanitizePin(data.p) : '',
    };
  }

  if (data.v !== 1 || typeof data.giverName !== 'string' || typeof data.recipientName !== 'string') {
    return null;
  }
  return {
    ...data,
    budgetMdl: clampBudget(data.budgetMdl),
    wishlistItems: Array.isArray(data.wishlistItems) ? sanitizeWishlistItems(data.wishlistItems) : [],
    wishlistNote: typeof data.wishlistNote === 'string' ? data.wishlistNote.slice(0, LIMITS.WISHLIST_NOTE_MAX) : '',
    recipientNote: typeof data.recipientNote === 'string' ? data.recipientNote : '',
    eventDescription: typeof data.eventDescription === 'string' ? data.eventDescription : '',
    exchangeDate: typeof data.exchangeDate === 'string' ? data.exchangeDate : '',
    location: typeof data.location === 'string' ? data.location : '',
    pin: typeof data.pin === 'string' ? sanitizePin(data.pin) : '',
  };
}

export function buildWishlistInviteUrl(invite: SharedWishlistInvite): string {
  const compact: CompactWishlistInviteV2 = {
    v: 2,
    i: invite.participantId,
    n: invite.participantName,
    t: invite.eventTitle,
    b: clampBudget(invite.budgetMdl),
  };
  if (invite.exchangeDate) compact.x = invite.exchangeDate;
  if (invite.location) compact.l = invite.location;

  const slug = slugifyName(invite.participantName);
  const url = new URL(window.location.origin + '/');
  url.search = `?wishlist=${encodeURIComponent(slug)}&cod=${encodePayload(compact)}`;
  url.hash = '';
  return url.toString();
}

export function decodeWishlistInvite(token: string): SharedWishlistInvite | null {
  const data = decodePayload<SharedWishlistInvite | CompactWishlistInviteV2>(token);
  if (!data) return null;

  if (data.v === 2 && typeof data.i === 'string' && typeof data.n === 'string') {
    return {
      v: 1,
      participantId: data.i,
      participantName: data.n,
      eventTitle: typeof data.t === 'string' ? data.t : 'Secret Santa',
      budgetMdl: clampBudget(data.b),
      exchangeDate: typeof data.x === 'string' ? data.x : '',
      location: typeof data.l === 'string' ? data.l : '',
    };
  }

  if (data.v !== 1 || typeof data.participantId !== 'string' || typeof data.participantName !== 'string') {
    return null;
  }
  return {
    ...data,
    budgetMdl: clampBudget(data.budgetMdl),
  };
}

export function encodeWishlistReplyCode(reply: SharedWishlistReply): string {
  return `WISH-${encodePayload(reply)}`;
}

export function decodeWishlistReplyCode(code: string): SharedWishlistReply | null {
  const data = decodePayload<SharedWishlistReply>(code);
  if (!data || data.v !== 1 || typeof data.participantId !== 'string') {
    return null;
  }
  return {
    ...data,
    wishlistNote: typeof data.wishlistNote === 'string' ? data.wishlistNote.slice(0, LIMITS.WISHLIST_NOTE_MAX) : '',
    wishlistItems: Array.isArray(data.wishlistItems) ? sanitizeWishlistItems(data.wishlistItems) : [],
  };
}

export function buildPrivateShareMessage(params: {
  eventTitle: string;
  giverName: string;
  recipient: Participant;
  budgetMdl: number;
  exchangeDate: string;
  location: string;
}): string {
  const { eventTitle, giverName, recipient, budgetMdl, exchangeDate, location } = params;
  const lines: string[] = [
    `Salut, ${giverName}!`,
    `Plicul tău secret pentru „${eventTitle}”:`,
    ``,
    `Îi oferi cadoul lui: ${recipient.name}${recipient.note ? ` (${recipient.note})` : ''}`,
    `Buget maxim: până la ${budgetMdl} MDL`,
  ];
  if (exchangeDate) lines.push(`Data: ${exchangeDate}`);
  if (location) lines.push(`Locația: ${location}`);

  lines.push('');
  if (recipient.wishlistItems.length > 0) {
    lines.push('Idei din wishlist (opționale):');
    recipient.wishlistItems.forEach((item, idx) => {
      const price = item.priceMdl > 0 ? ` (~${item.priceMdl} MDL)` : '';
      lines.push(`${idx + 1}. ${item.title}${price}`);
      if (item.note) lines.push(`   Detalii: ${item.note}`);
      if (item.url) lines.push(`   Link: ${item.url}`);
    });
  } else {
    lines.push('Wishlist: Nu a trecut dorințe — pregătește-i o surpriză caldă!');
  }

  if (recipient.wishlistNote) {
    lines.push('');
    lines.push(`Preferințe / De evitat: ${recipient.wishlistNote}`);
  }
  lines.push('');
  lines.push('Sărbători fericite și păstrează secretul până sub brad!');
  return lines.join('\n');
}

export function buildParticipantsCsv(participants: Participant[], budgetMdl: number): string {
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const headers = ['Nr.', 'Nume', 'Notă / Echipă', 'Wishlist', 'Preferințe / De evitat', 'Plic deschis', 'Buget maxim (MDL)'];
  const rows = participants.map((p, i) => {
    const wishText =
      p.wishlistItems.length === 0
        ? 'Surpriză'
        : p.wishlistItems
            .map((w) => `${w.title}${w.priceMdl > 0 ? ` (~${w.priceMdl} MDL)` : ''}`)
            .join('; ');
    return [
      String(i + 1),
      escape(p.name),
      escape(p.note),
      escape(wishText),
      escape(p.wishlistNote),
      p.hasOpened ? 'Da' : 'Nu',
      String(budgetMdl),
    ].join(',');
  });
  return '\uFEFF' + [headers.map(escape).join(','), ...rows].join('\n');
}

export const SUGGESTED_WISH_IDEAS_MDL: Array<{ title: string; priceMdl: number; note: string }> = [
  { title: 'Cană ceramică de iarnă', priceMdl: 180, note: 'Pentru ceai sau cacao caldă' },
  { title: 'Șosete tricotate din lână', priceMdl: 140, note: 'Model festiv sau culori calde' },
  { title: 'Lumânare cu miros de brad și scorțișoară', priceMdl: 220, note: 'Ceară naturală' },
  { title: 'Ceai de cătină, portocală și miere', priceMdl: 170, note: 'Set de iarnă' },
  { title: 'Carte / roman bun de citit iarna', priceMdl: 260, note: 'Ficțiune sau dezvoltare personală' },
  { title: 'Cacao caldă cu bezele și biscuiți', priceMdl: 150, note: 'Gust din copilărie' },
  { title: 'Agendă pentru anul nou', priceMdl: 190, note: 'Format A5' },
  { title: 'Glob din sticlă pictat manual', priceMdl: 160, note: 'Pentru bradul de acasă' },
];
