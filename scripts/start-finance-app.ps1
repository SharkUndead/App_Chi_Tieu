$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$Backend = Join-Path $Root "backend"
$Frontend = Join-Path $Root "frontend"
$BackendOut = Join-Path $Backend "backend.out.log"
$BackendErr = Join-Path $Backend "backend.err.log"
$FrontendOut = Join-Path $Frontend "frontend.out.log"
$FrontendErr = Join-Path $Frontend "frontend.err.log"
$ReminderScript = Join-Path $Root "scripts\daily-reminders.ps1"
$ReminderOut = Join-Path $Root ".runtime\daily-reminders.out.log"
$ReminderErr = Join-Path $Root ".runtime\daily-reminders.err.log"

function Test-Port {
    param([int]$Port)
    $connection = Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return $null -ne $connection
}

if (-not (Test-Port 8000)) {
    Start-Process `
        -FilePath "python.exe" `
        -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
        -WorkingDirectory $Backend `
        -WindowStyle Hidden `
        -RedirectStandardOutput $BackendOut `
        -RedirectStandardError $BackendErr
}

if (-not (Test-Port 3000)) {
    Start-Process `
        -FilePath "npm.cmd" `
        -ArgumentList "run", "dev" `
        -WorkingDirectory $Frontend `
        -WindowStyle Hidden `
        -RedirectStandardOutput $FrontendOut `
        -RedirectStandardError $FrontendErr
}

if (-not (Test-Path (Join-Path $Root ".runtime"))) {
    New-Item -ItemType Directory -Path (Join-Path $Root ".runtime") | Out-Null
}

$reminderRunning = Get-CimInstance Win32_Process |
    Where-Object { $_.CommandLine -like "*daily-reminders.ps1*" }

if (-not $reminderRunning) {
    Start-Process `
        -FilePath "powershell.exe" `
        -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $ReminderScript `
        -WorkingDirectory $Root `
        -WindowStyle Hidden `
        -RedirectStandardOutput $ReminderOut `
        -RedirectStandardError $ReminderErr
}

$deadline = (Get-Date).AddSeconds(30)
while ((Get-Date) -lt $deadline) {
    try {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:3000" -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -eq 200) {
            Start-Process "http://127.0.0.1:3000"
            exit 0
        }
    } catch {
        Start-Sleep -Seconds 1
    }
}

Start-Process "http://127.0.0.1:3000"
