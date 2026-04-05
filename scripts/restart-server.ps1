param(
    [int]$Port = 8080,
    [string]$ServerScript = "ui/server.js",
    [switch]$NoBuild
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$pidFile = Join-Path $projectRoot "ui/.server.pid"
$backendExe = Join-Path $projectRoot "blockblast_backend.exe"

function Test-NodeServerProcess {
    param([int]$PidValue)

    if ($PidValue -le 0) {
        return $false
    }

    $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $PidValue" -ErrorAction SilentlyContinue
    if ($null -eq $proc) {
        return $false
    }

    if ($proc.Name -notmatch "node(.exe)?$") {
        return $false
    }

    return ($proc.CommandLine -match "ui[\\/]server\.js")
}

function Stop-ProcessByIdSafe {
    param([int]$PidValue)

    if ($PidValue -le 0) {
        return
    }

    try {
        Stop-Process -Id $PidValue -Force -ErrorAction Stop
        Write-Output "Stopped process PID=$PidValue"
    } catch {
        Write-Output "Skip stopping PID=$PidValue ($($_.Exception.Message))"
    }
}

if (Test-Path $pidFile) {
    try {
        $trackedPid = [int](Get-Content $pidFile -Raw).Trim()
        if (Test-NodeServerProcess -PidValue $trackedPid) {
            Stop-ProcessByIdSafe -PidValue $trackedPid
        }
    } catch {
        Write-Output "Invalid PID file content, will continue cleanup."
    }
    Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
}

$nodeServerProcesses = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match "node(.exe)?$" -and $_.CommandLine -match "ui[\\/]server\.js" }

foreach ($proc in $nodeServerProcesses) {
    Stop-ProcessByIdSafe -PidValue $proc.ProcessId
}

$portPids = Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique

foreach ($portPid in $portPids) {
    if (Test-NodeServerProcess -PidValue $portPid) {
        Stop-ProcessByIdSafe -PidValue $portPid
    }
}

$backendOrphans = Get-Process -Name "blockblast_backend" -ErrorAction SilentlyContinue
foreach ($proc in $backendOrphans) {
    Stop-ProcessByIdSafe -PidValue $proc.Id
}

if (-not $NoBuild) {
    Write-Output "Rebuilding backend executable..."
    Push-Location $projectRoot
    try {
        g++ -std=c++17 src/backend_bridge.cpp src/api.cpp src/gamerule.cpp src/blocks.cpp -o blockblast_backend.exe
        if ($LASTEXITCODE -ne 0) {
            throw "g++ build failed with exit code $LASTEXITCODE"
        }
    } finally {
        Pop-Location
    }
}

Write-Output "Starting fresh server process..."
$started = Start-Process -FilePath "node" -ArgumentList $ServerScript -WorkingDirectory $projectRoot -PassThru
Set-Content -Path $pidFile -Value $started.Id -NoNewline
Write-Output "Started PID=$($started.Id)"

$healthy = $false
for ($i = 0; $i -lt 15; $i++) {
    try {
        $null = Invoke-RestMethod -Uri "http://localhost:$Port/api/state" -Method Get -TimeoutSec 2
        $healthy = $true
        break
    } catch {
        # Retry quickly; server may still be binding the port.
    }
}

if ($healthy) {
    Write-Output "Server is healthy at http://localhost:$Port"
} else {
    Write-Output "Server started but health check did not pass in time."
    exit 1
}
