# Create Django superuser interactively
$ErrorActionPreference = "Stop"
Set-Location -Path "$PSScriptRoot\..\backend"
if (Test-Path ".\.venv\Scripts\Activate.ps1") {
    & ".\.venv\Scripts\Activate.ps1"
}
$env:DJANGO_SETTINGS_MODULE = "config.settings.local"
python manage.py createsuperuser
