#!/usr/bin/env bash
# Builds downloads/DE25_Nano_Setup.zip: the System Builder students copy to C:\DE25_Nano\Tools.
# Usage: scripts/build-zip.sh [path to Terasic's "DE25 Nano" resource folder]
set -euo pipefail

SRC="${1:-$HOME/ndu/fpga-hybrid-vision/Datasheets/DE25 Nano}/Tool/SystemBuilder"
OUT="$(cd "$(dirname "$0")/.." && pwd)/downloads/DE25_Nano_Setup.zip"
mkdir -p "$(dirname "$OUT")"

python3 - "$SRC" "$OUT" <<'PY'
import sys, zipfile
src, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for name in ("DE25_Nano_SystemBuilder.exe", "DE25_Nano_SystemBuilder.INI"):
        z.write(f"{src}/{name}", f"Tools/SystemBuilder/{name}")
PY

echo "Wrote $OUT ($(du -h "$OUT" | cut -f1))"
