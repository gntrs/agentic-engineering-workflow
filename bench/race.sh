#!/usr/bin/env bash
# a batch that takes days with nobody watching. starts bench/run.mjs, then goes on with --resume until nothing is left.
#
#   bash bench/race.sh [--stop-at 80] <what you would give run.mjs, with --out>
#   bash bench/race.sh --out <dir>          the same race again, after it was stopped or killed
#
# to stop it: ctrl-c or a kill ends the run that is going too. `touch <out>/STOP` lets that run finish first.
# every start, stop, resume, reading of the week and reason is one line in <out>/race.log. what the runner prints is in
# <out>/.race/runner.log. the versions, the plugin and its model sheet are kept in <out>/.race from the first start, so
# a fetch or an edited file cannot change them halfway.
#
# it stops for good when nothing is left, when the week is at --stop-at percent, when tries over a whole day brought no new
# run, or 3 of them that cost $10 together, when 3 sessions in a row did nothing, or when the runner refuses. a usage limit
# is waited out, and so is an outage of the api or the line, an hour at a time for up to a day: neither is one of those
# tries. runs that would be paid for on top of the plan are waited for, or stop it. however it stops, it draws
# <out>/two-arm.html.
#
# a session cannot renew the login of the machine from inside the sandbox, so this does, out here: one `claude -p ok`
# before every start of the runner and once an hour while it goes. with CLAUDE_CODE_OAUTH_TOKEN set there is nothing to renew.
#
# this part is a shell on purpose: a memory watcher that kills every node process takes the runner and not the race.
# the decisions are in race.mjs. bash 3.2, the one macos has.
#
# it ends with 0 when every run is there, 6 when it stopped before that and can go on (the week, a limit that is far, a STOP
# file), 7 when the plugin's start hook never ran, 4 when trying again brings nothing, 3 when the runner refuses, 2 for
# wrong flags, 5 when a race is already going there, 130 for a signal.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
think() { node "$here/race.mjs" "$@"; }

stop_at=; args=(); out=
while [ $# -gt 0 ]; do
  case "$1" in
    --stop-at) stop_at="${2:-x}"; shift; [ $# -gt 0 ] && shift ;;
    --out) out="${2:-}"; args+=("$1" "$out"); shift; [ $# -gt 0 ] && shift ;;
    *) args+=("$1"); shift ;;
  esac
done
case "$stop_at" in *[!0-9]*) echo "--stop-at is a whole percent, 1 to 100" >&2; exit 2 ;; esac
[ -z "$stop_at" ] || { [ "$stop_at" -ge 1 ] && [ "$stop_at" -le 100 ]; } || { echo "--stop-at is a whole percent, 1 to 100" >&2; exit 2; }
[ -n "$out" ] || { echo "usage: bash bench/race.sh [--stop-at 80] <the flags of run.mjs> --out <dir>" >&2; exit 2; }
mkdir -p "$out/.race" || exit 2
out="$(cd "$out" && pwd)"; own="$out/.race"
# seconds: between tries, a day in all, between two readings of the week, two looks at the runner, two renewals of the login
naps=(${RACE_NAPS:-1800 3600 3600 7200 7200 10800 10800 14400 14400 14400}); renewal="${RACE_RENEW:-3600}" soon="${RACE_SOON:-60}"; every="${RACE_LOOK:-1800}"; tick="${RACE_TICK:-5}"

say() { line="$(date -u +%Y-%m-%dT%H:%M:%SZ) $*"; printf '%s\n' "$line" >> "$out/race.log"; printf '%s\n' "$line" 2>/dev/null || true; }
runs() { case "$(ps -o command= -p "${1:-0}" 2>/dev/null)" in *"$2"*) return 0 ;; esac; return 1; }

# one race a folder
if [ -f "$own/pid" ] && [ "$(cat "$own/pid")" != $$ ] && runs "$(cat "$own/pid")" race.sh; then
  echo "a race is already going in $out, pid $(cat "$own/pid")" >&2; exit 5
fi
echo $$ > "$own/pid"

# the percent of the first start holds until another one is given
[ -n "$stop_at" ] || stop_at="$(cat "$own/stop-at" 2>/dev/null)"
stop_at="${stop_at:-80}"; echo "$stop_at" > "$own/stop-at"

