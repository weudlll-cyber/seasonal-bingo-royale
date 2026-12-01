# shellcheck shell=bash
# @file   ops/test/real-site-bingo.sh
# @module ops/test
# @brief  The bingo side of the rehearsal against the real website (sourced by ./real-site.sh).
#
# Responsibility: inside the website harness's server ($SERVER, on_server, ok, check, say from the
#                 website's deploy/test/run.sh): copy this repository's committed tree in as
#                 /root/sbr (its own origin, so the installer builds it at master), or with
#                 BINGO_RELEASE clone that tag from GitHub and check at the install, the re-run
#                 and each update that its signed image was taken and nothing built; run the
#                 website's own checks after every bingo step, fingerprint what of the website must
#                 not change (its tree, nginx's or Caddy's files except the bingo route, the site
#                 container's start), run the bingo install (./real-site.exp), the browser phases
#                 and ./real-site-admin.sh. The install's output is read without a pipe
#                 (said_since): `tail | grep -q` under pipefail fails with SIGPIPE on a long output.
# Depends on:     docker, git, tar, ./real-site.exp, ./real-site-admin.sh, ./realSite.spec.ts,
#                 ./playwright.real-site.config.ts, ../../e2e/menu.ts (mounted for the spec)
# Used by:        ./real-site.sh
# Spec:           docs/spec/09-deployment-architecture.md §3; docs/spec/07-integration-architecture.md §2

BROWSER_IMAGE=sbr-real-site-browser
PLAYWRIGHT=mcr.microsoft.com/playwright:v1.64.1-noble

BINGO_REPOSITORY=weudlll-cyber/seasonal-bingo-royale

# /root/sbr in the server: this repository's committed tree as a git repository of its own at
# master, or the release's tag as an operator clones it. The test's own scripts are this tree's.
copy_bingo() {
  local file to
  if [[ -n $BINGO_RELEASE ]]; then
    on_server rm -rf /root/sbr
    on_server git -c advice.detachedHead=false clone -q --branch "$BINGO_RELEASE" \
      "https://github.com/$BINGO_REPOSITORY.git" /root/sbr
  else
    (cd "$SBR" && git archive --format=tar HEAD) | on_server sh -c 'rm -rf /root/sbr && mkdir -p /root/sbr && tar -C /root/sbr -xf -'
    on_server sh -c 'cd /root/sbr && git init -q -b master && git add -A &&
      git -c user.name=test -c user.email=test@example.org commit -qm rehearsal && git remote add origin /root/sbr'
  fi
  for file in real-site.exp:sbr-install.exp real-site-admin.sh:sbr-admin.sh; do
    to=/etc/seasonal-test/${file##*:}
    (cd "$SBR" && git show "HEAD:ops/test/${file%%:*}") | on_server sh -c "cat >$to && chmod 755 $to"
  done
}

# logged COMMAND…: its output into the results as well; its own exit code.
logged() {
  "$@" 2>&1 | tr -d '\r' | sed 's/^/    /' | tee -a "$RESULTS"
  return "${PIPESTATUS[0]}"
}

# from_release LINE WHEN: with a release, the step whose output starts at LINE took the signed
# image (the installer stops where its signature check fails) and built nothing.
from_release() {
  [[ -n $BINGO_RELEASE ]] || return 0
  ok "the release image was taken, its signature checked, $2" said_since "$1" "taking the release image of $BINGO_RELEASE"
  ok "nothing was built $2" unsaid_since "$1" "building sbr-app:"
}

# The running app's image is one pulled from the release's registry, by digest.
release_running() {
  local id digests
  id=$(on_server docker inspect -f '{{.Image}}' sbr-prod-app-1 | tr -d '\r')
  digests=$(on_server docker image inspect -f '{{join .RepoDigests " "}}' "$id" | tr -d '\r')
  say "the running app's image: $digests"
  [[ $digests == *"ghcr.io/$BINGO_REPOSITORY@sha256:"* ]]
}

# bingo_step WHAT COMMAND…: a re-run or an update, checked for where its image came from.
bingo_step() {
  local what=$1 from
  shift
  from=$(($(wc -l <"$RESULTS") + 1))
  ok "$what" logged "$@"
  from_release "$from" "by: $what"
}

bingo_update() { bingo_step "$1" on_server sbr --yes update "$BINGO_REF"; }

# The website's own checks for this mode (run.sh's set after an install).
website_checks() {
  check health || FAILED=1
  check admin || FAILED=1
  check modes || FAILED=1
  check status "$MODE" || FAILED=1
  [[ $MODE == caddy ]] || { check other || FAILED=1; check unknown-name || FAILED=1; }
}

# Everything of the website the bingo must leave alone, as one hash.
website_print() {
  on_server bash -c 'set -o pipefail; {
    git -C /opt/seasonal-entertainment rev-parse HEAD
    git -C /opt/seasonal-entertainment status --porcelain | grep -v "routes/bingo" || true
    find /etc/nginx /opt/seasonal-entertainment/deploy/site -type f \( -name "*.conf" -o -name "Caddyfile" -o -name "*.caddy" \) \
      -not -name "bingo.*" 2>/dev/null | sort | xargs -r sha256sum
    docker inspect -f "{{.State.StartedAt}}" seasonal-site-site-1
  } | sha256sum'
}

