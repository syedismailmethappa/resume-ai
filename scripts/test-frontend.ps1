# Run frontend TypeScript check and Vite production build
$ErrorActionPreference = "Stop"
Set-Location -Path "$PSScriptRoot\.."
npm run lint
npm run build