runner=; nap=; awake=; planned=
quit() { # reason, exit code
  trap '' INT TERM
  if [ -n "$runner" ] && kill -0 "$runner" 2>/dev/null; then
    kill -TERM "$runner"; wait "$runner" 2>/dev/null
    for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$runner" 2>/dev/null || break; sleep 1; done # not a child of this shell
  fi
  [ -n "$nap" ] && kill "$nap" 2>/dev/null
  [ -n "$planned" ] && { seen=0; told; }
  say "stop: $1" # before the page, which says why
  if [ -n "$planned" ]; then
    think look "$out" | while IFS= read -r x; do say "look: $x"; done
    if node "$here/report.mjs" --arms "$out" --out "$out/two-arm.html" >> "$own/runner.log" 2>&1; then say "page: $out/two-arm.html"; else say "page: could not be drawn, see .race/runner.log"; fi
  fi
  rm -f "$own/pid" "$own/runner"
  [ -n "$awake" ] && kill "$awake" 2>/dev/null
  exit "$2"
}
trap 'quit "a signal. start it again with: bash bench/race.sh --out $out" 130' INT TERM
trap '' HUP # the window may be closed
rest() { sleep "$1" & nap=$!; wait "$nap"; nap=; }

# the one call of the real claude outside the sandbox: a session that finds its login near its end renews it and saves it.
# one turn, no mcp, no settings of the user, nothing of the shell's environment, no CLAUDE.md of a folder above. in the
# background, so a signal does not wait for it
renew() {
  [ -z "${CLAUDE_CODE_OAUTH_TOKEN:-}${ANTHROPIC_API_KEY:-}${CLAUDE_CODE_USE_BEDROCK:-}${CLAUDE_CODE_USE_VERTEX:-}" ] || return 0
  printf '\n%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >> "$own/login.log"
  ( cd "$own" && exec env -i HOME="$HOME" USER="${USER:-}" LOGNAME="${LOGNAME:-}" PATH="$PATH" LANG="${LANG:-}" TMPDIR="${TMPDIR:-/tmp}" CLAUDE_CODE_DISABLE_CLAUDE_MDS=1 DISABLE_AUTOUPDATER=1 ENABLE_CLAUDEAI_MCP_SERVERS=false \
    perl -e 'alarm shift; exec @ARGV' "${RACE_ALARM:-120}" claude -p ok --setting-sources project --strict-mcp-config --mcp-config '{"mcpServers":{}}' --max-turns 1 --no-session-persistence ) </dev/null >> "$own/login.log" 2>&1 &
  nap=$!; wait "$nap" || say "WARNING: the login could not be renewed, see .race/login.log"; nap=
}
# one line for every run that has ended. the files are counted here, so that nothing is started for a look every few seconds
seen=0
told() {
  local n; n="$(ls "$out"/*/run-*/run.json "$out"/*/*/run-*/run.json 2>/dev/null | wc -l)"
  [ "$n" -eq "$seen" ] && return 0
  seen="$n"; think fresh "$out" | while IFS= read -r x; do say "$x"; done
}

if command -v caffeinate >/dev/null; then caffeinate -is -w $$ & awake=$!; fi

text="$(think plan "$out" "${args[@]}" 2>&1)" || quit "$text" 2
planned=yes
[ -n "${CLAUDE_CODE_OAUTH_TOKEN:-}${ANTHROPIC_API_KEY:-}" ] || say "WARNING: no CLAUDE_CODE_OAUTH_TOKEN. the sessions use the login of this machine, which is renewed out here once an hour. one that ends for good, or a run that goes over its end, is lost. \`claude setup-token\` gives one that lasts"
rm -f "$out/STOP"

# nothing is left to run: said before anything else, whatever the week or a limit says
finished() { mode="$(think mode "$out")"; if [ "$mode" = done ]; then rm -f "$out/STOP"; quit "done, nothing is left to run. $(think tally "$out")" 0; fi; }

# until the runner has ended. the week is read while it goes, and a full one ends the batch after the run that is going
full= warned=
# extra usage that is switched on is not refused, it is billed: said as soon as a run was told so
paid() {
  if [ -z "$warned" ] && grep -qs '"overageStatus": "allowed"' "$out"/run-*/run.json "$out"/*/run-*/run.json "$out"/*/*/run-*/run.json; then
    warned=yes; say "WARNING: extra usage is ON for this account. when the plan is used up, up to one run at a time is billed before the race stops. turn it off in the account to have none"
  fi
}
watch() {
  local since=0 lived=0 verdict
  while kill -0 "$runner" 2>/dev/null; do
    rest "$tick"; since=$((since + tick)); lived=$((lived + tick)); told; paid
    if [ "$lived" -ge "$renewal" ]; then lived=0; renew; fi
    if [ -z "$full" ] && [ "$since" -ge "$every" ]; then
      since=0; week="$(think week "$out" "$stop_at")"; verdict=$?
      say "week: $week"
      if [ $verdict -eq 9 ]; then full="$week"; printf '%s\n' "$week" > "$out/STOP"; say "stopping after the run that is going: $week"; fi
    fi
  done
}
# it ended because the week is full, or because somebody asked
asked() {
  if [ -n "$full" ]; then rm -f "$out/STOP"; quit "$full" 6; fi
  if [ -f "$out/STOP" ]; then rm -f "$out/STOP"; quit "a STOP file was put in $out. start it again with: bash bench/race.sh --out $out" 6; fi
}

