#!/usr/bin/env bash
# Failure injection: Kill a single microservice container and observe blast radius
# Usage: bash scripts/failure-kill-service.sh [service-name]
# Example: bash scripts/failure-kill-service.sh ecommerce_product

set -e

SERVICE=${1:-ecommerce_product}
RESULTS_DIR="./observability/results/failures"
mkdir -p "$RESULTS_DIR"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

echo "[$(date -u +%T)] === Failure Injection: Kill service '$SERVICE' ==="

# Log marker for Grafana annotation
cat >> "${RESULTS_DIR}/failure_log.jsonl" <<EOF
{"timestamp":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","event":"kill_service","target":"${SERVICE}","phase":"start"}
EOF

echo "[$(date -u +%T)] Stopping container: $SERVICE"
docker stop "$SERVICE" 2>/dev/null || echo "Container $SERVICE not running"

# Record MTTD start (time when failure is introduced)
FAILURE_START=$(date +%s)
echo "[$(date -u +%T)] Failure introduced at epoch: $FAILURE_START"

# Wait for Prometheus to detect the outage (30s polling)
echo "[$(date -u +%T)] Monitoring for recovery or cascade..."
sleep 30

echo "[$(date -u +%T)] Restarting container: $SERVICE"
docker start "$SERVICE" 2>/dev/null || echo "Container $SERVICE failed to start"
RECOVERY_START=$(date +%s)

# Wait up to 60s for service to pass health check
echo "[$(date -u +%T)] Waiting for health check..."
for i in $(seq 1 12); do
  PORT=$(docker inspect --format='{{range $p,$conf := .NetworkSettings.Ports}}{{$p}}{{end}}' "$SERVICE" 2>/dev/null | grep -o '[0-9]*' | head -1)
  if curl -sf "http://localhost:${PORT:-3001}/health" >/dev/null 2>&1; then
    RECOVERED=$(date +%s)
    MTTR=$((RECOVERED - RECOVERY_START))
    echo "[$(date -u +%T)] Service recovered in ${MTTR}s (MTTR)"
    break
  fi
  sleep 5
done

FAILURE_END=$(date +%s)
TOTAL_DOWNTIME=$((FAILURE_END - FAILURE_START))

cat >> "${RESULTS_DIR}/failure_log.jsonl" <<EOF
{"timestamp":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","event":"kill_service","target":"${SERVICE}","phase":"end","downtime_seconds":${TOTAL_DOWNTIME}}
EOF

echo "[$(date -u +%T)] === Complete. Total downtime: ${TOTAL_DOWNTIME}s ==="
echo "Check Grafana at http://localhost:3010 for error rate spike during this window."
