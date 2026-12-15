<#
.SYNOPSIS
    One-command local presentation launcher for CollegeNepal (API + Web + Expo Go Mobile).
.DESCRIPTION
    Checks local PostgreSQL 17, detects your active Wi-Fi/hotspot LAN IP for Expo Go,
    updates apps\mobile\.env, and launches API (4000), Web (3000), and Expo Go (8081)
    in dedicated PowerShell windows. Never wipes or seeds PostgreSQL.
#>
param(
    [switch]$KeepMobileEnv,
    [switch]$SkipMobile
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host "`n=== CollegeNepal Local Demo Launcher ===" -ForegroundColor Cyan

# 1. Verify PostgreSQL 17 Windows service
$pg = Get-Service -Name 'postgresql-x64-17' -ErrorAction SilentlyContinue
if ($null -eq $pg) {
    Write-Host "[WARN] Service 'postgresql-x64-17' not found. Ensure PostgreSQL is running for .env DATABASE_URL." -ForegroundColor Yellow
} elseif ($pg.Status -ne 'Running') {
    Write-Host "[ERROR] PostgreSQL 17 service is currently '$($pg.Status)'." -ForegroundColor Red
    Write-Host "Run PowerShell as Administrator and execute: Start-Service postgresql-x64-17" -ForegroundColor Yellow
    exit 1
} else {
    Write-Host "[OK] PostgreSQL 17 service is Running." -ForegroundColor Green
}

# 2. Detect LAN IPv4 address for Expo Go phone access
$lanIp = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object {
        $_.IPAddress -match '^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)' -and
        $_.InterfaceAlias -notmatch 'vEthernet|Loopback|WSL|Bluetooth'
    } |
    Select-Object -First 1 -ExpandProperty IPAddress

if (-not $lanIp) {
    $lanIp = 'localhost'
    Write-Host "[INFO] No active Wi-Fi/LAN IPv4 found; defaulting mobile API URL to localhost." -ForegroundColor Yellow
} else {
    Write-Host "[OK] Detected LAN IP: $lanIp" -ForegroundColor Green
}

$mobileEnvPath = Join-Path $root 'apps\mobile\.env'
if (-not $KeepMobileEnv) {
    "EXPO_PUBLIC_API_URL=http://${lanIp}:4000/api/v1" | Set-Content -Path $mobileEnvPath -Encoding UTF8
    Write-Host "[OK] Updated apps\mobile\.env -> http://${lanIp}:4000/api/v1" -ForegroundColor Green
}

# 3. Launch API, Web, and Expo Go in separate windows
$apiCmd = "Set-Location '$root'; `$Host.UI.RawUI.WindowTitle = 'CollegeNepal API (Port 4000)'; pnpm --filter @collegenepal/api dev"
Start-Process powershell -ArgumentList '-NoExit', '-Command', $apiCmd | Out-Null

$webCmd = "Set-Location '$root'; `$Host.UI.RawUI.WindowTitle = 'CollegeNepal Web (Port 3000)'; pnpm --filter @collegenepal/web exec next dev -H 0.0.0.0 -p 3000"
Start-Process powershell -ArgumentList '-NoExit', '-Command', $webCmd | Out-Null

if (-not $SkipMobile) {
    $mobileDir = Join-Path $root 'apps\mobile'
    $mobCmd = "Set-Location '$mobileDir'; `$Host.UI.RawUI.WindowTitle = 'CollegeNepal Mobile Expo Go (Port 8081)'; npx expo start --lan --port 8081"
    Start-Process powershell -ArgumentList '-NoExit', '-Command', $mobCmd | Out-Null
}

Write-Host "`n--- Live Demo URLs ---" -ForegroundColor Cyan
Write-Host "  Web App (Browser):   http://localhost:3000"
Write-Host "  REST API Health:     http://localhost:4000/api/v1/health"
Write-Host "  Swagger OpenAPI:     http://localhost:4000/api/docs"
if (-not $SkipMobile) {
    Write-Host "  Expo Go LAN URL:     exp://${lanIp}:8081"
}

Write-Host "`n--- Demo Portal Accounts ---" -ForegroundColor Cyan
Write-Host "  Admin:      /login/admin       admin@edupool.com       admin123"
Write-Host "  Tribhuvan            /login/university   tu@edupool.com   tu@123"
Write-Host "  Purbanchal           /login/university   pu@edupool.com   pu@123"
Write-Host "  Kathmandu            /login/university   ku@edupool.com   ku@123"
Write-Host "  Himalayan WhiteHouse /login/college      whitehouse@edupool.com   whitehouse@123"
Write-Host "  Kantipur City        /login/college      kcc@edupool.com   kcc@123"
Write-Host "  Deerwalk             /login/college      deerwalk@edupool.com   deerwalk@123"
Write-Host "  College:    /login/college     admissions@sxc.edu.np           CollegeNepal#2026"
Write-Host "  Student:    /login/student     user1@gmail.com through user5@gmail.com (user1@123 through user5@123)`n"
