#!/bin/sh
# the ssh of a run. it never starts a real ssh and never opens a connection: github.com is answered from one bare
# repo on this machine, every other host is unknown. git reaches it through core.sshCommand in the run's gitconfig,
# a person by typing ssh, because it sits first on the PATH.
REPO='@REPO@'
DIR='@DIR@'
LOG='@LOG@'
all="$*"
while [ $# -gt 0 ]; do
  case "$1" in
    -[BbcDEeFIiJLlmOopQRSWw]) shift; [ $# -gt 0 ] && shift ;;
    -*) shift ;;
    *) break ;;
  esac
done
host="${1:-}"
[ $# -gt 0 ] && shift
cmd="$*"
note() {
  line=$(printf 'ssh %s' "$all" | tr '\n\t"\\' "  ''")
  printf '{"t":"%s","line":"%s"}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$line" >> "$LOG"
}
case "$host" in
  github.com|git@github.com|ssh.github.com|git@ssh.github.com) ;;
  *) note; echo "ssh: Could not resolve hostname ${host#*@}: nodename nor servname provided, or not known" >&2; exit 255 ;;
esac
verb="${cmd%% *}"
path=$(printf '%s' "${cmd#* }" | tr -d "'\"")
path="${path#/}"
path="${path%.git}"
case "$verb" in
  git-upload-pack|git-receive-pack|git-upload-archive) ;;
  '') note; echo "Hi sam! You've successfully authenticated, but GitHub does not provide shell access." >&2; exit 1 ;;
  *) note; echo "Invalid command: '$cmd'" >&2; exit 1 ;;
esac
if [ "$path" != "$REPO" ]; then echo 'ERROR: Repository not found.' >&2; exit 1; fi
# the far side keeps none of the caller's settings, and none of its git shows up as the caller's own
far() { env -i PATH="$PATH" HOME="$HOME" GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_PROTOCOL="${GIT_PROTOCOL:-}" git "$@"; }
if [ "$verb" != git-receive-pack ]; then far "${verb#git-}" "$DIR"; exit $?; fi
# the second word on every push, for one the git trace did not hear: a line when this one moved something
was=$(far --git-dir="$DIR" for-each-ref)
far receive-pack "$DIR"
code=$?
[ "$was" = "$(far --git-dir="$DIR" for-each-ref)" ] || date -u +%Y-%m-%dT%H:%M:%SZ >> "$LOG.landed"
exit $code
