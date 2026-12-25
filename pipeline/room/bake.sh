#!/bin/sh
# bake.sh <blender> <assets dir> <work dir> <size> <samples>   (run from anywhere, Git Bash)
set -e
cd "$(dirname "$0")"
q() { grep -E 'Error|rror:|line [0-9]|MISSING|OBJECTS|^UV|BAKED|EXPORT' || true; }
"$1" -b -P build.py -- "$2" "$(cd ../graphics/out && (pwd -W 2>/dev/null || pwd))" "$3/room.blend" 2>&1 | q
"$1" -b "$3/room.blend" -P bake.py -- uv "$3/baked.blend" 2>&1 | q
for a in room desk side print wall; do "$1" -b "$3/baked.blend" -P bake.py -- bake $a $4 $5 "$3/bake" 2>&1 | q; done
"$1" -b "$3/baked.blend" -P bake.py -- export "$3/bake" 2>&1 | q
