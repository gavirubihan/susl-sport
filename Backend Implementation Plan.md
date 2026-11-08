# Backend Implementation Plan

## Campus Sports Information & Management Portal — IS5109, Group 09

This plan splits the backend across six members so each person owns separate folders, collections and Firestore rules, and nobody edits another member's files. It builds on the Database Structure document (revision 2) and on the hybrid approach we agreed: **API routes only for authentication, public data and the few operations that need the Firebase Admin SDK; everything a Sport Admin or Super Admin does day to day goes straight to Firestore through rules-enforced service functions.**

Members are written as **M1–M6** so you can assign names later.

---

## 1. Architecture at a glance

| Layer | Runs where | Used for | Security boundary |
| --- | --- | --- | --- |
| API routes (`app/api/**`) | Vercel function + Firebase Admin SDK | OTP and registration, public reads (cached), student sport registration, admin assignment and claims, sport delete cascade, Cloudinary signing | The Admin SDK **bypasses Firestore rules**, so every route must check the caller itself (`requireUser`) |
| Services (`lib/services/**`) | Browser + Firebase client SDK | All Sport Admin and Super Admin CRUD, student profile edits | Firestore Security Rules, custom claims, and the `adminAssignments` check |
| Rules (`firestore/rules/**`) | Firestore | Authorization for every direct read and write | Tested in the emulator before any UI depends on them |

### Route budget: 11 routes

Keeping the count low protects you on the Vercel Hobby plan. One `route.ts` serves several methods.

| Route | Methods | Caller | Owner |
| --- | --- | --- | --- |
| `/api/auth/register` | POST | public | M2 |
| `/api/auth/send-otp` | POST | public | M2 |
| `/api/auth/verify-otp` | POST | public | M2 |
| `/api/auth/logout-all` | POST | signed-in user | M2 |
| `/api/sports` | GET | public | M3 |
| `/api/sports/[sportId]` | GET public, DELETE Super Admin |  | M3 |
| `/api/events` | GET | public | M6 |
| `/api/team-history` | GET | public | M5 |
| `/api/registrations` | GET, POST, PATCH | student | M4 |
| `/api/admin-assignments` | POST, DELETE | Super Admin | M6 |
| `/api/upload-signature` | POST | admin or student | M1 |

Changes to your current folder tree:

- **Remove** `api/auth/resend-otp`. `send-otp` handles both the first send and a resend under the same cooldown, so one route is enough.
- **Add** `api/auth/logout-all` (the profile page's "Log out of all devices" needs `revokeRefreshTokens`, which only the Admin SDK can call).
- **Add** `api/events` (home-page feed) and `api/upload-signature` (Cloudinary).

---

## 2. Ground rules that prevent clashes

1. **One owner per folder and file** (§4). `.github/CODEOWNERS` forces a review from the owner on any change.
2. **One writer per collection.** Only the owning domain writes to a collection. Other domains call the owner's exported function instead (§9).
3. **Contracts first.** In week B1 each owner merges `lib/contracts/<domain>.ts` (Zod schemas and inferred types) and exported function **stubs** that throw `NotImplemented`. Nobody waits on anyone, because the signatures already exist.
4. **Rules and indexes live in per-collection partial files** that a script merges into the deployable `firestore.rules` and `firestore.indexes.json`. Nobody edits the same file, and the generated files are git-ignored.
5. **Server code never reaches the browser.** Every file in `lib/server/**` starts with `import "server-only"`.
6. **Branches** are `be/<member>/<task-id>`, pull requests stay under about 400 lines, the owner reviews, and `main` is protected: CI must pass typecheck, lint and rules tests.
7. **Need something in another member's area?** Open an issue or a pull request to the owner. Do not edit their files.

---

## 3. The six work packages

|  | Package | Writes collections | API routes | Client services | Rules partials |
| --- | --- | --- | --- | --- | --- |
| **M1** | Platform, security framework, DevOps | `rateLimits` | `upload-signature` | `cloudinary` | `_helpers`, `rateLimits` |
| **M2** | Identity and authentication | `students`, `otpVerifications`, `superAdmins` | `auth/*` (4) | `auth`, `studentProfile` | `students`, `superAdmins`, `otpVerifications` |
| **M3** | Sports catalog | `sports` | `sports`, `sports/[sportId]` | `sportsAdmin` | `sports` |
| **M4** | Registrations (student and admin sides) | `registrations` | `registrations` | `registrations` | `registrations` |
| **M5** | Roster and season history | `sports/{id}/team`, `teamPrivate`, `team_history` | `team-history` | `roster`, `history` | `team`, `teamPrivate`, `teamHistory` |
| **M6** | Assignments, timetable, events, activity | `adminAssignments`, `practiceSessions`, `events`, `activityLog` | `admin-assignments`, `events` | `assignments`, `timetable`, `events`, `activity` | `adminAssignments`, `practiceSessions`, `events`, `activityLog` |

M1 carries the heaviest week at the start (everyone depends on the framework) and the lightest load later, so M1 also runs integration testing, CI and deployment.

---

## 4. File ownership map

| Path | Owner |
| --- | --- |
| `lib/api/**` (`handler`, `errors`, `rateLimit`) | M1 |
| `lib/server/firebaseAdmin.ts`, `lib/server/auth.ts` (`requireUser`, `requireSuperAdmin`) | M1 |
| `app/api/upload-signature/**`, `lib/services/cloudinary.ts` | M1 |
| `firestore/rules/_helpers.rules`, `scripts/build-*.mjs`, `.github/**`, `firestore/tests/_setup.ts` | M1 |
| `app/api/auth/**`, `lib/server/{otp,email,claims}.ts`, `lib/services/{auth,studentProfile}.ts`, `lib/contracts/auth.ts` | M2 |
| `app/api/sports/**`, `lib/server/sports.ts`, `lib/services/sportsAdmin.ts`, `lib/contracts/sports.ts` | M3 |
| `app/api/registrations/**`, `lib/server/registrations.ts`, `lib/services/registrations.ts`, `lib/contracts/registrations.ts` | M4 |
| `app/api/team-history/**`, `lib/server/teamHistory.ts`, `lib/services/{roster,history}.ts`, `lib/contracts/roster.ts` | M5 |
| `app/api/events/**`, `app/api/admin-assignments/**`, `lib/server/{assignments,events,activity}.ts`, `lib/services/{assignments,timetable,events,activity}.ts`, `lib/contracts/{assignments,events}.ts` | M6 |
| `firestore/rules/<collection>.rules`, `firestore/indexes/<domain>.json`, `firestore/tests/<collection>.test.ts` | the collection's owner (§3) |
| `scripts/seed/<domain>.ts` | the domain owner; `scripts/seed/index.ts` runs them all (M1) |

The frontend (pages, components, hooks) is outside this plan. UI developers import only `lib/contracts/**` and `lib/services/**`.

---

## 5. Shared foundation (M1)

Everyone codes against these, so M1 merges them first.

**Response envelope.** Success is `{ ok: true, data }`. Failure is `{ ok: false, error: { code, message, fields? } }`.

| Status | Codes |
| --- | --- |
| 400 | `VALIDATION_ERROR`, `OTP_INVALID`, `OTP_EXPIRED` |
| 401 | `UNAUTHENTICATED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `INDEX_ALREADY_REGISTERED`, `EMAIL_IN_USE`, `ALREADY_REGISTERED`, `ASSIGNMENT_EXISTS` |
| 429 | `RATE_LIMITED`, `OTP_COOLDOWN`, `OTP_LOCKED` |
| 502 | `EMAIL_SEND_FAILED` |
| 500 | `INTERNAL` |

**Route wrapper and errors** (`lib/api/errors.ts`, `lib/api/handler.ts`). Every route uses `route(...)`, so error handling and the envelope never differ between members.

```ts
// lib/api/errors.ts
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string,
              public fields?: Record<string, string>, public extra?: Record<string, unknown>) {
    super(message);
  }
}
export const Errors = {
  validation: (fields: Record<string, string>) => new ApiError(400, "VALIDATION_ERROR", "Invalid input", fields),
  unauthenticated: () => new ApiError(401, "UNAUTHENTICATED", "Sign in required"),
  forbidden: () => new ApiError(403, "FORBIDDEN", "You are not allowed to do this"),
  notFound: (what = "Resource") => new ApiError(404, "NOT_FOUND", `${what} not found`),
  conflict: (code: string, message: string) => new ApiError(409, code, message),
  tooMany: (code = "RATE_LIMITED", retryAfterSec?: number) =>
    new ApiError(429, code, "Too many attempts", undefined, { retryAfterSec }),
};
```

```ts
// lib/api/handler.ts
import { NextRequest, NextResponse } from "next/server";
import { ZodError, ZodSchema } from "zod";
import { ApiError, Errors } from "./errors";

