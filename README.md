# CareerPilot AI 2.0

**Your Career. Your Future. Powered by AI.**

CareerPilot AI is an intelligent career operating system featuring 13 integrated modules: Authentication & Onboarding, Resume Studio (20 templates + PDF/DOCX/TXT exports), ATS Intelligence, Interview Lab, Coding Arena (30+ challenges, static AI review only), Skill Assessment Center, AI Cover Letter Studio, Job Pipeline (10-stage Kanban/Table/Calendar), Career Roadmap, Portfolio Builder (6 themes + ZIP export), Career Copilot (6 modes, multi-conversation), Career Analytics, and Settings.

## Production Deployment Architecture (100% Free-Tier Ready)

- **Frontend**: React 19 + TypeScript + Vite static site on **Cloudflare Pages Free** (repo root `/`, build command `npm run build`, output directory `dist`).
- **Backend**: Django 5.2 LTS + Django REST Framework + Simple JWT + Gunicorn + WhiteNoise on **Render Free Web Service** (`careerpilot-api` only).
- **Database**: External **Neon PostgreSQL** via `DATABASE_URL` (`sslmode=require`).
- **AI**: **Google Gemini API** strictly through the Django backend (all 13 AI endpoints migrated into `/backend/apps/ai/urls.py`).
- **Email**: Optional **Gmail API over HTTPS** (`ENABLE_EMAIL_DELIVERY=false` by default).
- **Exclusions**: No Render Static Site, no Render PostgreSQL, no Google Cloud Run, no Firebase, no Supabase, no Redis/workers, no Cloudflare Workers/Functions.

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for complete step-by-step setup instructions.

## Repository Structure

```text
/                         # React + TypeScript + Vite frontend root (package.json, src/, public/)
├── public/_redirects     # Cloudflare Pages SPA fallback (/* /index.html 200)
├── public/_headers       # Security & caching headers for Cloudflare Pages
├── render.yaml           # Render Blueprint (EXACTLY 1 service: careerpilot-api)
├── backend/              # Django 5.2 LTS + DRF backend (deployed on Render Free)
│   ├── config/settings/  # base.py, development.py, production.py
│   ├── apps/             # core, accounts, resumes, interviews, jobs, ai, subscriptions
│   ├── requirements.txt  # Production Python dependencies
│   ├── tests/test_core.py
│   └── .env.example
├── frontend/.env.example # Reference env vars for Cloudflare Pages
└── scripts/              # Windows 11 PowerShell helper scripts
```

## Quick Notes

- **Security**: `GEMINI_API_KEY`, `DATABASE_URL`, and `DJANGO_SECRET_KEY` live exclusively on Render — never in `VITE_*` variables.
- **Persistence**: When `VITE_API_ORIGIN` is set, the frontend authenticates with Django Simple JWT (with automatic refresh on `401`), stores all user data in Neon PostgreSQL, and persists only UI preferences (`theme`, `sidebarCollapsed`, `language`) in `localStorage`.
- **Demo Mode & Billing**: Disabled in production (`ENABLE_DEMO_MODE=false`, `DEMO_AUTH_ENABLED=false`, `ENABLE_BILLING=false`, `VITE_ENABLE_DEMO_MODE=false`).
- **Uploads**: Resume PDF/DOCX/TXT extraction runs strictly in memory (PyMuPDF / python-docx / UTF-8 decode, 5 MB limit) with zero persistent local filesystem dependency.
- **Exports**: PDF, DOCX, ZIP, TXT, CSV, and JSON exports run client-side in the browser (zero Node.js dependency in production).
