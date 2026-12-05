#!/bin/sh
# PostToolUse hook: after Claude edits a TypeScript file under site/src or site/tests, run the unit tests related to it.
# A failure is fed back to Claude (exit 2) so it fixes the code before moving on.
f=$(jq -r '.tool_input.file_path // empty')
root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
case "$f" in
  "$root"/site/src/*.ts|"$root"/site/src/*.tsx|"$root"/site/tests/*.ts|"$root"/site/functions/*.ts) ;;
  *) exit 0 ;;
esac
cd "$root/site" || exit 0
out=$(npx vitest related --run --passWithNoTests "$f" 2>&1) && exit 0
printf '相關單元測試失敗（%s）：\n%s\n' "${f#"$root"/}" "$(printf '%s' "$out" | tail -40)" >&2
exit 2