type Ctx<P> = { params: P | Promise<P> };

export function route<P = Record<string, string>>(
  fn: (req: NextRequest, params: P) => Promise<unknown>,
  opts: { status?: number; cache?: string } = {},
) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      const data = await fn(req, await ctx.params);
      return NextResponse.json({ ok: true, data }, {
        status: opts.status ?? 200,
        headers: opts.cache ? { "Cache-Control": opts.cache } : undefined,
      });
    } catch (e) {
      const err = e instanceof ZodError
        ? Errors.validation(Object.fromEntries(e.issues.map((i) => [i.path.join("."), i.message])))
        : e instanceof ApiError ? e : null;
      if (!err) {
        console.error(e); // never log OTP codes, passwords or tokens
        return NextResponse.json({ ok: false, error: { code: "INTERNAL", message: "Something went wrong" } }, { status: 500 });
      }
      return NextResponse.json(
        { ok: false, error: { code: err.code, message: err.message, fields: err.fields, ...err.extra } },
        { status: err.status },
      );
    }
  };
}

export async function parseBody<T>(req: NextRequest, schema: ZodSchema<T>): Promise<T> {
  const json = await req.json().catch(() => { throw Errors.validation({ body: "Invalid JSON" }); });
  return schema.parse(json);
}
```

**Caller verification** (`lib/server/auth.ts`). Unverified students have no custom claims, so this helper rejects them automatically.

```ts
import "server-only";
import { adminAuth, adminDb } from "./firebaseAdmin";
import { Errors } from "@/lib/api/errors";

export type Caller = { uid: string; role: "student" | "superAdmin"; indexNo?: string; sportIds: string[] };

export async function requireUser(req: Request, opts: { role?: Caller["role"]; checkRevoked?: boolean } = {}): Promise<Caller> {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) throw Errors.unauthenticated();
  let decoded;
  try { decoded = await adminAuth.verifyIdToken(header.slice(7), opts.checkRevoked ?? false); }
  catch { throw Errors.unauthenticated(); }
  const role = decoded.role as Caller["role"] | undefined;
  if (!role) throw Errors.forbidden();                      // account not verified yet
  if (opts.role && role !== opts.role) throw Errors.forbidden();
  return { uid: decoded.uid, role, indexNo: decoded.indexNo, sportIds: decoded.sportIds ?? [] };
}

// Super Admin routes also confirm the staff record is still active.
export async function requireSuperAdmin(req: Request): Promise<Caller> {
  const caller = await requireUser(req, { role: "superAdmin", checkRevoked: true });
  const snap = await adminDb.doc(`superAdmins/${caller.uid}`).get();
  if (snap.get("status") !== "active") throw Errors.forbidden();
  return caller;
}
```

**Rate limiting** (`lib/api/rateLimit.ts`, M1). Hobby has no Redis, so counters live in a server-only `rateLimits/{sha256(key)}` document (`count`, `windowStart`, `expiresAt` with a TTL policy). Signature: `rateLimit(key: string, { limit: number, windowSec: number })`, which throws `Errors.tooMany("RATE_LIMITED", retryAfter)`. Used by registration (per IP) and OTP (per index number).

**Rules helpers** (`firestore/rules/_helpers.rules`). Every partial uses these and nothing else for authorization.

```
function signedIn() { return request.auth != null; }
function role() { return signedIn() && 'role' in request.auth.token ? request.auth.token.role : null; }
function isStudent() { return role() == 'student'; }
function myIndexNo() { return request.auth.token.indexNo; }

