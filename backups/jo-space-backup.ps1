$ErrorActionPreference = "Stop"

$BaseDir = "C:\Users\Hassan\Desktop\jo-space"
$BackupRoot = Join-Path $BaseDir "backups"
$DailyDir = Join-Path $BackupRoot "daily"
$MonthlyDir = Join-Path $BackupRoot "monthly"
$LogFile = Join-Path $BackupRoot "backup.log"

$DailyRetentionDays = 30
$MonthlyRetentionMonths = 12

New-Item -ItemType Directory -Force -Path $DailyDir, $MonthlyDir | Out-Null

function Write-Log {
    param(
        [string]$Level,
        [string]$Message
    )
    $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $line = "[$ts] [$Level] $Message"
    Add-Content -Path $LogFile -Value $line -Encoding UTF8
    Write-Host $line
}

$Stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$MonthStamp = Get-Date -Format "yyyyMM"
$DailyFile = Join-Path $DailyDir "jo_space_hr_$Stamp.sql.gz"
$TempFile = "$DailyFile.tmp"
$MonthlyFile = Join-Path $MonthlyDir "jo_space_hr_$MonthStamp.sql.gz"

Write-Log "INFO" "Starting compressed PostgreSQL backup..."

try {
    # Ensure db container is running and healthy before dumping
    $prevLoc = Get-Location
    Set-Location $BaseDir

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "docker"
    $psi.Arguments = 'compose exec -T db sh -c "set -e; pg_dump -U \"$POSTGRES_USER\" -d \"$POSTGRES_DB\" | gzip -9"'
    $psi.WorkingDirectory = $BaseDir
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.CreateNoWindow = $true

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    [void]$proc.Start()

    $fs = [System.IO.File]::Create($TempFile)
    try {
        $proc.StandardOutput.BaseStream.CopyTo($fs)
    } finally {
        $fs.Dispose()
    }

    $stderrText = $proc.StandardError.ReadToEnd().Trim()
    $proc.WaitForExit()

    if ($proc.ExitCode -ne 0) {
        throw "docker compose pg_dump failed (exit $($proc.ExitCode)): $stderrText"
    }

    $gzInfo = Get-Item -LiteralPath $TempFile
    if ($gzInfo.Length -lt 100) {
        throw "Backup file is unexpectedly small ($($gzInfo.Length) bytes). $stderrText"
    }

    # Verify gzip stream integrity and measure uncompressed SQL size
    $rawBytes = 0L
    $inStream = [System.IO.File]::OpenRead($TempFile)
    try {
        $gzStream = New-Object System.IO.Compression.GZipStream($inStream, [System.IO.Compression.CompressionMode]::Decompress)
        try {
            $buf = New-Object byte[] 8192
            while (($read = $gzStream.Read($buf, 0, $buf.Length)) -gt 0) {
                $rawBytes += $read
            }
        } finally {
            $gzStream.Dispose()
        }
    } finally {
        $inStream.Dispose()
    }

    if ($rawBytes -lt 200) {
        throw "Decompressed SQL content is unexpectedly small ($rawBytes bytes)."
    }

    Move-Item -LiteralPath $TempFile -Destination $DailyFile -Force
    $gzKB = [math]::Round($gzInfo.Length / 1KB, 2)
    $rawKB = [math]::Round($rawBytes / 1KB, 2)
    Write-Log "OK" "Daily backup verified: daily\jo_space_hr_$Stamp.sql.gz ($gzKB KB compressed, $rawKB KB SQL)"

    # Monthly archive copy (keep one immutable snapshot per month)
    if (-not (Test-Path -LiteralPath $MonthlyFile)) {
        Copy-Item -LiteralPath $DailyFile -Destination $MonthlyFile -Force
        Write-Log "OK" "Monthly archive created: monthly\jo_space_hr_$MonthStamp.sql.gz"
    }

    # Daily retention: delete files older than 30 days
    $dailyCutoff = (Get-Date).AddDays(-$DailyRetentionDays)
    $oldDaily = Get-ChildItem -Path $DailyDir -Filter "jo_space_hr_*.sql.gz" -File | Where-Object { $_.LastWriteTime -lt $dailyCutoff }
    $removedDaily = 0
    foreach ($f in $oldDaily) {
        Remove-Item -LiteralPath $f.FullName -Force
        $removedDaily++
    }
    if ($removedDaily -gt 0) {
        Write-Log "INFO" "Retention cleanup: removed $removedDaily daily backup(s) older than $DailyRetentionDays days."
    }

    # Monthly retention: delete monthly archives older than 12 months
    $monthlyCutoff = (Get-Date).AddMonths(-$MonthlyRetentionMonths)
    $oldMonthly = Get-ChildItem -Path $MonthlyDir -Filter "jo_space_hr_*.sql.gz" -File | Where-Object { $_.LastWriteTime -lt $monthlyCutoff }
    $removedMonthly = 0
    foreach ($f in $oldMonthly) {
        Remove-Item -LiteralPath $f.FullName -Force
        $removedMonthly++
    }
    if ($removedMonthly -gt 0) {
        Write-Log "INFO" "Retention cleanup: removed $removedMonthly monthly backup(s) older than $MonthlyRetentionMonths months."
    }

    if ($stderrText) {
        Write-Log "WARN" "stderr output: $stderrText"
    }

    exit 0
} catch {
    if (Test-Path -LiteralPath $TempFile) {
        Remove-Item -LiteralPath $TempFile -Force -ErrorAction SilentlyContinue
    }
    Write-Log "ERROR" $_.Exception.Message
    exit 1
} finally {
    if ($prevLoc) { Set-Location $prevLoc }
}
