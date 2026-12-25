# CareerPilot AI 2.0 — Windows 11 Local Setup
$ErrorActionPreference = "Stop"

Write-Host "Setting up CareerPilot AI backend virtual environment..." -ForegroundColor Cyan
Set-Location -Path "$PSScriptRoot\..\backend"
python -m venv .venv
& ".\.venv\Scripts\Activate.ps1"
python -m pip install --upgrade pip
pip install -r requirements.txt

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created backend\.env from .env.example. Add your GEMINI_API_KEY before starting." -ForegroundColor Yellow
}

$env:DJANGO_SETTINGS_MODULE = "config.settings.local"
python manage.py makemigrations
python manage.py migrate

Write-Host "Installing frontend packages..." -ForegroundColor Cyan
Set-Location -Path "$PSScriptRoot\.."
npm install

Write-Host "Setup complete. Run scripts\start-backend.ps1 and scripts\start-frontend.ps1." -ForegroundColor Green
