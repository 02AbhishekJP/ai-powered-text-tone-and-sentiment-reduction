# Deployment Guide — TextAnalyzer AI

This guide covers deploying **TextAnalyzer AI** across free-tier cloud infrastructure:

- **Database:** Neon PostgreSQL (Free Tier — 1 GB/project, no 30-day expiration, scales to zero after ~5 min idle)
- **Backend:** Render Web Service (Free Tier — 750 hours/month, 512 MB RAM, spins down after ~15 min idle)
- **Frontend:** Vercel Hobby Plan (Free Tier — 100 GB/month bandwidth, automatic Vite SPA builds)

---

## Step 1: Provision Neon PostgreSQL

1. Create a free project on [Neon](https://neon.tech/).
2. Copy the connection string (make sure `?sslmode=require` is included).
   - Example: `postgresql://neondb_owner:PASSWORD@ep-xyz.us-east-2.aws.neon.tech/neondb?sslmode=require`
3. Note: The backend automatically normalizes `postgres://` and `postgresql://` to `postgresql+psycopg://` and configures `pool_pre_ping=True` + `pool_recycle=300` for serverless wakeups.

---

## Step 2: Deploy FastAPI Backend to Render

You can deploy directly using the included [`render.yaml`](../render.yaml) Blueprint or configure manually:

- **Root Directory:** `backend`
- **Runtime:** Python 3
- **Build Command:** `pip install -r requirements.txt`
- **Start Command:** `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Health Check Path:** `/health`

### Required Backend Environment Variables on Render

| Variable | Example / Value | Notes |
| :--- | :--- | :--- |
| `APP_ENV` | `production` | Enables strict secret validation |
| `DATABASE_URL` | `postgresql://...?sslmode=require` | Neon PostgreSQL connection string |
| `JWT_SECRET_KEY` | `<random 48+ char secret>` | Never use placeholder values |
| `JWT_ALGORITHM` | `HS256` | Default signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Session duration in minutes |
| `GEMINI_API_KEY` | `<Google AI Studio free-tier key>` | Stored strictly on backend |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | Or any free-tier Flash model |
| `FRONTEND_URL` | `https://your-app.vercel.app` | Deployed Vercel frontend origin |
| `CORS_ORIGINS` | `https://your-app.vercel.app` | Comma-separated allowed origins |
| `COOKIE_SAMESITE` | `none` | Required when frontend & backend use separate domains |
| `COOKIE_SECURE` | `true` | Requires HTTPS |

---

## Step 3: Deploy React Frontend to Vercel

1. Import the GitHub repository in [Vercel](https://vercel.com/).
2. Set **Root Directory** to `frontend`.
3. Vercel automatically uses [`frontend/vercel.json`](../frontend/vercel.json):
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **SPA Rewrite:** All routes rewrite to `/index.html`
4. Set Environment Variable on Vercel:
   - `VITE_API_BASE_URL` = `https://your-backend-service.onrender.com` (no trailing slash)
5. Redeploy Vercel and ensure Render `FRONTEND_URL` and `CORS_ORIGINS` exactly match the live Vercel URL.

### Optional Same-Origin Proxy on Vercel (for strict third-party cookie blockers)
Some browsers (such as Safari ITP or strict Incognito settings) block cross-site `SameSite=None` cookies between `*.vercel.app` and `*.onrender.com`. To make cookies first-party:
1. Add `/api/:path* -> https://your-backend.onrender.com/api/:path*` and `/health -> https://your-backend.onrender.com/health` rewrites to `frontend/vercel.json`.
2. Leave `VITE_API_BASE_URL` blank on Vercel and set `COOKIE_SAMESITE=lax` on Render.

---

## Step 4: Verify Production Deployment

1. Visit `https://your-backend.onrender.com/health` -> verify `status: "ok"` and `database: "connected"`.
2. Visit `https://your-backend.onrender.com/docs` -> verify Swagger UI loads cleanly.
3. Open `https://your-app.vercel.app`, register a new user, click **Load Sample Data**, click **Generate AI Analysis**, verify the `<=100`-word result, refresh **Analysis History**, and test **Logout**.

---

## Alternative Free Hosting Options

If Render or Vercel limits are reached or unavailable:
- **Backend alternatives:** Koyeb (Free web service), Fly.io (free shared-cpu allowance), or Google Cloud Run (always-free request/compute tier).
- **Frontend alternatives:** Cloudflare Pages (unlimited bandwidth on free plan) or Netlify.
- **PostgreSQL alternatives:** Supabase Free Tier (500 MB) or Aiven Free PostgreSQL tier.
