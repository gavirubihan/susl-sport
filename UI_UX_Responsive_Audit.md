# UI/UX & Mobile Responsiveness Audit

**Project:** Sabaragamuwa University Sports Management System
**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · Firebase · Cloudinary
**Audit type:** Static code audit with measured pattern counts across `src/`, cross-checked against WCAG 2.2 AA, Apple HIG / Material touch guidance, and Core Web Vitals targets.
**Status of fixes:** Implemented in working tree (verified with automated static sweep, `tsc --noEmit`, `vitest`, and `next build --webpack`). Physical-device checks in section 9 remain recommended before production release.

> [!IMPORTANT]
> This audit is based on reading the code and counting patterns, not on running the site on physical devices. Items marked **Verify on device** are inferred from the code and should be confirmed in the QA matrix (section 9) before and after fixing.

---

## 1. Executive Summary

The portal has a solid visual identity (maroon brand, consistent card language, good dark mode coverage, self-hosted fonts) and several well-built primitives (`Modal` tracks `visualViewport`, `Dropdown` is portal-based and keyboard-complete, drawers respect `max-w-[85vw]`). The problems are mostly **systemic**, not page-specific: a handful of shared primitives and conventions cause the same defect on dozens of screens.

| Area | Finding | Scale |
|---|---|---|
| Readability | Text below 12px | 103 × `text-[10px]`, 71 × `text-[11px]`, 1 × `text-[9px]` |
| Contrast | `text-slate-400` on light backgrounds is about 2.6:1 (AA needs 4.5:1) | 319 usages |
| Touch targets | Icon buttons under the 44px guideline | 41 × 32px, 6 × 36px, 7 × 28px |
| iOS zoom | Inputs render at 13px, so iOS Safari zooms the page on focus | Every form field |
| Data tables | 8 admin tables force horizontal scroll on phones | min-width 540–740px |
| Images | Raw `<img>`, no dimensions, no responsive sources | 19 × `<img>`, 0 × `next/image` |
| Data safety | Event and timetable deletes run instantly with no confirmation | 4 call sites |
| Theme | Dark mode flashes light on load; native controls stay light | Global |
| Semantics | Clickable `div`/`h3` not reachable by keyboard | 4+ places |
| Breakpoints | Custom `max-[720px]` mixed with Tailwind `md` (768px) | 20 + 15 copies |

**Headline recommendation:** fix the six shared primitives first (`FloatingField`, `Modal`, `IconButton`, `ResponsiveTable`, `Tabs`, theme bootstrap) plus the design tokens. That single pass resolves roughly 70% of the issues below without touching individual pages.

### Severity scale

| Level | Meaning |
|---|---|
| **P0 Critical** | Accessibility failure, data-loss risk, or broken core task on phones. Fix first. |
| **P1 High** | Clear usability or responsiveness defect affecting many screens. |
| **P2 Medium** | Polish, consistency, or performance issue with visible but limited impact. |
| **P3 Low** | Nice to have. |

---

## 2. What Is Already Good (Keep)

- `Modal` is `visualViewport`-aware, locks scroll, handles the scrollbar gap, and animates with reduced-motion support.
- `Dropdown`, `DatePickerField`, and `TimePickerField` are portal-based, flip above/below, clamp to the viewport, and capture `Escape` so they never close the parent modal.
- Mobile drawer uses `max-w-[85vw]`, backdrop, Escape, and scroll lock.
- Breadcrumb collapses to the current page on mobile and truncates long names.
- Hero slideshow pauses on hover/focus and is disabled for `prefers-reduced-motion`.
- 1,646 `dark:` variants, 90 `focus-visible` rings, 71 `aria-label`s, 22 `role="alert"` regions.
- Fonts are self-hosted through `next/font` (no layout shift from font swap).
- Roster removal and sport deletion already use confirmation dialogs (the sport deletion even requires typing the name).
- Every admin table is already wrapped in `overflow-x-auto` (the fix is to improve it, not to add it).

---

## 3. Design-System Foundations (Fix Once, Benefit Everywhere)

These tokens belong in `src/app/globals.css`. They remove the need for one-off arbitrary values in components.

### 3.1 Breakpoints: one scale, no arbitrary values

Current: `max-[720px]` (20 uses) and `max-[520px]` (4 uses) sit beside Tailwind's `md` (768px). Between 720 and 768px the page container uses the mobile width while the navigation already shows the desktop layout.

