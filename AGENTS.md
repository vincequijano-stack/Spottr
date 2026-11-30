# Spottr: Project Brief for AI Coding Agents

Read this file fully before making changes. Follow it unless the user explicitly overrides it.

## 1. Goal

Spottr is a free website that helps gym beginners **track their lifts without friction** so they don't lose their way on their fitness journey. It must make logging fast, make progress visible, and make strength fun by comparing it to animals.

**Target user:** a beginner lifter, on their phone, between sets, often on bad gym Wi-Fi.

**Success metrics**
1. A set can be logged in under 10 seconds (repeat set = 1 tap).
2. A first-time user can log a set within 20 seconds of opening the site, with no sign-up.
3. The user can always see: where they are now, how far they have come, and what is next.

## 2. Hard constraints (do not violate)

- **No sign-up, no login, no accounts.** Users just open the site.
- **No backend, no database server, no paid services, no paid APIs.** Zero running cost. Hosting is Vercel Hobby (static).
- **All user data lives in the browser** (IndexedDB via Dexie). Cross-device movement is via Backup/Restore file for now.
- **Mobile-first.** Primary viewport is about 360-430 px wide, one-handed use.
- **Accessibility: WCAG 2.1 AA.** Tap targets at least 44x44 px, visible focus, labelled controls, `aria-live` for status messages, AA contrast in light and dark, respect `prefers-reduced-motion`. Never convey meaning by color alone.
- **Never lose user data.** Soft-delete sets (`deletedAt`), merge on import (never wipe), validate everything imported.
- Do not add dependencies without a clear reason. Keep the bundle small (currently about 98 KB gzipped).

## 3. Tech stack

Vite, React 18, TypeScript (strict), Dexie + dexie-react-hooks, zod, plain CSS (`src/styles.css`), Vitest. No router library: tabs use `location.hash` (`#log`, `#history`, `#animals`, `#settings`).

Commands: `npm install`, `npm run dev`, `npm test`, `npm run build` (runs `tsc --noEmit` then Vite build). **Both `npm test` and `npm run build` must pass before you finish any task.**

## 4. Project structure

```
src/
  main.tsx          boot: seed DB, request persistent storage, render
  App.tsx           tab shell + bottom nav
  db.ts             Dexie schema, types, seed, backup export/import (zod), deleteAll
  hooks.ts          useSettings, useExercises, useAllSets (live queries)
  lib.ts            pure functions: units, e1rm, getAnimal, liftProgress, week helpers
  lib.test.ts       unit tests for lib.ts
  data/animals.json animal tier ladder (static data)
  pages/            Log.tsx, History.tsx, Animals.tsx, Settings.tsx
  styles.css        all styling, CSS variables, light/dark
public/manifest.webmanifest
```

Keep pure logic in `lib.ts` (testable) and out of components. Keep data access in `db.ts` / `hooks.ts`.

## 5. Data model (IndexedDB, DB name `spottr`, version 1)

- `exercises`: `{ id, name, isCustom, createdAt, updatedAt }`. Seeded with stable ids like `ex-bench-press`.
- `sessions`: `{ id, startedAt, updatedAt }`. One per training day.
- `sets`: `{ id, sessionId, exerciseId, weightKg, reps, createdAt, updatedAt, deletedAt? }`.
- `settings`: singleton `{ id: 'singleton', unit: 'kg'|'lb', weeklyGoal, lastBackupAt? }`.

Rules:
- IDs are `crypto.randomUUID()`. Every record has `updatedAt` (needed for future sync and merge-on-import).
- **Always store weight in kg**; convert only for display (`toDisplay` / `fromDisplay` in `lib.ts`).
- Always filter out `deletedAt` rows when reading sets.
- Animals and progress are **derived at read time**, never stored.
- Any schema change requires a new Dexie `version(n)` with a migration and a bump of the backup `schemaVersion`.

## 6. Core features and their rules

