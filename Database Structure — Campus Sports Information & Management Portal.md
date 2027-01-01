# Database Structure

## Campus Sports Information & Management Portal — IS5109, Group 09

Firestore (NoSQL document store) backing a Next.js + Firebase application. This document is the single source of truth for collection shapes, authorization model, and indexing — build against this before writing any Firestore query.

---

## 1. Role model

Three roles, two account types:

| Role | Who | Account type | Self-registers? |
| --- | --- | --- | --- |
| Student | any registered student | `students/{indexNo}` | Yes — via Registration + OTP flow |
| Sport Admin | a student who also manages one or more sports (e.g. team captain) | same `students/{indexNo}` doc, **not a separate account** | No — same account, granted scope by Super Admin |
| Super Admin | Department of Physical Education / University Sports Center staff | `superAdmins/{uid}` | No — created manually, not through the public registration flow |

**Key decision:** a Sport Admin is not a distinct identity. It's a student account with elevated scope over specific sports, granted and revoked by the Super Admin via `adminAssignments`. This avoids a dual-account problem (a captain is both a registered student and a manager) and keeps login uniform — every non-staff user logs in the same way, with index number + password.

---

## 2. Authentication & login mechanics

**Registration:** student submits Full Name, Index Number, DOB, Gender, Faculty, University Email, Other Email (optional), Phone, Password → account created → OTP sent to the university email → student verifies → account becomes active.

**Login:** student enters Index Number + Password only.

**Open decision — email domain handling:** University email domains are not uniform: some students have `@ms.sab.ac.lk`, others `@sab.ac.lk` or other subdomains. `sab.ac.lk` is the only universal part. This breaks a purely client-side "derive the email from the index number" login shortcut if the subdomain varies unpredictably by faculty.

Two valid approaches — **pick one before building the auth routes:**

| Approach | How it works | Tradeoff |
| --- | --- | --- |
| A. Stored-email lookup | Client reads `students/{indexNo}` (public, returns only enough to know the account exists) to get the real university email, then calls `signInWithEmailAndPassword` with it | Simple, but leaks index-number existence to an unauthenticated read unless rules are scoped tightly (return existence only, not PII) |
| B. Synthetic internal email (**recommended**) | Firebase Auth account is created with a synthetic address like `{indexNo}@students.portal.internal`; the real `sab.ac.lk` address is stored separately and used **only** for OTP delivery | Fully decouples login from however the university's real domains vary; no lookup read needed at login; the real university email is never used as an Auth credential, just a verification channel |

This document assumes **Approach B** going forward. If you choose A instead, add a Security Rule allowing an unauthenticated `get()` on `students/{indexNo}` restricted to a single non-sensitive field (e.g. via a separate `studentEmailLookup/{indexNo}` collection holding only the email, not the full profile).

Email format validation (accepts any subdomain, always ends `sab.ac.lk`):

```text
^[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)?sab\.ac\.lk$
```

**Custom claims** (set server-side via Admin SDK, read on the Auth token — not stored in Firestore):

```json
{
  "role": "student",
  "indexNo": "22CIS0275",
  "sportIds": ["football", "badminton"]
}
```

Super Admin tokens instead carry `"role": "superAdmin"` with no `indexNo`/`sportIds`. An empty `sportIds` array means a student with no admin scope — the UI's "Sport Admin" badge is simply `sportIds.length > 0`, not a separate stored role value.

A Cloud Function triggered on writes to `adminAssignments` recomputes and pushes updated claims whenever the Super Admin assigns or revokes a sport.

---

## 3. Collections

### `students/{indexNo}`

Doc ID = index number, uppercase (e.g. `22CIS0275`). Using the index number as the doc ID gives FR05's uniqueness requirement for free — no separate uniqueness check needed.

| Field | Type | Notes |
| --- | --- | --- |
| `uid` | string | Firebase Auth UID |
| `fullName` | string |  |
| `dob` | Timestamp |  |
| `gender` | `"Male" \| "Female"` |  |
| `universityEmail` | string | real `sab.ac.lk` address — used for OTP only, not login |
| `otherEmail` | string \| null |  |
| `phone` | string |  |
| `faculty` | string \| null | required at registration; one of the 8 SUSL faculties |
| `department` | string \| null |  |
| `academicYear` | string \| null | e.g. `"2nd Year"`; shown on the profile page |
| `enrollmentYear` | number \| null | intake year, e.g. `2022` |
| `emergencyContact` | map \| null | `{ name, relationship, phone }`, each `string \| null`; private like the rest of this document |
| `photoURL` | string \| null | Cloudinary URL |
| `emailVerified` | boolean | set `true` only after OTP success |
| `status` | `"pending_verification" \| "active" \| "suspended"` |  |
| `createdAt` / `updatedAt` | Timestamp |  |

