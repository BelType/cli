#!/bin/sh
# Tests scripts/trial.ts on toy repositories, with no network: sh scripts/trial-test.sh
set -u
here=$(cd "$(dirname "$0")" && pwd); root=$(mktemp -d); trap 'rm -rf "$root"' EXIT; fail=0
real=$(command -v npm); mkdir "$root/bin"
# npm: `view` finds nothing (no version is published); everything else is npm.
printf '#!/bin/sh\n[ "$1" = view ] && exit 1\nexec "%s" "$@"\n' "$real" > "$root/bin/npm"; chmod +x "$root/bin/npm"
export PATH="$root/bin:$PATH" npm_config_offline=true npm_config_store_dir="$root/store"
check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: wanted '$3', got '$2'"; cat "$root/out"; fail=1; fi; }
# the version that is "on npm": a tarball the toys pin by file
mkdir "$root/old"; printf '{"name":"@beltype/cicero","version":"0.0.1"}' > "$root/old/package.json"; (cd "$root/old" && "$real" pack --silent --pack-destination "$root" >/dev/null)
# repo NAME VERSION DEPENDENCIES PRERELEASE
repo() {
  d="$root/$1"; rm -rf "$d"; git init -q -b main "$d"; mkdir "$d/scripts"; cp "$here/release.sh" "$d/scripts/release.sh"
  printf '{"name":"@beltype/%s","version":"%s","dependencies":{%s},"scripts":{"prerelease":"%s"}}\n' "$1" "$2" "$3" "${4:-pnpm install --frozen-lockfile}" > "$d/package.json"
  printf '# Changelog\n\n## %s — 2026-01-01\n' "$2" > "$d/CHANGELOG.md"; echo node_modules > "$d/.gitignore"
  (cd "$d" && git add . && git -c user.name=t -c user.email=t@t commit -qm first)
}
run() { node "$here/trial.ts" "$root/cicero" "$root/caster" "$root/cli" > "$root/out" 2>&1; echo $?; }
OLD="\"@beltype/cicero\":\"file:$root/beltype-cicero-0.0.1.tgz\""; NEW='"@beltype/cicero":"0.0.2"'
repo cicero 0.0.2 ""

repo caster 1.0.0 "$NEW"; repo cli 1.0.0 "$NEW,\"@beltype/caster\":\"1.0.0\"" "test -f node_modules/@beltype/cicero/package.json"
check "every pin moved: the trial passes" "$(run)" 0
check "every pin moved: the checkouts hold no tag and no change" "$(git -C "$root/cicero" tag)$(git -C "$root/cli" status --porcelain)" ""

repo cli 1.0.0 "$OLD,\"@beltype/caster\":\"1.0.0\""
check "a forgotten pin: refused" "$(run)" 1
check "a forgotten pin: both versions named" "$(grep -c 'cli installs @beltype/cicero 0.0.1 and 0.0.2' "$root/out")" 1

repo caster 1.0.0 "$OLD"; repo cli 1.0.0 "$NEW"
check "one old copy alone: refused, naming the candidate" "$(run; grep -c 'caster installs @beltype/cicero 0.0.1, and the candidate is 0.0.2' "$root/out")" "1
1"

repo caster 1.0.0 "$NEW"; repo cli 1.0.0 "$NEW" false
check "a dependant's own checks fail: refused" "$(run)" 1
exit $fail
