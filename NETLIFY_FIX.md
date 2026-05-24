# Fix: Code not showing on Netlify

## The problem

Your Git repo lives here:

```
C:\Users\Administrator\Desktop\MakataPH\MakataPh\
```

GitHub: https://github.com/ranierbrylle2004-cmyk/MakataPH.git

Netlify must build **this folder** (where `package.json` and `netlify.toml` are).

---

## Netlify settings (use exactly this)

| Setting | Value |
|---------|--------|
| Production branch | `main` |
| Base directory | **leave empty** |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Functions directory | `netlify/functions` |

### If GitHub shows a subfolder

If on GitHub you see:

```
MakataPH/
  MakataPh/
    package.json
```

Then set **Base directory** to: `MakataPh`

---

## Push all files to GitHub

1. Open **GitHub Desktop**
2. Repository folder must be: `C:\Users\Administrator\Desktop\MakataPH\MakataPh`
3. You should see changes: `netlify/`, `shared/`, `src/lib/`, `netlify.toml`, etc.
4. Commit: `Add Netlify deploy files`
5. **Push origin**

Refresh GitHub — you must see:

- `package.json`
- `netlify.toml`
- `src/`
- `netlify/functions/api.ts`
- `shared/geminiApi.ts`

---

## Environment variables on Netlify

- `GEMINI_API_KEY` = your Google AI key
- Enable **Netlify DB** (Extensions → Netlify DB → Install)

---

## Redeploy

Netlify → **Deploys** → **Trigger deploy** → **Clear cache and deploy site**

---

## Test

Open your site URL — you should see the MakataPH login page, not a blank page.