# a race that was killed hard leaves its runner going. two in one folder would race each other
if [ -f "$own/runner" ] && runs "$(cat "$own/runner")" run.mjs; then
  runner="$(cat "$own/runner")"; say "wait: the runner of the race before is still going, pid $runner"
  renew; watch; runner=; told; finished; asked
fi
finished

# a limit that was hit before this start, and has not ended yet
pause="$(think limit "$out")"; verdict=$?
[ $verdict -eq 9 ] && quit "$pause" 6
if [ $verdict -eq 0 ] && [ -n "$pause" ]; then for_s="${pause%% *}"; say "wait: ${pause#* * }, going on in $((for_s / 60)) min"; rest "$for_s"; fi

tries=0 waits=0 downs=0 logins=0 streak=0
while true; do
  finished
  week="$(think week "$out" "$stop_at")"; verdict=$?
  say "week: $week"
  [ $verdict -eq 9 ] && quit "$week" 6

  # never start the runner on a guess: with no flags it would run every task on this checkout
  case "$mode" in
    first|resume) ;;
    *) tries=$((tries + 1)); say "the folder could not be read, $tries of 3"; [ $tries -ge 3 ] && quit "the results in $out could not be read 3 times" 4; rest "${naps[0]}"; continue ;;
  esac
  flags=(); while IFS= read -r x; do flags+=("$x"); done < "$own/$mode.args"
  before="$(think count "$out")"; before="${before:-0}"
  say "$mode: $(think tally "$out")"
  printf '\n%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$mode" >> "$own/runner.log"
  from="$(wc -c < "$own/runner.log")"; began="$(date +%s)"
  renew
  node "$here/run.mjs" "${flags[@]}" >> "$own/runner.log" 2>&1 &
  runner=$!; echo "$runner" > "$own/runner"

  watch
  wait "$runner"; code=$?; runner=; rm -f "$own/runner"
  told
  after="$(think count "$out")"; after="${after:-$before}"
  last="$(tail -c "+$((from + 1))" "$own/runner.log" | think last)"
  say "runner ended, exit $code, $((after - before)) new runs that count: $last"
  paid; finished; asked
  if [ $code -eq 3 ] || { [ $code -eq 2 ] && [ "$mode" = first ]; }; then quit "the runner refused, trying again changes nothing: $last" 3; fi

  case "$last" in *"0 tool calls"*) quit "$last" 4 ;; esac

  if [ "$after" -gt "$before" ]; then tries=0 waits=0 downs=0 logins=0; fi
  # a usage limit says when it ends, or is tried every half hour for as long as the five hour window lasts
  pause="$(think limit "$out" "$from" "$began")"; verdict=$?
  if [ $verdict -eq 9 ]; then quit "$pause" 6; fi
  if [ $verdict -eq 0 ] && [ -n "$pause" ]; then
    for_s="${pause%% *}" kind="${pause#* }"; kind="${kind%% *}"
    case "$kind" in outage) downs=$((downs + 1)) ;; login) logins=$((logins + 1)) ;; *) waits=$((waits + 1)) ;; esac
    [ $waits -gt 11 ] && quit "a usage limit that did not end in 11 waits: $last" 4
    [ $downs -gt 24 ] && quit "the api or the line was down for 24 tries: $last" 4
    # twice at once, since the next start renews it. a login that is still dead then is one of the tries below
    if [ "$kind" != login ] || [ $logins -le 2 ]; then say "wait: ${pause#* * }, going on in $((for_s / 60)) min"; rest "$for_s"; continue; fi
  fi
  if [ "$after" -gt "$before" ]; then say "sleep: $soon s, it got further"; rest "$soon"; continue; fi
  tries=$((tries + 1)); [ $tries -eq 1 ] && streak="$began"
  [ $tries -gt ${#naps[@]} ] && quit "$tries tries in a row brought no new run: $last" $((code == 7 ? 7 : 4))
  # a try that dies at once costs nothing, so a day of them is cheap. sessions that work and are then lost are not
  if [ $tries -ge 3 ]; then lost="$(think cost "$out" "$streak")"; [ "${lost:-0}" -ge "${RACE_LOSS:-10}" ] && quit "$tries tries in a row brought no new run and cost \$$lost: $last" 4; fi
  say "sleep: $((naps[tries - 1] / 60)) min before the next try, $tries of $((${#naps[@]} + 1)) with nothing new"; rest "${naps[tries - 1]}"
done
