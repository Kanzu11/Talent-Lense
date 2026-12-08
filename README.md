# TalentLens AI

**Transparent RAG Resume Screener & Tailored Interview Prep Dashboard**

TalentLens AI is an internal recruiting assistant for hiring managers and boutique recruiting agencies. Rather than returning opaque match scores, TalentLens parses PDF and DOCX resumes into section-aware chunks, indexes 768-dimensional embeddings in **MongoDB Atlas Vector Search**, evaluates candidates against a weighted must-have / nice-to-have rubric, **verifies every quoted citation against exact CV line numbers**, and generates custom technical, gap-probing, and behavioral interview guides.

---

## Screenshots

### Open Roles & Pipeline (Dark Mode)
![Open roles dashboard in dark mode](./docs/screenshots/open-roles-dark.jpg)

### Role & Weighted Requirements Builder (Light Mode)
![Create role and weighted requirements builder in light mode](./docs/screenshots/create-role-light.jpg)

### Candidate Score, Verified Resume Quotes & Exports (Light Mode)
![Candidate detail view with resume transcript and PDF export](./docs/screenshots/candidate-review-light.jpg)

### Workspace Settings & Team Invitations (Dark Mode)
![Workspace settings and team invitations in dark mode](./docs/screenshots/workspace-settings-dark.jpg)

---

## Architecture Overview

The repository is split into two self-contained, independently deployable apps (`client/` and `server/`), each with its own `package.json`, `tsconfig.json`, `eslint.config.mjs`, and `.env.example`:

```
TalentLens/
├─ docs/screenshots/           Application screenshots referenced in README
├─ client/                     React 19 + Vite + TypeScript + Tailwind CSS v4
│  ├─ public/                  favicon.svg, logo.svg, site.webmanifest, _redirects (Netlify)
│  ├─ vercel.json              SPA rewrite for Vercel
│  ├─ .env.example             Client env vars (VITE_API_URL, VITE_DEV_API_PROXY)
│  └─ src/
│     ├─ design/               Liquid Glass optical system, clear floating capsule navbar, primitives
│     ├─ features/             Landing, Auth, Jobs, Rubric Builder, Split-Pane Citation Inspector, Compare, Settings
│     └─ shared/               Zod schemas, types & deterministic scoring math
├─ server/                     Node.js + Express + TypeScript backend
│  ├─ .env.example             Server env vars (PORT, WEB_ORIGIN, MONGODB_URI, GEMINI_API_KEY, SMTP...)
│  ├─ seed/                    Sample Markdown job descriptions & 8 generated PDF/DOCX resumes
│  ├─ test/                    Vitest unit + Supertest integration tests
│  └─ src/
│     ├─ ai/                   Provider-agnostic AI layer (Gemini, OpenAI, deterministic Mock)
│     ├─ models/               Mongoose schemas (Organization, User, Job, Candidate, ResumeChunk, Evaluation, InterviewGuide)
│     ├─ pipeline/             Extract → Section Detect → Chunk → Embed → Retrieve → Evaluate → Verify → Guide → Queue
│     ├─ routes/               Auth (JWT httpOnly cookies), Orgs, Jobs/Rubrics, Candidates, PDF/MD Exports
│     ├─ scripts/              create-vector-index.ts, generate-seed-files.ts, seed.ts
│     └─ shared/               Zod schemas, types & deterministic scoring math
└─ package.json                Local-dev convenience scripts only
```

### How the RAG Evaluation Pipeline Works

1. **Magic-Byte Validation & Text Extraction (`server/src/pipeline/extract.ts`)**
   - Validates real `%PDF-` and `PK\x03\x04` (DOCX) headers via `multer` (up to 25 CVs per upload, ≤ 5 MB each).
   - Extracts clean text using `unpdf` (PDF) and `mammoth` (DOCX), stripping repeated page headers/footers, de-hyphenating wrapped words, and storing a 1-based `lines[]` array on `Candidate`.
