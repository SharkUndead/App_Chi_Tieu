$ErrorActionPreference = "Stop"

$TaskName = "Nhip Chi Tieu Auto Start"
Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
Write-Host "Removed scheduled task: $TaskName"