function isSuperAdmin() {
  return role() == 'superAdmin'
    && get(/databases/$(database)/documents/superAdmins/$(request.auth.uid)).data.status == 'active';
}
// The claim says who the user is; the assignment document is the live source of truth,
// so a revoked admin loses write access immediately, not when the token refreshes.
function isSportAdmin(sportId) {
  return isStudent()
    && sportId in request.auth.token.sportIds
    && get(/databases/$(database)/documents/adminAssignments/$(myIndexNo() + '_' + sportId)).data.status == 'active';
}
function isAdminOf(sportId) { return isSuperAdmin() || isSportAdmin(sportId); }
function changedOnly(keys) { return request.resource.data.diff(resource.data).affectedKeys().hasOnly(keys); }
```

**Build scripts** (`scripts/build-rules.mjs`, `scripts/build-indexes.mjs`). They run before the emulator, tests and deploy.

```js
// scripts/build-rules.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = "firestore/rules";
const helpers = readFileSync(`${dir}/_helpers.rules`, "utf8");
const parts = readdirSync(dir)
  .filter((f) => f.endsWith(".rules") && !f.startsWith("_")).sort()
  .map((f) => `\n  // ===== ${f} =====\n${readFileSync(`${dir}/${f}`, "utf8")}`);
writeFileSync("firestore.rules",
  `rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n${helpers}\n${parts.join("\n")}\n  }\n}\n`);
```

```js
// scripts/build-indexes.mjs
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const indexes = readdirSync("firestore/indexes").filter((f) => f.endsWith(".json"))
  .flatMap((f) => JSON.parse(readFileSync(`firestore/indexes/${f}`, "utf8")));
