# @file   ops/pull-backups.ps1
# @module ops
# @brief  Copies a server's encrypted backups to this Windows PC (scp over SSH), by the PC backup
#         standard of every Seasonal game and the website.
#
# Responsibility: run on the operator's own computer, by hand or by a daily scheduled task: fetch
#                 the newest backups of one product that are not here yet from the folder
#                 ops/backup.sh writes on the server into -LocalDir. Each file arrives as
#                 <name>.part, its size is compared with the server's, and only then it is renamed,
#                 so an interrupted copy never looks like a backup; leftovers of earlier runs are
#                 swept first. After a run that fetched everything, only the -Keep newest backups
#                 stay here (by name: the names carry the UTC time); older ones are deleted on this
#                 PC and never on the server. Every step goes to -LogFile (default download.log in
#                 -LocalDir), and the log never holds a key, a key's path or a secret. Exit 0 when
#                 every file was fetched (or nothing is on the server yet), 1 when any failed or
#                 the server could not be reached. Files stay age-encrypted; only the operator's age
#                 key opens them. Needs the Windows OpenSSH client and an SSH key the server
#                 accepts for a user in the backup group (no root login).
#                 The standard (folders, 30 kept, the daily task): docs/OPERATIONS.md, "Backups on
#                 the owner's PC".
# Source:         seasonal-bingo-royale ops/pull-backups.ps1 at dd35d08 and seasonal-mini-games
#                 ops/pull-backups.ps1 at 1988346 (the kit's version since v0.21.0, the prefix and
#                 the folder as parameters); since v0.45.0 with -KeyFile, -Keep, -LogFile, the
#                 sweep and an exit code per run (neither Bingo's master nor Mini Games had them).
# Spec:           kit DECISIONS K61 and K133; docs/OPERATIONS.md
#
# Usage:  powershell -ExecutionPolicy Bypass -File ops\pull-backups.ps1 -Server backup-pull@<alias> -RemoteDir /var/backups/sbr/prod -Prefix sbr -LocalDir C:\Users\<owner>\SeasonalBackups\bingo [-KeyFile <path>] [-Keep 30] [-LogFile <path>]
#
# -Target is the old name of -LocalDir and still works. -SshCommand and -ScpCommand name the
# programs to run (the defaults are the OpenSSH client's); the tests give them fakes.
param(
    [Parameter(Mandatory = $true)][string]$Server,
    [Parameter(Mandatory = $true)][string]$RemoteDir,
    [Parameter(Mandatory = $true)][string]$Prefix,
    [string]$KeyFile = '',
    [Alias('Target')][string]$LocalDir = (Join-Path ([Environment]::GetFolderPath('MyDocuments')) "$Prefix-backups"),
    [ValidateRange(1, 100000)][int]$Keep = 30,
    [string]$LogFile = '',
    [string]$SshCommand = 'ssh',
    [string]$ScpCommand = 'scp'
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if ($Prefix -notmatch '^[A-Za-z0-9_-]+$') { throw "The prefix is letters, digits, - and _, not '$Prefix'." }
if ($RemoteDir -notmatch '^/[A-Za-z0-9_./-]+$') { throw "The remote folder is an absolute path of plain characters, not '$RemoteDir'." }
if ($LogFile -eq '') { $LogFile = Join-Path $LocalDir 'download.log' }
New-Item -ItemType Directory -Force -Path $LocalDir | Out-Null
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $LogFile) | Out-Null

# One line to the screen and to the log. Write-Host, not Write-Output: a function that returns a
# value must not return its messages too.
function Write-Log([string]$Message) {
    $line = '{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
    Write-Host $line
    Add-Content -Path $LogFile -Value $line
}

# What both programs get before their own arguments: no password prompt (a scheduled task has
# nobody to answer it) and, where the key is not the default one, the key. The key's path is
# passed on, never written to the log.
function Get-SshArgs {
    $found = @('-o', 'BatchMode=yes')
    if ($KeyFile -ne '') { $found += @('-i', $KeyFile) }
    return $found
}

