# DPP Papers

Convert PDF Daily Practice Problem (DPP) sheets into exam-ready Computer-Based Tests (CBTs) with LaTeX/`mhchem` step-by-step solutions powered by Gemini AI.

## Key Features
- **Paper Library (`/`)**: Search, subject filters, sorting, resume banner, and local-first best-score / progress badges.
- **Dual-Mode CBT Studio (`/quiz/[id]`)**:
  - **Practice Mode**: Change answers freely, click *Check Answer & Solution*, honest AI provenance note, bookmarking, error reporting, and keyboard shortcuts (`A–D` / `1–4`, `←`/`→`, `M`, `G`, `?`).
  - **Test Mode**: NTA-style 5-state palette, configurable timer & marking scheme (`+4/-1`, `+1/0`, `+4/-2`), *Mark for Review & Next*, *Clear Response*, `localStorage` auto-save/resume, pre-submit confirmation, persistent results dashboard, review filters, and *Retry Wrong & Skipped*.
- **Review Hub (`/review`)**: Local-first Mistake Notebook & Bookmarks with subject filters and JSON export/import backup.
- **Protected Admin Studio (`/admin`, `/admin/quiz/[id]`, `/admin/reports`)**:
  - Server-side `HttpOnly` HMAC-signed session cookies, timing-safe password check, CSRF/Origin validation, and per-route auth checks.
  - Client-side `pdf-lib` page-chunked PDF uploads with draft preview-before-publish, answer-key conflict detection, diagram flags, inline question editing with live KaTeX preview, and report triage with reason-aware AI regeneration diffs.

## Environment Variables
Copy `.env.example` to `.env.local` and configure all **server-only** secrets (`ADMIN_PASSWORD`, `SESSION_SECRET`, `GEMINI_API_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`). Never prefix secrets with `NEXT_PUBLIC_`.

Firestore access uses a scoped Service Account via the Firestore REST API (`lib/firestore-rest.ts`) so `firestore.rules` can stay default-deny (`allow read, write: if false;`).

## Commands
- `npm run dev` — start local dev server
- `npm run typecheck` — strict TypeScript check
- `npm run lint` — ESLint check
- `npm test` — run Vitest unit tests
- `npm run build` — production build (with ESLint + TypeScript enforced)
- `npx tsx scripts/backup-firestore.ts --out ./backups` — read-only Firestore backup with SHA-256 checksum
- `npx tsx scripts/migrate-v1-to-v2.ts --dry-run` — preview v1 → v2 Firestore migration
- `GEMINI_API_KEY=... npx tsx scripts/eval-ai.ts --model=gemini-3.8-flash` — run AI evaluation benchmark
