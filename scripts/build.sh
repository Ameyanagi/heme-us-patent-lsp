#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
scripts/fetch.sh
mkdir -p editors/vscode/bin editors/vscode/examples
cp examples/dew.uspat examples/collector.uspat editors/vscode/examples/
blood build --frozen --release -o editors/vscode/bin/heme-us-patent-lsp
npm ci --prefix editors/vscode --no-audit --no-fund --ignore-scripts
