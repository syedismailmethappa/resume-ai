# CareerPilot AI — Generate & Verify Committed Django Migrations (Windows 11 PowerShell)
$ErrorActionPreference = "Stop"

Set-Location -Path "$PSScriptRoot\..\backend"
if (Test-Path ".\.venv\Scripts\Activate.ps1") {
    & ".\.venv\Scripts\Activate.ps1"
}

$env:DJANGO_SETTINGS_MODULE = "config.settings.local"

Write-Host "1/4 Generating initial/missing migrations for all CareerPilot AI apps..." -ForegroundColor Cyan
python manage.py makemigrations core accounts ai resumes interviews jobs subscriptions

Write-Host "2/4 Checking there are no pending ungenerated model changes..." -ForegroundColor Cyan
python manage.py makemigrations --check --dry-run

Write-Host "3/4 Running Django system checks..." -ForegroundColor Cyan
python manage.py check

Write-Host "4/4 Applying migrations locally..." -ForegroundColor Cyan
python manage.py migrate --noinput

Write-Host "`nDone! Commit the generated migration files before deploying to Render:" -ForegroundColor Green
Write-Host "  git add backend/apps/*/migrations/" -ForegroundColor Yellow
Write-Host "  git commit -m 'Add committed Django migrations for production deploy'" -ForegroundColor Yellow
Write-Host "  git push origin main" -ForegroundColor Yellow
