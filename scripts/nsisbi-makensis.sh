#!/bin/bash
# Wine shim for NSISBI. Converts Unix paths for makensis.exe and leaves /oname= switches alone.
set -euo pipefail
ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
SCRIPT=$(python3 "$ROOT/nsisbi-wineify.py")
ARGS=()
for arg in "$@"; do
  if [[ $arg == *=/* ]]; then
    key=${arg%%=*}
    val=${arg#*=}
    if [[ $val == /* ]]; then
      val="Z:${val}"
      val=${val//\//\\}
      arg="${key}=${val}"
    fi
  fi
  ARGS+=("$arg")
done
printf '%s' "$SCRIPT" | exec wine "$ROOT/Bin/makensis.exe" "${ARGS[@]}"