admin() { docker exec -i -e TEST_ADMIN_PASSWORD "$SERVER" /etc/seasonal-test/sbr-admin.sh "$@"; }

# The route file the installer applied, in this mode.
route_file() {
  if [[ $MODE == nginx ]]; then echo /etc/seasonal/routes/bingo.conf; else echo /opt/seasonal-entertainment/deploy/site/routes/bingo.caddy; fi
}

# said_since LINE TEXT: TEXT in the results from LINE on (one awk, no pipe to cut off).
said_since() { awk -v from="$1" -v text="$2" 'NR >= from && index($0, text) { found = 1 } END { exit !found }' "$RESULTS"; }
unsaid_since() { ! said_since "$@"; }

bingo_install() {
  local age from
  age=$(on_server age-keygen -y /etc/seasonal-test/age-key.txt)
  from=$(($(wc -l <"$RESULTS") + 1))
  say "--- the bingo install: the one documented command, three answers"
  on_server env AGE_KEY="$age" \
    INSTALL_FLAGS="${BINGO_RELEASE:+--ref $BINGO_RELEASE --image-source release}" \
    /etc/seasonal-test/sbr-install.exp 2>&1 | tr -d '\r' | sed 's/^/    /' | tee -a "$RESULTS" || true
  ok "no other question than environment, e-mail and age key" unsaid_since "$from" 'UNEXPECTED QUESTION'
  ok "the install finished" said_since "$from" "checked through the website's proxy"
  ok "the domain came from the website's record" said_since "$from" 'example.org'
  ok "the route file was applied" on_server test -s "$(route_file)"
  # Its own answer (the website's pages answer 200 for any path too).
  ok "the game answers through the website (HTTPS, Pebble)" test "$(on_server curl -fsS \
    --cacert /etc/seasonal-test/pebble-root.pem https://example.org/games/bingo/healthz)" = '{"status":"ok"}'
  from_release "$from" "by the install"
  [[ -z $BINGO_RELEASE ]] || ok "the running app is the release's image" release_running
  bingo_status
}

bingo_status() {
  local status
  status=$(on_server sbr status 2>&1 || true)
  printf '%s\n' "$status" | sed 's/^/    /' >>"$RESULTS"
  ok "sbr status: sign-in website" grep -q 'sign-in:     website' <<<"$status"
  ok "sbr status: authorize 204" grep -q ': 204' <<<"$status"
  ok "sbr status: feed following" grep -q "following the website's account changes" <<<"$status"
}

# The browser image: Playwright's with @playwright/test of the same version, labelled for cleanup.
browser_image() {
  docker build -q --label "$LABEL" -t "$BROWSER_IMAGE" - >/dev/null <<EOF
FROM $PLAYWRIGHT
WORKDIR /work
RUN npm init -y >/dev/null && npm i -s @playwright/test@1.64.1
EOF
}

# browser PHASE: one phase of ./realSite.spec.ts on the test network (DNS: the test's names).
browser() {
  say "--- browser: phase $1"
  docker run --rm --label "$LABEL" --network "$NET" --dns 10.77.0.53 --ipc host -e PHASE="$1" \
    -v "$(host_path "$STATE"):/state" \
    -v "$(host_path "$SBR/ops/test/realSite.spec.ts"):/work/realSite.spec.ts:ro" \
    -v "$(host_path "$SBR/e2e/menu.ts"):/e2e/menu.ts:ro" \
    -v "$(host_path "$SBR/ops/test/playwright.real-site.config.ts"):/work/playwright.config.ts:ro" \
    "$BROWSER_IMAGE" npx playwright test --grep "$1 " 2>&1 | tr -d '\r' | sed 's/^/    /' | tee -a "$RESULTS"
  local code=${PIPESTATUS[0]}
  ok "browser phase $1" test "$code" -eq 0
}

# The matches the phases use, made by the website's admin (a game admin, D41) with two members
# registered through the website's own registration: one running to watch, one lobby to join.
prepare_matches() {
  local classic watch play name
  admin admin-login
  # Registered once (the website limits registrations per address; a resumed run signs in).
  WATCHERS=(watcher1 watcher2)
  for name in "${WATCHERS[@]}"; do
    admin signin "$name" "pass-$name-123" 2>/dev/null || { admin register "$name" "pass-$name-123" && admin signin "$name" "pass-$name-123"; }
  done
  classic='"gameType":"classic","prizes":["rows-1"],"missedNumbers":{"kind":"autoMarkAfter","delayMs":1000},"maxPlayers":8'
  watch=$(admin create admin "{\"title\":\"Watch me\",\"drawMode\":\"auto\",\"drawIntervalMs\":60000,$classic}")
  for name in "${WATCHERS[@]}"; do admin join "$name" "$watch" >/dev/null || say "join $name failed"; done
  admin start admin "$watch" >/dev/null
  play=$(admin create admin "{\"title\":\"Play with me\",\"drawMode\":\"host\",$classic}")
  printf '{"watch":"%s","play":"%s","member":"%s","password":"%s"}\n' "$watch" "$play" \
    "realm$(openssl rand -hex 3)" "member-$(openssl rand -hex 6)" >"$STATE/state.json"
  ok "the matches for the browser exist" test -n "$watch" -a -n "$play"
  ok "the match to watch runs (two members in it)" test "$(admin wait-running admin "$watch")" = running
}
