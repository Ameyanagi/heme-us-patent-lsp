#!/usr/bin/env bash
# Build locally. No publishing, signing, or global installation.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $(uname -sm) != 'Linux x86_64' ]]; then
  echo 'This package includes a native Linux x64 server. Build on Linux x86_64.' >&2
  exit 1
fi
scripts/build.sh
mkdir -p dist
archive="$PWD/dist/heme-us-patent-linux-x64.vsix"
(
  # VS Code exposes this text in the extension details. Keep the two
  # original-code licenses distinct from upstream notices.
  license_file="$PWD/editors/vscode/LICENSE.txt"
  if [[ -e "$license_file" ]]; then
    echo "A generated license file is already present" >&2
    exit 1
  fi
  trap 'rm -f "$license_file"' EXIT
  {
    printf '%s\n\n' "SPDX-License-Identifier: MIT OR Apache-2.0" \
      "Original code is available under either of the following licenses, at your option."
    cat LICENSE-MIT LICENSE-APACHE
    printf '\n\n'
    cat THIRD-PARTY-NOTICES.md
  } > "$license_file"
  cd editors/vscode
  node_modules/.bin/vsce package --target linux-x64 --out "$archive"
)
unzip -p "$archive" extension/bin/heme-us-patent-lsp | cmp - editors/vscode/bin/heme-us-patent-lsp
unzip -p "$archive" extension/extension.cjs | cmp - editors/vscode/extension.cjs
for name in dew collector; do
  unzip -p "$archive" "extension/examples/$name.uspat" | cmp - "examples/$name.uspat"
done
for translation in package.nls.json package.nls.ja.json; do
  unzip -p "$archive" "extension/$translation" | cmp - "editors/vscode/$translation"
done
unzip -p "$archive" extension/node_modules/vscode-languageclient/package.json >/dev/null
if unzip -Z1 "$archive" | grep -E '^extension/test\.cjs$|^extension/node_modules/.*\.(ts|map|tsbuildinfo)$'; then
  echo "The VSIX contains development files." >&2
  exit 1
fi
unzip -p "$archive" extension/LICENSE.txt | grep -F "MIT OR Apache-2.0" >/dev/null
