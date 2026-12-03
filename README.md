# TalentLens AI

**Transparent RAG Resume Screener & Tailored Interview Prep Dashboard**

TalentLens AI is an internal recruiting assistant for hiring managers and boutique recruiting agencies. Rather than returning opaque match scores, TalentLens parses PDF and DOCX resumes into section-aware chunks, indexes 768-dimensional embeddings in **MongoDB Atlas Vector Search**, evaluates candidates against a weighted must-have / nice-to-have rubric, **verifies every quoted citation against exact CV line numbers**, and generates custom technical, gap-probing, and behavioral interview guides.

---

## Architecture Overview

```
TalentLens/
├─ apps/
│  ├─ api/                     Node.js + Express + TypeScript backend
│  │  ├─ src/ai/               Provider-agnostic AI layer (Gemini, OpenAI, deterministic Mock)
│  │  ├─ src/models/           Mongoose schemas (Organization, User, Job, Candidate, ResumeChunk, Evaluation, InterviewGuide)
│  │  ├─ src/pipeline/         Extract → Section Detect → Chunk → Embed → Retrieve → Evaluate → Verify → Guide → Queue
│  │  ├─ src/routes/           Auth (JWT httpOnly cookies), Orgs, Jobs/Rubrics, Candidates, PDF/MD Exports
│  │  └─ src/scripts/          create-vector-index.ts, generate-seed-files.ts, seed.ts
│  └─ web/                     React 19 + Vite + TypeScript + Tailwind CSS v4
│     └─ src/
│        ├─ design/            Liquid Glass optical system, clear floating capsule navbar, primitives
│        └─ features/          Landing, Auth, Jobs, Rubric Builder, Split-Pane Citation Inspector, Compare, Settings
├─ packages/shared/            Shared Zod validation schemas, TypeScript types & deterministic scoring math
└─ seed/
   ├─ jobs/                    Sample Markdown job descriptions
   └─ resumes/                 8 generated sample candidate CVs (PDF & DOCX)
```

### How the RAG Evaluation Pipeline Works

1. **Magic-Byte Validation & Text Extraction (`pipeline/extract.ts`)**
   - Validates real `%PDF-` and `PK\x03\x04` (DOCX) headers via `multer` (up to 25 CVs per upload, ≤ 5 MB each).
   - Extracts clean text using `unpdf` (PDF) and `mammoth` (DOCX), stripping repeated page headers/footers, de-hyphenating wrapped words, and storing a 1-based `lines[]` array on `Candidate`.
2. **Section-Aware Chunking (`pipeline/sections.ts`, `pipeline/chunk.ts`)**
   - Segments resumes into semantic sections (`summary`, `experience`, `projects`, `skills`, `education`, `certifications`, `general`) without shifting line indices.
   - Splits sections into ~600–780 character chunks (`C1..Cn`) with 1-line overlap while never crossing section boundaries.
3. **Vector Embedding & Storage (`pipeline/embed.ts`)**
   - Embeds chunks with `gemini-embedding-001` (`outputDimensionality: 768`, `RETRIEVAL_DOCUMENT`) and stores vectors in `resume_chunks` scoped by `{ orgId, jobId, candidateId }`.
4. **Per-Criterion Semantic Retrieval (`pipeline/retrieve.ts`)**
   - Embeds each rubric requirement (`RETRIEVAL_QUERY`) and executes a MongoDB Atlas `$vectorSearch` aggregation (`numCandidates: 50, limit: 5`, filtered by `{ candidateId, orgId }`), always including `summary` and `skills` chunks and deduplicating into an ordered evidence pack.
5. **Prompt-Injection-Safe Structured Evaluation (`pipeline/evaluate.ts`, `ai/prompts.ts`)**
   - Escapes angle brackets inside untrusted resume lines so adversarial strings cannot break out of `<resume_evidence>` delimiters.
   - Requests structured JSON (`responseJsonSchema`) per criterion (`score` 0–10, `verdict`, `reasoning`, `citations`).
   - **Deterministic Overall Scoring (`packages/shared/src/scoring.ts`):** Overall scores (`0–100`) are calculated strictly in code—never summed by the LLM:
     ```
     overall = round(100 * sum(weight_i * score_i) / (10 * sum(weight_i)))
     ```
     If any `must_have` criterion has `verdict === "missing"`, the overall score is automatically **capped at 49** and flagged.