writeFileSync("firestore.indexes.json", JSON.stringify({ indexes, fieldOverrides: [] }, null, 2));
```

Add `firestore.rules` and `firestore.indexes.json` to `.gitignore`, and add npm scripts `rules:build`, `emulators`, `test:rules`, `test:api`.

**`.github/CODEOWNERS`** (replace `@m1`… with the real GitHub handles):

```
/lib/api/                      @m1
/lib/server/firebaseAdmin.ts   @m1
/lib/server/auth.ts            @m1
/app/api/upload-signature/     @m1
/firestore/rules/_helpers.rules @m1
/scripts/ /.github/            @m1
/app/api/auth/                 @m2
/lib/server/otp.ts /lib/server/email.ts /lib/server/claims.ts @m2
/app/api/sports/ /lib/server/sports.ts /lib/services/sportsAdmin.ts @m3
/app/api/registrations/ /lib/server/registrations.ts /lib/services/registrations.ts @m4
/app/api/team-history/ /lib/server/teamHistory.ts /lib/services/roster.ts /lib/services/history.ts @m5
/app/api/events/ /app/api/admin-assignments/ @m6
/lib/server/assignments.ts /lib/server/events.ts /lib/server/activity.ts @m6
```

Add the per-collection lines for `firestore/rules/`, `firestore/indexes/` and `firestore/tests/` following §3.

---

## 6. API specification

All bodies are validated with Zod from `lib/contracts/<domain>.ts`. "Auth" means a Firebase ID token in `Authorization: Bearer <token>`. Sign-in itself is client-side (`signInWithEmailAndPassword` with the synthetic email), so there is no login route.

### 6.1 Authentication (M2)

**POST `/api/auth/register`** — public, rate limit 5 per hour per IP.

- **Body:** `fullName` (3–100 chars), `indexNo` (uppercased; `^\d{2}[A-Z]{2,4}\d{4}$`), `dob` (ISO date, not in the future), `gender` (`Male` | `Female`), `universityEmail` (lowercased; must match the `sab.ac.lk` pattern), `otherEmail?`, `phone` (9 digits), `password` (8+ characters, at least 3 of: upper, lower, digit, symbol).
- **Extra rule:** if the domain is `ms.sab.ac.lk`, the part before `@` must equal the index number (see §14, decision 5).
- **Steps:** validate → reject if `students/{indexNo}` is `active` (409) → reject if another student already holds `universityEmail` (409 `EMAIL_IN_USE`) → create the Firebase Auth user with the synthetic email `{indexNo lowercase}@<AUTH_EMAIL_DOMAIN>` → write `students/{indexNo}` with `status: pending_verification`, `emailVerified: false` (if this fails, delete the Auth user) → `issueOtp` → email the code.
- **Pending re-registration:** if the index is still `pending_verification`, update the profile and password and issue a new code instead of failing.
- **201:** `{ indexNo, maskedEmail, otpExpiresInSec: 600, resendAfterSec: 45 }`.
- **Errors:** `VALIDATION_ERROR`, `INDEX_ALREADY_REGISTERED`, `EMAIL_IN_USE`, `RATE_LIMITED`, `EMAIL_SEND_FAILED` (account stays pending; the UI offers resend).

**POST `/api/auth/send-otp`** — public. Used for the first send, resend, and password reset.

- **Body:** `{ indexNo, purpose: "email_verification" | "password_reset" }`.
- **Rules:** `email_verification` only for `pending_verification` accounts; `password_reset` only for `active` ones. Cooldown 45 s and 5 per hour per index number, enforced with `rateLimit` (not the OTP document, so existence is not revealed).
- **200 always** for valid input, with `{ resendAfterSec: 45 }`, whether or not the account exists. Only the cooldown and rate-limit errors differ.

**POST `/api/auth/verify-otp`** — public.

- **Body:** `{ indexNo, purpose, code (6 digits), newPassword? }`. `newPassword` is required when `purpose` is `password_reset`.
- **`email_verification`:** on success delete the OTP, set `students.status = active` and `emailVerified = true`, then set claims `{ role: "student", indexNo, sportIds: [] }`.
- **`password_reset`:** on success `updateUser(uid, { password })` and `revokeRefreshTokens(uid)`.
- **200:** `{ verified: true }`.
- **Errors:** `OTP_INVALID` (includes `attemptsLeft`), `OTP_EXPIRED`, `OTP_LOCKED` (5 failed attempts; request a new code).

**POST `/api/auth/logout-all`** — signed-in user. Calls `revokeRefreshTokens(uid)`. **200:** `{ revoked: true }`. The client then signs out.

### 6.2 Public data (M3, M5, M6)

All public routes use `Cache-Control: public, s-maxage=…, stale-while-revalidate=…` and return public fields only (the allowlist lives in each contract file).

**GET `/api/sports`** (M3) — cache 300 s.

- **Query:** `q`, `participationType`, `venueType`, `sort=name|popularity`.
- **Returns** active sports: `{ slug, name, description, participationType, venueType, coverImageUrl, memberCount }`. `memberCount` is the number of `active` registrations, computed with `count()` aggregation queries in parallel (no stored counters).

**GET `/api/sports/[sportId]`** (M3) — cache 300 s.

- **Returns** `{ sport, team, practiceSessions, events }`.
- `sport` includes `coachName`, `contactEmail`, `contactPhone`.
- `team` lists **active** members only, with `fullName, position, jerseyNumber, role, bio, appearances, preferredFoot, joinDate`. `publicContactEmail` appears only for the Captain. Never returned: `linkedIndexNo`, `addedBy`, `faculty`, `batch`, anything from `teamPrivate`.
- `practiceSessions` are sorted by weekday, then `startMinutes`. `events` are the next 20 upcoming and the last 10 past.
- **404** `NOT_FOUND` for missing or inactive sports.

**GET `/api/events`** (M6) — cache 120 s.

- **Query:** `scope=upcoming|past` (default `upcoming`), `sportId?`, `limit` (1–50, default 6).
- Upcoming = collection-group query on `events` where `status == "Scheduled"` and `date >= now`, ordered by `date` ascending. Past = `status == "Completed"`, `date` descending. Results are filtered to active sports.
- **Returns** `{ id, sportId, sportName, title, type, date, time, location, description, status, isPosted, postImage }`.

**GET `/api/team-history`** (M5) — cache 3600 s.

- **Query:** `sportId` (required), `year?`.
- **Returns** the `PublicHistoricalTeamRecord` shape: `{ id, sport, year, memberCount, members: [{ name, position, category, jerseyNumber }] }`. **`studentId`, `faculty`, `batch` and `contactNumber` are stripped**; the index number is private student data.

### 6.3 Student registration (M4)

Auth: `requireUser(req, { role: "student", checkRevoked: true })`.

**GET `/api/registrations`** — the caller's registrations: `[{ sportId, sportName, status, registeredAt }]`.

**POST `/api/registrations`** — body `{ sportId }`. **201:** `{ regId, status: "active" }`.

- Rejects with 404 if the sport is missing or inactive, 403 if the student is not `active`.
- Inside a transaction: if the document `registrations/{indexNo}_{sportId}` exists and is not `cancelled`, return 409 `ALREADY_REGISTERED`. If it exists and is `cancelled`, reactivate it (new `registeredAt`, clear `cancelledAt`). Otherwise create it with the denormalized name, email and phone snapshot.

**PATCH `/api/registrations`** — body `{ sportId, action: "cancel" }`. Sets `status: cancelled` and `cancelledAt` on the caller's own document. Idempotent: cancelling twice returns 200.

### 6.4 Administration (M6, M3, M1)

**POST `/api/admin-assignments`** — Super Admin (`requireSuperAdmin`). Body `{ indexNo, sportId }`.

- Checks the student is `active` and the sport exists.
- Transaction on `adminAssignments/{indexNo}_{sportId}`: 409 `ASSIGNMENT_EXISTS` if already `active`; reactivate if `revoked` (clear `revokedAt`); otherwise create.
- Then `syncSportIds(indexNo)` (M2) rewrites the student's claims, and `logActivity` records it.
- **200:** `{ assignment, claimsRefreshRequired: true }`. The assigned student's client calls `getIdToken(true)` after sign-in or on the next permission error.

**DELETE `/api/admin-assignments`** — Super Admin. Body `{ indexNo, sportId }`.

- Sets `status: revoked` and `revokedAt`, runs `syncSportIds`, then `revokeRefreshTokens(uid)`. Idempotent.
- Write access ends immediately because the rules check the assignment document, not only the claim.

**DELETE `/api/sports/[sportId]`** (M3) — Super Admin. Body `{ confirmName }` must equal the sport's name.

- **Why a server route:** the client SDK cannot recursively delete subcollections or clean up other collections.
- **Resumable, because a Hobby function has about 10 s:** each step is idempotent, the route stops at an 8 s budget, and returns 202 `{ remaining: ["registrations", ...] }` so the UI calls again.
- **Order:** 1) set `status: inactive` (hides it from the public at once) → 2) `revokeAllForSport` (M6), then `syncSportIds` for each affected student → 3) `deleteRegistrationsBySport` (M4) → 4) `deleteHistoryBySport` (M5) → 5) `recursiveDelete(sports/{id})` for team, teamPrivate, practiceSessions and events → 6) delete the Cloudinary cover → 7) write the sport document's own deletion and an `activityLog` entry.
- **200:** `{ deleted: true, counts }`.

**POST `/api/upload-signature`** (M1) — signed-in. Body `{ purpose: "sport-cover" | "sport-gallery" | "event-post" | "profile-photo", sportId? }`.

| Purpose | Who may request it | Folder (built by the server) |
| --- | --- | --- |
| `sport-cover`, `sport-gallery`, `event-post` | Super Admin, or Sport Admin of that `sportId` | `sports/{sportId}/…` |
| `profile-photo` | the student themselves | `profiles/{indexNo}` |

- The client never chooses the folder. The route signs `folder`, `timestamp` and `allowed_formats` (`jpg,png,webp`).
- **200:** `{ cloudName, apiKey, timestamp, signature, folder, allowedFormats }`. Set a maximum file size in the Cloudinary upload preset and re-check it in the client.

---

## 7. Firestore rules for the direct-SDK collections

Each partial uses only the helpers from §5 and ships with an emulator test file covering one allow case and one deny case for every cell below. "Never" means denied to clients; Admin SDK calls inside API routes bypass rules.

| Collection (owner) | Read | Create | Update | Delete |
| --- | --- | --- | --- | --- |
| `students` (M2) | own document (`myIndexNo()` equals the doc ID), or Super Admin | never (server only) | own document, only `fullName, otherEmail, phone, dob, gender, faculty, department, academicYear, enrollmentYear, photoURL, emergencyContact, updatedAt`; Super Admin may change `status` only | never |
| `superAdmins` (M2) | own document | never | never | never |
| `otpVerifications` (M2) | never | never | never | never |
| `sports` (M3) | public if `status` is `active`; admins of that sport and Super Admin always | Super Admin; doc ID must equal `slug`; `createdBy` is the caller | Super Admin: anything except `slug`, `createdBy`, `createdAt`. Sport Admin: only `description, coachName, contactEmail, contactPhone, coverImageUrl, coverImagePublicId, updatedAt` | never (use the DELETE route) |
| `sports/{id}/team` (M5) | public if `status` is `active`; admins of the sport always | admin of the sport; `addedBy` is the caller; `role` in the allowed list | admin of the sport | admin of the sport |
| `sports/{id}/teamPrivate` (M5) | admin of the sport | admin of the sport | admin of the sport | admin of the sport |
| `sports/{id}/practiceSessions` (M6) | public | admin of the sport; `day` in the weekday list; `startTime` and `endTime` in `HH:MM` 24-hour format (regex check) | admin of the sport | admin of the sport |
| `sports/{id}/events` (M6) | public, also as collection group `events` | admin of the sport; the `sportId` field equals the path's sport; `createdBy` is the caller | admin of the sport; `sportId` and `createdBy` unchanged | admin of the sport |
| `team_history` (M5) | admins of the record's `sportId` | admin of `sportId`, or Super Admin; doc ID equals `sportId + '_' + yearSlug` | never (immutable) | never |
| `registrations` (M4) | own (`studentUid` is the caller); admins of the record's `sportId` | never (server only) | admins of `sportId`, only `status` and `cancelledAt` | never |
| `adminAssignments` (M6) | Super Admin; a student reads their own (`indexNo` equals `myIndexNo()`) | never (server only) | never | never |
| `activityLog` (M6) | Super Admin | signed-in admin; `actorUid` is the caller; `timestamp` equals `request.time` | never | never |
| `rateLimits` (M1) | never | never | never | never |

**Two gotchas every owner must know**

1. **Rules are not filters.** A list query is rejected as a whole unless its constraints prove the caller may read every possible result. Admin queries must include `where("sportId", "==", id)`; public team queries must include `where("status", "==", "active")`.
2. **Every `get()` in a rule is a billed read.** `isSportAdmin` costs one read per write. That is fine at admin volume, so keep it out of public paths.

Sample partial (M4):

```
// firestore/rules/registrations.rules
match /registrations/{regId} {
  allow read: if signedIn()
    && (resource.data.studentUid == request.auth.uid || isAdminOf(resource.data.sportId));
  allow create, delete: if false;                 // created by POST /api/registrations
  allow update: if isAdminOf(resource.data.sportId)
    && changedOnly(['status', 'cancelledAt'])
    && request.resource.data.status in ['active', 'waitlisted', 'cancelled'];
}
```

The collection-group rule for the events feed sits in M6's `events.rules` at the top level of the partial:

```
match /{path=**}/events/{eventId} { allow read: if true; }
```

Indexes are split the same way. Sample for `firestore/indexes/events.json` (M6); M4 adds three `registrations` indexes and M6 two `adminAssignments` indexes from the Database Structure doc:

```json
[{ "collectionGroup": "events", "queryScope": "COLLECTION_GROUP",
   "fields": [{ "fieldPath": "status", "order": "ASCENDING" }, { "fieldPath": "date", "order": "ASCENDING" }] }]
