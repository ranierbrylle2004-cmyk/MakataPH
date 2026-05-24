# Fix: "Database not configured"

Login needs a PostgreSQL database. Pick **one** option below.

---

## Option A — Netlify DB (easiest on Netlify)

1. Open [app.netlify.com](https://app.netlify.com) → your **MakataPH** site  
2. Go to **Extensions** (left sidebar)  
3. Find **Netlify DB** → click **Install** or **Enable**  
4. Follow the prompts (creates Neon Postgres and sets `NETLIFY_DATABASE_URL` automatically)  
5. **Deploys** → **Trigger deploy** → **Clear cache and deploy site**

---

## Option B — Free Neon database (manual)

1. Go to [https://neon.tech](https://neon.tech) and sign up (free)  
2. **New project** → copy the **connection string** (starts with `postgresql://`)  
3. Netlify → your site → **Site configuration** → **Environment variables**  
4. **Add variable:**
   - Key: `DATABASE_URL`  
   - Value: paste the connection string  
   - Scopes: Production (and Deploy previews if you want)  
5. **Save** → **Deploys** → **Trigger deploy**

---

## Also required

| Variable | Purpose |
|----------|---------|
| `GEMINI_API_KEY` | AI chat (from [Google AI Studio](https://aistudio.google.com/app/apikey)) |
| `DATABASE_URL` or `NETLIFY_DATABASE_URL` | Accounts, subjects, chat history |

---

## Verify

After redeploy, open in browser:

```
https://YOUR-SITE.netlify.app/api/health
```

You should see:

```json
{ "status": "ok", "hasDatabase": true, "hasGeminiKey": true }
```

If `hasDatabase` is missing or you still get 503, the env var is not set on the deployed site — check **Production** scope and redeploy again.

---

## Push code fix (optional)

If you pulled the latest code, `getSql()` now uses `DATABASE_URL` when set manually (not only Netlify DB).

Commit and push, then redeploy.
