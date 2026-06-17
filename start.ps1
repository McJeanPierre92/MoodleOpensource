# start.ps1 — Arranca el stack completo: backend + frontend
# Uso: powershell -ExecutionPolicy Bypass -File .\start.ps1

$ErrorActionPreference = 'Continue'

function Stop-IfRunning {
  param([int]$Port)
  $conn = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue
  if ($conn) {
    $conn | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
    Write-Host "  Puerto $Port liberado" -ForegroundColor Yellow
    Start-Sleep -Seconds 1
  }
}

function Start-Backend {
  Write-Host "`n[1/2] Backend NestJS" -ForegroundColor Cyan
  Stop-IfRunning 4000
  Set-Location "$PSScriptRoot\backend"
  mavis-trash dist 2>$null
  npx nest build 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Build backend falló" }
  Start-Process -FilePath "node" -ArgumentList "dist/src/main.js" `
    -RedirectStandardOutput "server.log" `
    -RedirectStandardError "server.err.log" `
    -WindowStyle Hidden
  Start-Sleep -Seconds 6
  $ok = Get-NetTCPConnection -LocalPort 4000 -ErrorAction SilentlyContinue
  if ($ok) { Write-Host "  Backend OK en :4000" -ForegroundColor Green } else { throw "Backend no arrancó" }
}

function Start-Frontend {
  Write-Host "`n[2/2] Frontend Next.js" -ForegroundColor Cyan
  Stop-IfRunning 3000
  Set-Location "$PSScriptRoot\frontend"
  npx next build 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Build frontend falló" }
  Start-Process -FilePath "cmd.exe" -ArgumentList "/c","npx next start" `
    -RedirectStandardOutput "frontend.log" `
    -RedirectStandardError "frontend.err.log" `
    -WindowStyle Hidden
  Start-Sleep -Seconds 6
  $ok = Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue
  if ($ok) { Write-Host "  Frontend OK en :3000" -ForegroundColor Green } else { throw "Frontend no arrancó" }
}

try {
  Start-Backend
  Start-Frontend
  Write-Host "`n=== Stack completo ===" -ForegroundColor Green
  Write-Host "  Backend:  http://localhost:4000" -ForegroundColor White
  Write-Host "  Frontend: http://localhost:3000" -ForegroundColor White
  Write-Host "  MinIO:    http://localhost:9001 (consola)" -ForegroundColor White
  Write-Host "  Credenciales: admin@moodle-opensource.local / Admin123!" -ForegroundColor White
} catch {
  Write-Host "`nERROR: $_" -ForegroundColor Red
  exit 1
}
