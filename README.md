# CareerPilot AI 2.0

All-in-one intelligent career operating system featuring Resume Studio (20 ATS & creative templates), ATS Intelligence, Interview Lab (English & Tamil), Coding Arena (30+ challenges with Monaco editor), Skill Assessment Center, AI Cover Letter Studio, 10-stage Job Pipeline, Career Roadmap, Portfolio Builder (6 themes + ZIP export), multi-conversation Career Copilot, Career Analytics, and Settings.

## Repository Layout

- `/` & `/src/` — React 19 + TypeScript + Vite + Tailwind CSS v4 frontend (deploys to Render Static Site: `careerpilot-web`)
- `/frontend/.env.example` — Environment template for the Vite frontend (`VITE_API_ORIGIN`, `VITE_ENABLE_DEMO_MODE`)
- `/backend/` — Standalone Python 3.12 / Django 5.2 LTS / DRF / Simple JWT / Neon PostgreSQL API (deploys to Render Free Web Service: `careerpilot-api`)
- `/render.yaml` — Render Blueprint defining exactly two services (`careerpilot-api` + `careerpilot-web`) with external Neon PostgreSQL and no `databases` section
- `/scripts/` — Windows 11 PowerShell helper scripts (`setup-windows.ps1`, `start-backend.ps1`, `start-frontend.ps1`, `create-admin.ps1`, `test-backend.ps1`, `test-frontend.ps1`)
- `/DEPLOYMENT.md` — Exact GitHub push commands, Render Blueprint steps, env vars, Neon setup, and health check verification
- `/server.ts` — Local Express + Gemini proxy used only inside the AI Studio preview environment

## Quick Start (Windows 11 PowerShell)

```powershell
.\scripts\setup-windows.ps1
.\scripts\start-backend.ps1
.\scripts\start-frontend.ps1
```

## Production & Security Notes

- `GEMINI_API_KEY` stays strictly server-side (`backend/apps/ai/gemini_service.py` in production).
- Uploaded resumes are validated and parsed strictly **in memory** (`MemoryFileUploadHandler` + `BytesIO` / `PyMuPDF` / `python-docx`) with zero dependency on local persistent disk storage.
- Demonstration workspace and preview-only demo login are disabled in production (`ENABLE_DEMO_MODE=false`, `DEMO_AUTH_ENABLED=false`, `VITE_ENABLE_DEMO_MODE=false`).
- All features stay free during testing (`ENABLE_BILLING=false`).
- `/api/health/` reports application status, database connectivity, and `gemini_configured` status without exposing any secrets.
