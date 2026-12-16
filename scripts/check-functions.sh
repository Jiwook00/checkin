#!/usr/bin/env bash
# Edge Function 검사 (#146): deno lint → deno check → deno test
#
# - 함수마다 자기 deno.json(import map)으로 검사한다. 루트 deno.json 을 두면 배포 번들러가 그 설정을 읽을 수 있어 두지 않는다
# - --no-lock: deno.lock 을 만들지 않는다. 함수 폴더에 남은 lockfile(v5)은 `supabase functions deploy` 를 막은 적이 있다
# - deno test 는 --allow-env 만 준다. 네트워크 권한이 없어서, 테스트의 가짜 fetch 가 받지 못한 요청은 실패한다
# - no-import-prefix: 함수는 URL import 와 ADR 0018의 npm: 예외를 사용한다 (AGENTS.md)
set -euo pipefail

if ! command -v deno >/dev/null 2>&1; then
  echo "deno 가 필요합니다 (2.x): https://docs.deno.com/runtime/getting_started/installation/" >&2
  exit 1
fi

cd "$(dirname "$0")/../supabase/functions"

deno lint --quiet --rules-exclude=no-import-prefix

for dir in */; do
  name="${dir%/}"
  case "$name" in _*) continue ;; esac
  echo "▸ $name"
  (
    cd "$name"
    deno check --no-lock --quiet index.ts
    if [ -n "$(find . -name '*.test.ts' -print -quit)" ]; then
      deno test --no-lock --quiet --allow-env
    fi
  )
done

echo "▸ _shared"
deno test --no-lock --no-config --quiet --allow-env _shared/
