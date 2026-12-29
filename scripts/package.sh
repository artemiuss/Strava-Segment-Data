#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=${1:-dist}
version=$(node -p 'require("./manifest.json").version')
if [[ "$version" != "$(node -p 'require("./package.json").version')" ]]; then
  echo 'Manifest and package versions must match.' >&2
  exit 1
fi

mkdir -p "$out"
name="strava-segment-data-$version.zip"
files=(manifest.json data.js content.js icons/{16,32,48,128}.png _locales/{en,ru}/messages.json)
# Write a fresh archive with the manifest at its root. Never update an old ZIP in place.
zip -X -q -MM - "${files[@]}" > "$out/$name"
(
  cd "$out"
  unzip -tq "$name"
  sha256sum "$name" > "$name.sha256"
  sha256sum -c "$name.sha256"
)