2. **Section-Aware Chunking (`server/src/pipeline/sections.ts`, `chunk.ts`)**
   - Segments resumes into semantic sections (`summary`, `experience`, `projects`, `skills`, `education`, `certifications`, `general`) without shifting line indices.
   - Splits sections into ~600–780 character chunks (`C1..Cn`) with 1-line overlap while never crossing section boundaries.
3. **Vector Embedding & Storage (`server/src/pipeline/embed.ts`)**
   - Embeds chunks with `gemini-embedding-001` (`outputDimensionality: 768`, `RETRIEVAL_DOCUMENT`) and stores vectors in `resume_chunks` scoped by `{ orgId, jobId, candidateId }`.
4. **Per-Criterion Semantic Retrieval (`server/src/pipeline/retrieve.ts`)**
   - Embeds each rubric requirement (`RETRIEVAL_QUERY`) and executes a MongoDB Atlas `$vectorSearch` aggregation (`numCandidates: 50, limit: 5`, filtered by `{ candidateId, orgId }`), always including `summary` and `skills` chunks and deduplicating into an ordered evidence pack.
5. **Prompt-Injection-Safe Structured Evaluation (`server/src/pipeline/evaluate.ts`, `ai/prompts.ts`)**
   - Escapes angle brackets inside untrusted resume lines so adversarial strings cannot break out of `<resume_evidence>` delimiters.
   - Requests structured JSON (`responseJsonSchema`) per criterion (`score` 0–10, `verdict`, `reasoning`, `citations`).
   - **Deterministic Overall Scoring (`scoring.ts`):** Overall scores (`0–100`) are calculated strictly in code—never summed by the LLM:
     ```
     overall = round(100 * sum(weight_i * score_i) / (10 * sum(weight_i)))
     ```
     If any `must_have` criterion has `verdict === "missing"`, the overall score is automatically **capped at 49** and flagged.
6. **Citation Quote Verification (`server/src/pipeline/verify.ts`)**
   - Every quoted claim is checked against the target CV chunk using normalized sliding-window token containment. Quotes with similarity `>= 0.85` are marked `verified: true` and mapped to exact `[lineStart, lineEnd]` indices; fabricated or paraphrased quotes below threshold are flagged `verified: false`.
7. **Tailored Interview Guide Generation (`server/src/pipeline/guide.ts`)**
   - Produces technical deep-dives anchored to verified CV quotes, gap-probing questions for `missing`/`partial` criteria, and behavioral questions—each with `whatToListenFor`, `strongAnswer`, and `weakAnswer` calibration signals—exportable as selectable **PDF** or **Markdown**.

---

## Local Development

### Prerequisites
- **Node.js 20+** (tested on Node 22)
- **MongoDB Atlas** cluster (M0 Free Tier supports Atlas Vector Search)
- **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/) (or an OpenAI API key)

### 1. Install Dependencies
```bash
npm run install:all
# Or independently:
cd server && npm install
cd ../client && npm install
```

### 2. Configure Environment Variables
Copy `server/.env.example` to `server/.env` (and optionally `client/.env.example` to `client/.env` if customizing the local proxy):
```bash
cp server/.env.example server/.env
```
Fill in `server/.env`:
- `MONGODB_URI` — Your MongoDB Atlas connection string
- `GEMINI_API_KEY` — Your Gemini API key (`AI_PROVIDER=gemini`, using `gemini-3.5-flash-lite`)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` — Strong 32+ character random strings
- `EMAIL_USER` & `EMAIL_PASS` — SMTP credentials (e.g., Gmail + App Password) for 6-digit email verification codes, password resets, and teammate email invitations (`ADMIN_EMAIL` and `SUPERADMIN_EMAIL` are also supported for automatic role elevation and signup alerts)

> **Local Fallback Mode:** In `development`, if `MONGODB_URI` or `GEMINI_API_KEY` is left blank, the server automatically boots an ephemeral in-memory MongoDB instance and runs a deterministic local scoring provider so you can still develop offline after registering a workspace.

### 3. Provision MongoDB Atlas Vector Search Index & Seed Data
```bash
cd server
npm run db:index     # Creates resume_chunks_vector (768 dims, cosine) on Atlas
npm run seed:files   # Generates 8 sample PDF & DOCX resumes in server/seed/resumes/
npm run seed         # Seeds demo org, 2 roles, and runs all 8 CVs through the RAG pipeline
```

### 4. Start Development Servers
From the repository root:
```bash
npm run dev
```
- **Web Dashboard:** `http://localhost:5180`
- **API Server:** `http://127.0.0.1:4000` (or the `PORT` configured in `server/.env`)