```

---

## 8. Client service layer

Services call Firestore directly with the client SDK, convert Timestamps, validate with the owner's Zod contract, and return plain typed objects. The UI never touches a Firestore snapshot.

| Owner | File | Exports |
| --- | --- | --- |
| M1 | `cloudinary.ts` | `uploadImage(file, purpose, sportId?)`: gets a signature from `/api/upload-signature`, uploads straight to Cloudinary, returns `{ url, publicId }` |
| M2 | `auth.ts` | `loginWithIndex(indexNo, password)` (builds the synthetic email from `NEXT_PUBLIC_AUTH_EMAIL_DOMAIN`, signs in, and if the token has no `role` claim signs out and returns `NOT_VERIFIED`), `logout()`, `logoutAllDevices()`, `refreshClaims()`, `onSessionChange(cb)` |
| M2 | `studentProfile.ts` | `getMyProfile()`, `updateMyProfile(patch)`, `changePassword(current, next)` (re-authenticates first) |
| M3 | `sportsAdmin.ts` | `createSport`, `updateSportDetails`, `setSportStatus`, `deleteSport(sportId, confirmName)` (repeats while the route returns 202), `getSportCounts(sportId)`, `getSystemTotals()` (count queries) |
| M4 | `registrations.ts` | Student, through the API: `registerForSport`, `cancelMyRegistration`, `listMyRegistrations`. Admin, direct: `listSportRegistrations(sportId, { status, search, cursor })`, `setRegistrationStatus(regId, status)`, `listAllRegistrations({ sportId, status, search, cursor })` (Super Admin), `exportRegistrationsCsv(rows)` |
| M5 | `roster.ts` | `listRoster`, `addMember` (one batch writes `team` and `teamPrivate`), `updateMember`, `removeMember` (one batch deletes both) |
| M5 | `history.ts` | `saveSeasonSnapshot(sportId, year)` (reads both subcollections and writes `team_history`; the rules reject an existing ID), `listHistory(sportId)` |
| M6 | `assignments.ts` | `assignAdmin`, `revokeAdmin` (API), `listAssignments({ sportId? })` (direct), `searchStudents(prefix)` (Super Admin) |
| M6 | `timetable.ts` | CRUD for practice sessions; computes `startMinutes` |
| M6 | `events.ts` | CRUD for events; copies `sportId` and `sportName` from the sport document |
| M6 | `activity.ts` | `logActivity(action, sportId, targetId, previous?, next?)`, `listRecentActivity(limit)` |

Firestore has no "contains" search. Student and registration search is an **index-number prefix query** (`>=` and `<` on the prefix), with name filtering done client-side on the page that comes back.

**Activity log trust.** Entries written by admin services are informational, because an admin can forge their own entry and no IP is available in the browser. Assign, revoke and delete-sport entries are written by the server routes and are authoritative.

---

## 9. Cross-member interfaces

Rule 2 limits **writes** to the owner. Reading another domain's collection through the Admin SDK is fine when it is read-only and covered by the owner's contract.

| Provider | Export | Used by | Purpose |
| --- | --- | --- | --- |
| M1 | `route`, `parseBody`, `requireUser`, `requireSuperAdmin`, `rateLimit` | everyone | uniform responses, auth, throttling |
| M2 | `syncSportIds(indexNo)` | M6 (assign, revoke), M3 (delete cascade) | rewrite a student's claims from their active assignments |
| M3 | `getActiveSport(sportId)`, `listActiveSportIds()` | M4, M5, M6 | check a sport exists and is active |
| M4 | `countActiveBySport(sportIds)`, `deleteRegistrationsBySport(sportId)` | M3 | member counts; delete cascade |
| M5 | `deleteHistoryBySport(sportId)` | M3 | delete cascade |
| M6 | `revokeAllForSport(sportId)`, `logActivityServer(entry)` | M3 | delete cascade; authoritative audit entries |

**Stubs first:** in B1 every provider commits these signatures with a body that throws `NotImplemented`, plus the contract types. Callers code and test against mocks, and nobody blocks anybody. The delete cascade in M3 is built last (B4) because it depends on three other members.

---

## 10. Reference implementations

These three pieces are the easiest to get subtly wrong, so the corrected versions are here.

**One-time codes (M2, `lib/server/otp.ts`).** The code is hashed with a server secret, compared in constant time, and failed attempts are counted. The transaction **returns** a result instead of throwing, because a throw rolls the transaction back and the attempt counter would never be saved.

```ts
import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebaseAdmin";
import { rateLimit } from "@/lib/api/rateLimit";
import { ApiError, Errors } from "@/lib/api/errors";

