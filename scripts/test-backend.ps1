# Run Django pytest suite
$ErrorActionPreference = "Stop"
Set-Location -Path "$PSScriptRoot\..\backend"
if (Test-Path ".\.venv\Scripts\Activate.ps1") {
    & ".\.venv\Scripts\Activate.ps1"
}
pytest -v