**Log**
- Pre-fill weight and reps from the last set of the selected exercise.
- Validation: weight > 0 and at most 2000, reps integer 1-100.
- Show "New personal record" when a set exceeds the previous best for that lift.
- Undo and delete via soft delete.

**Progress (must stay prominent; it is the main purpose)**
- Weekly goal dots (distinct training days this week, week starts Monday, local time).
- "Since you started: first-session best to current best (+%)".
- History chart: best weight or estimated 1RM (Epley) per session, with a star on each new PR. First session shows "your starting point", not an empty chart.
- 12-week consistency calendar.
- Welcome-back card after 5 or more days of inactivity that returns the user to their last lift in one tap. **No guilt messaging. No daily streaks** (weekly goals only; rest days are normal).
- Lower-than-best sessions use neutral styling, never red/failure styling.

**Animals**
- Tier ladder in `src/data/animals.json`: `{ minKg, id, name, emoji }`, sorted ascending.
- The animal for a lift is determined by the **heaviest set per lift** (each lift gets its own animal).
- Wording: headline "You're strong as a {Animal}!" with smaller text "Heaviest set X, about what a {animal} weighs." Show kg-to-next-animal progress.
- Always show the disclaimer: animal comparisons are for fun and use rough body-weight estimates.
- Share card is generated client-side with Canvas (no external services).

**Backup / Restore**
- Export JSON `{ app:'spottr', schemaVersion:1, exportedAt, exercises, sessions, sets }`.
- Import validates with zod (size and range limits), merges by `id` keeping the newer `updatedAt`, and never deletes existing data. Show clear error messages.
- Show a backup reminder when the user has 5 or more training days and no backup in 30 days.

## 7. Coding standards

- TypeScript strict; no `any`; no `// TODO` placeholders. Finish what you start.
- Small, focused components; derive values instead of duplicating state.
- Handle loading, empty, and error states for every screen (empty History, first-time Log, storage blocked).
- Never render user text as HTML. Validate all external input (imported files, form fields).
- Use CSS variables from `styles.css`; maintain AA contrast in both themes.
- Add or update unit tests in `lib.test.ts` for any change to logic in `lib.ts`.
- Write user-facing text in plain, friendly language. Avoid jargon (explain "Est. 1RM").

## 8. Roadmap (build in this order; one item per task)

**Done (MVP):** Log, progress dashboard, History chart and calendar, Animals and share card, Settings, Backup/Restore.

**Next, in priority order**
1. **PWA:** service worker (`vite-plugin-pwa`), app icons (192/512 and maskable), offline support, install prompt. Goal: works offline at the gym and survives iOS storage eviction.
2. **Custom exercises:** add, rename, and hide exercises (schema already supports `isCustom`).
3. **Milestones feed:** achievements such as first 50 kg lift, 10 workouts, new animal unlocked.
4. **Beginner templates:** simple 3-day full-body programs that prefill exercise lists.
5. **Suggested next weight:** simple progressive overload hint based on last session.
6. **Better animal artwork:** replace emoji with consistent SVGs (check licenses; keep free).
7. **Optional cross-device sync** (only if users ask): sync code or QR with a free-tier backend, without requiring passwords. Records already have UUIDs, `updatedAt`, and soft deletes for this.

## 9. Out of scope unless the user asks

Accounts or passwords, social features or leaderboards, payments or ads, AI coaching, wearable integration, any paid service.

## 10. Definition of done for any task

1. The feature works on a narrow mobile viewport and on desktop.
2. Empty, loading, and error states are handled.
3. Keyboard and screen-reader basics are verified (labels, focus order, live regions).
4. `npm test` and `npm run build` both pass.
5. No new runtime dependency without justification; bundle size not noticeably increased.
6. No user data can be lost by the change (check migrations, import, and delete paths).
7. Briefly summarize what changed and any trade-offs.

## 11. Known limitations (be honest in UI and docs)

- Data is per device and per browser until backup/restore or sync is used. Clearing browser data erases it.
- Animal comparisons are approximate and for entertainment.
- Vercel Hobby is for non-commercial use; revisit hosting if the project is ever monetized.
