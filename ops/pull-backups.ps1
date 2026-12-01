# @file   ops/pull-backups.ps1
# @module ops
# @brief  Copies the server's encrypted backups to this Windows PC (scp over SSH), keeps the newest.
#
# Responsibility: run on the operator's own computer, by hand or as a daily scheduled task: fetch
#                 every backup file of one environment that is not here yet from
#                 /var/backups/sbr/<env>/ into a local folder (default:
#                 $HOME\SeasonalBackups\bingo for prod, ...\bingo-staging for staging, next to the
#                 website's and the other games' folders). Each file is copied as <name>.part, its
#                 size compared with the server's, and only then renamed, so an interrupted copy
#                 never looks like a backup; leftover .part files are swept at the end. After the
#                 pull only the newest -Keep (default 30) sbr-<env>-*.tar.age files stay here:
#                 older ones are deleted on this PC, never on the server. Every event is one
#                 timestamped line in the log (default <Target>\download.log). Exit code 0: all
#                 fetched (also when the server has no backup yet); 1: something failed (see the
#                 log). Files stay age-encrypted; only the operator's age key opens them. Needs the
#                 Windows OpenSSH client and an SSH key the server accepts for a user in group
#                 sbr-backup (no root login).
# Spec:           docs/spec/09-deployment-architecture.md section 6, section 9; docs/operator-guide.md
#
# Usage:  powershell -ExecutionPolicy Bypass -File ops\pull-backups.ps1 -Server backup-pull@<alias> [-Environment prod] [-Target D:\backups] [-Keep 30] [-LogFile D:\backups\download.log]
param(
    [Parameter(Mandatory = $true)][string]$Server,
    [string]$Environment = 'prod',
    [string]$Target = '',
    [int]$Keep = 30,
    [string]$LogFile = ''
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ($Environment -notmatch '^(prod|staging)$') { throw "The environment is prod or staging, not '$Environment'." }
if ($Keep -lt 1) { throw "-Keep is at least 1, not $Keep." }
if (-not $Target) {
    $folder = if ($Environment -eq 'prod') { 'bingo' } else { 'bingo-staging' }
    $Target = Join-Path (Join-Path ([Environment]::GetFolderPath('UserProfile')) 'SeasonalBackups') $folder
}
if (-not $LogFile) { $LogFile = Join-Path $Target 'download.log' }
New-Item -ItemType Directory -Force -Path $Target | Out-Null

# One line per event, with the time: in the log and on the screen.
function Write-PullLog([string]$Message) {
    Write-Output $Message
    Add-Content -Path $LogFile -Value ('{0:yyyy-MM-dd HH:mm:ss} {1}' -f (Get-Date), $Message)
}

# Copies one file as <name>.part and renames it when it is as large as on the server.
function Get-Backup([string]$Remote, [string]$Name, [long]$Size) {
    $final = Join-Path $Target $Name
    $part = "$final.part"
    & scp -q "${Server}:$Remote/$Name" $part
    if ($LASTEXITCODE -ne 0) { throw "Copying $Name failed." }
    $got = (Get-Item $part).Length
    if ($got -ne $Size) { throw "Copy of $Name is $got bytes, the server has $Size." }
    Move-Item -Force $part $final
}

# Deletes the oldest backups here beyond the newest $Keep (the UTC time in the name sorts them).
function Remove-OldBackups {
    $present = @(Get-ChildItem -Path $Target -Filter "sbr-$Environment-*.tar.age" -File | Sort-Object Name)
    if ($present.Count -le $Keep) { return }
    foreach ($old in $present[0..($present.Count - $Keep - 1)]) {
        Remove-Item -Force $old.FullName
        Write-PullLog "removed $($old.Name) (keeping $Keep)"
    }
}

# Name and size of every backup on the server; an empty or missing folder lists nothing.
function Get-ServerBackups([string]$Remote) {
    $lines = @(& ssh $Server "find $Remote -maxdepth 1 -name 'sbr-*.tar.age' -printf '%f %s\n' 2>/dev/null; true")
    if ($LASTEXITCODE -ne 0) { throw "Could not reach $Server (SSH key, user rights?)." }
    $sizes = @{}
    foreach ($line in $lines) {
        if ($line -match '^(sbr-\S+\.tar\.age) (\d+)$') { $sizes[$Matches[1]] = [long]$Matches[2] }
    }
    return $sizes
}

$failed = 0
try {
    $remote = "/var/backups/sbr/$Environment"
    $sizes = Get-ServerBackups $remote
    if ($sizes.Count -eq 0) {
        Write-PullLog "No backups on $Server in $remote yet (the first runs at 03:30, or: sudo sbr backup)."
    }
    $missing = @($sizes.Keys | Sort-Object | Where-Object { -not (Test-Path (Join-Path $Target $_)) })
    foreach ($name in $missing) {
        try {
            Get-Backup $remote $name $sizes[$name]
            Write-PullLog "fetched $name"
        }
        catch {
            $failed++
            Write-PullLog "FAILED $name : $_"
        }
    }
    if ($sizes.Count -gt 0) { Write-PullLog ("{0} new backup(s) in {1}; {2} on the server." -f ($missing.Count - $failed), $Target, $sizes.Count) }
}
catch {
    $failed++
    Write-PullLog "RUN FAILED: $_"
}
# Broken copies are removed whatever happened above.
Get-ChildItem -Path $Target -Filter '*.part' -File | Remove-Item -Force
Remove-OldBackups
exit $(if ($failed -gt 0) { 1 } else { 0 })
