#!/usr/bin/env bash
# Fills web/models/ with the face and voice models and the two libraries that read them, so that face and voice
# match work in a build. Nothing it fetches is committed. Their licences are in THIRD_PARTY.md.
#   npm install && npm run models      (needs curl, sha256sum and Python 3 with pip)
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/web/models"
modules="$root/node_modules"
mkdir -p "$out/lib"
# The app takes the models to be there only once this file is, so it is written last.
rm -f -- "$out/manifest.json"
bash "$root/scripts/security-models/get-models.sh" "$out" "$modules"
cp "$modules/@mediapipe/tasks-vision/vision_bundle.mjs" "$out/lib/vision_bundle.js"
cp "$modules/@vladmandic/face-api/dist/face-api.esm.js" "$out/lib/face-api.esm.js"
cp "$modules/@vladmandic/face-api/LICENSE" "$out/lib/face-api.LICENSE"
cp "$root/THIRD_PARTY.md" "$out/NOTICES.md"
cp "$root/web/vendor/security-kit/LICENSE" "$out/APACHE-2.0.txt"
echo '{ "ready": true }' > "$out/manifest.json"
