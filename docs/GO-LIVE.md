# Go-live: Bingo on the VPS, inside the website

The step-by-step guide for the move of Bingo onto the VPS where the Seasonal Entertainment website runs, and for any repeat of it (a new server, a reinstall). Bingo lives at `https://<website domain>/games/bingo/`. Players sign in with their website account.

The first real move was made on 2026-12-01 (VPS, website in nginx mode, Bingo v1.0.1). This guide follows it, with the two stops that happened and the way past them. The steps were also rehearsed on 2026-12-01 against the real website installer, in a throw-away Ubuntu 24.04 server: with the signed image of release v1.0.1 behind the website's nginx (`BINGO_RELEASE=v1.0.1 bash ops/test/real-site.sh nginx master`) and with an image built from the source in both modes; results in docs/BACKLOG.md part two.

**Every step says where it is typed:**

- **Server window**: PowerShell on your PC, after `ssh <alias>` (the prompt is the server's).
- **New PC window**: a new PowerShell window on your PC that is **not** connected to the server.
- **Browser**: your normal browser.

`<…>` means: put in your value. Type everything else exactly as shown.

**Never install v1.0.0, and do not go live on v1.2.0.** v1.2.0 lacks the route-file clearing of the tester headers (kit K154, the ten identity headers), so the next release plus `sudo sbr route` is required before go-live. The image of v1.0.0 contains `engine.io` 6.6.11 (GHSA-v775-f652-7rv6, high: a request without sign-in can crash the game's process). v1.0.1 has `engine.io` 6.6.13 and `ws` 8.23.0 (GHSA-37g9-w4hg-h9qr, high). A published tag is never moved, so v1.0.0 stays as it is. v1.2.0 (2026-12-05) has the same fixes as v1.0.1, the kit v0.52.1 and test rounds ("Test rounds in production" at the end of this guide); it is the version that runs now. The newest release is in docs/TAGS.md.

2026-12-07: master carries the arena look and kit v0.56.0 (PR #94 and #93); not yet released, so the server stays on v1.2.0 until a release is made and installed with the owner.

2026-12-08: master carries the arena look, kit v0.57.0 and the player figures (PR #99, with migration 0028 and the figure header in the route file); not yet released. v1.3.0 and the server update come after the new website is live; that update rewrites the route file, so the website's proxy then passes `X-Acting-User-Figure`.

## Before you start

Have at hand:

- **The SSH alias** of the server in `~/.ssh/config` on your PC (a `Host <alias>` block with `HostName`, `User`, `IdentityFile` and `IdentitiesOnly`). If your key is not the default one, every `ssh`, `scp` and pull below must use the alias, not the domain or the address: the address does not know which key to offer, and fails with `Permission denied (publickey)`.
- **The age key file** `$HOME\sbr-age-key.txt` (operator guide §1 step 3). The installer asks for its **public** line, `age1…` (the line `Public key: age1…` in that file). The private key stays on your PC; it goes to the server only for a moment, for the drill (step 9).
- **The operator e-mail** (`<your e-mail>`): for certificates and contact. The installer asks for it, also when the server has one already (see step 4).
- **A website that is current** (website master `68fd984` or newer with a green CI) and a recent website backup (step 2).
- **About 30 minutes.** Players of the website notice nothing, except the website's own restart in step 3 (a few seconds).

## Where things are

| What                                 | Where                                                                                                                                                                                                                         |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Server**                           |                                                                                                                                                                                                                               |
| Bingo's stack, scripts and kit       | `/opt/sbr` (the kit's folder `/opt/sbr/kit/`; the installer's own copy of the source `/opt/sbr/src`)                                                                                                                          |
| Bingo's settings and secrets         | `/etc/sbr` (`install.conf`, `prod.env`)                                                                                                                                                                                       |
| What the website's installer knows   | `/etc/seasonal/install.conf` (mode, domain, `BINGO=yes` or `BINGO=no`); the operator's address in `/etc/seasonal/operator.env`                                                                                                |
| Bingo's route in the website's proxy | `/etc/seasonal/routes/bingo.conf` (nginx mode)                                                                                                                                                                                |
| Bingo's backups                      | `/var/backups/sbr/prod/` (`sbr-prod-<UTC time>.tar.age`, nightly 03:30)                                                                                                                                                       |
| The pulling user                     | `backup-pull`, in the group `sbr-backup`, home `/home/backup-pull` (operator guide §5 step 1)                                                                                                                                 |
| The website                          | `/opt/seasonal-entertainment` (its installer: `deploy/install.sh`); its backups in `/var/backups/seasonal/`; snapshots `/var/backups/seasonal-install/`                                                                       |
| A clone you made for the install     | `~/sbr` (in the login user's home, e.g. `/root/sbr`): not needed after the install (step 4)                                                                                                                                   |
| **Your PC**                          |                                                                                                                                                                                                                               |
| The game's source folder             | where you cloned the repository; the pull and drill commands run from it (VS Code: right-click the folder, "Copy Path")                                                                                                       |
| Your age key                         | `$HOME\sbr-age-key.txt`                                                                                                                                                                                                       |
| The SSH alias                        | `~/.ssh/config` (`$HOME\.ssh\config`)                                                                                                                                                                                         |
| Pulled backups                       | `C:\Users\<you>\SeasonalBackups\bingo` (the website: `…\website`, later games: one subfolder each; newest 30 kept, `download.log` in each); the daily task's script `C:\Users\<you>\SeasonalBackupTools\pull-sbr-backups.ps1` |

## 1. Log in to the server

**Where: new PC window.**

```
ssh <alias>
```

Expected: the server's prompt. If it says `Permission denied (publickey)`: you used the address or domain instead of the alias, or the alias has no `IdentityFile`. Fix `~/.ssh/config` first.

## 2. A backup of the website first

**Where: server window.**

```
sudo systemctl start seasonal-backup.service
ls /var/backups/seasonal
```

The newest `<time>.tar.age` is the backup. Pull it to your PC as the website's guide says ("Backups to your PC").

## 3. Prepare the website for Bingo

**Where: server window.** The website must know that Bingo comes. Check first (read-only):

```
grep '^BINGO=' /etc/seasonal/install.conf
```

- `BINGO=yes`: go to step 4.
- `BINGO=no`, or no line: do this step. The website's update does **not** always set the answer: on 2026-12-01 the website had been updated earlier the same evening (master `68fd984`) and still said no.

The command depends on the website's state:

- A website that is **already updated**: `sudo /opt/seasonal-entertainment/deploy/install.sh --bingo` (used on 2026-12-01).
- A website that is **not yet updated**: `sudo /opt/seasonal-entertainment/deploy/install.sh --update --bingo`.

```
sudo /opt/seasonal-entertainment/deploy/install.sh --bingo
```

- It asks **"Will Seasonal Bingo Royale be embedded at /games/bingo?"**: answer **yes**.
- It takes a snapshot, rebuilds and restarts the website, and takes a website backup. The site is down for a few seconds. It prints where the snapshot and the backup are.

Then check the website, and that the answer is recorded:

```
sudo /opt/seasonal-entertainment/deploy/install.sh --status
grep '^BINGO=' /etc/seasonal/install.conf
```

Expected: the website's containers run and are healthy; `BINGO=yes`. On 2026-12-01 the site was healthy after this step.

## 4. Install Bingo

**Where: server window.** Two commands, one at a time:

```
git clone --branch <next release> https://github.com/weudlll-cyber/seasonal-bingo-royale.git sbr
sudo bash sbr/ops/install.sh --type website --ref <next release> --image-source release
```

`<next release>` stands for the release made after v1.2.0 (see docs/TAGS.md); no number is fixed here. Use it for every `<next release>` below.

Do not join them with `&&`: if the installer stops (below), the clone stays, and the same one-line command then fails with `destination path 'sbr' already exists`.

It takes the release's signed image, by digest: nothing is built, and the installer stops if the signature check fails. Git's note about a "detached HEAD" is expected. It installs `age` through apt (the apt line "Pending kernel upgrade" is only a note, see "A reboot is due"). It asks:

| Question                                      | Your answer                                                                                                                                            |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Environment [prod/staging] [prod]:`          | press **Enter** (prod)                                                                                                                                 |
| `Operator e-mail (certificates and contact):` | `<your e-mail>`. It asks even when `/etc/seasonal/operator.env` has one, then says `using <address> from /etc/seasonal/operator.env`: this is expected |
| `Your age public key for backups (age1…):`    | your public key `age1…`                                                                                                                                |

It asks nothing else. It takes the website's mode (nginx or the website's own Caddy) and the domain from the website's record.

### STOP 1: "the website is not prepared for the game"

```
STOP: the website is not prepared for the game (BINGO is not yes in /etc/seasonal/install.conf)
```

The installer found `BINGO` not `yes`. Nothing of Bingo is installed. Do step 3, then repeat only the second command above. The clone from the first try is still there: check it (below) instead of cloning again.

### STOP 2: "destination path 'sbr' already exists"

```
fatal: destination path 'sbr' already exists and is not an empty directory.
```

The clone from an earlier try is in your home. Check that it is the right one and untouched, and that nothing was installed:

```
git -C sbr log -1
git -C sbr status --short
ls -d /opt/sbr /etc/sbr
```

Expected: the commit is the tag you want (the one listed for `<next release>` in docs/TAGS.md), `status --short` prints nothing, and `ls` says `No such file or directory` for both. Then run only the install command (the second one). If the clone shows another commit or changes, or `/opt/sbr` exists, do not go on: that is not a first install; read the installer's last lines and section "If a step fails".

### Expected output

In this order (from the rehearsal; your values differ):

```
Checking the server
  system: ubuntu 24.04
  …
host: website mode: the website's installer owns this server's security; nothing changed
  website: nginx mode, domain <website domain>, the app trusts 172.30.249.0/24
Preparing the app
  image source: the signed release of <next release> (checked before it is pulled)
  taking the release image of <next release> (its signature is checked first)
ghcr.io/weudlll-cyber/seasonal-bingo-royale@sha256:<digest>
  wrote /etc/sbr/prod.env
  …
  route: /etc/seasonal/routes/bingo.conf, the website's nginx reloaded
Starting the stack
  …
  the app is ready (after …)
Done (<n> change(s)). Next steps:
  1. The website's admins are the game's admins; members may host once the website allows it (Admin -> Users).
  2. The route is live at https://<website domain>/games/bingo/ (nginx mode, route file /etc/seasonal/routes/bingo.conf).
  3. Players sign in only with their website account (D37).
  checked through the website's proxy: the game, its sign-in and the website's answers work
  Backups run every night at 03:30 into /var/backups/sbr/prod/; pull them to your PC with ops/kit/pull-backups.ps1.
  Status: sudo sbr status
```

The important line is **`checked through the website's proxy: … work`**. The digest of the release you install is in docs/TAGS.md: compare it with that line. With the website's own Caddy, the `website:` line says `caddy mode` and the route file is `deploy/site/routes/bingo.caddy` in the website's folder.

### The clone in your home

The installer keeps **its own copy** of the source in `/opt/sbr/src` (it clones the repository there itself, `build_image` in `ops/lib/config.sh`) and runs everything from `/opt/sbr`. Later updates (`sudo sbr update`) use that copy. So the clone you made (`~/sbr`) is **not needed after a successful install**. Once `sudo sbr status` is healthy (step 5) you may delete it:

```
rm -rf ~/sbr
```

Leaving it does no harm; it is only a stale copy (it does not update itself). Delete it only after the install is done, never in between.

## 5. Check the status

**Where: server window.**

```
sudo sbr status
```

Expected (the `proxy:` line differs with the website's nginx):

```
type:        website (environment prod)
address:     https://<website domain>/games/bingo/
image:       sbr-app:<id> (ref <next release>)
SERVICE    STATUS
app        Up 2 minutes (healthy)
postgres   Up 3 minutes (healthy)
health:      ready
last backup: none yet
next backup: <tomorrow> 03:30:00 UTC
maintenance: off
sign-in:     website
database:    the app as sbr_app, migrations as sbr_owner
proxy:       …
website:     authorize endpoint …: 204
website feed: following the website's account changes
```

These must be there: `app` and `postgres` healthy, `sign-in:     website`, `website:     authorize endpoint …: 204`, `website feed: following the website's account changes`. This is what the real move showed on 2026-12-01. `last backup: none yet` is right until step 8.

## 6. In the website's admin

**Where: browser.**

1. **Admin → Games**: open or add the card for Bingo.
   - Path: `/games/bingo` (no slash at the end).
   - Status: `coming_soon` while you test; `available` when players may come.
   - Who may see it: as you like.
   - Image: one of `seasonal-tokens`, `spring`, `summer`, `autumn`, `winter`.
   - "Sign-up status URL": leave empty.
2. **Admin → Users**: tick "May host" for Bingo for each member who may start matches. Website admins may always host.

## 7. First checks in the browser

**Where: browser.**

1. Open `https://<website domain>/games/bingo/` **signed out**. The leaderboard shows. A small "← Seasonal Entertainment" is at the top left.
2. Press **Sign in**. You go to the website's login and come back signed in, with your website name.
3. As a website admin, open the admin area. The Overview shows.
4. Open the chat. It is the website's chat, in Bingo's room.

**No test match on production** (owner decision of 2026-12-01: no test entries in production). The rehearsal played one with the same image. The first real match is the practical check: watch it from the host console and, afterwards, `sudo sbr status` and the Overview. When all is good: set the Bingo card to `available`.

## 8. The first backup

**Where: server window.**

```
sudo sbr backup
```

It prints the file's name (`sbr-prod-<UTC time>.tar.age`). Then, **once**, the user that the PC pulls with (operator guide §5 step 1), also in the server window:

```
sudo adduser --disabled-password --gecos "" backup-pull
sudo usermod -aG sbr-backup backup-pull
sudo install -d -m 700 -o backup-pull -g backup-pull /home/backup-pull/.ssh
sudo cp ~/.ssh/authorized_keys /home/backup-pull/.ssh/ && sudo chown backup-pull: /home/backup-pull/.ssh/authorized_keys
```

On 2026-12-01 these four commands ran without errors. Then leave the server (`exit`).

## 9. Pull the backup to your PC and run the drill

**Where: new PC window**, not connected to the server, **in the game's source folder** (`cd` into it first; VS Code's "Copy Path" finds it).

```
powershell -ExecutionPolicy Bypass -File ops\kit\pull-backups.ps1 -Server backup-pull@<alias> -RemoteDir /var/backups/sbr/prod -Prefix sbr-prod -LocalDir $HOME\SeasonalBackups\bingo
```

Use the **alias** here, as in step 1. With the address or domain the pull fails with `Permission denied (publickey)`: the owner's key is not the default one. The files land in `C:\Users\<you>\SeasonalBackups\bingo` (the website's are in `SeasonalBackups\website`, later games in their own subfolder); the script (the kit's, the same for every game and the website's folder layout: kit OPERATIONS.md "Backups on the owner's PC" and "Moving a game into the website") keeps the newest 30 and writes `download.log` there. Do this once by hand now; step 10 makes it daily.

The drill proves the backup can be restored. Copy the key up for a moment, run the drill, delete the key:

```
scp $HOME\sbr-age-key.txt <alias>:sbr-age-key.txt
ssh -t <alias> "sudo sbr drill /var/backups/sbr/prod/<file> --identity sbr-age-key.txt; rm sbr-age-key.txt"
```

Expected at the end: the drill passes. On 2026-12-01: 29 tables with equal rows, 1 volume, 2 secret files. Then check that the key is gone from the server:

```
ssh <alias> "ls sbr-age-key.txt"
```

Expected: `ls: cannot access 'sbr-age-key.txt': No such file or directory`. If the file is still there, delete it at once: `ssh <alias> "rm sbr-age-key.txt"`.

**Pitfalls seen:**

- The pull and drill commands run in a **new** PowerShell window on the PC that is not connected to the server, from the game's source folder. In the server window they do not work.
- If you paste a command's **output** back into PowerShell, it stays at `>>`: press **Ctrl+C**, then paste **one command line** only.

## 10. Pull every day (scheduled task)

**Where: new PC window**, in the game's source folder. The task "Bingo backups" pulls daily at 09:05 (the website's "Seasonal backups" runs at 09:00), with `StartWhenAvailable`:

```
New-Item -ItemType Directory -Force "$HOME\SeasonalBackupTools" | Out-Null
Copy-Item ops\kit\pull-backups.ps1 "$HOME\SeasonalBackupTools\pull-sbr-backups.ps1"
$arg = '-NoProfile -ExecutionPolicy Bypass -File "' + "$HOME\SeasonalBackupTools\pull-sbr-backups.ps1" + '" -Server backup-pull@<alias> -RemoteDir /var/backups/sbr/prod -Prefix sbr-prod -LocalDir "' + "$HOME\SeasonalBackups\bingo" + '" -Keep 30'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $arg
$trigger = New-ScheduledTaskTrigger -Daily -At 09:05
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable
Register-ScheduledTask -TaskName 'Bingo backups' -Action $action -Trigger $trigger -Settings $settings
```

See the last result with `Get-ScheduledTaskInfo -TaskName "Bingo backups"`: `LastTaskResult` 0 is success. If it is 1, read the end of the log: `Get-Content $HOME\SeasonalBackups\bingo\download.log -Tail 20`. On a new PC repeat this step (the script is copied again, the SSH alias must be in `~/.ssh/config`). Details: operator guide §5 step 2.

## Updating the running server to a later release (<next release>)

A server that runs an earlier release (today v1.2.0) is updated to `<next release>` with one command, followed by `sudo sbr route`. (The server ran v1.1.0 before the update of 2026-12-05, which was done with the owner.) Do it together with the owner, at a quiet time: the game is away for a few seconds and running matches continue.

**Where you type it:** in the server window (the SSH session of step 1), as the admin user, not on your PC.

```
sudo sbr update <next release>
sudo sbr route
```

**What to expect:** the command says it takes the signed release image of `<next release>` and checks its signature first (if that fails it stops with one sentence and the running game stays as it is); then it takes a backup and a plain database dump for a rollback, installs the new stack files and starts the new version. It ends with the status and asks you to confirm.

**After it:** run `sudo sbr status`: the version line says `<next release>`, the game is healthy, and the website's own `--status` still passes. Open the game in the browser and look at the lobby and "Host a match" (the **Test round** switch is on and locked while the website shows Bingo as "Coming soon"), then `sudo sbr confirm`. If something is wrong, `sudo sbr rollback` before the confirm returns to the version that ran before the update (step "If a step fails").

The development build badge ("Bingo · dev · <port>") and the menu entry "Test a match" exist only in development and never show on the server. The version of the running game is read from `sudo sbr status`.

## Test rounds in production

A test round is a match that counts nowhere (no board, league point, profile, badge or open-rounds entry) and that only testers, hosts and admins can enter or see. It carries the TEST badge. Owner decision of 2026-12-04 (K139); git history.

- **Starting one:** a host or an admin turns on **Test round** in "Host a match" before starting. It is off by default, the choice is never changed afterwards, and a test round has no "Show on the Seasonal Entertainment website" box and is never listed on the website. The server accepts the switch only from a host or an admin.
- **While the website shows Bingo as "Coming soon"** (the website's "Game testers" setting): every match started then is a test round, the switch is on and locked, and plain members and guests see the "Coming soon" notice instead of the game.
- **Who sees a test round:** testers (the website's **May test** for a person), hosts and admins. Nobody else, and it is missing from every list they see.
- **Deleting test rounds:** an admin opens the Overview, finds the panel "Test rounds" and presses **Delete** on a round. The deletion is audited and the round is hidden, not erased, because the event log is append-only.
- **What it needs from the website:** "May test" for other people and "Coming soon" need the website's version with Game testers (website PR #105). The website on the server already runs it (`171caf0`, updated by the owner on 2026-12-04), so both work as soon as Bingo `<next release>` is installed; no website update is needed first. The game **fails closed**: after a restart it stays closed to plain members and guests until the website has told it a value (at the next sign-in or from the season feed).

## A reboot is due

On 2026-12-01 apt printed "Pending kernel upgrade" during the install. The reboot of 2026-12-03 happened (kernel 6.8.0-151). On 2026-12-05 nine non-security packages were pending (a new kernel 6.8.0-155, nftables, fwupd) and no Docker update. The routine for non-security updates, reboots and Docker updates on the server now belongs to the website (owner decision of 2026-12-05, handed to the website's planning). A reboot restarts the website, the calls and Bingo together. Bingo's part after any reboot stays: `sudo sbr status`.

## If a step fails

**Where to look:**

- The installer names the check that failed. Read the last lines.
- `sudo sbr status`: what runs, its health, the sign-in mode, the last backup.
- `sudo sbr logs app`: the game's log.
- The website: `sudo /opt/seasonal-entertainment/deploy/install.sh --status`.

**Going back without losing the website:**

- **Bingo's install failed, or Bingo must go:**
  ```
  sudo sbr uninstall
  ```
  Type `prod` when asked. It removes only Bingo: its containers, its data, its route file. It reloads the website's proxy. The website keeps running. Bingo's backups stay in `/var/backups/sbr/prod/`. Then you can install again from step 4.
- **The install's route check failed:** the installer puts the previous route file back and stops. The website keeps working. See the operator guide §3, "Website by hand".
- **A later Bingo update went wrong** (before `sudo sbr confirm`): `sudo sbr rollback`.
- **The website's update in step 3 went wrong:** follow the website's guide (`docs/DEPLOYMENT.md`, "Status, uninstall, rollback" and "Restoring"). It needs the snapshot it printed (`/var/backups/seasonal-install/<time>`) or the backup from step 2.
- **Bingo's data must come back from a backup:** operator guide §5 step 5 (`sudo sbr restore <file> --identity <key file>`; `sbr` runs the kit's backup script, `/opt/sbr/kit/backup.sh`).
  **Moving to a new server** (kit docs/OPERATIONS.md "Restoring onto a new server"): install there (this guide, steps 1 to 5), copy the backup and, for the restore only, the age key. Check the file's name (`sbr-prod-<UTC time>.tar.age`: this game, this environment, the time you mean) and run `sudo sbr drill <file> --identity <key file>`. Then `sudo sbr restore <file> --identity <key file>`: it **stops and names the differing key**, as it should, and nothing has changed. Run it again with `--force-env`, the expected step here: the data is replaced and the backup's keys take the new server's place. Check `sudo sbr status`, sign in, take a backup.

## Reference

**Where the image comes from:** from v1.0.0 on, a release. The server pulls the image its release published and signed (`ghcr.io/weudlll-cyber/seasonal-bingo-royale`, by digest) after checking the signature; the installer brings cosign itself (operator guide §6b). A later version is installed with `sudo sbr update v<X.Y.Z>`. Building on the server stays possible (`--image-source build`).

**Rehearsing a release** (on the development PC, before a later move or update): `BINGO_RELEASE=v1.1.0 bash ops/test/real-site.sh nginx master` (or `caddy`). The server clones that tag from GitHub, the install, the re-run and both updates must take the signed image and build nothing, and the drill restores into a fresh server (operator guide §3, "Rehearsal against the real website"). Without `BINGO_RELEASE` it builds the committed tree. The rehearsal installs the website fresh; updating a website that already runs (step 3) is covered by the website's own tests, and by the real move of 2026-12-01. The release was not rehearsed in own-Caddy mode.

**What a first install puts in place** (`ops/install.sh`): Bingo's stack files and scripts in `/opt/sbr` (the kit's folder `/opt/sbr/kit/` included, which `sbr`, the backups and the route file run from), the installer's own copy of the source in `/opt/sbr/src`, the `sbr` command, the settings in `/etc/sbr`, the operator's address in `/etc/seasonal/operator.env`, the database roles, the containers, the route file in the website's proxy, the backup keys as secret files and the nightly backup timer. In website mode it changes no firewall, update or SSH setting. Nothing has to be done in a certain order afterwards: every later `sbr update` installs the whole new version.

**Updating an older install.** An install made before the kit's folder existed (none exists in production) updates in two steps, because `sbr update` runs the installed version's file list: first to the commit that only added the folder (`feat(ops): sbr update installs the kit's whole ops folder`), `sudo sbr confirm`, then to the newer ref; or run the installer again from `/opt/sbr/src`.

**Server-only changes this move rehearses** (kit K125: made with the way to the server, checked there with a fresh install). The database health checks and the restore drill wait over TCP (`pg_isready -h 127.0.0.1`: ops/compose.yml, `drill_database` in ops/lib/backup.sh, the kit's ops/kit/lib/backup-restore.sh), so a database that only answers its socket during its first start is not taken as ready. On the real server of 2026-12-01 step 5 showed `postgres … (healthy)` and the drill of the first backup passed.