```css
@theme {
  --breakpoint-xs: 30rem;   /* 480px: large phones / small landscape */
  /* sm 640 · md 768 · lg 1024 · xl 1280 · 2xl 1536 (Tailwind defaults) */
}

/* Replaces 15 copies of w-[min(1200px,calc(100%-48px))] + max-[720px]:w-[...] */
@utility page-container {
  margin-inline: auto;
  width: min(75rem, 100% - 2rem);
  @media (width >= 40rem) {
    width: min(75rem, 100% - 3rem);
  }
}
```

### 3.2 Type scale (minimum 12px, body 14–16px)

| Token | Size / line-height | Use | Replaces |
|---|---|---|---|
| `text-caption` | 12px / 16px | badges, table meta, helper text | `text-[9px]`, `text-[10px]`, `text-[11px]` |
| `text-body-sm` | 14px / 20px | tables, secondary copy, form text on desktop | most `text-xs` body copy |
| `text-body` | 16px / 24px | form fields on mobile, paragraphs | `text-[13px]` inputs |

```css
@theme {
  --text-caption: 0.75rem;
  --text-caption--line-height: 1rem;
  --text-body-sm: 0.875rem;
  --text-body-sm--line-height: 1.25rem;
}
```

Uppercase micro-labels (`text-[10px] font-bold uppercase tracking-wider`) become `text-caption font-semibold uppercase tracking-wide`.

### 3.3 Semantic text colors (contrast-safe)

| Role | Light | Dark | Contrast (light / dark) |
|---|---|---|---|
| Primary text | `slate-900` | `slate-100` | 17:1 / 15:1 |
| Secondary text | `slate-600` | `slate-300` | 7.6:1 / 11:1 |
| Muted (meta) | `slate-500` | `slate-400` | 4.8:1 / 7.0:1 |
| Placeholder / decorative icons only | `slate-400` | `slate-500` | 2.6:1, **never for text** |

Rule: `text-slate-400` may only be used on icons and placeholders in light mode. For readable text use `text-slate-500` or darker.

### 3.4 Z-index scale

Current layers are ad hoc: header `z-30`, drawer `z-50`, modal `9999`, dropdown `10000`, pickers `10050`.

| Token | Value | Layer |
|---|---|---|
| `--z-sticky` | 30 | headers, sticky save bars |
| `--z-drawer` | 50 | mobile nav drawer |
| `--z-modal` | 1000 | dialogs and sheets |
| `--z-popover` | 1100 | dropdowns, date/time pickers, menus |
| `--z-toast` | 1200 | notifications |

### 3.5 Touch, safe-area, and viewport rules

- Interactive minimum: **44 × 44px** hit area (visual size may be smaller with an extended hit area).
- Spacing between adjacent targets: **at least 8px**.
- Use `min-h-dvh` instead of `min-h-screen` (21 usages) so the mobile browser toolbar does not cause jumps.
- Sticky bottom bars add `pb-[env(safe-area-inset-bottom)]` and the viewport export sets `viewportFit: "cover"`.
- Never disable zoom.

### 3.6 Shared primitives to introduce

| Primitive | Replaces | Fixes |
|---|---|---|
| `IconButton` | 41 hand-written 32px icon buttons | UX-03 |
| `ResponsiveTable` | 8 scrolling tables | MR-04 |
| `Tabs` | 3 hand-rolled tab bars | UX-07 |
| `ConfirmDialog` + `Toast` | immediate deletes, ad hoc banners | UX-08 |
| `PageContainer` (`page-container` utility) | 15 duplicated width classes | MR-02 |

---

## 4. Mobile Responsiveness Issues

### MR-01 · P0 · Inputs are 13px, so iOS Safari zooms the page on focus

- **Where:** `components/ui/FloatingField.tsx` (`text-[13px]`), `Dropdown` triggers (`text-[13px]`), `TimePickerField` typed-time input (`text-xs`), textareas in `EventsManagement`, `PracticeTimetableManagement`, and others (`text-xs`).
- **Problem:** iOS Safari auto-zooms any focused input below 16px. The layout jumps and the user has to pinch back out, on every field in every form (login, register, profile, every admin modal).
- **Fix:** 16px on touch devices, compact on desktop. Do not disable zoom.

```tsx
// FloatingField input + textareas + Dropdown trigger
className="h-12 w-full ... text-base md:text-sm ..."
```

### MR-02 · P1 · Inconsistent breakpoints and 15 copies of the container width

