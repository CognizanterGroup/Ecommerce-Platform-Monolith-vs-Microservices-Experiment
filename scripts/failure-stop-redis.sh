#!/usr/bin/env bash
# Failure injection: Stop Redis and observe graceful degradation
# Products should still serve from DB; cart will fail
# Usage: bash scripts/failure-stop-redis.sh

set -e

RESULTS_DIR="./observability/results/failures"
mkdir -p "$RESULTS_DIR"
OUTAGE_SECONDS=${1:-30}

echo "[$(date -u +%T)] === Failure Injection: Stop Redis for ${OUTAGE_SECONDS}s ==="

cat >> "${RESULTS_DIR}/failure_log.jsonl" <<EOF
{"timestamp":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","event":"stop_redis","phase":"start","planned_duration_seconds":${OUTAGE_SECONDS}}
EOF

FAILURE_START=$(date +%s)
docker stop ecommerce_redis
echo "[$(date -u +%T)] Redis stopped. Waiting ${OUTAGE_SECONDS}s..."
sleep "$OUTAGE_SECONDS"

docker start ecommerce_redis
for i in $(seq 1 10); do
  if docker exec ecommerce_redis redis-cli ping >/dev/null 2>&1; then
    echo "[$(date -u +%T)] Redis recovered."
    break
  fi
  sleep 2
done

FAILURE_END=$(date +%s)
TOTAL=$((FAILURE_END - FAILURE_START))

cat >> "${RESULTS_DIR}/failure_log.jsonl" <<EOF
{"timestamp":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","event":"stop_redis","phase":"end","total_seconds":${TOTAL}}
EOF

echo "[$(date -u +%T)] === Redis failure test complete (${TOTAL}s) ==="
echo "Expected: cart endpoints 503, product reads degrade to DB (slower but alive)"
