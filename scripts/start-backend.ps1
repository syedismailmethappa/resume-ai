# Start Django 5.2 backend server (local SQLite by default)
$ErrorActionPreference = "Stop"
Set-Location -Path "$PSScriptRoot\..\backend"
if (Test-Path ".\.venv\Scripts\Activate.ps1") {
    & ".\.venv\Scripts\Activate.ps1"
}
$env:DJANGO_SETTINGS_MODULE = "config.settings.local"
python manage.py runserver 0.0.0.0:8000
