# RFP AI Assistant

> Auto-fill RFP questionnaires in minutes using your company's own knowledge base — no manual copy-pasting required.

---

## What It Does

Sales and proposal teams spend hours answering the same security, compliance, and technical questions across every RFP. This tool eliminates that.

Upload your company's reference PDF and an Excel file of RFP questions. The system extracts and chunks the PDF, stores it in a vector-ready Supabase database, generates draft answers for every question, and lets your team review, edit, approve, and export — all in one workflow.

---

## Live Demo

> Coming soon — deploy link will be added here after Vercel deployment.

---

## Screenshots

| Screen | Description |
|---|---|
| ![Upload](docs/screen-upload.png) | Upload Knowledge Base PDF + RFP Excel file |
| ![Review](docs/screen-review.png) | Review, edit and approve each generated answer |
| ![Export](docs/screen-export.png) | One-click export to formatted `.xlsx` |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router, React Server Components) |
| Language | TypeScript 5 (strict mode) |
| Styling | Tailwind CSS v4 |
| Database | [Supabase](https://supabase.com) (PostgreSQL + pgvector) |
| PDF Parsing | pdf-parse v2 |
| Excel I/O | SheetJS (xlsx) |
| Deployment | Vercel (edge-compatible API routes) |

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                      Next.js 16 App                      │
│                                                         │
│  /app                                                   │
│  ├── page.tsx              ← Upload UI (Home)           │
│  ├── dashboard/page.tsx    ← Project overview           │
│  ├── knowledge-base/       ← Document management        │
│  ├── review/page.tsx       ← Answer review dashboard    │
│  ├── export-success/       ← Post-export confirmation   │
│  └── api/                                               │
│      ├── ingest/route.ts   ← PDF → chunks → Supabase   │
│      ├── process-rfp/      ← Excel → answers → DB      │
│      └── export/route.ts   ← Approved answers → .xlsx  │
│                                                         │
│  /lib                                                   │
│  └── supabase.ts           ← Supabase client singleton  │
│                                                         │
│  /components                                            │
│  └── Nav.tsx               ← Shared navigation bar      │
└─────────────────────────────────────────────────────────┘

         ↕  REST (Supabase JS SDK)

┌─────────────────────────────────────────────────────────┐
│                    Supabase (PostgreSQL)                  │
│                                                         │
│  documents       — PDF chunks + vector(768) embeddings  │
│  rfp_questions   — Questions, AI answers, status, edits │
│                                                         │
│  match_documents() — pgvector cosine similarity RPC     │
└─────────────────────────────────────────────────────────┘
```

---

## Key Engineering Decisions

**App Router + Server-Side API Routes**
All data processing (PDF parsing, Excel reading, database writes) happens in Next.js Route Handlers on the server — never in the browser. This keeps file processing fast and avoids exposing credentials client-side.

**Chunked Document Storage**
PDFs are split into ~1,000-character chunks before storage. This mirrors production RAG (Retrieval-Augmented Generation) architecture and keeps the database query surface small and precise.

**pgvector-Ready Schema**
The `documents` table stores a `vector(768)` embedding column. The `match_documents` Postgres function uses cosine similarity (`<=>`) to find the most relevant chunks for any given question. Currently uses dummy embeddings — swap in any embedding model (Gemini, OpenAI, Cohere) by updating one function in `lib/`.

**Suspense Boundaries on Every Dynamic Page**
Every page that reads from `useSearchParams()` is wrapped in a `<Suspense>` boundary, preventing Next.js static generation errors and ensuring the app never shows a blank screen.

**Status State Machine**
Each RFP question moves through a clear state: `pending → approved | needs_review`. The review dashboard shows real-time progress and only exports `approved` answers, keeping incomplete work out of the final deliverable.

---

## Database Schema

Run this in your Supabase SQL Editor to set up the project:

```sql
-- Enable vector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- PDF document chunks
CREATE TABLE public.documents (
  id          bigserial    PRIMARY KEY,
  project_id  text         NOT NULL,
  file_name   text         NOT NULL,
  content     text         NOT NULL,
  embedding   vector(768),
  created_at  timestamptz  NOT NULL DEFAULT now()
);

-- RFP questions + answers
CREATE TABLE public.rfp_questions (
  id           uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   text         NOT NULL,
  question     text         NOT NULL,
  ai_answer    text,
  final_answer text,
  status       text         NOT NULL DEFAULT 'pending',
  created_at   timestamptz  NOT NULL DEFAULT now()
);

-- Indexes for fast project-scoped queries
CREATE INDEX ON public.documents     (project_id);
CREATE INDEX ON public.rfp_questions (project_id);

-- Cosine similarity search function
CREATE OR REPLACE FUNCTION match_documents(
  query_embedding   vector(768),
  match_count       int,
  project_id_filter text
)
RETURNS TABLE (id bigint, content text, similarity float)
LANGUAGE sql STABLE AS $$
  SELECT id, content, 1 - (embedding <=> query_embedding) AS similarity
  FROM public.documents
  WHERE project_id = project_id_filter
  ORDER BY embedding <=> query_embedding
  LIMIT match_count;
$$;

-- Row-level security (open policies for development)
ALTER TABLE public.documents     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rfp_questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "allow all" ON public.documents     FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow all" ON public.rfp_questions FOR ALL USING (true) WITH CHECK (true);
```

---

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/your-username/rfp-ai.git
cd rfp-ai
npm install
```

### 2. Set environment variables

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. Set up the database

Copy the SQL from the [Database Schema](#database-schema) section above and run it in your Supabase SQL Editor.

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Usage

1. **Go to the home page** — enter a Project ID (e.g. `acme-rfp-2026`)
2. **Upload your Knowledge Base PDF** — your company's reference document
3. **Upload the RFP Excel file** — first column should contain the questions
4. **Click "Generate Answers"** — the system processes both files and redirects you
5. **Review the dashboard** — edit answers, approve or flag each one
6. **Export to Excel** — download the completed `.xlsx` ready to submit

---

## Project Structure

```
rfp-ai/
├── app/
│   ├── api/
│   │   ├── ingest/route.ts        # POST — ingest PDF, chunk, store
│   │   ├── process-rfp/route.ts   # POST — read Excel, generate answers
│   │   └── export/route.ts        # GET  — export approved answers to .xlsx
│   ├── dashboard/page.tsx         # Project overview with stats
│   ├── knowledge-base/page.tsx    # Document management
│   ├── review/page.tsx            # Answer review + approval
│   ├── export-success/page.tsx    # Post-export confirmation screen
│   ├── login/page.tsx             # Login UI (auth-ready)
│   ├── layout.tsx                 # Root layout with font + metadata
│   ├── page.tsx                   # Home — upload & process
│   └── globals.css                # Tailwind base styles
├── components/
│   └── Nav.tsx                    # Shared sticky navigation bar
├── lib/
│   └── supabase.ts                # Supabase client
├── next.config.ts                 # serverExternalPackages for pdf-parse
└── tsconfig.json
```

---

## Extending with Real AI

The architecture is already RAG-ready. To plug in a real embedding model:

1. Open `app/api/ingest/route.ts`
2. Replace `Array(768).fill(0)` with a real embedding call
3. Do the same in `app/api/process-rfp/route.ts` before the `match_documents` RPC call

Example with the Gemini REST API:

```typescript
// lib/gemini.ts
export async function embedText(text: string): Promise<number[]> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1/models/text-embedding-004:embedContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: { parts: [{ text }] } }),
    }
  )
  const data = await res.json()
  return data.embedding.values
}
```

No other code changes needed — the database schema and similarity search function are already in place.

---

## Roadmap

- [ ] Supabase Auth integration (login page is already built)
- [ ] Real AI embeddings (Gemini / OpenAI / Cohere)
- [ ] Multi-user project sharing
- [ ] Answer confidence scoring
- [ ] Version history for edited answers
- [ ] Vercel deployment with one-click setup

---

## Author

Built to demonstrate full-stack product engineering with Next.js 16, TypeScript, Supabase, and modern AI-adjacent architecture patterns.

Reach out if you're building AI-powered document automation or internal tooling — this is the kind of problem I enjoy solving.
