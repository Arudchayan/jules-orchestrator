param(
    [int]$Port = 3000,
    [switch]$Production
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$logDir = Join-Path $repoRoot "output"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$env:E2E_BYPASS_AUTH = "true"
$env:NEXT_PUBLIC_FEATURES_ENABLED = "workflows,integrations"

$existing = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
foreach ($connection in $existing) {
    Stop-Process -Id $connection.OwningProcess -Force -ErrorAction SilentlyContinue
}
Start-Sleep -Seconds 1

if ($Production) {
    $scriptArgs = @("run", "start", "--", "-p", "$Port")
    $stdout = Join-Path $logDir "prod-server.log"
    $stderr = Join-Path $logDir "prod-server.err.log"
} else {
    $scriptArgs = @("run", "dev", "--", "-p", "$Port")
    $stdout = Join-Path $logDir "dev-server.log"
    $stderr = Join-Path $logDir "dev-server.err.log"
}

$process = Start-Process -FilePath "npm.cmd" `
    -ArgumentList $scriptArgs `
    -WorkingDirectory $repoRoot `
    -WindowStyle Hidden `
    -RedirectStandardOutput $stdout `
    -RedirectStandardError $stderr `
    -PassThru

Set-Content -Path (Join-Path $logDir "dev-server.pid") -Value $process.Id
Write-Output "PID=$($process.Id)"

$deadline = (Get-Date).AddSeconds(60)
do {
    Start-Sleep -Seconds 2
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 10
        Write-Output "STATUS=$($response.StatusCode)"
        break
    } catch {
        if ((Get-Date) -ge $deadline) {
            throw "Dev server did not become ready on port $Port"
        }
    }
} while ($true)
