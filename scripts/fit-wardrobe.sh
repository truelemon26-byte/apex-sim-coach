#!/usr/bin/env bash
# Fit the wardrobe. Prefers Blender (keeps textures). Falls back to the Node hole-fill.
set -euo pipefail
cd "$(dirname "$0")/.."
if command -v blender >/dev/null 2>&1; then
  exec blender --background --python scripts/fit-wardrobe.py -- "$@"
fi
echo "Blender not found. Running the Node hole-fill (textures are not copied)." >&2
exec node scripts/fit-wardrobe.mjs "$@"
