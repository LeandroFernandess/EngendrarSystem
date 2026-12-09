#!/bin/sh
# Lighthouse baseline: 5 valid runs per profile of the home page against the
# production-like local build (docs/PERFORMANCE_VALIDATION_REPORT.md, RNF-03).
# Usage: CHROME_PATH=... ./scripts/measure_lighthouse_home.sh [OUT_DIR] [URL]
set -eu

OUT_DIR="${1:-/tmp/lighthouse-home}"
URL="${2:-http://localhost:8000/}"
LIGHTHOUSE="${LIGHTHOUSE_BIN:-npx --yes lighthouse}"
mkdir -p "$OUT_DIR"

# One Lighthouse run of a profile, saved as JSON in OUT_DIR.
# Arguments: profile name (mobile/desktop), run number, extra CLI flags.
run_profile() {
  profile="$1"; i="$2"; extra="$3"
  echo "=== $profile run $i ==="
  $LIGHTHOUSE "$URL" \
    --output=json \
    --output-path="$OUT_DIR/$profile-$i.json" \
    --only-categories=performance,seo,accessibility,best-practices \
    $extra \
    --chrome-flags="--headless=new --no-first-run --no-default-browser-check" \
    --quiet
}

for i in 1 2 3 4 5; do
  run_profile mobile "$i" ""
done

for i in 1 2 3 4 5; do
  run_profile desktop "$i" "--preset=desktop"
done

echo "DONE: results in $OUT_DIR"