type Purpose = "email_verification" | "password_reset";
const hash = (code: string, indexNo: string, purpose: Purpose) =>
  createHmac("sha256", process.env.OTP_PEPPER!).update(`${indexNo}:${purpose}:${code}`).digest("hex");

export async function issueOtp(indexNo: string, purpose: Purpose) {
  await rateLimit(`otp-cd:${indexNo}`, { limit: 1, windowSec: 45 });   // matches the UI countdown
  await rateLimit(`otp-hr:${indexNo}`, { limit: 5, windowSec: 3600 });
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await adminDb.doc(`otpVerifications/${indexNo}`).set({
    otpHash: hash(code, indexNo, purpose), purpose, attempts: 0,
    expiresAt: Timestamp.fromMillis(Date.now() + 10 * 60_000), createdAt: Timestamp.now(),
  });
  return code; // the caller emails it; never log it
}

export async function verifyOtp(indexNo: string, purpose: Purpose, code: string) {
  const ref = adminDb.doc(`otpVerifications/${indexNo}`);
  const result = await adminDb.runTransaction(async (tx) => {
    const d = (await tx.get(ref)).data();
    if (!d || d.purpose !== purpose) return { kind: "invalid", left: 0 } as const;
    if (d.expiresAt.toMillis() < Date.now()) return { kind: "expired" } as const;
    if (d.attempts >= 5) return { kind: "locked" } as const;
    const ok = timingSafeEqual(Buffer.from(d.otpHash, "hex"), Buffer.from(hash(code, indexNo, purpose), "hex"));
    if (!ok) { tx.update(ref, { attempts: d.attempts + 1 }); return { kind: "invalid", left: 4 - d.attempts } as const; }
    tx.delete(ref);
    return { kind: "ok" } as const;
  });
  if (result.kind === "expired") throw new ApiError(400, "OTP_EXPIRED", "This code has expired");
  if (result.kind === "locked") throw Errors.tooMany("OTP_LOCKED");
  if (result.kind === "invalid") throw new ApiError(400, "OTP_INVALID", "Invalid code", undefined, { attemptsLeft: result.left });
}
```

**Claims sync (M2, `lib/server/claims.ts`).** The only place claims are written. Needs the `adminAssignments (indexNo, status)` index.

```ts
import "server-only";
import { adminAuth, adminDb } from "./firebaseAdmin";
import { Errors } from "@/lib/api/errors";

export async function syncSportIds(indexNo: string) {
  const [student, active] = await Promise.all([
    adminDb.doc(`students/${indexNo}`).get(),
    adminDb.collection("adminAssignments").where("indexNo", "==", indexNo).where("status", "==", "active").get(),
  ]);
  if (!student.exists) throw Errors.notFound("Student");
  const sportIds = active.docs.map((d) => d.get("sportId") as string).sort();
  await adminAuth.setCustomUserClaims(student.get("uid"), { role: "student", indexNo, sportIds });
  return sportIds;
}
```

**Student registration (M4, `lib/server/registrations.ts`).** The transaction is why two quick taps cannot create a duplicate, and the composite document ID is what the rules and the one-record-per-pair guarantee rely on.

```ts
import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebaseAdmin";
import { Errors } from "@/lib/api/errors";
import type { Caller } from "./auth";
import { getActiveSport } from "./sports";   // M3

