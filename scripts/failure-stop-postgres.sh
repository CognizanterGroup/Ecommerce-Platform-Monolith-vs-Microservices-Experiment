#!/usr/bin/env bash
# Failure injection: Stop PostgreSQL for 30 seconds and observe recovery
# Usage: bash scripts/failure-stop-postgres.sh

set -e

RESULTS_DIR="./observability/results/failures"
mkdir -p "$RESULTS_DIR"
OUTAGE_SECONDS=${1:-30}

echo "[$(date -u +%T)] === Failure Injection: Stop PostgreSQL for ${OUTAGE_SECONDS}s ==="

cat >> "${RESULTS_DIR}/failure_log.jsonl" <<EOF
{"timestamp":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","event":"stop_postgres","phase":"start","planned_duration_seconds":${OUTAGE_SECONDS}}
EOF

FAILURE_START=$(date +%s)
echo "[$(date -u +%T)] Stopping PostgreSQL..."
docker stop ecommerce_postgres

echo "[$(date -u +%T)] PostgreSQL stopped. Waiting ${OUTAGE_SECONDS}s..."
sleep "$OUTAGE_SECONDS"

echo "[$(date -u +%T)] Restarting PostgreSQL..."
docker start ecommerce_postgres

# Wait for PostgreSQL healthcheck
for i in $(seq 1 20); do
  if docker exec ecommerce_postgres pg_isready -U ecommerce >/dev/null 2>&1; then
    RECOVERED=$(date +%s)
    MTTR=$((RECOVERED - FAILURE_START - OUTAGE_SECONDS))
    echo "[$(date -u +%T)] PostgreSQL healthy. MTTR: ${MTTR}s after restart"
    break
  fi
  sleep 3
done

FAILURE_END=$(date +%s)
TOTAL=$((FAILURE_END - FAILURE_START))

cat >> "${RESULTS_DIR}/failure_log.jsonl" <<EOF
{"timestamp":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","event":"stop_postgres","phase":"end","total_seconds":${TOTAL}}
EOF

echo "[$(date -u +%T)] === Complete. Total impact window: ${TOTAL}s ==="
