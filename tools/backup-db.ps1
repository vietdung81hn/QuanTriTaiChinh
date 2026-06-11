<#
.SYNOPSIS
  Daily pg_dump backup of the qtct Postgres container, with retention and
  optional off-site upload. Works against either the dev or prod compose stack
  (it reads POSTGRES_USER/PASSWORD/DB from the container's own environment).

.NOTES
  - Requires Docker (Docker Desktop must be running) and the postgres container up.
  - pg_dump writes a custom-format dump inside the container, then it is copied
    out with `docker cp`. We never redirect binary through PowerShell's stdout
    (that corrupts the file).

.EXAMPLE
  # One-off manual run:
  powershell -ExecutionPolicy Bypass -File tools\backup-db.ps1

.EXAMPLE
  # With off-site upload (configure an rclone remote once: `rclone config`):
  powershell -File tools\backup-db.ps1 -RcloneRemote "r2:qtct-backups"

.RESTORE
  docker cp backups\qtct_YYYYMMDD_HHMMSS.dump docker-postgres-1:/tmp/restore.dump
  docker exec docker-postgres-1 sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner /tmp/restore.dump'
#>
[CmdletBinding()]
param(
    # Postgres container name (compose project "docker" => "docker-postgres-1").
    [string]$Container = "docker-postgres-1",
    # Where to write dumps. Defaults to <repo>\backups.
    [string]$BackupDir,
    # Delete local dumps older than this many days (only after a successful new dump).
    [int]$RetentionDays = 14,
    # Optional rclone remote (e.g. "r2:qtct-backups"). Empty = skip off-site upload.
    [string]$RcloneRemote = ""
)

$ErrorActionPreference = "Stop"

if (-not $BackupDir) {
    $BackupDir = Join-Path $PSScriptRoot "..\backups"
}
if (-not (Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir | Out-Null
}
$BackupDir = (Resolve-Path $BackupDir).Path
$logFile = Join-Path $BackupDir "backup.log"

function Log($msg) {
    $line = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $msg"
    Write-Host $line
    Add-Content -Path $logFile -Value $line
}

$ts          = Get-Date -Format "yyyyMMdd_HHmmss"
$fileName    = "qtct_$ts.dump"
$destPath    = Join-Path $BackupDir $fileName
$tmpInCont   = "/tmp/$fileName"

try {
    # 1. Container must be running, otherwise abort (do NOT prune old good backups).
    $running = (docker inspect -f '{{.State.Running}}' $Container 2>$null)
    if ($running -ne "true") {
        throw "Container '$Container' is not running. Aborting (no backup taken)."
    }

    # 2. Dump inside the container (custom format -Fc). Credentials come from the
    #    container's own env, so this is correct for both dev and prod stacks.
    Log "Dumping '$Container' -> $tmpInCont ..."
    $remoteCmd = 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f ' + $tmpInCont
    docker exec $Container sh -c $remoteCmd
    if ($LASTEXITCODE -ne 0) { throw "pg_dump failed (exit $LASTEXITCODE)." }

    # 3. Copy the dump out to the host, then clean up the in-container temp file.
    Log "Copying dump out -> $destPath ..."
    docker cp "${Container}:$tmpInCont" $destPath
    if ($LASTEXITCODE -ne 0) { throw "docker cp failed (exit $LASTEXITCODE)." }
    docker exec $Container rm -f $tmpInCont | Out-Null

    # 4. Sanity-check the file size so we never keep / rely on a truncated dump.
    $size = (Get-Item $destPath).Length
    if ($size -lt 1024) { throw "Backup file suspiciously small ($size bytes)." }
    Log ("Backup OK: {0} ({1:N1} MB)" -f $fileName, ($size / 1MB))

    # 5. Optional off-site upload.
    if ($RcloneRemote) {
        Log "Uploading off-site -> $RcloneRemote ..."
        rclone copy $destPath $RcloneRemote
        if ($LASTEXITCODE -ne 0) { throw "rclone upload failed (exit $LASTEXITCODE)." }
        Log "Off-site upload OK."
    } else {
        Log "Off-site upload skipped (RcloneRemote not set)."
    }

    # 6. Prune old local dumps (only reached after a verified successful backup).
    $cutoff = (Get-Date).AddDays(-$RetentionDays)
    $old = Get-ChildItem -Path $BackupDir -Filter "qtct_*.dump" |
        Where-Object { $_.LastWriteTime -lt $cutoff }
    foreach ($f in $old) {
        Log "Pruning old backup: $($f.Name)"
        Remove-Item $f.FullName -Force
    }

    Log "Done."
}
catch {
    Log "ERROR: $($_.Exception.Message)"
    # Remove a partial host file if the dump/copy failed midway.
    if (Test-Path $destPath) {
        $partial = (Get-Item $destPath).Length
        if ($partial -lt 1024) { Remove-Item $destPath -Force }
    }
    exit 1
}