export async function registerStudent(caller: Caller, sportId: string) {
  await getActiveSport(sportId);                         // throws NOT_FOUND for missing or inactive sports
  const indexNo = caller.indexNo!;
  const studentRef = adminDb.doc(`students/${indexNo}`);
  const regRef = adminDb.doc(`registrations/${indexNo}_${sportId}`);
  return adminDb.runTransaction(async (tx) => {
    const [student, reg] = await Promise.all([tx.get(studentRef), tx.get(regRef)]);
    if (student.get("status") !== "active") throw Errors.forbidden();
    if (reg.exists && reg.get("status") !== "cancelled")
      throw Errors.conflict("ALREADY_REGISTERED", "You are already registered for this sport");
    tx.set(regRef, {                                      // also reactivates a cancelled registration
      indexNo, sportId, studentUid: caller.uid, status: "active",
      fullName: student.get("fullName"), universityEmail: student.get("universityEmail"), phone: student.get("phone"),
      registeredAt: FieldValue.serverTimestamp(), cancelledAt: null,
    });
    return { regId: regRef.id, status: "active" as const };
  });
}
```

---

## 11. Task lists per member

IDs map straight onto Jira issues later. "Depends on" lists real blockers only; anything else can start on day one against the stubs.

| ID | Task | Depends on | Week |
| --- | --- | --- | --- |
| **M1-1** | Firebase dev project, emulator config, Vercel project, `.env.example` | none | B1 |
| **M1-2** | `firebaseAdmin.ts`, `lib/api/*`, `requireUser`, `requireSuperAdmin` | M1-1 | B1 |
| **M1-3** | `_helpers.rules`, build scripts, rules-test setup, npm scripts | M1-1 | B1 |
| **M1-4** | CODEOWNERS, branch protection, CI (typecheck, lint, rules tests, API tests on emulators) | M1-3 | B1 |
| **M1-5** | `rateLimit.ts`, `rateLimits` rules, TTL policy | M1-2 | B2 |
| **M1-6** | `upload-signature` route, `cloudinary.ts`, Cloudinary upload preset | M1-2 | B2 |
| **M1-7** | `scripts/seed/index.ts` runner that calls each owner's seed | owners' seeds | B3 |
| **M1-8** | End-to-end tests of the flows in §13; API collection for Bruno or Postman | M2–M6 routes | B4–B5 |
| **M1-9** | Production Firebase and Vercel setup, deploy rules and indexes, TTL policies, secrets | all | B8 |
| **M2-1** | `lib/contracts/auth.ts` and shared validators (index number, university email, phone, password) | none | B1 |
| **M2-2** | Rules for `students`, `superAdmins`, `otpVerifications` with tests | M1-3 | B1–B2 |
| **M2-3** | `email.ts` (Nodemailer over SMTP, swappable) and the OTP email template | none | B2 |
| **M2-4** | `otp.ts`, `claims.ts`, synthetic-email helper | M1-5 | B2 |
| **M2-5** | Routes `register`, `send-otp`, `verify-otp` | M2-3, M2-4 | B2–B3 |
| **M2-6** | `auth.ts` service and the `logout-all` route | M2-5 | B3 |
| **M2-7** | `studentProfile.ts` service (field allowlist, password change) | M2-2 | B3 |
| **M2-8** | `scripts/seed/superAdmin.ts`: creates the Super Admin account and claims | M2-4 | B3 |
| **M3-1** | `lib/contracts/sports.ts` with the public field allowlists | none | B1 |
| **M3-2** | `getActiveSport`, `listActiveSportIds` (stub in B1, real in B2) | M3-1 | B1–B2 |
| **M3-3** | Rules for `sports` with tests | M1-3 | B1–B2 |
| **M3-4** | `GET /api/sports` with count aggregation and cache headers | M4-5 | B2–B3 |
| **M3-5** | `GET /api/sports/[sportId]` bundle (reads team, sessions and events read-only) | M3-2 | B3 |
| **M3-6** | `sportsAdmin.ts` service | M3-3, M1-6 | B3 |
| **M3-7** | `DELETE /api/sports/[sportId]` resumable cascade | M4-5, M5-4, M6-4 | B4 |
| **M3-8** | `scripts/seed/sports.ts` | M3-1 | B2 |
| **M4-1** | `lib/contracts/registrations.ts` | none | B1 |
| **M4-2** | Rules for `registrations` with tests, plus the three registrations indexes | M1-3 | B1–B2 |
| **M4-3** | `registerStudent`, `cancelRegistration`, `listMine` | M3-2 | B3 |
| **M4-4** | `/api/registrations` GET, POST, PATCH | M4-3 | B3 |
| **M4-5** | `countActiveBySport`, `deleteRegistrationsBySport` | M4-3 | B3 |
| **M4-6** | Admin services: filtered list, set status, CSV export | M4-2 | B4 |
| **M4-7** | Super Admin `listAllRegistrations` | M4-6 | B4 |
| **M4-8** | `scripts/seed/registrations.ts` | M4-1 | B3 |
| **M5-1** | `lib/contracts/roster.ts` (member, snapshot, public history shape) | none | B1 |
| **M5-2** | Rules for `team`, `teamPrivate`, `team_history` with tests | M1-3 | B1–B2 |
| **M5-3** | `roster.ts` service (batch writes to `team` and `teamPrivate`) | M5-2 | B3 |
| **M5-4** | `deleteHistoryBySport` | none | B3 |
| **M5-5** | `history.ts` with `saveSeasonSnapshot` | M5-3 | B4 |
| **M5-6** | `GET /api/team-history` with stripping, plus a test that scans the output for forbidden keys | M5-2 | B4 |
| **M5-7** | `scripts/seed/roster.ts` | M5-1 | B3 |
| **M6-1** | `lib/contracts/assignments.ts` and `events.ts` | none | B1 |
| **M6-2** | Rules for `adminAssignments`, `practiceSessions`, `events` (with the collection-group rule), `activityLog`; indexes; tests | M1-3 | B1–B2 |
| **M6-3** | `/api/admin-assignments` POST and DELETE | M2-4 | B3 |
| **M6-4** | `revokeAllForSport`, `logActivityServer` | M6-3 | B3 |
| **M6-5** | `assignments.ts` service including `searchStudents` | M6-2 | B4 |
| **M6-6** | `timetable.ts` and `events.ts` services | M6-2 | B4 |
| **M6-7** | `GET /api/events` | M6-6 | B4 |
| **M6-8** | `activity.ts` service | M6-2 | B5 |
| **M6-9** | `scripts/seed/events.ts` (sessions, events, one assignment) | M6-1 | B3 |

---

## 12. Timeline (backend weeks)

B1 to B8 are relative weeks. Slide them to fit your Gantt chart; the order is what matters.

| Week | Focus | Milestone |
| --- | --- | --- |
| **B1** | M1 builds the framework and CI. M2 to M6 merge contracts, function stubs and first rules drafts. | `main` builds, rules tests run in CI, every stub is merged |
| **B2** | Rules partials finished with tests. M2 builds OTP, email and claims. M3 builds `GET /api/sports`. M1 builds rate limiting and upload signing. | Rules matrix in §7 passes in the emulator |
| **B3** | Auth routes and services (M2), registrations route (M4), assignments route (M6), roster service (M5), sport detail route and admin service (M3). | Register, verify, log in, register for a sport works end to end |
| **B4** | Admin services for timetable, events, history, registrations. Events feed and team-history routes. Delete cascade (M3). | A Sport Admin can run every admin task against the emulator |
| **B5** | Services wired into the screens together with the UI work. M1 runs end-to-end tests; contract mismatches fixed. | Every screen reads and writes real data |
| **B6** | Security and privacy testing by cross-review: M1 with M2, M3 with M4, M5 with M6. Each pair tries to break the other's rules and routes using the checklist in §13. | Checklist signed off |
| **B7** | Fixes, quota and cache review, documentation. | No open security findings |
| **B8** | Production deploy and handover (M1 leads). | Live site, seeded Super Admin, handover notes |

---

## 13. Testing, environment and deployment

### Tests

- **Rules tests** (`@firebase/rules-unit-testing`): every cell of §7, allow and deny. Must include: public cannot read `students`, `registrations` or `teamPrivate`; a Football admin cannot write Badminton; an admin whose assignment is `revoked` is denied even if the token still carries the claim; a student cannot change their own `status`.
- **API tests** (Vitest against the emulators): every route's success path and every error code listed in §6; OTP lockout after five failures; two parallel `POST /api/registrations` calls produce one 201 and one 409.
- **Privacy test:** public endpoints are scanned for forbidden keys (`indexNo`, `studentId`, `contactNumber`, `phone`, `universityEmail`, `faculty`, `batch`). Only the allowlisted contact fields may appear.
- **Contract tests:** snapshot the Zod schemas so UI and backend cannot drift unnoticed.

**Definition of done for any task:** contract merged, code typechecks, tests written and green in CI, owner reviewed, route documented in its contract file, and no secrets committed.

### Environment variables

Set them separately for Vercel Preview and Production. Commit `.env.example` only; never commit real values.

| Variable | Used by | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_APP_ID` | browser | public by design; the rules are the protection |
| `NEXT_PUBLIC_AUTH_EMAIL_DOMAIN` | browser and server | the synthetic email domain, e.g. `students.portal.internal` |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | server | service account; the key is stored with `\n` and converted in code |
| `OTP_PEPPER` | server | 32 or more random bytes |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | server | OTP email |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | server | the secret never reaches the browser |

**Email provider.** As far as I know, Resend's free tier only delivers to your own address until you verify a domain you own. Gmail SMTP with an app password, or Brevo's SMTP relay, work without owning a domain, so M2 should start with Nodemailer over SMTP behind `lib/server/email.ts` and keep the provider swappable. Check the daily sending limit before the demo.

### Deployment checklist (M1)

1. `npm run rules:build` and run the full test suite.
2. `firebase deploy --only firestore:rules,firestore:indexes`.
3. Create TTL policies on `otpVerifications.expiresAt` and `rateLimits.expiresAt`.
4. Run the Super Admin seed script.
5. Set Production environment variables in Vercel, then deploy.
6. Smoke test: register, verify, log in, register for a sport, assign an admin, open the admin panel.

---

## 14. Database changes this plan needs, and open decisions

### Changes to the Database Structure document

1. `team_history`: add `sportId`. Rules and queries need it; parsing the doc ID is fragile.
2. The public `team_history` response also strips `studentId`, `faculty` and `batch`, not only `contactNumber`.
3. `sports.stats.registrationsCount` and `teamMembersCount` are no longer maintained. Counts come from `count()` queries, so remove them from the document.
4. New server-only collection `rateLimits/{sha256(key)}` with `count`, `windowStart` and `expiresAt` (TTL).
5. Public reads of `sports` and `team` are limited to documents whose `status` is `active`.
6. Sport slugs must match lowercase letters, digits and hyphens only (no underscores), so composite IDs like `22CIS0275_football` stay unambiguous.

### Decisions to confirm (defaults in brackets)

1. **Delete or archive a sport.** \[The UI offers Archive (set inactive) first; permanent Delete cascades everything, including season history.\]
2. **`waitlisted` status.** Nothing creates it yet. \[Only an admin sets it manually; no capacity field.\] If you want automatic waitlisting, add `capacity` to `sports`.
3. **Sport Admin edit rights.** \[Sport Admins cannot change a sport's name, category or status; those are Super Admin only, per FR11.\] The Edit Sport Details screen should show those fields read-only for Sport Admins.
4. **Email provider.** \[SMTP, as in §13.\]
5. **Identity squatting.** An OTP proves someone controls a `sab.ac.lk` mailbox, not that the mailbox belongs to that index number, so a student could claim another student's index number with their own address. \[For `ms.sab.ac.lk` addresses the part before `@` must equal the index number; other domains rely on the Super Admin's ability to suspend an account.\] The stronger option is to import the official index-to-email list and validate against it.