- **Where:** `SiteHeader`, `Hero`, `app/page.tsx`, `SiteFooter`, and others use `w-[min(1200px,calc(100%-48px))] max-[720px]:w-[min(100%-32px,1200px)]`. The nav switches at `md` (768px).
- **Problem:** At 720–768px the container uses desktop gutters while the layout is still mobile-style. Future changes must be made in 15 places.
- **Fix:** `page-container` utility from section 3.1. Replace the arbitrary `max-[720px]` / `max-[520px]` classes with `sm:` / `xs:` modifiers.

### MR-03 · P1 · Admin sidebar appears at 768px and squeezes the content

- **Where:** `components/layout/AdminSidebar.tsx` (`md:flex`, drawer `md:hidden`), `AdminHeader.tsx` (hamburger `md:hidden`).
- **Problem:** A 256px permanent sidebar on a 768px tablet leaves about 512px for content, less than the `min-w-[620–740px]` tables need. Portrait tablets always scroll sideways.
- **Fix:** Show the permanent sidebar from `lg` (1024px); use the drawer below. Optionally add a 72px icon rail at `md`.

```tsx
// AdminSidebar: desktop rail
<aside className="sticky top-0 hidden h-dvh w-64 shrink-0 ... lg:flex">
// Mobile/tablet drawer wrapper
<div className="fixed inset-0 z-50 lg:hidden"> ...
// AdminHeader hamburger
className="... lg:hidden"
```

### MR-04 · P1 · Admin data tables scroll sideways on phones

- **Where:** Team Roster (`min-w-[740px]`), Registrations (`680`), All Registrations (`680`), Admin Assignments (`620`), Practice Timetable (`620`), Super Admin dashboard (`540`), plus two public tables on `sports/[slug]`.
- **Problem:** Core admin tasks (approve a registration, edit a session, remove a player) require two-axis scrolling on a phone, with no hint that more columns exist.
- **Fix:** Below `md`, render each row as a card (primary info, status pill, and a single actions menu). Keep the table at `md+`. Render both from the same data.

```tsx
// ResponsiveTable pattern
<div className="hidden md:block overflow-x-auto"> <table>...</table> </div>
<ul className="grid gap-3 md:hidden">
  {rows.map((r) => (
    <li key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-body-sm font-semibold">{r.name}</p>
          <p className="text-caption text-slate-500">{r.subtitle}</p>
        </div>
        <StatusPill>{r.status}</StatusPill>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-body-sm">…key facts…</dl>
      <div className="mt-3 flex justify-end gap-1">{/* IconButtons */}</div>
    </li>
  ))}
</ul>
```

Where a table must remain, add a right-edge fade and a sticky first column so the user sees there is more.

### MR-05 · P1 · Grids that never collapse

| File | Element | Fix |
|---|---|---|
| `EventsManagement.tsx` (~686) | Type / Status `grid-cols-2` inside a modal | `grid-cols-1 xs:grid-cols-2` |
| `TimePicker` pair in Timetable/Events | Start/End or Date/Time | `grid-cols-1 sm:grid-cols-2` (Timetable already does; Events should match) |
| `sports/[slug]/page.tsx` (~510) | 3 stat columns, 2xl numbers | `grid-cols-1 xs:grid-cols-3` or tighter padding below 400px |
| `sports/[slug]/page.tsx` (~1061) | 3 stat columns inside a member modal, 10px labels | `grid-cols-3` only from `xs`; allow label wrap |
| `sports/[slug]/page.tsx` (~1266) | `grid-cols-2` inside a modal | `grid-cols-1 xs:grid-cols-2` |
| `profile/page.tsx` (~904) | `grid-cols-2` summary | verify on 320px |
| `ManageAllSports.tsx` (~403) | `grid-cols-2` stat tile | verify on 320px |

**Verify on device** at 320px width; long labels such as "Appearances" at 10px uppercase are the likely overflow points.

### MR-06 · P1 · Modals: nested scrolling and hidden primary action

- **Where:** `components/ui/Modal.tsx` plus forms with their own `max-h-[75vh] overflow-y-auto` (3 uses, e.g. the event editor).
- **Problem:** The modal panel scrolls and its inner form scrolls again, giving two scroll areas. The header and the Save/Cancel footer scroll out of view. With the on-screen keyboard open on a small phone, the Save button can be off-screen and the user must scroll twice to reach it.
- **Fix:** Make the panel a flex column with a pinned header and footer and one scrolling body. Below `sm`, present it as a bottom sheet.