### `otpVerifications/{indexNo}`

One doc per index number, overwritten on each new OTP request.

| Field | Type | Notes |
| --- | --- | --- |
| `otpHash` | string | SHA-256 hash — never store the raw code |
| `expiresAt` | Timestamp | set a Firestore TTL policy on this field so expired docs auto-delete; add an automatic single-field index exemption for TTL fields as a best practice |
| `attempts` | number | lock out after e.g. 5 failed tries |
| `purpose` | `"email_verification" \| "password_reset"` |  |
| `createdAt` | Timestamp |  |

**Implementation rule:** keep these documents in Firestore, never in server memory. A Vercel function's memory is lost on every cold start and is not shared between instances, so a code issued by one instance would fail verification on another.

### `superAdmins/{uid}`

Doc ID = Firebase Auth UID. Small, manually-seeded collection — not created through the public registration flow.

| Field | Type | Notes |
| --- | --- | --- |
| `fullName` | string |  |
| `staffEmail` | string |  |
| `status` | `"active" \| "inactive"` |  |
| `createdAt` | Timestamp |  |
| `updatedAt` | Timestamp | set whenever `status` changes, so a deactivation has an audit time |

### `sports/{sportId}`

Doc ID = slug (e.g. `football`).

| Field | Type | Notes |
| --- | --- | --- |
| `name` | string |  |
| `slug` | string | mirrors the doc ID; stored so `where("slug", "==", …)` queries work |
| `participationType` | `"Team Sports" \| "Individual"` | kept separate from venue type — your UI's filter pills mix two independent axes |
| `venueType` | `"Indoor" \| "Outdoor"` |  |
| `description` | string |  |
| `status` | `"active" \| "inactive"` | controls public visibility |
| `coverImageUrl` | string | Cloudinary delivery URL |
| `coverImagePublicId` | string | Cloudinary asset ID — needed to delete/retransform later |
| `coachName` | string |  |
| `contactEmail` | string |  |
| `contactPhone` | string |  |
| `stats.registrationsCount` | number | denormalized counter — see §5 |
| `stats.teamMembersCount` | number | denormalized combined total across all rosters of this sport — see §5 |
| `createdBy` | uid | Super Admin who created it |
| `createdAt` / `updatedAt` | Timestamp |  |

### `sports/{sportId}/rosters/{rosterId}` — subcollection

Defines the rosters belonging to a sport (e.g. `male`, `female`, `male-a`, `male-b`, `freshers`). Doc ID = lowercase slug unique within the sport (`[a-z0-9-]+`, never containing `/` or `.`).

**Decision — metadata subcollection + `rosterId` foreign key on `team` (not hardcoded `teamMale` / `teamFemale` subcollections):** Hardcoded subcollections require new code, duplicated `teamPrivate` paths, and rule deployments every time a sport adds a new squad (such as Team A / Team B or Freshers), and client SDKs cannot dynamically list unknown subcollection names. Separating roster definitions into `rosters/{rosterId}` while keeping members in the existing `team/{memberId}` subcollection lets admins create unlimited rosters from the UI while preserving existing `team`, `teamPrivate`, and security rule paths.

**Default bootstrap:** when a new sport is created (or seeded), initialize two default rosters — `male` (`"Men's Team"`, `gender: "Male"`, `displayOrder: 1`) and `female` (`"Women's Team"`, `gender: "Female"`, `displayOrder: 2`). Additional rosters (e.g. `male-a`, `male-b`) can be added at any time by the Sport Admin or Super Admin.

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | mirrors the doc ID (`rosterId` slug) |
| `name` | string | display title, e.g. `"Men's Team"`, `"Women's Team"`, `"Men's Team A"` |
| `gender` | `"Male" \| "Female" \| "Mixed"` | enforces member eligibility on writes (`"Mixed"` accepts both `"Male"` and `"Female"` students) |
| `description` | string \| null | optional subtitle, e.g. `"First Squad"` or `"Development Pool"` |
| `displayOrder` | number | integer controlling tab/list order in the UI (`1`, `2`, …) |
| `status` | `"active" \| "inactive"` | `"inactive"` hides a roster from public views without deleting historical members |
| `createdBy` | uid |  |
| `createdAt` / `updatedAt` | Timestamp |  |

