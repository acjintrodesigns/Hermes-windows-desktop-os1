$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Path $PSScriptRoot -Parent
$windowsAppPath = Join-Path $repoRoot 'windows-app'

if (-not (Test-Path $windowsAppPath)) {
  throw "windows-app folder not found at: $windowsAppPath"
}

Push-Location $windowsAppPath
try {
  if (-not (Test-Path (Join-Path $windowsAppPath 'node_modules'))) {
    Write-Host 'Installing dependencies...' -ForegroundColor Cyan
    npm install
  }

  Write-Host 'Starting OS1 Windows app...' -ForegroundColor Green
  npm start
}
finally {
  Pop-Location
}
