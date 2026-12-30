#!/usr/bin/env bash
# Blood 0.0.26 creates a local receipt before frozen mode can be used.
set -euo pipefail
cd "$(dirname "$0")/.."
saved=$(mktemp)
trap 'rm -f "$saved"' EXIT
cp package.lock "$saved"
blood pkg fetch
diff -u "$saved" package.lock
blood pkg fetch --frozen
