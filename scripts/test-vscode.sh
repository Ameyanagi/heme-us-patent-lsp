#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
profile=$(mktemp -d)
cleanup_profile() {
  # The editor may finish a cache write just after the test host exits.
  local status=$?
  if ! rm -rf -- "$profile" 2>/dev/null; then
    rm -rf -- "$profile" || echo "Could not completely remove the test profile." >&2
  fi
  exit "$status"
}
trap cleanup_profile EXIT
export US_PATENT_TEST_SAMPLES="$profile/samples"
mkdir -p "$US_PATENT_TEST_SAMPLES/.vscode" "$profile/data/User" "$profile/driver" "$profile/extensions"
cp examples/dew.uspat examples/collector.uspat "$US_PATENT_TEST_SAMPLES/"
cat > "$profile/other.txt" <<'TEXT'
1. A lamp.
2. A lamp of claim 9.
TEXT
cp "$profile/other.txt" "$US_PATENT_TEST_SAMPLES/"
# Use identical US text to catch accidental activation by content or suffix.
cp "$profile/other.txt" "$US_PATENT_TEST_SAMPLES/other.jppat"
cat > "$profile/workspace-settings.json" <<'JSON'
{
  "heme-us-patent.serverPath": "/no-such-server",
  "heme-us-patent.command": "/no-such-command"
}
JSON
cp "$profile/workspace-settings.json" "$US_PATENT_TEST_SAMPLES/.vscode/settings.json"
# Leave editor, language and Unicode settings at their product defaults.
cat > "$profile/user-settings.json" <<'JSON'
{
  "chat.disableAIFeatures": true,
  "telemetry.telemetryLevel": "off",
  "extensions.autoCheckUpdates": false,
  "extensions.autoUpdate": "off",
  "security.workspace.trust.startupPrompt": "never",
  "update.mode": "none",
  "workbench.startupEditor": "none"
}
JSON
cp "$profile/user-settings.json" "$profile/data/User/settings.json"
export MESA_SHADER_CACHE_DISABLE=true
export XDG_CACHE_HOME="$profile/cache"
export XDG_STATE_HOME="$profile/state"
# A terminal launched by VS Code inherits CLI hooks. Keep this test in its
# own profile, and run the Electron executable so Xvfb lives until exit.
unset ELECTRON_RUN_AS_NODE VSCODE_IPC_HOOK_CLI VSCODE_PORTABLE
if ! editor=$(command -v -- "${VSCODE_BIN:-code}"); then
  echo "VS Code not found. Set VSCODE_BIN to the Linux executable or its bin/code launcher." >&2
  exit 1
fi
editor=$(readlink -f -- "$editor")
if [[ "$editor" == */bin/code && -x "${editor%/bin/code}/code" ]]; then
  editor="${editor%/bin/code}/code"
fi
cli=$editor
if [[ -x "$(dirname "$editor")/bin/code" ]]; then cli="$(dirname "$editor")/bin/code"; fi
profile_args=(--extensions-dir="$profile/extensions" --disable-telemetry)
# A development extension can bypass Restricted Mode. The test driver has
# only metadata; the actual client is a regular extension in a fresh profile.
cat > "$profile/driver/package.json" <<'JSON'
{
  "name": "heme-us-patent-test-host",
  "publisher": "ameyanagi",
  "version": "0.0.0",
  "engines": { "vscode": "^1.91.0" }
}
JSON
id=$(node -p "const pkg = require('./editors/vscode/package.json'); pkg.publisher + '.' + pkg.name")
if [[ "${1:-}" == --packaged ]]; then
  timeout 60s "${VSCODE_CLI:-$cli}" "${profile_args[@]}" --user-data-dir="$profile/data" \
    --install-extension "$PWD/dist/heme-us-patent-linux-x64.vsix" </dev/null
  installed=("$profile/extensions/$id"-*)
  test "${#installed[@]}" -eq 1
  export US_PATENT_TEST_EXTENSION="${installed[0]}"
  test ! -e "$US_PATENT_TEST_EXTENSION/test.cjs"
  test ! -e "$US_PATENT_TEST_EXTENSION/node_modules/@vscode/vsce"
else
  ln -s "$PWD/editors/vscode" "$profile/extensions/$id"
  export US_PATENT_TEST_EXTENSION="$PWD/editors/vscode"
fi
test -x "$US_PATENT_TEST_EXTENSION/bin/heme-us-patent-lsp"
run_profile() {
  local start=$1 data="$profile/$1"
  mkdir -p "$data/User"
  cp "$profile/user-settings.json" "$data/User/settings.json"
  US_PATENT_TEST_START=$start timeout 90s xvfb-run -a "$editor" "${profile_args[@]}" \
    --user-data-dir="$data" --disable-gpu --skip-welcome --skip-release-notes \
    --extensionDevelopmentPath="$profile/driver" \
    --extensionTestsPath="$PWD/editors/vscode/test.cjs" \
    "$US_PATENT_TEST_SAMPLES" </dev/null 2>&1 | tee "$data/run.log"
  grep -Fq 'Heme US Patent passed' "$data/run.log" || {
    echo "VS Code exited without the patent test result. Check VSCODE_BIN ($editor)." >&2
    exit 1
  }
  cmp "$data/User/settings.json" "$profile/user-settings.json"
  cmp "$US_PATENT_TEST_SAMPLES/.vscode/settings.json" "$profile/workspace-settings.json"
  cmp "$US_PATENT_TEST_SAMPLES/other.txt" "$profile/other.txt"
  cmp "$US_PATENT_TEST_SAMPLES/dew.uspat" examples/dew.uspat
  cmp "$US_PATENT_TEST_SAMPLES/collector.uspat" examples/collector.uspat
  cmp "$US_PATENT_TEST_SAMPLES/other.jppat" "$profile/other.txt"
}

# A file and each example command should work from a cold start.
run_profile language
run_profile command
run_profile specification
