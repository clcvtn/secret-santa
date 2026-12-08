/**
 * Phase 0 TDD Security Rules specification for Moș Secret.
 * Verifies that all 12 "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 * Intended to be executed against the Firebase Firestore Emulator using @firebase/rules-unit-testing.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  path: string;
  actorUid: string;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity spoofing on event creation (ownerId != auth.uid)',
    operation: 'create',
    path: 'events/evt_spoof',
    actorUid: 'attacker_uid',
    emailVerified: true,
    payload: {
      title: 'Secret Santa Birou',
      description: '',
      budgetMdl: 250,
      maxParticipants: 20,
      exchangeDate: '2026-12-24',
      location: 'Chișinău',
      inviteCode: 'MOS-1234',
      ownerId: 'victim_uid',
      ownerName: 'Victim',
      status: 'open',
      participantCount: 0,
      drawnAt: null,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Budget cap bypass (budgetMdl > 300 MDL)',
    operation: 'create',
    path: 'events/evt_budget',
    actorUid: 'owner_uid',
    emailVerified: true,
    payload: {
      title: 'Buget Ilegal',
      description: '',
      budgetMdl: 500,
      maxParticipants: 20,
      exchangeDate: '',
      location: '',
      inviteCode: 'MOS-5555',
      ownerId: 'owner_uid',
      ownerName: 'Owner',
      status: 'open',
      participantCount: 0,
      drawnAt: null,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Capacity cap bypass (maxParticipants > 50)',
    operation: 'create',
    path: 'events/evt_cap',
    actorUid: 'owner_uid',
    emailVerified: true,
    payload: {
      title: 'Grup Prea Mare',
      description: '',
      budgetMdl: 300,
      maxParticipants: 75,
      exchangeDate: '',
      location: '',
      inviteCode: 'MOS-6666',
      ownerId: 'owner_uid',
      ownerName: 'Owner',
      status: 'open',
      participantCount: 0,
      drawnAt: null,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on event update',
    operation: 'update',
    path: 'events/evt_valid',
    actorUid: 'owner_uid',
    emailVerified: true,
    payload: {
      title: 'Actualizat',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Privilege escalation: self-assigned owner role on join',
    operation: 'create',
    path: 'events/evt_valid/members/attacker_uid',
    actorUid: 'attacker_uid',
    emailVerified: true,
    payload: {
      userId: 'attacker_uid',
      eventId: 'evt_valid',
      role: 'owner',
      inviteCode: 'MOS-9999',
      displayName: 'Attacker',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Joining event with invalid inviteCode',
    operation: 'create',
    path: 'events/evt_valid/members/attacker_uid',
    actorUid: 'attacker_uid',
    emailVerified: true,
    payload: {
      userId: 'attacker_uid',
      eventId: 'evt_valid',
      role: 'participant',
      inviteCode: 'WRONG-00',
      displayName: 'Attacker',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Reading another participant secret assignment',
    operation: 'get',
    path: 'events/evt_valid/assignments/alice_p',
    actorUid: 'bob_uid',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Non-owner listing all assignments',
    operation: 'list',
    path: 'events/evt_valid/assignments',
    actorUid: 'bob_uid',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Participant tampering with recipientParticipantId',
    operation: 'update',
    path: 'events/evt_valid/assignments/bob_p',
    actorUid: 'bob_uid',
    emailVerified: true,
    payload: {
      recipientParticipantId: 'charlie_p',
      recipientName: 'Charlie',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Wishlist XSS javascript: URL and price > 300 MDL',
    operation: 'update',
    path: 'events/evt_valid/participants/bob_p',
    actorUid: 'bob_uid',
    emailVerified: true,
    payload: {
      wishlistCount: 1,
      wishlistItems: [
        {
          id: 'item_1',
          title: 'Link malițios',
          priceMdl: 999,
          url: 'javascript:alert(1)',
          note: '',
        },
      ],
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'ID poisoning with oversized document ID',
    operation: 'create',
    path: `events/${'x'.repeat(160)}`,
    actorUid: 'owner_uid',
    emailVerified: true,
    payload: {
      title: 'Poison',
      budgetMdl: 200,
      maxParticipants: 10,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Updating a completed (terminal state) event or participant',
    operation: 'update',
    path: 'events/evt_completed/participants/bob_p',
    actorUid: 'bob_uid',
    emailVerified: true,
    payload: {
      wishlistNote: 'Modificare după încheiere',
    },
    expected: 'PERMISSION_DENIED',
  },
];