```tsx
// Modal structure
<div className="fixed inset-0 z-[var(--z-modal)] flex items-end justify-center sm:items-center sm:p-4">
  <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={onClose} aria-hidden />
  <div
    role="dialog" aria-modal="true" aria-labelledby={ariaLabelledBy}
    className="relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl bg-white shadow-2xl sm:max-h-[85dvh] sm:max-w-md sm:rounded-2xl dark:bg-slate-900"
  >
    <header className="shrink-0 border-b px-5 py-4">…</header>
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
    <footer className="shrink-0 border-t px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">…</footer>
  </div>
</div>
```

Keep the existing `visualViewport` tracking for keyboard-aware height. Remove the inner `max-h-[75vh]` wrappers.

### MR-07 · P2 · Mobile navigation: no dismissal behaviors, and a broken active state

- **Where:** `components/layout/SiteHeader.tsx`.
- **Problems:**
  - The mobile menu has no Escape handler, no outside-click close, no scroll lock, and no `aria-controls`.
  - `isEventsActive` uses `pathname === "/events" || pathname?.includes("#events")`. `pathname` never contains a hash and `/events` is not a route, so **Events never shows as active**.
- **Fix:** Close on route change, Escape, and outside click; add `aria-controls="mobile-nav"`; render the menu as a drawer with scroll lock like `AdminSidebar`. For Events, either make it a real route or drop the active style for hash links.

### MR-08 · P2 · Hero consumes the first screen on phones and loads every slide eagerly

- **Where:** `components/home/Hero.tsx`.
- **Problems:** `min-h-160` (640px) + `py-16` + `text-4xl` heading + a `min-h-95` slide card makes the hero taller than a phone viewport, so the primary CTAs can sit below the fold. All 4 slide images render as plain `<img>` with `transition-all`, so 4 large images download up front.
- **Fix:**
  - `min-h-[min(40rem,calc(100svh-72px))]`, smaller vertical padding below `md`.
  - Hide or collapse the slide card below `md`; keep title and caption inline.
  - First slide `priority`/`fetchpriority="high"`; remaining slides `loading="lazy"`.
  - Animate `opacity` and `transform` only (`transition-opacity`, not `transition-all`).

### MR-09 · P2 · Inconsistent overflow clipping between admin layouts

- **Where:** `app/admin/(super)/layout.tsx` uses `overflow-x-hidden`; `app/admin/[sport]/layout.tsx` uses `overflow-x-clip`.
- **Problem:** `overflow-x-hidden` creates a scroll container and breaks `position: sticky` for descendants (the sticky Save bar fix already had to move to `clip` in the sport layout). Super-admin pages will hit the same bug the next time a sticky element is added.
- **Fix:** Use `overflow-x-clip` in both layouts.

### MR-10 · P3 · Viewport height units

- 21 usages of `min-h-screen` / `h-screen` / `100vh`. On iOS Safari and Chrome Android the URL bar makes `100vh` taller than the visible area.
- **Fix:** `min-h-dvh` and `h-dvh` (Tailwind v4 provides both). Sidebar `h-screen` becomes `h-dvh`.

---

## 5. UI/UX Issues

### UX-01 · P0 · Low-contrast text (fails WCAG AA)

- **Evidence:** `text-slate-400` appears 319 times. `#94a3b8` on white is **2.6:1**; AA requires 4.5:1. It is frequently combined with 10–11px text (table meta, helper text, labels), which is the worst case.
- **Affected:** nearly every admin screen, `sports/[slug]`, profile, event cards.
- **Fix:** Apply the semantic colors in section 3.3. A safe codemod: replace `text-slate-400` with `text-slate-500` where the element contains text, and keep `text-slate-400` only for icons and placeholders. Dark mode contrast already passes (7:1).

### UX-02 · P0 · Type is too small

- **Evidence:** 103 × `text-[10px]`, 71 × `text-[11px]`, 1 × `text-[9px]` (the sport switcher label), plus body copy at `text-xs` (12px) in tables and forms.
- **Problem:** Small, often uppercase, low-contrast text is hard to read for everyone, and unusable for users who rely on larger system text.
- **Fix:** Adopt the type scale in section 3.2. Minimum 12px anywhere, 14px for table and form text on desktop, 16px for inputs on mobile. Test with browser text scaling at 200%.

### UX-03 · P0 · Touch targets below 44px

| Control | Current size | Count |
|---|---|---|
| Icon buttons (close, edit, delete) | 32px (`h-8 w-8`) | 41 |
| Compact controls | 36px (`h-9 w-9`) / 28px (`h-7`) | 6 / 7 |
| `Button size="sm"` | 34px min-height | many |
| Sport switcher dropdown (`size="xs"`) | 28px | 2 |
| Header toggle / menu buttons | 40px | several |
| Tab scroll arrows | 24px | 2 |

