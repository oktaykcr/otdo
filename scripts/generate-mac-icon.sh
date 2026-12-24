#!/usr/bin/env bash
set -euo pipefail

SVG="build/icon.svg"
SRC="build/icon.png"
OUT="build/icon.icns"
ICONSET="build/icon.iconset"

if [[ ! -f "$SVG" ]]; then
  echo "Icon source not found: $SVG"
  exit 1
fi

sips -s format png "$SVG" --out "$SRC" >/dev/null
# Windows icons have no margin around the rounded square.
sed 's/viewBox="0 0 1024 1024"/viewBox="100 100 824 824"/' "$SVG" > build/icon-win.svg
sips -s format png build/icon-win.svg --out build/icon-win.png >/dev/null
rm build/icon-win.svg

rm -rf "$ICONSET"
mkdir -p "$ICONSET"

for size in 16 32 128 256 512; do
  sips -z "$size" "$size" "$SRC" --out "$ICONSET/icon_${size}x${size}.png" >/dev/null
  double=$((size * 2))
  sips -z "$double" "$double" "$SRC" --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
done

iconutil -c icns "$ICONSET" -o "$OUT"
rm -rf "$ICONSET"

cp "$SRC" public/icon.png

echo "Created $SRC, build/icon-win.png, $OUT"
echo "Synced public/icon.png"