**Deletion rule:** Because Firestore does not automatically delete subcollections when a parent document is deleted, the resumable `deleteSport` cascade must include `rosters` alongside `team`, `teamPrivate`, `practiceSessions`, and `events`. Deleting an individual roster must be blocked (or set to `inactive`) if active `team` documents still reference its `rosterId`.

### `sports/{sportId}/team/{memberId}` — subcollection

Public roster entries across all rosters of a sport, partitioned by `rosterId`. **Deliberately not linked to `registrations`** — this is what enforces FR06/FR07 (registration ≠ team membership).

Keeping a single `team` subcollection preserves the 1:1 `teamPrivate/{memberId}` pairing, `stats.teamMembersCount`, and shallow collection hierarchy. Any leadership uniqueness rule (e.g. one `"Captain"` or `"Vice Captain"`) is scoped per `(sportId, rosterId)` so every roster (Men's Team, Women's Team, Team A, Team B) maintains independent captains.

| Field | Type | Notes |
| --- | --- | --- |
| `rosterId` | string | **required** on all new writes; references `sports/{sportId}/rosters/{rosterId}` (e.g. `"male"`, `"female"`, `"male-a"`) |
| `fullName` | string |  |
| `gender` | `"Male" \| "Female"` | **required** on all new writes; auto-filled from the student's registration/profile; must match `rosters/{rosterId}.gender` unless the roster is `"Mixed"` |
| `position` | string |  |
| `jerseyNumber` | string \| null |  |
| `faculty` | string \| null |  |
| `batch` | string \| null | e.g. `"2nd Year"` |
| `role` | `"Captain" \| "Vice Captain" \| "Member" \| "Development"` | Captain / Vice Captain apply per `(sportId, rosterId)` |
| `joinDate` | Timestamp |  |
| `status` | `"active" \| "inactive"` |  |
| `bio` | string \| null |  |
| `appearances` | number \| null |  |
| `preferredFoot` | string \| null | sport-specific optional field |
| `publicContactEmail` | string \| null | typically captain only |
| `linkedIndexNo` | string \| null | optional cross-reference if this member is also a registered student |
| `gender` | `"Male" \| "Female" \| null` | `null` only on legacy records created before Revision 3 |
| `addedBy` | uid |  |

### `sports/{sportId}/teamPrivate/{memberId}` — subcollection

Admin-only 1:1 companion to `team/{memberId}` using the exact same `memberId` across all rosters. Firestore rules apply per document, so a field that must stay hidden from the public roster cannot sit inside the public `team` doc.

| Field | Type | Notes |
| --- | --- | --- |
| `contactNumber` | string \| null | member's phone number, readable by the sport's admins only |
| `updatedAt` | Timestamp |  |

### `sports/{sportId}/practiceSessions/{sessionId}` — subcollection

| Field | Type | Notes |
| --- | --- | --- |
| `day` | `"Monday"`…`"Sunday"` |  |
| `startTime` / `endTime` | string | `"16:00"` format for display |
| `startMinutes` | number | e.g. `960` — numeric sort key, avoids string-time sort bugs |
| `sessionType` | `"Training" \| "Match Prep" \| "Strength & Conditioning" \| "Recovery"` |  |
| `rosterId` | string \| null | optional; `null` applies to the whole sport, or set to a `rosterId` if Male/Female or Team A/B train separately |
| `location` | string |  |
| `notes` | string \| null |  |

### `sports/{sportId}/events/{eventId}` — subcollection

**Decision — one source of truth, queried two ways.** Events live only in this subcollection. Home-page and global feeds read them with a Collection Group Query on `events` (it needs a collection-group index and a rule matching `/{path=**}/events/{eventId}`), not from a second top-level `events` collection. Writing every event twice would let the two copies drift apart.

