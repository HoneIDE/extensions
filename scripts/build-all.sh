#!/bin/bash
set -euo pipefail

EXTENSIONS_DIR="extensions"
OUTPUT_DIR="dist"

for ext_dir in "$EXTENSIONS_DIR"/*/; do
  ext_name=$(basename "$ext_dir")
  echo "Building extension: $ext_name"

  perry compile "$ext_dir/src/index.ts" \
    --output-type dylib \
    --output "$OUTPUT_DIR/$ext_name/extension.dylib" \
    --target current \
    --optimize release

  # Copy manifest and static assets
  cp "$ext_dir/hone-extension.json" "$OUTPUT_DIR/$ext_name/"
  [ -d "$ext_dir/snippets" ] && cp -r "$ext_dir/snippets" "$OUTPUT_DIR/$ext_name/"
  [ -f "$ext_dir/language-configuration.json" ] && cp "$ext_dir/language-configuration.json" "$OUTPUT_DIR/$ext_name/"
  [ -d "$ext_dir/schemas" ] && cp -r "$ext_dir/schemas" "$OUTPUT_DIR/$ext_name/"
  [ -d "$ext_dir/preview" ] && cp -r "$ext_dir/preview" "$OUTPUT_DIR/$ext_name/"

  echo "  -> $OUTPUT_DIR/$ext_name/extension.dylib"
done

echo "All extensions built successfully."