- **Problem:** Edit and Delete icons sit side by side at 32px with an 8px gap, so mis-taps on Delete are likely.
- **Fix:** One `IconButton` primitive with a 44px hit area on coarse pointers; keep the visual size compact on desktop.

```tsx
export function IconButton({ label, className = "", children, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`relative grid size-9 place-items-center rounded-lg text-slate-500 transition-colors
        hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40
        pointer-coarse:size-11 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
```

Also raise `Button size="sm"` to `min-h-10 pointer-coarse:min-h-11`, and add `gap-2` (at least 8px) between adjacent row actions.

### UX-04 · P0 · Click targets that are not buttons (keyboard and screen reader users are locked out)

- **Where:**
  - `components/sports/SportEventsSection.tsx`: flyer thumbnail `div onClick`, event title `h3 onClick`.
  - `components/sport-admin/EventsManagement.tsx`: flyer `div onClick` (list card and post modal upload zone).
- **Problem:** These elements cannot be focused or activated with the keyboard and are announced as plain text.
- **Fix:** Use real `<button type="button">` (or `<Link>`) elements; the existing styling can move over unchanged.

```tsx
<button type="button" onClick={() => setSelectedEvent(event)} className="group relative ... focus-visible:ring-2 focus-visible:ring-primary-700/40" aria-label={`View flyer for ${event.title}`}>
  <img src={event.flyerImage} alt="" ... />
</button>
```

### UX-05 · P0 · Destructive actions with no confirmation

- **Where:** `EventsManagement.tsx` (card trash icon and editor Delete, 2 sites) and `PracticeTimetableManagement.tsx` (row trash icon and editor Delete, 2 sites) call the delete handler directly from `onClick`. (Roster removal and sport deletion already confirm.)
- **Problem:** One mis-tap on a 32px trash icon permanently deletes a published event or a training session. Deletion is a hard delete on the server.
- **Fix:** A shared `ConfirmDialog` built on `Modal` (title, consequence sentence, `Cancel` / `Delete` with danger style, focus on Cancel), then a success toast. Reuse the same dialog in roster and sports so all destructive flows look identical.

```tsx
<ConfirmDialog
  open={Boolean(pendingDelete)}
  title="Delete this event?"
  description={`"${pendingDelete?.title}" will be removed from the public calendar. This can't be undone.`}
  confirmLabel="Delete event"
  tone="danger"
  loading={deleting}
  onCancel={() => setPendingDelete(null)}
  onConfirm={() => void handleDeleteEvent(pendingDelete!.id)}
/>
```

### UX-06 · P1 · Modal accessibility

- **Where:** `components/ui/Modal.tsx`.
- **Problems:**
  - No focus trap: Tab escapes into the page behind. Focus is not returned to the opener when the dialog closes.
  - The background is not hidden from assistive tech (`aria-hidden`/`inert`).
  - The backdrop is a `<button aria-label="Close dialog">` placed **inside** `role="dialog"`, so screen readers announce a stray button within the dialog.
  - `Escape` is a bubbling `window` listener (pickers work around it with capture-phase handlers).
- **Fix:** Use the structure in MR-06 (backdrop outside `role="dialog"`), trap focus, restore focus on close, set `inert` on the app root while open, and focus the first field (or the title) on open.

### UX-07 · P1 · Tabs are not accessible

- **Where:** `sports/[slug]/page.tsx`, `profile/page.tsx`, `EventsManagement.tsx` (Upcoming/Past).
- **Evidence:** `role="tab"` appears 2 times and `aria-controls` once across the project. The `role="tabpanel"` has no `aria-labelledby`. There is no Left/Right arrow key support and no roving `tabindex`.
- **Fix:** One `Tabs` component implementing the WAI-ARIA Tabs pattern (`tablist`, `tab` with `aria-selected`/`aria-controls`/`tabindex`, `tabpanel` with `aria-labelledby`, Arrow/Home/End keys). Keep the existing scroll-fade UI.

### UX-08 · P1 · Form feedback is not accessible or consistent

- **Evidence:** `aria-invalid` is used once and `aria-describedby` twice in the whole project; 22 `role="alert"` form-level banners; 0 toasts.
- **Problems:**
  - `FloatingField` shows errors/helper text visually but does not link them to the input, so screen readers do not read them.
  - Required fields have no visual marker (no asterisk or "Required" hint).
  - Errors are mostly a single banner at the top of a long form; the user must hunt for the bad field.
  - Login identifier accepts either an index number or an email but lacks `inputMode`, `autoCapitalize`, `spellCheck`, and `enterKeyHint`.
  - Success feedback is inconsistent (banner, inline text, or nothing).
- **Fix:**

```tsx
// FloatingField
const messageId = `${id}-message`;
<input
  id={id}
  aria-invalid={hasError || undefined}
  aria-describedby={error || helper ? messageId : undefined}
  aria-required={props.required || undefined}
  ...
