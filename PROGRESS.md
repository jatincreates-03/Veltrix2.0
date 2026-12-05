# VELTRIX — Build Progress Ledger

Product: VELTRIX — unified Project / Finance / Decision / Data / Portfolio Intelligence.
Tagline: Manage Better. Decide Smarter.
AXIOM server integration: intentionally excluded. Local rule-based intelligence engine + AXIOM-ready provider seam.

## Status

- [x] Repository inspected — empty workspace, built product from zero
- [x] Scaffold: Vite + React + TypeScript + Tailwind, design tokens, fonts, routing shell
- [x] Domain model, formatting, analytics, finance, decision scoring, dataset analysis
- [x] Local-first persistence (schema-versioned, dataset rows in separate keys, backup/restore)
- [x] Deterministic seed workspace (8 projects, 50 tasks, 132 ledger entries, 3 decisions, 2 datasets)
- [x] Store (mutations, activity log, atomic backup/restore, reset/restore demo)
- [x] Design system components + custom responsive SVG charts (line, bar, donut, gauge, hbar, sparkline)
- [x] Layout / navigation / global search / toasts
- [x] Command Center
- [x] Projects suite + project workspace (overview, task board, ledger, intelligence)
- [x] Finance suite + CSV/XLSX ingestion and export
- [x] Project Intelligence Hub + cross-project comparison
- [x] Decision Lab (weighted scoring, choose/reopen, notes)
- [x] Data Intelligence (import, summaries, chart builder, export)
- [x] Reports & Portfolio Intelligence (live report, CSV/JSON/print)
- [x] Settings & workspace management (currency, locale, fiscal year, backups)
- [x] Verification: `tsc --noEmit` clean, 47/47 tests passing, ESLint clean, production build passes
- [x] Runtime smoke tests (JSDOM): app shell, every major screen, deep-linked project workspace
- [x] Hardening: backup schema validation, CSV injection neutralisation, XLSX date cells, error boundary, bundled fonts (no external requests)
- [x] AXIOM local assistant page (`/axiom`) with deterministic answers over workspace data
- [x] Workspace renamed to Jatin, including a migration for previously seeded browser state
- [x] Visual QA at 1440px and 390px: fixed mobile page overflow, clipped numeric summaries, cramped chart labels, truncated matrix labels, and low-contrast muted text
- [x] Vercel deployment documented in README

## Architecture notes

- Hash-based routing (`HashRouter`) so the static build survives refreshes.
- Zero backend: durable local-first state in `localStorage`, versioned document.
- Dataset rows stored under separate keys so large imports do not bloat the main document.
- All analytics are derived from the same source of truth — no mock metrics.
- AXIOM: `src/lib/intelligence.ts` returns `Insight[]` from a local rules engine;
  `src/lib/axiom.ts` defines the provider seam for a future server-side assistant.

## Verification log

- `npx tsc --noEmit` → exit 0
- `npm run test` → 8 files, 53 tests passed (unit + persistence + render smoke)
- `npm run lint` → exit 0, no warnings
- `npm run build` → exit 0 (typecheck + Vite production build)
- Dev server responds on 0.0.0.0:3001 and on the cloud preview host

## Remaining / notes

- Live browser verification at 1440×1000 and 390×844: every route rendered from the cloud preview host, console clean, zero horizontal overflow, and zero contrast failures in an automated WCAG AA check.
- Visual review used full-page screenshots for the Command Center, Projects, project workspace, Finance, Intelligence, Decision Lab, Data Intelligence, Reports, Settings and AXIOM.
- No commit, push or deploy performed.
