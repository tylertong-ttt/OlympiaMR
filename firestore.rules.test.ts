/**
 * Security Rules Verification Spec ("Dirty Dozen" Payloads)
 * Verifies all 12 adversarial scenarios must return PERMISSION_DENIED.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Shadow field injection (isAdmin: true) on UserProfile create',
    collectionPath: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { uid: 'userA', email: 'a@example.com', displayName: 'A', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Unverified email spoofing Tyler admin account on ShopItem update',
    collectionPath: '/shopItems/bg_solar_citadel',
    operation: 'update',
    auth: { uid: 'spoofUid', email: 'tongthethuan2020@gmail.com', email_verified: false },
    payload: { price: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Cross-user PII read on /users/{otherUid}',
    collectionPath: '/users/userA',
    operation: 'get',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Non-admin modifying ShopItem price',
    collectionPath: '/shopItems/bg_emerald_sanctuary',
    operation: 'update',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    payload: { price: 1 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Value poisoning with negative accumulatedCoins on UserProfile',
    collectionPath: '/users/userA',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { accumulatedCoins: -500 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Host hijacking by mutating hostUid on active room',
    collectionPath: '/rooms/OLY888',
    operation: 'update',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    payload: { hostUid: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Post-finish mutation of terminal room state',
    collectionPath: '/rooms/OLY888',
    operation: 'update',
    auth: { uid: 'hostA', email: 'host@example.com', email_verified: true },
    payload: { phase: 'question' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Player peeking at Host private question answers',
    collectionPath: '/rooms/OLY888/hostQuestions/q1',
    operation: 'get',
    auth: { uid: 'playerB', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Resource poisoning via oversized 1500-char document ID',
    collectionPath: `/rooms/${'A'.repeat(1500)}`,
    operation: 'create',
    auth: { uid: 'hostA', email: 'host@example.com', email_verified: true },
    payload: { roomCode: 'OLY888' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Forged client timestamp on MatchRecord create',
    collectionPath: '/matches/match_01',
    operation: 'create',
    auth: { uid: 'hostA', email: 'host@example.com', email_verified: true },
    payload: { id: 'match_01', finishedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Invalid bet below minimum (5 < 10) on RoomBet',
    collectionPath: '/rooms/OLY888/bets/round1_playerB',
    operation: 'create',
    auth: { uid: 'playerB', email: 'b@example.com', email_verified: true },
    payload: { amount: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Non-admin tampering with immutable MatchRecord',
    collectionPath: '/matches/match_01',
    operation: 'update',
    auth: { uid: 'hostA', email: 'host@example.com', email_verified: true },
    payload: { questionCount: 99 },
    expected: 'PERMISSION_DENIED',
  },
];