/>
{(error || helper) && <span id={messageId} role={hasError ? "alert" : undefined} ...>{error || helper}</span>}
```

  - Add a `*` (or `Required` caption) to required labels.
  - On submit failure, focus the first invalid field and show a short summary only when several fields fail.
  - Index number field: `autoCapitalize="characters" spellCheck={false} autoCorrect="off" enterKeyHint="go"`; phone field: `type="tel" inputMode="tel"`.
  - Add a global `Toast` (`role="status"`, `aria-live="polite"`) for success and non-blocking errors.

### UX-09 · P1 · Theme: flash of light mode and unthemed native controls

- **Where:** `components/ThemeProvider.tsx`, `app/layout.tsx`.
- **Problems:**
  - The `dark` class is applied in `useEffect`, after first paint. Dark-mode users see a white flash on every load.
  - A duplicate `<div className="dark">` wrapper exists in addition to the `<html>` class.
  - `color-scheme` is never set, so scrollbars, date/number spinners, and autofill stay light in dark mode.
  - No `theme-color` meta, so the mobile browser bar does not match the theme.
- **Fix:** Blocking inline script in `<head>`, `color-scheme` in CSS, a `viewport` export, and remove the wrapper `div`. Support system / light / dark.

```tsx
// app/layout.tsx
import type { Viewport } from "next";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
};

const themeScript = `(function(){try{var t=localStorage.getItem('theme');var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light'}catch(e){}})()`;

<html lang="en" suppressHydrationWarning ...>
  <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