| Field | Type | Notes |
| --- | --- | --- |
| `title` | string |  |
| `type` | `"Match" \| "Announcement"` |  |
| `date` | Timestamp |  |
| `time` | string |  |
| `location` | string |  |
| `description` | string |  |
| `status` | `"Scheduled" \| "Cancelled" \| "Completed"` |  |
| `sportId` | string | mirrors the parent sport's doc ID — collection-group results carry no parent context |
| `sportName` | string | denormalized for the global feed |
| `isPosted` | boolean | `true` once the event is published as a public announcement |
| `postImage` | string \| null | Cloudinary URL of the announcement image |
| `postedAt` | Timestamp \| null |  |
| `createdBy` | uid |  |

### `team_history/{docId}` — top-level

Immutable yearly snapshot of a specific roster, saved by an admin at season end. Doc ID = `{sportSlug}_{yearSlug}_{rosterId}` (e.g. `football_2025-2026_male`, `football_2025-2026_female`, `football_2025-2026_male-a`). The write rejects an existing ID, so a saved year+roster snapshot is never overwritten while allowing Male, Female, Team A, and Team B rosters to be archived independently. Pre-Revision-3 documents with `{sportSlug}_{yearSlug}` IDs remain readable as legacy records (`rosterId: null`, `rosterName: null`, `gender: null`).

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | mirrors the doc ID |
| `sport` | string | display name, e.g. `"Football"` |
| `rosterId` | string \| null | **required** on new snapshots (e.g. `"male"`, `"female"`, `"male-a"`); `null` only on legacy pre-Revision-3 records |
| `rosterName` | string \| null | denormalized display title at archive time (e.g. `"Men's Team A"`) so history stays readable if the roster is later renamed or removed |
| `gender` | `"Male" \| "Female" \| "Mixed" \| null` | copied from `rosters/{rosterId}`; `null` only on legacy pre-Revision-3 records |
| `year` | string | e.g. `"2025/2026"` |
| `createdAt` | Timestamp | set once, never changed |
| `savedBy` | string \| null | actor name, denormalized |
| `memberCount` | number | denormalized count |
| `members` | array of member snapshots | shape below |

Member snapshot (one entry in `members`):

| Field | Type | Notes |
| --- | --- | --- |
| `id` | number \| string | sequential within the record |
| `name` | string |  |
| `gender` | `"Male" \| "Female" \| null` | member gender snapshot (useful for `"Mixed"` or legacy records) |
| `studentId` | string \| null | index number cross-reference |
| `position` | string |  |
| `category` | string \| null | e.g. `"First Team"` |
| `jerseyNumber` | string \| null |  |
| `faculty` | string \| null |  |
| `batch` | string \| null | e.g. `"2nd Year"` |
| `contactNumber` | string \| null | admin-only |

Rules work per document, so `contactNumber` cannot be hidden inside a record the public can read. Direct client reads are therefore limited to admins, and public pages get the stripped `PublicHistoricalTeamRecord` shape from the `/api/team-history` route.

### `registrations/{regId}` — top-level, private

Doc ID = `{indexNo}_{sportId}` composite. This structure is what makes Security Requirement 8 (prevent duplicate registration) enforceable without a query: a Security Rule denying overwrite of an already-`active` doc at this exact ID blocks duplicates structurally.

**Implementation rule:** create the document at the composite ID (the index number, an underscore, then the sport ID), never with an auto-generated ID. An auto-ID lets the same student register for the same sport twice and defeats the duplicate check.

| Field | Type | Notes |
| --- | --- | --- |
| `indexNo` | string |  |
| `sportId` | string | the sport's slug, never its display name |
| `studentUid` | string | lets rules check `resource.data.studentUid == request.auth.uid` |
| `status` | `"active" \| "waitlisted" \| "cancelled"` | `waitlisted` = registered but not yet confirmed; an admin promotes it to `active` |
| `fullName`, `universityEmail`, `phone` | string | **denormalized snapshot** at registration time — avoids N+1 reads when rendering a Sport Admin's registration table; accept that it won't reflect later profile edits |
| `faculty` | string \| null | **denormalized snapshot** from `students/{indexNo}` at registration time |
| `gender` | `"Male" \| "Female" \| null` | **denormalized snapshot** from `students/{indexNo}` at registration time; lets Sport Admins filter registrations and auto-fill `team.gender` and default `rosterId` without reading `students/{indexNo}` |
| `registeredAt` | Timestamp |  |
| `cancelledAt` | Timestamp \| null |  |

*Design note:* nesting this under `students/{indexNo}/registrations/` was considered — it would make "my registrations" a trivial subcollection read. But a Sport Admin's "all registrations for my sport" query would then require a Collection Group Query across every student's subcollection. A flat top-level collection keeps both access patterns (student-centric and admin-centric) equally simple, which matches how this system is actually used.