6. **Citation Quote Verification (`pipeline/verify.ts`)**
   - Every quoted claim is checked against the target CV chunk using normalized sliding-window token containment. Quotes with similarity `>= 0.85` are marked `verified: true` and mapped to exact `[lineStart, lineEnd]` indices; fabricated or paraphrased quotes below threshold are flagged `verified: false`.
7. **Tailored Interview Guide Generation (`pipeline/guide.ts`)**
   - Produces technical deep-dives anchored to verified CV quotes, gap-probing questions for `missing`/`partial` criteria, and behavioral questions—each with `whatToListenFor`, `strongAnswer`, and `weakAnswer` calibration signals—exportable as selectable **PDF** or **Markdown**.

---

## Step-by-Step Setup

### Prerequisites
- **Node.js 20+** (tested on Node 22)
- **MongoDB Atlas** cluster (M0 Free Tier supports Atlas Vector Search)
- **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/) (or an OpenAI API key)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` at the repository root:
```bash
cp .env.example .env
```
Fill in:
- `MONGODB_URI` — Your MongoDB Atlas connection string
- `GEMINI_API_KEY` — Your Gemini API key (`AI_PROVIDER=gemini`, using `gemini-3.5-flash-lite`)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` — Strong 32+ character random strings
- `EMAIL_USER` & `EMAIL_PASS` — SMTP credentials (e.g., Gmail + App Password) for 6-digit email verification codes, password resets, and teammate email invitations (`ADMIN_EMAIL` and `SUPERADMIN_EMAIL` are also supported for automatic role elevation and signup alerts)

> **Zero-Config Local Demo Mode:** In `development`, if `MONGODB_URI` or `GEMINI_API_KEY` is left blank, TalentLens automatically boots an ephemeral in-memory MongoDB instance, runs a deterministic lexical-vector RAG provider, and seeds the **Northstar Talent Partners** workspace (`demo@talentlens.dev` / `DemoPass123!`) with 2 roles and 8 evaluated PDF/DOCX resumes so you can inspect the full UI immediately.

### 3. Provision MongoDB Atlas Vector Search Index
Once `MONGODB_URI` points to your Atlas cluster:
```bash
npm run db:index
```
This idempotently creates the `resume_chunks_vector` search index (`768` dimensions, `cosine` similarity, filter fields `candidateId`, `jobId`, `orgId`) on `resume_chunks`.

### 4. Generate Sample Resumes & Seed Database
```bash
npm run seed:files   # Generates 8 sample PDF & DOCX resumes in seed/resumes/
npm run seed         # Seeds demo org, 2 roles, and runs all 8 CVs through the RAG pipeline
```
*(Pass `npm run seed -- --no-ai` to seed only the organization, users, and roles without running CV evaluations.)*

### 5. Start Development Servers
```bash
npm run dev
```
- **Web Dashboard:** `http://localhost:5180`
- **API Server:** `http://127.0.0.1:5185`
- **Demo Credentials:** `demo@talentlens.dev` / `DemoPass123!` (or click **Explore seeded workspace** on the landing page)

---

## Switching AI Providers

TalentLens isolates all model calls behind `AIProvider` (`apps/api/src/ai/provider.ts`):
- **Google Gemini (Default):** `AI_PROVIDER=gemini`, `GEMINI_API_KEY=...` (`gemini-3.5-flash-lite` + `gemini-embedding-001` @ 768 dims)
- **OpenAI:** `AI_PROVIDER=openai`, `OPENAI_API_KEY=...` (`gpt-4o-mini` + `text-embedding-3-small` @ 768 dims)
- **Deterministic Offline Mock:** `AI_PROVIDER=mock`

---

## Verification & Scripts

```bash
npm run typecheck    # TypeScript strict check across shared, api, and web
npm run lint         # ESLint across all workspaces
npm test             # Vitest unit + Supertest integration suite (8 tests)
npm run build        # Production build for shared, api, and web
```
