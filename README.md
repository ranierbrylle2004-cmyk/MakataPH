# MakataPH

Board exam preparation app — accounts, subjects, progress, uploads, AI chat (all stored in **Netlify DB**).

## Stack

| Layer | Technology |
|-------|------------|
| Frontend | React + Vite (hosted on Netlify) |
| API | Netlify Functions (`/api/*`) |
| Database | **Netlify DB** (PostgreSQL / Neon) |
| AI | Google Gemini (`GEMINI_API_KEY`) |

## Deploy to Netlify

### 1. Push code to GitHub (`main` branch)

### 2. Connect site on [app.netlify.com](https://app.netlify.com)

Build settings (from `netlify.toml`):

- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Functions directory:** `netlify/functions`

### 3. Enable Netlify DB

In your project folder (or Netlify CLI):

```bash
npx netlify db init
```

This creates PostgreSQL and sets `NETLIFY_DATABASE_URL` on your site. Tables are created automatically on first API request.

### 4. Environment variables

In **Site configuration → Environment variables**:

| Variable | Required |
|----------|----------|
| `GEMINI_API_KEY` | Yes (AI chat & PDF) |
| `NETLIFY_DATABASE_URL` | Auto-set by `netlify db init` |

### 5. Deploy

Trigger deploy. Open your site URL, sign up, and use the app.

## Local development

```bash
npm install
npx netlify db init    # once — links local DB
npx netlify dev        # runs site + API + database
```

Or frontend only (API calls need `netlify dev` or a deployed site):

```bash
npm run dev
```

## What's stored in the database

- **users** — accounts (email, password hash, exam type)
- **sessions** — login tokens
- **subjects** — per-user subjects and progress %
- **user_progress** — quiz stats, study hours
- **activity_log** — recent activity feed
- **chat_messages** — full AI chat history per user
- **uploads** — uploaded study files + AI results
- **questions / formulas / exams** — study content per subject

## API routes (all under `/api`)

- `POST /api/auth/register`, `/login`, `/logout`
- `GET /api/subjects`, `POST /api/subjects`, `PUT/DELETE /api/subjects/:id`
- `GET /api/progress`, `POST /api/progress/quiz`, `/progress/study`
- `GET /api/chat/history`, `DELETE /api/chat/history`
- `POST /api/ai/chat`, `/api/ai/process-pdf`
- `GET /api/uploads`
- `GET /api/review-centers`

## Project layout

- `src/` — React app
- `netlify/functions/api.ts` — main API
- `netlify/db/schema.sql` — SQL reference
- `shared/geminiApi.ts` — Gemini client
