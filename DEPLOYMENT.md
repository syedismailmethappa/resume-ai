# CareerPilot AI — Production Deployment Guide (Windows 11 + Cloudflare Pages + Render + Neon)

**Final Architecture**:
- **Frontend**: React 19 + TypeScript + Vite static site on **Cloudflare Pages Free** (repo root `/`, output `dist`)
- **Backend**: Django 5.2 LTS + DRF + Simple JWT + Gunicorn + WhiteNoise on **Render Free Web Service** (`careerpilot-api` ONLY)
- **Database**: External **Neon PostgreSQL** (pooled `DATABASE_URL` + optional direct `DATABASE_URL_UNPOOLED` for migrations)
- **AI**: **Google Gemini API** strictly through Django (`GEMINI_MODEL` configurable; supports `gemini-2.5-flash` and `gemini-3.5-flash-lite` when available on your API tier)
- **Local Development**: Windows 11 PowerShell

No Render Static Site, Render PostgreSQL, Cloud Run, Firebase, Supabase, Cloudflare Workers, or paid Redis/workers are used. Demo mode, billing, and email delivery remain disabled in production.

---

## 1. Windows 11 Local Setup & Required First-Time Django Migrations

> **Important**: Render's production startup script (`backend/scripts/render-start.sh`) runs `python manage.py migrate --noinput` only — it **never** runs `makemigrations` in production. Generate and commit all migration files locally on Windows 11 before deploying.

Run in **Windows PowerShell** from the repository root:

```powershell
# 1. Create Python virtual environment and install backend dependencies
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt

# 2. Create local env file (NEVER commit backend\.env)
Copy-Item .env.example .env
# Edit backend\.env and add your local settings / GEMINI_API_KEY

# 3. Generate migrations for all CareerPilot AI apps and verify
cd ..
.\scripts\generate-migrations.ps1
```

Or run the commands manually inside `backend\` with `.venv` active:

```powershell
$env:DJANGO_SETTINGS_MODULE = "config.settings.local"
python manage.py makemigrations core accounts ai resumes interviews jobs subscriptions
python manage.py makemigrations --check --dry-run
python manage.py check
python manage.py migrate --noinput
pytest -v
```

Validate frontend dependencies, TypeScript, and production build locally:

```powershell
cd ..
npm ci
npm run lint
npm run build
```

---

## 2. Create External Neon PostgreSQL Database

1. Sign in to [Neon](https://neon.tech) (Free tier) and create project `careerpilot-ai`.
2. In **Connection Details**, copy **both** URLs:
   - **Pooled connection** (contains `-pooler.` in hostname) → use for `DATABASE_URL`:
     ```text
     postgresql://USER:PASSWORD@ep-xxxx-pooler.region.aws.neon.tech/neondb?sslmode=require
     ```
   - **Direct / Unpooled connection** (no `-pooler.`) → use for `DATABASE_URL_UNPOOLED` (recommended for clean migration DDL locks):
     ```text
     postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require
     ```
3. Django automatically detects Neon pooled URLs (`-pooler.` or `pgbouncer=true`) and sets `conn_max_age=0`, `conn_health_checks=False`, and `DISABLE_SERVER_SIDE_CURSORS=True` with `ssl_require=True`.

---

## 3. Commit Migrations & Push to GitHub (Windows PowerShell)

Confirm no `.env` files are staged:

```powershell
git status
git add backend/apps/*/migrations/
git add .
git status   # Verify .env / backend/.env / frontend/.env are NOT listed
git commit -m "Production-ready CareerPilot AI with committed Django migrations"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 4. Deploy Django Backend on Render Free (`careerpilot-api`)

1. Sign in to [Render](https://render.com) → **New +** → **Blueprint**.
2. Connect your GitHub repository. Render reads `render.yaml` and creates **exactly ONE service**: `careerpilot-api` (Python Free Web Service, `rootDir: backend`).
3. Configure environment variables:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** URI (`...-pooler....?sslmode=require`) |
| `DATABASE_URL_UNPOOLED` | Neon **direct** URI (`...?sslmode=require`) *(optional but recommended for migrations)* |
| `GEMINI_API_KEY` | Your Google Gemini API key *(server-side only)* |
| `GEMINI_MODEL` | `gemini-2.5-flash` (default) or `gemini-3.5-flash-lite` when available on your API tier |
| `GEMINI_FALLBACK_MODEL` | Optional fallback model (e.g. `gemini-2.5-flash`) if primary model returns 404/unavailable |
| `FRONTEND_URL` | `https://<your-pages-project>.pages.dev` |
| `ALLOWED_HOSTS` | `<your-render-service>.onrender.com` *(Render auto-adds `RENDER_EXTERNAL_HOSTNAME`)* |
| `CORS_ALLOWED_ORIGINS` | `https://<your-pages-project>.pages.dev` |
| `CSRF_TRUSTED_ORIGINS` | `https://<your-pages-project>.pages.dev,https://<your-render-service>.onrender.com` |
| `ENABLE_DEMO_MODE` | `false` |
| `DEMO_AUTH_ENABLED` | `false` |
| `ENABLE_BILLING` | `false` |
| `ENABLE_EMAIL_DELIVERY` | `false` |
| `MAX_UPLOAD_SIZE_MB` | `5` |

Leave Gmail HTTPS variables blank while `ENABLE_EMAIL_DELIVERY=false`.

4. Production startup command (`sh scripts/render-start.sh`):
   - Runs `python manage.py migrate --noinput` (using `DATABASE_URL_UNPOOLED` when set, else `DATABASE_URL`).
   - Starts Gunicorn tuned for Render Free memory limits: `--workers 1 --threads 2 --timeout 120 --max-requests 500 --max-requests-jitter 50`.

---

## 5. Deploy React Frontend on Cloudflare Pages Free

1. Open [Cloudflare Dashboard](https://dash.cloudflare.com) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select your GitHub repository.
3. Configure exact build settings:
   - **Production branch**: `main`
   - **Framework preset**: `React (Vite)` / `Vite`
   - **Root directory**: `/` *(repo root — `package.json`, `package-lock.json`, `vite.config.ts`, `src/`)*
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. Set **Environment variables** (Production — never add backend secrets to `VITE_*`):

| Variable | Value |
| --- | --- |
| `VITE_API_ORIGIN` | `https://<your-render-service>.onrender.com` *(no trailing slash, no `/api`)* |
| `VITE_ENABLE_DEMO_MODE` | `false` |

5. Deploy. Verify `dist/_redirects` (`/* /index.html 200`) handles SPA refreshes and `dist/_headers` sets security headers without blocking API requests, fonts, Monaco Editor, or microphone access.
6. Update Render's `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` to match the final `https://<project>.pages.dev` origin (no trailing slash), then redeploy `careerpilot-api` if changed.

---

## 6. Post-Deploy Verification (Windows PowerShell)

```powershell
# Public health probe (no secrets exposed)
Invoke-RestMethod "https://<your-render-service>.onrender.com/api/health/"

# Confirm expected JSON fields:
# status: ok, database: connected, db_pooled: true, unpooled_migrations_configured: true,
# gemini_configured: true, gemini_model: "...", demo_mode_enabled: false,
# billing_enabled: false, email_delivery_enabled: false
```

For authenticated Gemini diagnostics (never exposes API key or key prefix/suffix):
```powershell
$token = "<your-jwt-access-token>"
Invoke-RestMethod -Headers @{ Authorization = "Bearer $token" } "https://<your-render-service>.onrender.com/api/v1/ai/diagnostics/"
# Append ?live=1 to test live model metadata connectivity against Google Gemini
```
