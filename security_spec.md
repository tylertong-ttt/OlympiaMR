# Security Specification — Đường lên đỉnh Olympia Mở rộng

## 1. Data Invariants

1. **PII Isolation**: `/users/{userId}` contains `email` and private wallet state; only `isOwner(userId)` or `isAdmin()` may read or write it. Public rankings live in `/leaderboard/{userId}` with zero PII.
2. **Admin Exclusivity (Tyler)**: Only a verified Google account with `request.auth.token.email == 'tongthethuan2020@gmail.com' && request.auth.token.email_verified == true` (or an existing doc in `/admins/{uid}`) may create, update, or delete `/shopItems/{itemId}`.
3. **Immutable Host Ownership & Terminal Room Lock**: A room's `hostUid`, `roomCode`, and `createdAt` can never change after creation. Once `status == 'finished'`, no non-admin updates are permitted.
4. **Private Answers**: `/rooms/{roomId}/hostQuestions/{questionId}` can only be read or written by the room's Host (`get(room).data.hostUid == request.auth.uid`) or Admin. Players never read answers early.
5. **Master Gate Relational Sync**: Every subcollection under `/rooms/{roomId}` (`players`, `buzzes`, `bets`, `hostQuestions`) checks the parent room document via `get()`/`exists()` and blocks writes once the room is finished.
6. **Single-Claim Atomicity**: Claiming match coins requires creating `/users/{userId}/claimedMatches/{matchId}` referencing an existing `/matches/{matchId}` doc; once claimed, it cannot be updated or deleted.
7. **Temporal Integrity**: `createdAt`, `updatedAt`, `joinedAt`, `claimedAt`, `finishedAt` must strictly equal `request.time`.
8. **Strict Key & Volumetric Boundaries**: Every write validates required + allowed keys (`hasAll` + `hasOnly`), string `.size()` limits, bounded arrays (`<= 50` / `<= 100`), and `isValidId()` regex guards.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Shadow Field Injection on User Profile**: Creating `/users/u1` with extra ghost field `isAdmin: true` or `role: "admin"`. -> MUST FAIL (`hasOnly`).
2. **Email Spoofing Attack on Shop**: Updating `/shopItems/bg_solar` with `email == 'tongthethuan2020@gmail.com'` when `email_verified == false`. -> MUST FAIL (`isAdmin()` requires `email_verified == true`).
3. **PII Blanket Read**: Authenticated user `u2` calling `get` on `/users/u1`. -> MUST FAIL (`isOwner`).
4. **Non-Admin Shop Price Manipulation**: Regular verified user `u2` attempting to set `price: 0` on `/shopItems/bg_emerald_sanctuary`. -> MUST FAIL (`isAdmin()`).
5. **Self-Awarding Unlimited Coins**: User `u1` trying to jump `accumulatedCoins` by `+999999` in a single unauthorized field update or bypassing valid ranges. -> MUST FAIL (strict bounds & allowed update branches).
6. **Host Hijacking**: Player `u2` updating `/rooms/OLY123` to overwrite `hostUid: "u2"`. -> MUST FAIL (`hostUid` immutability + Host-only gate).
7. **Post-Finish Room Tampering**: Host trying to modify `/rooms/OLY123` after `status == 'finished'`. -> MUST FAIL (Terminal State Lock).
8. **Answer Peeking**: Player `u2` reading `/rooms/OLY123/hostQuestions/q1`. -> MUST FAIL (Host-only subcollection).
9. **Resource Poisoning via Oversized ID**: Creating `/rooms/AAAA...1500chars` or oversized `displayName` (> 50 chars). -> MUST FAIL (`isValidId` & `.size()`).
10. **Forged Timestamp**: Creating `/rooms/OLY123` with client-supplied `createdAt` instead of `request.time`. -> MUST FAIL (`== request.time`).
11. **Invalid Bet Under Minimum**: Submitting `/rooms/OLY123/bets/b1` with `amount: 5` (< 10) or `amount: -100`. -> MUST FAIL (`amount >= 10`).
12. **Match History Tampering**: Trying to update or delete an immutable `/matches/{matchId}` record after creation. -> MUST FAIL (immutable match history, admin-only override).
