#!/usr/bin/env bash
# Run all k6 scenarios against both architectures and save JSON results
# Usage: bash k6/run-all.sh [microservices|monolith|both]

set -e

TARGET=${1:-both}
RESULTS_DIR="./observability/results"
mkdir -p "$RESULTS_DIR"

TIMESTAMP=$(date +%Y%m%d_%H%M%S)

run_scenario() {
  local arch=$1
  local scenario=$2
  local port=$3

  echo ""
  echo "=== Running $scenario against $arch (port $port) ==="
  k6 run \
    -e BASE_URL="http://localhost:${port}" \
    --out json="${RESULTS_DIR}/${arch}_${scenario}_${TIMESTAMP}.json" \
    --summary-export="${RESULTS_DIR}/${arch}_${scenario}_${TIMESTAMP}_summary.json" \
    "k6/${scenario}.js"
}

run_arch() {
  local arch=$1
  local port=$2

  run_scenario "$arch" baseline  "$port"
  run_scenario "$arch" moderate  "$port"
  run_scenario "$arch" high      "$port"
  run_scenario "$arch" spike     "$port"
}

if [[ "$TARGET" == "microservices" || "$TARGET" == "both" ]]; then
  run_arch "microservices" 3003
fi

if [[ "$TARGET" == "monolith" || "$TARGET" == "both" ]]; then
  run_arch "monolith" 4000
fi

echo ""
echo "=== All k6 runs complete. Results in $RESULTS_DIR ==="
echo "Run: node observability/compare-metrics.js to generate comparison report"
