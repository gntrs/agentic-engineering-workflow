#!/usr/bin/env bash
# writes setup/known-hashes.txt: the sha256 of every version of every installable file that was ever on main,
# plus the copies in the working tree, so a release made before its last commit still knows its own files.
# the installer uses it to recognise a copy from before installs were tracked (no manifest) as one of its own,
# so an old untouched install updates instead of being skipped as "edited". run it before a release.
#
#   bash scripts/make-known-hashes.sh [REF]           write the file (history up to REF, default HEAD)
#   bash scripts/make-known-hashes.sh --check [REF]   write nothing. exit 1 and name what is missing when the file is stale
#
# a shallow clone sees less history, so --check only fails on a hash that is missing, never on an extra one.
set -euo pipefail
cd "$(dirname "$0")/.."
check=0
[ "${1:-}" = --check ] && { check=1; shift; }
ref="${1:-HEAD}"
# what ships, from setup/files.txt, the list the installers read. history is walked by folder, so a file
# that was renamed or dropped long ago still counts
list() { awk -v k="$1" '{sub(/\r$/,"")} $1==k{print $2}' setup/files.txt; }
history_paths="skills rules/RULES.md tools pstack setup/hooks"
shipped() {
  local n
  for n in $(list skill); do (git ls-files "skills/$n"; git ls-files --others --exclude-standard "skills/$n") | grep -v '/\.DS_Store$' || true; done
  echo rules/RULES.md
  for n in $(list tool); do echo "tools/$n"; done
  for n in $(list pstack) $(list pstack-once); do echo "pstack/$n"; done
  echo setup/hooks/ensure-node-modules.sh
}
blobs() { # every blob id under the shipped paths in REF's history
  git rev-list "$ref" -- $history_paths | while read -r c; do
    git ls-tree -r "$c" -- $history_paths | awk '$2=="blob"{print $3}'
  done
}
files_sha256() { # paths on stdin -> "sha256  path" for each that exists, in one process
  local s; if command -v sha256sum >/dev/null 2>&1; then s="sha256sum"; else s="shasum -a 256"; fi
  while IFS= read -r f; do [ -f "$f" ] && printf '%s\0' "$f"; done | xargs -0 $s
}
sha256_of_blobs() { # blob ids on stdin -> sha256 of each blob's bytes, one a line. one git and one perl (git ships perl everywhere)
  git cat-file --batch | perl -MDigest::SHA=sha256_hex -e 'binmode STDIN; while (my $h = <STDIN>) { my (undef, undef, $n) = split / /, $h; read(STDIN, my $b, $n); getc(STDIN); print sha256_hex($b), "\n" }'
}
tree="$(shipped | LC_ALL=C sort -u | files_sha256)"
want="$( { blobs | LC_ALL=C sort -u | sha256_of_blobs; cut -d' ' -f1 <<< "$tree"; } | LC_ALL=C sort -u)"
if [ $check -eq 1 ]; then
  missing="$(LC_ALL=C comm -23 <(printf '%s\n' "$want") <(LC_ALL=C sort -u setup/known-hashes.txt 2>/dev/null))"
  [ -z "$missing" ] && exit 0
  n="$(printf '%s\n' "$missing" | wc -l | tr -d ' ')"
  # name the files in the working tree that carry a missing hash, so the fix is obvious
  while read -r h f; do grep -qxF "$h" <<< "$missing" && echo "  not in setup/known-hashes.txt: $f"; done <<< "$tree"
  echo "setup/known-hashes.txt is stale: $n hash(es) missing. run: bash scripts/make-known-hashes.sh"
  exit 1
fi
printf '%s\n' "$want" > setup/known-hashes.txt
wc -l < setup/known-hashes.txt