```

```css
:root { color-scheme: light; }
.dark { color-scheme: dark; }
```

### UX-10 · P1 · Images hurt performance and cause layout shift

- **Evidence:** 19 raw `<img>` tags, 0 `next/image`, only 7 `loading="lazy"`, no `width`/`height`, no `sizes`, no `images` config in `next.config.mjs`.
- **Problems:** Cumulative Layout Shift as images pop in, oversized images on phones, 4 hero images loaded together, and sport cards, event flyers, logos, and avatars all download at full size.
- **Fix:**
  - Use `next/image` with `remotePatterns` for the Cloudinary host, explicit `width`/`height` or `fill` + `sizes`, and `priority` only for the LCP image.
  - For user-uploaded media already served as WebP, add Cloudinary delivery parameters (`f_auto,q_auto,w_<display width>,c_fill`) through a small `cloudinaryUrl(url, { w })` helper used by cards (400px), hero (1600px), and avatars (96px).
  - Reserve space with `aspect-ratio` (`aspect-[16/9]`, `aspect-square`) on every media container.

### UX-11 · P1 · No route-level loading or error states

- **Evidence:** only root `error.tsx` and `not-found.tsx`; 0 `loading.tsx`; 0 `Suspense`; 25 ad hoc `animate-pulse` blocks.
- **Problem:** Navigating to an admin or sport page shows a blank area until client code fetches data, and an error in the admin area unmounts the whole app shell into the root error page.
- **Fix:** Add `loading.tsx` (shared skeleton matching the page layout) and `error.tsx` at `(public)/sports`, `admin`, and `(student)/profile`. Reuse one `Skeleton` primitive. Move the server-renderable parts of the home page behind `Suspense`.

### UX-12 · P2 · Metadata, icons, and discoverability

- **Evidence:** a single global `metadata` export; no `generateMetadata` (every route has the same title); `public/` is empty; no favicon, app icon, or Open Graph image; no robots or sitemap.
- **Fix:**
  - `generateMetadata` for `/sports` and `/sports/[slug]` (title `"Football · SUSL Sports"`, description from the sport, OG image = cover).
  - Add `app/icon.png`, `app/apple-icon.png`, `app/opengraph-image.png`.
  - Add `app/robots.ts` and `app/sitemap.ts`; mark admin and profile routes `noindex`.
  - Title template: `"%s · SUSL Sports"`.

### UX-13 · P2 · Motion and reduced-motion

- **Evidence:** `motion-reduce` used twice; `prefers-reduced-motion` is handled only for modal/sidebar animations in CSS and the hero slideshow timer. `Button` hover uses `-translate-y-px`, and many elements use `transition-all`.
- **Problems:** Hover-lift and image zoom are not disabled for reduced-motion users. The hero slideshow can only be paused by hover or focus, which touch users do not have (WCAG 2.2.2 needs a visible pause control for auto-advancing content over 5 seconds).
- **Fix:**

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

  - Replace `transition-all` with specific properties (`transition-colors`, `transition-[opacity,transform]`).
  - Add a visible Pause/Play button to the hero slideshow.

### UX-14 · P2 · Hover-only meaning on touch devices

- **Evidence:** 23 `title="..."` attributes carry information ("Click to view flyer", "Upload event poster image"), and many affordances rely on `hover:` (481 hover variants).
- **Problem:** Touch devices have no hover; titles never show.
- **Fix:** Use visible text or `aria-label`; keep `title` only as a supplement. Make hover-revealed overlays (flyer "eye" overlay) always visible on coarse pointers (`pointer-coarse:opacity-100`).

### UX-15 · P2 · Visual consistency

- **Evidence:** 12 hard-coded hex classes (`border-[#7a1e2b]`, `bg-[#101418]`, and similar) instead of `primary-700` tokens; card padding varies (`p-5`, `p-6`, `p-7`, `p-8`) and corner radius varies between `rounded-xl` and `rounded-2xl`; table typography alternates between `text-xs` and `text-sm`; status pills are sometimes `StatusPill` and sometimes hand-built spans.
- **Fix:** Replace hex with tokens; introduce `Card` (`p-4 sm:p-6`, `rounded-2xl`), `PageHeader`, and `SectionHeading` primitives; standardize all badges on `StatusPill`.

### UX-16 · P2 · No skip link and weak landmark structure

- **Evidence:** no "skip to content" link; `<main>` has no `id`. The home page, public layout, and admin layouts each render their own shell.
- **Fix:** Add a visually hidden, focus-visible "Skip to main content" link as the first element in every layout, and `id="main"` on each `<main>`. Move focus to the page `<h1>` on route change for screen reader users.

### UX-17 · P3 · Date and time pickers on touch devices

- The new `DatePickerField` (Air Datepicker) and `TimePickerField` are positioned with fixed viewport logic and work in modals. **Verify on device:** popover width on 320px screens, tap size of hour/minute rows (currently 32px), and behavior with the on-screen keyboard open.
- **Fix if needed:** rows `pointer-coarse:h-11`, and on coarse pointers present the time picker as a bottom sheet.

---

## 6. Page-by-Page Summary

| Page | Main issues | IDs |
|---|---|---|
| **Home** `/` | Tall hero, eager slides, low-contrast meta text, no skip link | MR-08, UX-01, UX-10, UX-16 |
| **Sports list** `/sports` | Raw `<img>` cards, sizes/CLS, 10–11px meta | UX-10, UX-02 |
| **Sport detail** `/sports/[slug]` | Tabs ARIA, 3-col stats on 320px, member modal stats, tables, clickable headings | UX-07, MR-05, MR-04, UX-04 |
| **Login / Register / Verify / Forgot** | 13px inputs (iOS zoom), field errors not linked, input hints | MR-01, UX-08 |
| **Profile** `/profile` | Tabs, 2-col grid, 10px labels, 1,031-line file | UX-07, MR-05, UX-02 |
| **Sport admin: Dashboard** | Sidebar at 768px, stat-card text size | MR-03, UX-02 |
| **Sport admin: Details** | Sticky bar on `clip` (already fixed), 13px inputs | MR-01 |
| **Sport admin: Roster** | 740px table, 23 slate-400 usages, 1,253-line file | MR-04, UX-01 |
| **Sport admin: Timetable** | 620px table, immediate delete | MR-04, UX-05 |
| **Sport admin: Events** | 2-col Type/Status, immediate delete, clickable div flyers, nested modal scroll | MR-05, UX-05, UX-04, MR-06 |
| **Sport admin: Registrations** | 680px table | MR-04 |
| **Super admin: all pages** | `overflow-x-hidden`, 540–680px tables, sidebar breakpoint | MR-09, MR-04, MR-03 |

---

## 7. Engineering Notes (Speed Up Every Future Fix)

Large single-file components make UI changes slow and risky. Suggested splits (no behavior change):

| File | Lines | Split into |
|---|---|---|
| `app/(public)/sports/[slug]/page.tsx` | 1,326 | `SportHero`, `SportTabs`, `OverviewTab`, `TeamTab`, `ScheduleTab`, `MemberModal` |
| `components/sport-admin/TeamRosterManagement.tsx` | 1,253 | `RosterTable`, `RosterFilters`, `MemberForm`, `PrintRoster` |
| `app/(student)/profile/page.tsx` | 1,031 | one component per tab |
| `components/sport-admin/EventsManagement.tsx` | 884 | `EventCard`, `EventForm`, `EventPostModal` |
| `components/super-admin/ManageAllSports.tsx` | 859 | `SportCard`, `SportForm`, `DeleteSportDialog` |

---

## 8. Implementation Roadmap

### Phase 1 · Quick wins, high impact (1–2 days)
1. MR-01 16px inputs on mobile (`FloatingField`, `Dropdown`, textareas).
2. UX-05 confirmation dialog for event and timetable deletes.
3. UX-01 / UX-02 contrast and minimum font-size pass (codemod `text-slate-400` → `text-slate-500` on text; `text-[9–11px]` → `text-caption`).
4. UX-03 `IconButton` primitive and 44px hit areas.
5. UX-04 replace clickable `div`/`h3` with buttons.
6. UX-09 theme bootstrap script, `color-scheme`, `viewport` export.
7. MR-09 unify `overflow-x-clip`.

### Phase 2 · Shared primitives (2–3 days)
1. Tokens: `page-container`, breakpoints, type scale, z-index scale (MR-02, section 3).
2. `Modal` rebuild as bottom sheet with pinned header/footer, focus trap, and focus restore (MR-06, UX-06).
3. `Tabs`, `Toast`, `ConfirmDialog`, `Skeleton` (UX-07, UX-08, UX-11).
4. `FloatingField` a11y wiring and required markers (UX-08).

### Phase 3 · Page-level responsiveness (3–4 days)
1. `ResponsiveTable` rollout to all 8 tables (MR-04).
2. Sidebar at `lg`, tablet rail (MR-03).
3. Grid collapse fixes (MR-05), mobile nav behaviors (MR-07), hero (MR-08).
4. Route-level `loading.tsx` / `error.tsx` (UX-11).

### Phase 4 · Performance, SEO, polish (2–3 days)
1. `next/image` + Cloudinary delivery helper (UX-10).
2. Per-route metadata, icons, OG image, robots, sitemap (UX-12).
3. Motion and reduced-motion pass, hero pause control (UX-13).
4. Touch-device affordances (UX-14), skip link (UX-16), component splits (section 7).

---

## 9. QA Matrix and Acceptance Criteria

### Devices and viewports
| Width | Represents |
|---|---|
| 320 | Small phones, worst case |
| 360 / 390 / 414 | Common Android / iPhone |
| 768 | Portrait tablet (the current sidebar breakpoint problem) |
| 1024 | Landscape tablet / small laptop |
| 1280 / 1440 | Desktop |

Test in: iOS Safari, Chrome Android, Chrome/Edge/Firefox desktop. Also test 200% browser zoom, increased system text size, landscape orientation, and the on-screen keyboard open during every form.

### Acceptance criteria
- [ ] No horizontal page scroll at 320px on any route.
- [ ] No iOS zoom on input focus.
- [ ] All interactive targets at least 44 × 44px on coarse pointers, with at least 8px spacing.
- [ ] All text at least 12px; body text contrast at least 4.5:1 in light and dark.
- [ ] Every action reachable and operable by keyboard only; visible focus everywhere; modals trap and restore focus.
- [ ] Tabs implement the WAI-ARIA pattern.
- [ ] Every destructive action asks for confirmation.
- [ ] No white flash when loading in dark mode.
- [ ] Reduced-motion users see no hover-lift, zoom, or auto-advancing slides.
- [ ] Lighthouse (mobile): Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95; CLS < 0.1; LCP < 2.5s; INP < 200ms.
- [ ] `axe` (browser extension or `@axe-core/playwright`) reports zero serious or critical violations on the routes in section 6.
- [ ] Screen reader smoke test (VoiceOver on iOS, TalkBack on Android, NVDA on Windows) on login, registration, sport detail, and one admin form.

### Recommended tooling
- `@axe-core/playwright` for automated accessibility checks in CI.
- Playwright device projects (iPhone SE, Pixel 7, iPad) with screenshot tests for the primitives.
- `eslint-plugin-jsx-a11y` to catch clickable non-interactive elements and missing labels at review time.
- A lint rule (or codemod check) banning `text-[9px]`, `text-[10px]`, `text-[11px]`, and raw hex colors in class names.
