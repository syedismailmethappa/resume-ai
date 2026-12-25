# CareerPilot AI — Production Deployment Guide

**Final Architecture**:
- **Frontend**: Cloudflare Pages Free (`https://<project>.pages.dev`) — built from repo root `/`
- **Backend**: Render Free Web Service (`careerpilot-api` ONLY — `https://<service>.onrender.com`)
- **Database**: External Neon PostgreSQL (`DATABASE_URL` with `sslmode=require`)
- **AI**: Google Gemini API strictly through Django backend
- **Email**: Optional Gmail API over HTTPS (`ENABLE_EMAIL_DELIVERY=false`)

No Render Static Site, Render PostgreSQL, Cloud Run, Firebase, Supabase, Cloudflare Workers, or paid add-ons are used.

---

## 1. Create Neon PostgreSQL Database

1. Sign in to [Neon](https://neon.tech) (Free tier) and create a project named `careerpilot-ai`.
2. Copy the pooled connection string with SSL enabled:
   ```text
   postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require
   ```
3. Keep this secret strictly for Render's `DATABASE_URL`.

---

## 2. Push Project to GitHub

```bash
git status
git add .
git commit -m "Prepare CareerPilot AI for Cloudflare Pages + Render Django + Neon PostgreSQL"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 3. Deploy Django Backend on Render Free (`careerpilot-api`)

1. Sign in to [Render](https://render.com) → **New +** → **Blueprint**.
2. Select your GitHub repository. Render reads `render.yaml` and creates **exactly one** service: `careerpilot-api` (Python Free Web Service, `rootDir: backend`).
3. Set the required secret/environment variables when prompted:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Your Neon PostgreSQL URI (`?sslmode=require`) |
| `GEMINI_API_KEY` | Your Google Gemini API key |
| `GEMINI_MODEL` | `gemini-2.5-flash` |
| `FRONTEND_URL` | `https://<your-pages-project>.pages.dev` (update once Pages URL is created) |
| `ALLOWED_HOSTS` | `<your-render-service>.onrender.com` (Render auto-adds `RENDER_EXTERNAL_HOSTNAME` too) |
| `CORS_ALLOWED_ORIGINS` | `https://<your-pages-project>.pages.dev` |
| `CSRF_TRUSTED_ORIGINS` | `https://<your-pages-project>.pages.dev,https://<your-render-service>.onrender.com` |
| `ENABLE_DEMO_MODE` | `false` |
| `DEMO_AUTH_ENABLED` | `false` |
| `ENABLE_BILLING` | `false` |
| `ENABLE_EMAIL_DELIVERY` | `false` |
| `MAX_UPLOAD_SIZE_MB` | `5` |

Optional Gmail HTTPS variables (leave blank while `ENABLE_EMAIL_DELIVERY=false`): `GMAIL_SENDER_EMAIL`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`.

4. Deploy and wait for `startCommand` to run migrations and start Gunicorn.
5. Note your Render API URL (e.g. `https://careerpilot-api.onrender.com`).

> **Note on Django migrations**: Because this sandbox does not include `pip`/Django/PostgreSQL, `render.yaml` runs `python manage.py makemigrations --noinput && python manage.py migrate --noinput` at startup. For best practice, you can also run `python manage.py makemigrations` locally, commit the generated `migrations/` folders, and then simplify `startCommand` to `python manage.py migrate --noinput`.

---

## 4. Deploy React Frontend on Cloudflare Pages Free

1. Sign in to [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select your GitHub repository.
3. Configure exact build settings:
   - **Production branch**: `main`
   - **Framework preset**: `React (Vite)` (or `Vite`)
   - **Root directory**: `/` (leave blank — `package.json`, `vite.config.ts`, and `src/` are at the repository root)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Add **Environment variables** (Production):

| Variable | Value |
| --- | --- |
| `VITE_API_ORIGIN` | `https://<your-render-service>.onrender.com` (NO trailing slash, NO `/api`) |
| `VITE_ENABLE_DEMO_MODE` | `false` |

5. Deploy! Vite automatically copies `public/_redirects` and `public/_headers` into `dist/`.
   - `dist/_redirects` enables React Router direct navigation & refresh (`/* /index.html 200`).
   - `dist/_headers` sets security headers, allows Google Fonts, Monaco Editor CDN/workers, HTTPS API requests, and Microphone access for Interview Lab.
6. After Cloudflare Pages assigns `https://<your-pages-project>.pages.dev`, go back to Render → `careerpilot-api` → **Environment** and confirm `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` match that exact origin (no trailing slash), then redeploy if updated.

---

## 5. Verify `/api/health/` & End-to-End Flow

1. Open `https://<your-render-service>.onrender.com/api/health/`.
2. Expected JSON (no secrets exposed):
   ```json
   {
     "status": "ok",
     "database": "connected",
     "gemini_configured": true,
     "email_delivery_enabled": false,
     "billing_enabled": false,
     "demo_mode_enabled": false,
     "service": "careerpilot-api",
     "version": "2.0.0"
   }
   ```
3. Open your Cloudflare Pages URL, register an account, complete onboarding, refresh `/app/resumes`, and confirm data persists from Neon PostgreSQL.
4. Note: Render Free web services spin down after inactivity; the first request after sleep may take ~30–60 seconds to cold-start.
