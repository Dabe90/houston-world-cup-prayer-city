# Host Prayer City on Cloudflare Pages

Use this when moving off Vercel. **Firebase Functions stay on Google** — only the static site moves.

## Why COD was missing on Vercel

The repo had `cod/` in **`.vercelignore`**, so the entire College of Destiny folder was **never uploaded**. `/cod1024` still worked because `cod1024.html` lives at the repo root. That ignore line has been removed.

## One-time setup

1. [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Repo: `houston-world-cup-prayer-city`, branch **`main`**.
3. Build settings:
   - **Framework preset:** None
   - **Build command:** (leave empty)
   - **Build output directory:** `/` (project root)
4. **Save and Deploy**.

## Custom domain

1. Pages project → **Custom domains** → Add **`prayercityhtx.com`** and **`www`** if you use it.
2. Move DNS to Cloudflare (or add the CNAME records Cloudflare shows).
3. After Cloudflare serves traffic correctly, remove the domain from **Vercel** so only one host is active.

## URLs and redirects

Root **`_redirects`** mirrors **`vercel.json`** (`/ng-hub`, `/cod/*`, `/cod1024/*`, etc.). Cloudflare Pages reads `_redirects` automatically.

**Note:** Vercel **`middleware.js`** only handled `/?stay=ng` on the US home page. On Cloudflare, use **`https://prayercityhtx.com/ng`** directly, or add a small Pages Function later if you need the same cookie behavior.

## Deploy without Git

From project root (after `npm i -g wrangler` and `wrangler login`):

```bash
npx wrangler pages deploy . --project-name=prayer-city-htx
```

## Size

Cloudflare Pages free tier is generous for static assets. Keep large local-only folders out of git (e.g. `outreach/`, backups). Do **not** add `cod/` to deploy ignore lists.