### `adminAssignments/{assignmentId}`

Doc ID = `{indexNo}_{sportId}` composite — same duplicate-prevention pattern as registrations. Points at a **student**, since Sport Admins are students, not staff.

**One document per student and sport.** A student who manages two sports has two documents here, never one document holding a `sports` array: the composite ID, the duplicate check and the claims trigger all assume one sport per document. Status values are lower-case `active` / `revoked`.

| Field | Type | Notes |
| --- | --- | --- |
| `indexNo` | string | the student being assigned admin scope |
| `studentUid` | string |  |
| `adminName` | string | denormalized from `students/{indexNo}` |
| `sportId`, `sportName` | string | denormalized |
| `assignedBy` | uid | the Super Admin who granted this |
| `status` | `"active" \| "revoked"` |  |
| `assignedAt` / `revokedAt` | Timestamp |  |

This collection is the source of truth a Cloud Function watches to recompute each student's `sportIds` custom claim whenever an assignment is created or revoked.

### `activityLog/{logId}` — optional, append-only

Backs the "Recent Admin Activity" feed on the Super Admin dashboard. Not required by any functional requirement — treat as a Sprint 7/8 nice-to-have, not MVP.

| Field | Type | Notes |
| --- | --- | --- |
| `actorUid`, `actorName` | string | who made the change |
| `action` | string | e.g. `"roster.update"` |
| `sportId` | string \| null |  |
| `targetId` | string \| null | ID of the document that was changed |
| `previousValue` / `newValue` | map \| null | changed fields only, for audit and rollback |
| `ipAddress` | string \| null | written server-side only, via the Admin SDK |
| `timestamp` | Timestamp |  |

### Naming and type conventions

Code and this document must spell fields identically. Stored documents hold Firestore Timestamps; API routes convert them to ISO strings for the UI, so UI types differ from stored types only at that boundary.

| Concept | Use | Not | Why |
| --- | --- | --- | --- |
| Student index number | `indexNo` | `indexNumber` | one spelling in every collection |
| Sport reference | `sportId` (the slug) | `sport` (display name) | names change, IDs do not; `sportName` is a denormalized copy for display |
| Roster reference | `rosterId` (the slug) | `roster`, `squad`, `teamType` | roster display names change (`"Men's Team A"`), slugs do not; `rosterName` is denormalized only in `team_history` |
| Gender value | `gender` (`"Male" \| "Female"`, plus `"Mixed"` on `rosters`/`team_history`) | `sex`, `"Men"`, `"Women"` | one field name and enum across `students`, `registrations`, `rosters`, `team`, and `team_history` |
| Phone number | `phone` | `mobile` | matches `students` |
| Registration time | `registeredAt` (Timestamp) | `registeredDate` (string) | sortable and indexable |
| Status values | lower-case, e.g. `active`, `revoked` | `Active`, `Inactive` | rules compare exact strings |
| Document IDs | strings (slugs or composites) | `number` | Firestore IDs are always strings |

---

## 4. Access control matrix

| Collection | Public (unauth) | Student (self) | Sport Admin (assigned sport) | Super Admin |
| --- | --- | --- | --- | --- |
| `students/{indexNo}` | ✗ | own doc only | ✗ | read/write all |
| `superAdmins/{uid}` | ✗ | ✗ | ✗ | own doc, read-only (managed manually otherwise) |
| `sports/{id}` | read if `status=active` | read | read/write own sport(s) | read/write all |
| `sports/{id}/rosters/*` | read if `status=active` | read if `status=active` | read/write own sport | read/write all |
| `sports/{id}/team/*` | read | read | write own sport | write all |
| `sports/{id}/teamPrivate/*` | ✗ | ✗ | read/write own sport | read/write all |
| `sports/{id}/practiceSessions/*` | read | read | write own sport | write all |
| `sports/{id}/events/*` (also read as collection group `events`) | read | read | write own sport | write all |
| `team_history/*` | ✗ direct; public shape via API route | ✗ direct; public shape via API route | create and read own sport, no update or delete | create and read all |
| `registrations/*` | ✗ | own docs only | read docs for own sport; write `status` only | read/write all |
| `adminAssignments/*` | ✗ | read own | read own | read/write all |
| `otpVerifications/*` | ✗ | server-only, via Admin SDK | ✗ | ✗ |

