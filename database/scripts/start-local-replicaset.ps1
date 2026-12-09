param(
  [int]$Port = 27018
)

$MongodExe = "C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe"
if (-not (Test-Path $MongodExe)) {
  Write-Error "Could not find mongod.exe at $MongodExe. Update path if using another MongoDB version."
  exit 1
}

$DataDir = Join-Path $PSScriptRoot "local_rs_data"
if (-not (Test-Path $DataDir)) {
  New-Item -ItemType Directory -Path $DataDir | Out-Null
}

Write-Host "Starting local single-node MongoDB Replica Set (rs0) on port $Port..." -ForegroundColor Cyan
Write-Host "Data path: $DataDir"
Write-Host "In a second terminal, run: node database/scripts/init-replicaset.js $Port" -ForegroundColor Yellow

& $MongodExe --replSet rs0 --port $Port --dbpath $DataDir --bind_ip 127.0.0.1
