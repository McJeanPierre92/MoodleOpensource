# stop.ps1 — Detiene backend y frontend
Get-NetTCPConnection -LocalPort 3000,4000 -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
Write-Host "Backend y frontend detenidos" -ForegroundColor Yellow
