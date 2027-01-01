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

**Registration:** student submits Full Name, Index Number, DOB, Gender, University Email, Other Email (optional), Phone, Password → account created → OTP sent to the university email → student verifies → account becomes active.

**Login:** student enters Index Number + Password only.

**Open decision — email domain handling:** University email domains are not uniform: some students have `@ms.sab.ac.lk`, others `@sab.ac.lk` or other subdomains. `sab.ac.lk` is the only universal part. This breaks a purely client-side "derive the email from the index number" login shortcut if the subdomain varies unpredictably by faculty.

Two valid approaches — **pick one before building the auth routes:**

| Approach | How it works | Tradeoff |
| --- | --- | --- |
| A. Stored-email lookup | Client reads `students/{indexNo}` (public, returns only enough to know the account exists) to get the real university email, then calls `signInWithEmailAndPassword` with it | Simple, but leaks index-number existence to an unauthenticated read unless rules are scoped tightly (return existence only, not PII) |
| B. Synthetic internal email (**recommended**) | Firebase Auth account is created with a synthetic address like `{indexNo}@students.portal.internal`; the real `sab.ac.lk` address is stored separately and used **only** for OTP delivery | Fully decouples login from however the university's real domains vary; no lookup read needed at login; the real university email is never used as an Auth credential, just a verification channel |

This document assumes **Approach B** going forward. If you choose A instead, add a Security Rule allowing an unauthenticated `get()` on `students/{indexNo}` restricted to a single non-sensitive field (e.g. via a separate `studentEmailLookup/{indexNo}` collection holding only the email, not the full profile).

Email format validation (accepts any subdomain, always ends `sab.ac.lk`):

```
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
| `expiresAt` | Timestamp | set a Firestore TTL policy on this field so expired docs auto-delete |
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
| `stats.teamMembersCount` | number | denormalized counter |
| `createdBy` | uid | Super Admin who created it |
| `createdAt` / `updatedAt` | Timestamp |  |

### `sports/{sportId}/team/{memberId}` — subcollection

Public roster. **Deliberately not linked to `registrations`** — this is what enforces FR06/FR07 (registration ≠ team membership).

| Field | Type | Notes |
| --- | --- | --- |
| `fullName` | string |  |
| `position` | string |  |
| `jerseyNumber` | string \| null |  |
| `faculty` | string \| null |  |
| `batch` | string \| null | e.g. `"2nd Year"` |
| `role` | `"Captain" \| "Vice Captain" \| "Member" \| "Development"` |  |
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

Admin-only companion to `team/{memberId}`, with the same doc ID. Firestore rules apply per document, so a field that must stay hidden from the public roster cannot sit inside the public `team` doc.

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

Immutable yearly snapshot of a sport's roster, saved by an admin at season end. Doc ID = `{sportSlug}_{yearSlug}` (e.g. `football_2024-2025`). The write rejects an existing ID, so a saved year is never overwritten.

| Field | Type | Notes |
| --- | --- | --- |
| `id` | string | mirrors the doc ID |
| `sport` | string | display name, e.g. `"Football"` |
| `year` | string | e.g. `"2024/2025"` |
| `createdAt` | Timestamp | set once, never changed |
| `savedBy` | string \| null | actor name, denormalized |
| `memberCount` | number | denormalized count |
| `members` | array of member snapshots | shape below |

Member snapshot (one entry in `members`):

| Field | Type | Notes |
| --- | --- | --- |
| `id` | number \| string | sequential within the record |
| `name` | string |  |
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
| `gender` | `"Male" \| "Female" \| null` | **denormalized snapshot** from `students/{indexNo}` at registration time (`null` if missing or invalid) |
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
| `sports/{id}/team/*` | read | read | write own sport | write all |
| `sports/{id}/teamPrivate/*` | ✗ | ✗ | read/write own sport | read/write all |
| `sports/{id}/practiceSessions/*` | read | read | write own sport | write all |
| `sports/{id}/events/*` (also read as collection group `events`) | read | read | write own sport | write all |
| `team_history/*` | ✗ direct; public shape via API route | ✗ direct; public shape via API route | create and read own sport, no update or delete | create and read all |
| `registrations/*` | ✗ | own docs only | read docs for own sport; write `status` only | read/write all |
| `adminAssignments/*` | ✗ | read own | read own | read/write all |
| `otpVerifications/*` | ✗ | server-only, via Admin SDK | ✗ | ✗ |

Authorization checks should read `request.auth.token.sportIds` (from custom claims) rather than performing a `get()` against Firestore inside a rule — claims are already on the token, so this avoids an extra read (and its latency/cost) on every single request.

---

## 5. Denormalization & counters

Two deliberate denormalizations, both justified by read-pattern frequency:

1. **`sports/{id}.stats.registrationsCount` / `.teamMembersCount`** — updated via a Cloud Function trigger on `registrations` and `sports/{id}/team` writes, rather than counted live on every dashboard load. Avoids an aggregation query every time a sport card renders.
2. **`registrations.fullName` / `.universityEmail` / `.phone`** — snapshotted at registration time rather than joined from `students/{indexNo}` on read. Avoids N+1 reads when an admin's registration table renders. Tradeoff: if a student edits their phone number after registering, the registration record won't reflect it. Acceptable for an academic-year-scoped system; flag in the handover docs if the department later wants live sync.

---

## 6. Composite indexes to pre-create

| Collection | Fields | Supports |
| --- | --- | --- |
| `registrations` | `indexNo, status` | student's active registrations |
| `registrations` | `sportId, status` | admin's filtered registration list |
| `registrations` | `sportId, registeredAt desc` | "recent registrations" widget |
| `adminAssignments` | `sportId, status` | who manages a given sport |
| `adminAssignments` | `indexNo, status` | a student's own assignments |
| `events` (collection-group scope) | `status, date` | Upcoming / Past tab split and the global events feed |

Commit these indexes as `firestore.indexes.json` and the access matrix in §4 as `firestore.rules`. Without the first, the admin queries fail; without the second, privacy is not enforced.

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
