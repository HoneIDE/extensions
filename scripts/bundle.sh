#!/bin/bash
# Bundle all compiled extensions into the IDE binary.
# This script is called after build-all.sh has produced compiled .dylib files.
# Requires the hone-core source tree to be available.
set -euo pipefail

DIST_DIR="${1:-dist}"
CORE_DIR="${HONE_CORE_DIR:-../hone-core}"
OUTPUT="${2:-hone}"

if [ ! -d "$DIST_DIR" ]; then
  echo "Error: dist directory '$DIST_DIR' not found. Run scripts/build-all.sh first."
  exit 1
fi

if [ ! -d "$CORE_DIR" ]; then
  echo "Error: hone-core directory '$CORE_DIR' not found."
  echo "Set the HONE_CORE_DIR environment variable to the path of the hone-core source tree."
  exit 1
fi

echo "Bundling extensions from $DIST_DIR into $OUTPUT..."

perry build "$CORE_DIR/src/main.ts" \
  --bundle-extensions "$DIST_DIR" \
  --output "$OUTPUT"

echo "Bundle complete: $OUTPUT"
