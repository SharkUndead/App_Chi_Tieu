$ErrorActionPreference = "SilentlyContinue"

$Root = Split-Path -Parent $PSScriptRoot
$StateDir = Join-Path $Root ".runtime"
$StateFile = Join-Path $StateDir "daily-reminders.json"

if (-not (Test-Path $StateDir)) {
    New-Item -ItemType Directory -Path $StateDir | Out-Null
}

function Read-State {
    if (Test-Path $StateFile) {
        try {
            return Get-Content $StateFile -Raw | ConvertFrom-Json
        } catch {
            return [pscustomobject]@{}
        }
    }
    return [pscustomobject]@{}
}

function Write-StateValue {
    param([string]$Key, [string]$Value)
    $state = Read-State
    $state | Add-Member -NotePropertyName $Key -NotePropertyValue $Value -Force
    $state | ConvertTo-Json | Set-Content $StateFile
}

function Open-Reminder {
    param([string]$Key, [string]$Url)
    $today = (Get-Date).ToString("yyyy-MM-dd")
    $state = Read-State
    if ($state.$Key -ne $today) {
        Start-Process $Url
        Write-StateValue -Key $Key -Value $today
    }
}

while ($true) {
    $now = Get-Date
    $minutes = ($now.Hour * 60) + $now.Minute

    if ($minutes -ge 540 -and $minutes -lt 600) {
        Open-Reminder -Key "limit" -Url "http://127.0.0.1:3000/?prompt=limit"
    }

    if ($minutes -ge 1350 -and $minutes -lt 1410) {
        Open-Reminder -Key "expense" -Url "http://127.0.0.1:3000/?prompt=expense"
    }

    Start-Sleep -Seconds 60
}
