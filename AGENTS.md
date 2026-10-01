# University Sport Management System

Next.js 14+ (App Router) + React 19 + Tailwind CSS project.

## Development Server

- `pnpm dev` - Automatically frees port 4000 if occupied and starts local dev server
- `pnpm free-port` - Manually free port 4000
- `pnpm build` - Build production bundle (`next build`)
- `pnpm start` - Start production server (`next start -p 4000`)

## Project Structure

- `src/app/` - Next.js App Router root layout, pages, route groups, and API endpoints
- `src/components/` - Modular UI primitives, layout shells, icons, and domain components
- `src/data/` - Mock data arrays for sports, events, hero slides, and schedules
- `src/types/` - Shared TypeScript interfaces for entities, roles, and components
- `src/lib/` - Helpers, validators, OTP generation, and Firebase configuration stubs
- `src/hooks/` - Custom client hooks (`useAuth`, `useSport`, `useRegistrations`)
- `tailwind.config.js` - Design system color tokens, typography, and dark mode

## Dependencies

- Runtime: Next.js 16, React 19, React DOM 19, Firebase client SDK
- Styling: Tailwind CSS v4, PostCSS, Autoprefixer
- Package manager: `pnpm`

## Code quality

- Use double quotes for strings containing apostrophes (`"We're here to help"`), or escape them in single-quoted strings.
- Ensure JSX tags are closed and braces are balanced.
- Export components as clean modular exports.
- Use `"use client"` directive on client interactive components.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