---

## Security & Rate Limiting

- **Auth & Sessions:** `bcryptjs` password hashing (`cost=12`) with constant-time dummy hash checking on unknown emails, `HS256`-pinned short-lived access (`15m`) + refresh (`7d`) JWTs in `HttpOnly` cookies, and `5`-attempt brute-force lockout on 6-digit email verification / password reset codes (`crypto.timingSafeEqual`).
- **Production Secret Guard:** Server startup in `NODE_ENV=production` refuses weak/default/identical `JWT_ACCESS_SECRET` or `JWT_REFRESH_SECRET` values (< 32 chars) and requires an explicit `WEB_ORIGIN`.
- **CSRF & Injection Defenses:** `Origin` validation against `WEB_ORIGIN` + `X-Requested-With: TalentLens` header enforcement on state-changing requests, recursive stripping of `$` / `.` / `__proto__` keys (`sanitizeRequestInput`), RFC-5322 email header injection guards + HTML-escaped SMTP templates, and strict Helmet CSP (`frame-ancestors 'none'`).
- **Tiered Rate Limits (`express-rate-limit`):**
  - Global `/api/*`: `300` req / `15 min`
  - Auth endpoints (`/login`, `/register`, `/join`, `/verify-email`, `/reset-password`): `15` req / `15 min`
  - Email dispatch (`/resend-verification`, `/forgot-password`, `/orgs/invite/email`): `6` req / `15 min`
  - AI & resume uploads (`POST /candidates`, `/reevaluate`, `/rubric/suggest`): `20` req / `15 min`

---

## Deploying Client and Server Separately

Because `client/` and `server/` are completely independent packages with no workspace dependencies, you can deploy each from its own root directory:

### Deploy `server/` (Render, Railway, Fly.io, VPS)
- **Root Directory:** `server`
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start` (`node dist/index.js`)
- **Required Env Vars:**
  - `NODE_ENV=production`
  - `WEB_ORIGIN=https://<your-deployed-client-domain>` (comma-separated if multiple)
  - `MONGODB_URI=...`
  - `JWT_ACCESS_SECRET=...`, `JWT_REFRESH_SECRET=...`
  - `AI_PROVIDER=gemini`, `GEMINI_API_KEY=...`
  - `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` (optional SMTP)

> **Cross-Domain Auth Cookies:** When `NODE_ENV=production`, the server automatically sets `SameSite=None; Secure; HttpOnly` cookies and enables `trust proxy` so cookie-based JWT auth and `Content-Disposition` exports work cleanly across separate client/server domains over HTTPS.

### Deploy `client/` (Vercel, Netlify, Cloudflare Pages)
- **Root Directory:** `client`
- **Build Command:** `npm install && npm run build`
- **Output Directory:** `dist`
- **Required Env Vars:**
  - `VITE_API_URL=https://<your-deployed-server-domain>/api`

SPA routing rewrites are pre-configured in `client/vercel.json` and `client/public/_redirects`.

---

## Verification & Scripts

```bash
# Run from repo root, or run inside client/ and server/ individually:
npm run typecheck    # TypeScript strict check in server & client
npm run lint         # ESLint in server & client
npm test             # Vitest unit + Supertest integration suite in server
npm run build        # Production build for server & client
```