# Name and size of every backup of this prefix on the server; a missing folder lists nothing.
function Get-RemoteSizes {
    $sshArgs = Get-SshArgs
    $find = "find $RemoteDir -maxdepth 1 -name '$Prefix-*.tar.age' -printf '%f %s\n' 2>/dev/null; true"
    $lines = @(& $SshCommand @sshArgs $Server $find)
    if ($LASTEXITCODE -ne 0) { throw 'Could not reach the server (SSH key, user rights?).' }
    $sizes = @{}
    foreach ($line in $lines) {
        if ($line -match "^($([regex]::Escape($Prefix))-\S+\.tar\.age) (\d+)$") { $sizes[$Matches[1]] = [long]$Matches[2] }
    }
    return $sizes
}

# Temporary files of earlier runs (a run cut off by a power loss, a closed lid): never backups.
function Clear-Leftovers {
    foreach ($old in @(Get-ChildItem -Path $LocalDir -Filter "$Prefix-*.part" -File)) {
        Remove-Item -Force $old.FullName
        Write-Log "Swept the leftover $($old.Name)"
    }
}

# One file: under a temporary name until its size equals the server's, then renamed. True when it
# is complete; a failure leaves no partial file behind.
function Get-Backup([string]$Name, [long]$Size) {
    $final = Join-Path $LocalDir $Name
    $part = "$final.part"
    Write-Log "Fetching $Name"
    $sshArgs = Get-SshArgs
    & $ScpCommand -q @sshArgs "${Server}:${RemoteDir}/$Name" $part
    $copied = ($LASTEXITCODE -eq 0) -and (Test-Path $part)
    $got = if ($copied) { (Get-Item $part).Length } else { -1 }
    if ($got -ne $Size) {
        Remove-Item -Force -ErrorAction SilentlyContinue $part
        $why = if ($copied) { "$got bytes, the server has $Size" } else { 'the copy failed' }
        Write-Log "FAILED: $Name ($why); run the script again."
        return $false
    }
    Move-Item -Force $part $final
    return $true
}

# Only the newest -Keep stay here; the names carry the UTC time, so the name order is the age.
# Nothing is deleted on the server.
function Remove-OldBackups {
    $have = @(Get-ChildItem -Path $LocalDir -Filter "$Prefix-*.tar.age" -File |
        Where-Object { $_.Name -match '\.tar\.age$' } | Sort-Object Name -Descending)
    foreach ($old in @($have | Select-Object -Skip $Keep)) {
        Remove-Item -Force $old.FullName
        Write-Log "Deleted $($old.Name) on this PC (older than the newest $Keep)"
    }
}

# The whole run; returns how many files failed.
function Invoke-Pull {
    Write-Log "Pulling $Prefix backups from $Server into $LocalDir"
    Clear-Leftovers
    $sizes = Get-RemoteSizes
    if ($sizes.Count -eq 0) {
        Write-Log "No backups on the server in $RemoteDir yet (the first runs with the timer, or run ops/backup.sh backup)."
        return 0
    }
    $wanted = @($sizes.Keys | Sort-Object -Descending | Select-Object -First $Keep)
    $missing = @($wanted | Sort-Object | Where-Object { -not (Test-Path (Join-Path $LocalDir $_)) })
    $failed = 0
    foreach ($name in $missing) {
        if (-not (Get-Backup $name $sizes[$name])) { $failed++ }
    }
    # A run that missed a file deletes nothing: the older copies may be all there is.
    if ($failed -eq 0) { Remove-OldBackups }
    Write-Log ("{0} new backup(s), {1} failed; {2} on the server." -f ($missing.Count - $failed), $failed, $sizes.Count)
    return $failed
}

try {
    $failures = Invoke-Pull
} catch {
    Write-Log "FAILED: $($_.Exception.Message)"
    exit 1
}
if ($failures -gt 0) { exit 1 }
exit 0