Authorization checks should read `request.auth.token.sportIds` (from custom claims) rather than performing a `get()` against Firestore inside a rule — claims are already on the token, so this avoids an extra read (and its latency/cost) on every single request.

**Security rule validation additions (Revision 3):**
* `firestore/rules/rosters.rules` — validate `request.resource.data.id == rosterId`, `request.resource.data.gender in ['Male', 'Female', 'Mixed']`, `request.resource.data.status in ['active', 'inactive']`, and `request.resource.data.displayOrder is int`.
* `firestore/rules/team.rules` — validate `request.resource.data.rosterId is string && request.resource.data.rosterId.size() > 0` and `request.resource.data.gender in ['Male', 'Female']` on `create` and `update`.

---

## 5. Denormalization & counters

Three deliberate denormalizations, each justified by read-pattern frequency or historical immutability:

1. **`sports/{id}.stats.registrationsCount` / `.teamMembersCount`** — updated via a Cloud Function trigger (or server transaction) on `registrations` and `sports/{id}/team` writes, rather than counted live on every dashboard load. Avoids an aggregation query every time a sport card renders. `teamMembersCount` remains the combined total across all rosters of the sport so existing cards and counters stay unchanged.
2. **`registrations.fullName` / `.universityEmail` / `.phone` / `.faculty` / `.gender`** — snapshotted at registration time rather than joined from `students/{indexNo}` on read. Avoids N+1 reads when an admin's registration table renders and allows auto-filling `team.gender` and suggested `rosterId` without giving Sport Admins read access to `students/{indexNo}`. Tradeoff: if a student edits their phone number after registering, the registration record won't reflect it. Acceptable for an academic-year-scoped system; flag in the handover docs if the department later wants live sync.
3. **`team_history.rosterName` / `.gender`** — snapshotted from `rosters/{rosterId}` when archiving a season so historical records remain self-contained and accurate even if the live roster is later renamed or deactivated.

---

## 6. Composite indexes to pre-create

| Collection | Fields | Supports |
| --- | --- | --- |
| `registrations` | `indexNo, status` | student's active registrations |
| `registrations` | `sportId, status` | admin's filtered registration list |
| `registrations` | `sportId, registeredAt desc` | "recent registrations" widget |
| `rosters` (subcollection) | `status, displayOrder` | public active roster tabs ordered cleanly per sport |
| `team` (subcollection) | `rosterId, status` | active member list for a specific roster (`male`, `female`, `male-a`, etc.) |
| `adminAssignments` | `sportId, status` | who manages a given sport |
| `adminAssignments` | `indexNo, status` | a student's own assignments |
| `events` (collection-group scope) | `status, date` | Upcoming / Past tab split and the global events feed |

Commit these indexes as `firestore.indexes.json` and the access matrix in §4 as `firestore.rules`. Without the first, the admin queries fail; without the second, privacy is not enforced. Note that Firestore excludes documents missing an indexed field from any query using that index — backfill `rosterId` and `gender` on existing `team` documents before relying on the `(rosterId, status)` index in production.

No full-text search index (e.g. Algolia/Typesense) is needed for the sport search/browse feature — at campus scale (a few dozen sports) a client-side filter over the already-small `sports` collection is simpler. Revisit only if the catalog grows into the hundreds.

---

## 7. Summary: what changed from the first draft

1. **Removed the `staff` collection** — Sport Admins are students (`students/{indexNo}` + `sportIds` claim), not a separate account type. Only the Super Admin is genuinely staff, now in `superAdmins/{uid}`.
2. **`adminAssignments` now keys on `indexNo`**, not a staff `uid` — it assigns scope to a student account.
3. **Email domain validation widened** to accept any subdomain ending in `sab.ac.lk`, not just `ms.sab.ac.lk`.
4. **Login decoupled from the real university email** (recommended Approach B) — a synthetic internal email backs the Firebase Auth account; the real `sab.ac.lk` address is used only for OTP delivery, so domain inconsistency across faculties no longer affects login.

---

## 8. Revision 2 — changes from the implementation analysis

The plan was updated to match the database analysis report of 2026-10-17. Code fixes the report lists (email validator, custom-claims reading in `useAuth`, synthetic-email login, OTP storage, composite registration ID) are implementation work and are not tracked here.

