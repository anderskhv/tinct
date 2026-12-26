#!/bin/sh
# The page-turn prototypes' own build (src/lab/newReader/core/turnLab.ts), local only: dist, copied to the folder named.
set -e
cd "$(dirname "$0")/.."
env VITE_TURN_LAB=1 VITE_SHARED_READER_DEFAULT=1 VITE_SUPABASE_URL=https://yazjyiqsxjystvpkyouk.supabase.co VITE_SUPABASE_ANON_KEY=fixture-anon-key VITE_AUDIO_BASE_URL=https://tinct.app npm run build
[ -z "$1" ] || rsync -a --delete dist/ "$1/"
