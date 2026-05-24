# Database: Neon PostgreSQL

See **[NEON_SETUP.md](./NEON_SETUP.md)** for full step-by-step instructions.

**Quick version:**

1. [neon.tech](https://neon.tech) → New project → copy **pooled** connection string  
2. Netlify → **Environment variables** → `DATABASE_URL` = that string  
3. Redeploy → test `https://your-site.netlify.app/api/health`