| Area | Change |
| --- | --- |
| `students` | added `academicYear`, `enrollmentYear`, `emergencyContact` |
| `superAdmins` | added `updatedAt` |
| `otpVerifications` | rule added: persist in Firestore, never in server memory |
| `sports` | added stored `slug` |
| `team` | added `faculty`, `batch` |
| `teamPrivate` | new admin-only subcollection holding `contactNumber` |
| `practiceSessions` | added `sessionType` |
| `events` | decided: subcollection plus collection-group query; added `sportId`, `sportName`, `isPosted`, `postImage`, `postedAt` |
| `team_history` | new top-level collection, immutable yearly roster snapshots |
| `registrations` | added `waitlisted` status; composite-ID creation rule stated |
| `adminAssignments` | one-document-per-sport rule stated |
| `activityLog` | added `targetId`, `previousValue`, `newValue`, `ipAddress` |
| Conventions, access matrix, indexes | new naming table; rows added for `teamPrivate`, `team_history`, events collection group |

---

## 9. Revision 3 — Boys' & Girls' team separation (`gender` field)

To separate each sport's team into a Boys' Team and a Girls' Team without changing collection paths:

- **`registrations/{regId}`**: added `gender` (`"Male" | "Female" | null`), snapshotted from `students/{indexNo}.gender` at registration time (`null` if missing or invalid).
- **`sports/{sportId}/team/{memberId}`**: added `gender` (`"Male" | "Female" | null`), required on new roster entries and nullable on legacy records.
- **Deferred**: `rosterId` and a `rosters` subcollection are deferred; teams are partitioned by `gender` on `sports/{sportId}/team`.
## 9.1. Revision 3 — Multi-roster support (Male, Female & future squads)

Added first-class support for Male and Female rosters — and future multi-squad splits such as Team A, Team B, or Freshers — without breaking existing `team` / `teamPrivate` paths, counters, or authorization claims.

| Area | Change |
| --- | --- |
| `sports/{sportId}/rosters/{rosterId}` | new metadata subcollection defining each sport's rosters (`male`, `female`, `male-a`, `male-b`, etc.) with `name`, `gender`, `displayOrder`, and `status` |
| `sports/{sportId}/team/{memberId}` | kept single subcollection; added required `rosterId` and `gender` (`"Male" \| "Female"`); scoped Captain/Vice Captain uniqueness per `(sportId, rosterId)` |
| `sports/{sportId}/practiceSessions/{sessionId}` | added optional nullable `rosterId` for squad-specific sessions |
| `registrations/{regId}` | added nullable `gender` snapshot from `students/{indexNo}` for admin filtering and roster auto-fill |
| `team_history/{docId}` | updated doc ID format to `{sportSlug}_{yearSlug}_{rosterId}` and added `rosterId`, `rosterName`, and `gender` (nullable for legacy pre-Revision-3 archives) |
| Delete cascade | added `rosters` subcollection to resumable `deleteSport` cascade |
| Conventions, access matrix, indexes | added `rosterId` and `gender` conventions; added `rosters` row to access matrix; added `rosters (status, displayOrder)` and `team (rosterId, status)` composite indexes |

### Migration & Rollout Checklist (for existing deployments)
1. **Seed default rosters:** run a one-time Admin SDK script that creates `sports/{sportId}/rosters/male` (`"Men's Team"`, `displayOrder: 1`) and `sports/{sportId}/rosters/female` (`"Women's Team"`, `displayOrder: 2`) for every existing sport.
2. **Backfill `registrations`:** populate `gender` on existing `registrations/{regId}` docs from `students/{indexNo}.gender`; treat `gender: null` safely in Zod read schemas until backfilled.
3. **Backfill `team`:** populate `gender` from `students/{linkedIndexNo}.gender` and assign `rosterId` (`"male"` or `"female"`) on every existing `sports/{sportId}/team/{memberId}` doc before switching UI queries to use the `(rosterId, status)` index.
4. **Deploy rules & indexes:** deploy `firestore/rules/rosters.rules`, updated `team.rules`, and the two new composite indexes via `pnpm rules:build && firebase deploy --only firestore:rules,firestore:indexes`.
5. **Preserve legacy `team_history`:** no destructive migration is required — accept `rosterId: null`, `rosterName: null`, and `gender: null` on reads so existing `{sportSlug}_{yearSlug}` records continue rendering alongside new `{sportSlug}_{yearSlug}_{rosterId}` snapshots.
