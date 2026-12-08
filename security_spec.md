# Specificație de Securitate Firestore — Moș Secret

## 1. Invarianți de Date (Data Invariants)

1. **Autentificare și verificare email**: Toate operațiunile de citire și scriere necesită un utilizator autentificat cu `request.auth.token.email_verified == true`.
2. **Plafon strict de buget (≤ 300 MDL)**: `events/{eventId}.budgetMdl` și `inviteCodes/{code}.budgetMdl` sunt strict `int` în intervalul `[1, 300]`. Fiecare articol din `wishlistItems` are `priceMdl` între `0` și `300`.
3. **Capacitate strictă (≤ 50 persoane)**: `events/{eventId}.maxParticipants` este `int` în `[2, 50]`. `participantCount` este `int` în `[0, 50]` și nu poate depăși `maxParticipants`.
4. **Master Gate de apartenență**: Nicio subcolecție (`/participants`, `/exclusions`, `/assignments`) nu poate fi citită sau modificată de un utilizator care nu are un document activ în `/events/{eventId}/members/{uid}`.
5. **Alăturare bazată pe cod secret**: Crearea unui document în `/events/{eventId}/members/{uid}` cu rol `'participant'` necesită ca `inviteCode` din payload să coincidă exact cu `inviteCode` din documentul părinte `/events/{eventId}`. Rolul `'owner'` poate fi creat exclusiv dacă `ownerId == request.auth.uid`.
6. **Fără listare publică a codurilor/evenimentelor**: `/inviteCodes` permite doar `get` pe cod exact (fără `list`). `/events` permite `list` exclusiv unde `resource.data.ownerId == request.auth.uid`.
7. **Izolarea secretului extragerii**: În `/events/{eventId}/assignments/{giverParticipantId}`, un participant poate face `get` DOAR pe propriul său document (`giverUid == uid` sau participantul asociat are `claimedByUid == uid`), și nu poate face `list`. Doar organizatorul (`ownerId`) poate crea, șterge sau lista asignările.
8. **Auto-extragere imposibilă**: În `Assignment`, `giverParticipantId != recipientParticipantId`. În `ExclusionRule`, `giverParticipantId != blockedParticipantId`.
9. **Stare terminală**: Odată ce `events/{eventId}.status == 'completed'`, documentul evenimentului, participanții, excluderile și asignările sunt blocate la modificare.
10. **Fără PII și fără link-uri periculoase**: Nu stocăm email-uri, telefoane sau adrese în colecții partajate. Link-urile din wishlist acceptă doar `""` sau URL-uri `http://` / `https://`.
11. **Integritate temporală și imutabilitate**: `createdAt == request.time` la creare (imutabil la update), `updatedAt == request.time` la creare și update, `ownerId`, `eventId`, `addedByUid`, `inviteCode` sunt imutabile.
12. **Listă wishlist strict mărginită și validată element cu element**: `wishlistItems` are maxim 8 elemente, `wishlistCount == wishlistItems.size()`, iar fiecare dintre cele până la 8 elemente este validat complet (`hasAll`, `hasOnly`, tipuri, limite).

## 2. The "Dirty Dozen" Payloads (12 atacuri blocate cu `PERMISSION_DENIED`)

1. **Identity Spoofing la creare eveniment**: `{ ownerId: "victim_uid", title: "Fake", budgetMdl: 200, ... }` trimis de `attacker_uid`.
2. **Depășire buget (> 300 MDL)**: `{ budgetMdl: 500, maxParticipants: 10, ... }`.
3. **Depășire capacitate (> 50 participanți)**: `{ budgetMdl: 300, maxParticipants: 75, ... }`.
4. **Shadow Field Injection (Ghost Field)**: Update pe `/events/{id}` incluzând câmpul neautorizat `isVerified: true`.
5. **Privilege Escalation la alăturare (Self-Assigned Owner)**: Creare `/events/{id}/members/attacker_uid` cu `{ role: "owner", inviteCode: "VALID-CODE" }`.
6. **Join fără cod de invitație valid**: Creare `/events/{id}/members/attacker_uid` cu `{ role: "participant", inviteCode: "WRONG1" }`.
7. **Citire neautorizată a plicului altui participant**: `get` pe `/events/{id}/assignments/alice_p` trimis de `bob_uid`.
8. **Listare neautorizată a tuturor asignărilor**: `list` pe `/events/{id}/assignments` trimis de un participant non-owner.
9. **Modificarea destinatarului propriei asignări**: Update pe `/events/{id}/assignments/bob_p` schimbând `recipientParticipantId`.
10. **XSS URL și preț invalid în wishlist**: Adăugare articol `{ id: "w1", title: "Cadou", priceMdl: 999, url: "javascript:alert(1)", note: "" }`.
11. **Path ID Poisoning (ID > 128 caractere sau caractere invalide)**: Creare document cu ID `"a".repeat(200)` sau `"bad$id"`.
12. **Modificare după starea terminală `'completed'`**: Update pe `title` sau `wishlistItems` când `event.status == 'completed'`.
