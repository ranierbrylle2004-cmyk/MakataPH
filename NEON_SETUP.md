# Neon database setup for MakataPH

MakataPH uses **[Neon](https://neon.tech)** (free PostgreSQL) for accounts, subjects, chat history, and uploads.

---

## Step 1 — Create a Neon project

1. Go to [https://neon.tech](https://neon.tech) and sign up (free).
2. Click **New Project**.
3. Name it `makataph` (or anything).
4. Pick a region close to you (e.g. `AWS Asia Pacific`).

---

## Step 2 — Copy the connection string

1. Open your project in [Neon Console](https://console.neon.tech).
2. On the **Dashboard**, find **Connection string**.
3. Enable **Pooled connection** (important for Netlify).
4. Copy the string. It looks like:

```
postgresql://neondb_owner:xxxxx@ep-cool-name-123456-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
```

Use the **pooled** URL (hostname contains `-pooler`), not the direct one.

---

## Step 3 — Add to Netlify

1. [app.netlify.com](https://app.netlify.com) → your MakataPH site.
2. **Site configuration** → **Environment variables**.
3. **Add a variable:**
   - **Key:** `DATABASE_URL`
   - **Value:** paste the Neon pooled connection string
   - **Scopes:** check **Production** (and **Deploy previews** if you want)
4. **Save**.

Also add (if not already):

| Key | Value |
|-----|--------|
| `GEMINI_API_KEY` | From [Google AI Studio](https://aistudio.google.com/app/apikey) |

---

## Step 4 — Redeploy

1. **Deploys** → **Trigger deploy**.
2. Choose **Clear cache and deploy site**.

Tables are created automatically on the first login.

---

## Step 5 — Verify

Open in your browser:

```
https://YOUR-SITE.netlify.app/api/health
```

Expected:

```json
{
  "status": "ok",
  "hasDatabase": true,
  "hasGeminiKey": true,
  "provider": "neon"
}
```

If `hasDatabase` is `false`, check the connection string and redeploy.

---

## Local development (optional)

1. Copy `.env.example` to `.env`.
2. Paste your Neon `DATABASE_URL` and `GEMINI_API_KEY`.
3. Run:

```bash
npm install
npx netlify dev
```

(`netlify dev` runs the site + API with your `.env`.)

---

## Push latest code

After pulling Neon driver updates, commit and push:

- `package.json` (`@neondatabase/serverless`)
- `netlify/functions/lib/db.ts`

Then redeploy on Netlify.
