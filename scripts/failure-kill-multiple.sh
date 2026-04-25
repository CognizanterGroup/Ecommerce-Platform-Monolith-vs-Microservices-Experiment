#!/usr/bin/env bash
# Failure injection: Kill multiple services simultaneously (blast radius test)
# Kills product-service + cart-service together
# Usage: bash scripts/failure-kill-multiple.sh

set -e

RESULTS_DIR="./observability/results/failures"
mkdir -p "$RESULTS_DIR"
SERVICES=("ecommerce_product" "ecommerce_cart")

echo "[$(date -u +%T)] === Failure Injection: Multi-service kill: ${SERVICES[*]} ==="

cat >> "${RESULTS_DIR}/failure_log.jsonl" <<EOF
{"timestamp":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","event":"kill_multiple","targets":["${SERVICES[0]}","${SERVICES[1]}"],"phase":"start"}
EOF

FAILURE_START=$(date +%s)
for svc in "${SERVICES[@]}"; do
  echo "[$(date -u +%T)] Stopping $svc..."
  docker stop "$svc" 2>/dev/null || true
done

echo "[$(date -u +%T)] Both services down. Observing for 30s..."
sleep 30

echo "[$(date -u +%T)] Restoring services..."
for svc in "${SERVICES[@]}"; do
  docker start "$svc" 2>/dev/null || true
done

FAILURE_END=$(date +%s)
TOTAL=$((FAILURE_END - FAILURE_START))

cat >> "${RESULTS_DIR}/failure_log.jsonl" <<EOF
{"timestamp":"$(date -u +%Y-%m-%dT%H:%M:%SZ)","event":"kill_multiple","targets":["${SERVICES[0]}","${SERVICES[1]}"],"phase":"end","downtime_seconds":${TOTAL}}
EOF

echo "[$(date -u +%T)] === Multi-service failure test complete (${TOTAL}s) ==="
echo "Expected blast radius: /products and /cart both 502/503, /auth and /orders unaffected"
