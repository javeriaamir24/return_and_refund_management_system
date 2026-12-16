param(
  [ValidateSet("backup", "restore")]
  [string]$Mode = "backup",
  [string]$Uri = "mongodb://127.0.0.1:27017/return_refund_db",
  [string]$OutDir = ".\backups\return_refund_backup"
)

if ($Mode -eq "backup") {
  Write-Host "Running mongodump backup to $OutDir..." -ForegroundColor Cyan
  mongodump --uri="$Uri" --out="$OutDir"
} else {
  $RestorePath = Join-Path $OutDir "return_refund_db"
  Write-Host "Restoring return_refund_db from $RestorePath..." -ForegroundColor Yellow
  mongorestore --uri="$Uri" --drop "$RestorePath"
}
