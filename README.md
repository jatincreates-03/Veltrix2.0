# VELTRIX

**Manage Better. Decide Smarter.**

VELTRIX is a unified Project Management, Finance Management, Project Intelligence,
Decision Intelligence, Data Intelligence and Portfolio Reporting workspace. It is a
zero-backend, local-first application: every number, chart and report is derived from
the same workspace records, and all data is persisted in the browser.

## Modules

| Area | Route | Purpose |
| --- | --- | --- |
| Command Center | `/` | Live portfolio KPIs, cash flow, health, AXIOM signals, delivery radar |
| Projects | `/projects` | Portfolio grid with search, filters, sorting and health |
| Project Workspace | `/projects/:id` | Overview, task board, linked ledger, project intelligence |
| Finance | `/finance` | Ledger, reconciliation, cash flow, category mix, CSV/XLSX import & export |
| Project Intelligence | `/intelligence` | Schedule/budget/task diagnostics, forecasts, cross-project comparison |
| Decision Lab | `/decisions` | Weighted scoring matrix, recommendations, recorded choices |
| Data Intelligence | `/data` | Local CSV/TSV/XLSX ingestion, typed columns, summaries, charts |
| Reports | `/reports` | Board-ready live report with CSV/JSON/print output |
| AXIOM Assistant | `/axiom` | Local Q&A over portfolio, finance, decisions, deadlines and data |
| Settings | `/settings` | Workspace profile, backup/restore, storage, AXIOM readiness |

## Architecture

- **Vite + React 18 + TypeScript (strict)** with hash-based routing so the static
  build survives refreshes.
- **Single source of truth** in `src/store/AppStore.tsx`. Projects, tasks,
  transactions, decisions and datasets are persisted together; dataset rows live
  under separate storage keys so large imports do not bloat the workspace document.
- **Derived analytics** (`src/lib/analytics.ts`, `finance.ts`, `decisions.ts`,
  `datasets.ts`) compute every metric from actual records — there are no mock
  contract values. Health scores weight schedule, budget and task signals.
- **Persistence** is versioned (`SCHEMA_VERSION`), validated on load, and atomic on
  restore. Storage failures emit an event and surface a toast instead of failing
  silently. There is a documented per-browser storage budget; imports are capped at
  3,000 rows × 40 columns.
- **No network calls.** No analytics, tracking or external requests. Data never
  leaves the browser.

### AXIOM

AXIOM is a working local assistant. Hosted AI/server integration is
intentionally **out of scope** for this build:

- `src/lib/intelligence.ts` is a deterministic, rule-based local intelligence
  engine that returns portfolio signals (`Insight[]`).
- `src/lib/axiom.ts` defines the provider contract (`AxiomProvider`) and exposes
  readiness metadata. A future hosted AXIOM service can implement the same
  interface without changing any UI.
- `src/lib/axiomChat.ts` answers natural-language questions from the same
  workspace records (projects, ledger, decisions, tasks, datasets). The answer is
  selected by intent rules, so it is deterministic and works offline.
- `/axiom` is the assistant conversation surface. It never calls a model or an API
  and there are no keys to configure.

## Data model

`Workspace → Projects → Tasks`, a unified `Transaction` ledger linked optionally to
projects, `Decision`s with weighted criteria/options, imported `Dataset`s with typed
columns and separately stored rows, plus an activity feed capped at 150 entries.

## Ingestion

- Quote-aware CSV/TSV parsing and SheetJS-based XLSX/XLS parsing.
- Type detection per column (string/number/date/boolean), amount formats with
  currency symbols, thousands separators and parentheses negatives, and flexible
  date parsing (ISO, D/M/Y, text, Excel serials).
- Finance import maps columns, validates rows, matches projects by code/name and
  posts only after confirmation.
- Dataset import stores typed rows and enables summaries, aggregations and charts.

## Deploy on Vercel

The app is a static Vite build — no server, database or environment variables.

**From the dashboard**

1. Push the repository to GitHub (this build has not been pushed).
2. In Vercel, choose **Add New → Project** and import the repository.
3. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`. Install command: `npm install` (Node 20 or later).
4. Add no environment variables.
5. Deploy. `HashRouter` means deep links and refreshes work without rewrite rules.

**From the CLI**

```bash
npm i -g vercel
vercel          # preview deployment
vercel --prod   # production deployment
```

Each visitor gets their own local workspace in that browser; there is no shared
server data.

## Commands

```bash
npm install
npm run dev        # Vite dev server on 0.0.0.0:3001
npm run build      # typecheck + production build
npm run typecheck  # tsc --noEmit
npm run test       # Vitest unit suite
npm run lint       # ESLint
```

## Known limitations

- Storage is local to the browser (no sync or multi-device accounts).
- AXIOM server integration and any hosted AI are excluded by design.
- Imported rows are capped at 3,000 per dataset and 40 columns.
- Reports are generated live; there is no persisted report history.
