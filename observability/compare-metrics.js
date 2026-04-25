#!/usr/bin/env node
/**
 * Metrics Comparison Reporter
 *
 * Reads k6 summary JSON exports from ./results/ and Prometheus data,
 * then produces a structured comparison report:
 *   - Throughput (req/s)
 *   - Latency (p50, p95, p99)
 *   - Error rate (%)
 *   - CPU usage (via Prometheus)
 *   - Memory usage (via Prometheus)
 *
 * Usage:
 *   node observability/compare-metrics.js [--prometheus http://localhost:9090]
 *
 * Output:
 *   observability/results/comparison_report_<timestamp>.json
 *   observability/results/comparison_report_<timestamp>.md
 */

const fs   = require('fs');
const path = require('path');
const http = require('http');

const RESULTS_DIR   = path.join(__dirname, 'results');
const PROMETHEUS_URL = process.argv.find((a) => a.startsWith('--prometheus='))?.split('=')[1]
  || process.env.PROMETHEUS_URL
  || 'http://localhost:9090';

const SCENARIOS = ['baseline', 'moderate', 'high', 'spike'];
const ARCHS     = ['microservices', 'monolith'];

// ── Prometheus query helper ──────────────────────────────────────────────────
function promQuery(query) {
  return new Promise((resolve) => {
    const url = `${PROMETHEUS_URL}/api/v1/query?query=${encodeURIComponent(query)}`;
    http.get(url, (res) => {
      let body = '';
      res.on('data', (d) => body += d);
      res.on('end', () => {
        try {
          const data = JSON.parse(body);
          resolve(data?.data?.result?.[0]?.value?.[1] || null);
        } catch { resolve(null); }
      });
    }).on('error', () => resolve(null));
  });
}

// ── Parse k6 summary JSON ────────────────────────────────────────────────────
function parseK6Summary(filepath) {
  if (!fs.existsSync(filepath)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(filepath, 'utf8'));
    const dur = raw?.metrics?.http_req_duration || {};
    const fail = raw?.metrics?.http_req_failed || {};
    const rps  = raw?.metrics?.http_reqs || {};

    return {
      throughput_rps:  parseFloat(rps?.values?.rate  || 0),
      latency_p50_ms:  parseFloat(dur?.values?.['p(50)'] || 0),
      latency_p95_ms:  parseFloat(dur?.values?.['p(95)'] || 0),
      latency_p99_ms:  parseFloat(dur?.values?.['p(99)'] || 0),
      latency_avg_ms:  parseFloat(dur?.values?.avg || 0),
      latency_max_ms:  parseFloat(dur?.values?.max || 0),
      error_rate_pct:  parseFloat(fail?.values?.rate  || 0) * 100,
      total_requests:  parseInt(rps?.values?.count  || 0),
    };
  } catch (err) {
    console.warn(`Failed to parse ${filepath}: ${err.message}`);
    return null;
  }
}

// ── Find latest result file for arch+scenario ────────────────────────────────
function findLatestSummary(arch, scenario) {
  if (!fs.existsSync(RESULTS_DIR)) return null;
  const files = fs.readdirSync(RESULTS_DIR)
    .filter((f) => f.startsWith(`${arch}_${scenario}_`) && f.endsWith('_summary.json'))
    .sort()
    .reverse();
  return files[0] ? path.join(RESULTS_DIR, files[0]) : null;
}

// ── Collect Prometheus metrics for an architecture ───────────────────────────
async function collectPrometheusMetrics(arch) {
  const prefix = arch === 'monolith' ? 'monolith' : null;

  if (!prefix) {
    // Microservices: sum across all services
    const [cpu, heap, rss] = await Promise.all([
      promQuery('sum(rate(process_cpu_seconds_total{job=~"auth-service|product-service|cart-service|order-service"}[5m]))'),
      promQuery('sum(nodejs_heap_size_used_bytes{job=~"auth-service|product-service|cart-service|order-service"})'),
      promQuery('sum(process_resident_memory_bytes{job=~"auth-service|product-service|cart-service|order-service"})'),
    ]);
    return {
      cpu_cores:    cpu   ? parseFloat(cpu).toFixed(4)              : 'N/A',
      heap_mb:      heap  ? (parseFloat(heap) / 1024 / 1024).toFixed(1) : 'N/A',
      rss_mb:       rss   ? (parseFloat(rss)  / 1024 / 1024).toFixed(1) : 'N/A',
    };
  } else {
    const [cpu, heap, rss] = await Promise.all([
      promQuery(`rate(process_cpu_seconds_total{job="${prefix}"}[5m])`),
      promQuery(`nodejs_heap_size_used_bytes{job="${prefix}"}`),
      promQuery(`process_resident_memory_bytes{job="${prefix}"}`),
    ]);
    return {
      cpu_cores: cpu   ? parseFloat(cpu).toFixed(4)              : 'N/A',
      heap_mb:   heap  ? (parseFloat(heap) / 1024 / 1024).toFixed(1) : 'N/A',
      rss_mb:    rss   ? (parseFloat(rss)  / 1024 / 1024).toFixed(1) : 'N/A',
    };
  }
}

// ── Build comparison table ───────────────────────────────────────────────────
async function buildReport() {
  const report = {
    generated_at: new Date().toISOString(),
    prometheus_url: PROMETHEUS_URL,
    scenarios: {},
  };

  for (const scenario of SCENARIOS) {
    report.scenarios[scenario] = {};
    for (const arch of ARCHS) {
      const summaryFile = findLatestSummary(arch, scenario);
      const k6 = parseK6Summary(summaryFile);
      const prom = await collectPrometheusMetrics(arch);

      report.scenarios[scenario][arch] = {
        source_file: summaryFile ? path.basename(summaryFile) : 'not found',
        throughput_rps:  k6?.throughput_rps  ?? 'N/A',
        latency_avg_ms:  k6?.latency_avg_ms  ?? 'N/A',
        latency_p50_ms:  k6?.latency_p50_ms  ?? 'N/A',
        latency_p95_ms:  k6?.latency_p95_ms  ?? 'N/A',
        latency_p99_ms:  k6?.latency_p99_ms  ?? 'N/A',
        latency_max_ms:  k6?.latency_max_ms  ?? 'N/A',
        error_rate_pct:  k6?.error_rate_pct  ?? 'N/A',
        total_requests:  k6?.total_requests  ?? 'N/A',
        cpu_cores:       prom.cpu_cores,
        heap_mb:         prom.heap_mb,
        rss_mb:          prom.rss_mb,
      };
    }
  }

  return report;
}

// ── Markdown renderer ────────────────────────────────────────────────────────
function renderMarkdown(report) {
  const lines = [
    `# Ecommerce Architecture Comparison Report`,
    ``,
    `Generated: ${report.generated_at}`,
    ``,
    `---`,
    ``,
    `## How to read this report`,
    ``,
    `| Metric | Better when... |`,
    `|--------|---------------|`,
    `| Throughput (req/s) | Higher |`,
    `| Latency p95/p99 | Lower |`,
    `| Error rate | Lower |`,
    `| CPU cores | Lower (efficiency) |`,
    `| Heap MB | Lower (efficiency) |`,
    ``,
    `---`,
    ``,
  ];

  for (const [scenario, archs] of Object.entries(report.scenarios)) {
    const ms = archs.microservices;
    const mo = archs.monolith;

    lines.push(`## Scenario: ${scenario.toUpperCase()}`);
    lines.push(``);
    lines.push(`| Metric | Microservices | Monolith | Winner |`);
    lines.push(`|--------|:-------------|:---------|:-------|`);

    const row = (label, msVal, moVal, lowerBetter = false) => {
      const mv = parseFloat(msVal);
      const ov = parseFloat(moVal);
      let winner = '—';
      if (!isNaN(mv) && !isNaN(ov)) {
        if (lowerBetter) winner = mv < ov ? '🏆 Microservices' : ov < mv ? '🏆 Monolith' : 'Tie';
        else             winner = mv > ov ? '🏆 Microservices' : ov > mv ? '🏆 Monolith' : 'Tie';
      }
      return `| ${label} | ${msVal} | ${moVal} | ${winner} |`;
    };

    lines.push(row('Throughput (req/s)',   ms.throughput_rps,  mo.throughput_rps,  false));
    lines.push(row('Latency avg (ms)',     ms.latency_avg_ms,  mo.latency_avg_ms,  true));
    lines.push(row('Latency p50 (ms)',     ms.latency_p50_ms,  mo.latency_p50_ms,  true));
    lines.push(row('Latency p95 (ms)',     ms.latency_p95_ms,  mo.latency_p95_ms,  true));
    lines.push(row('Latency p99 (ms)',     ms.latency_p99_ms,  mo.latency_p99_ms,  true));
    lines.push(row('Error rate (%)',       ms.error_rate_pct,  mo.error_rate_pct,  true));
    lines.push(row('Total requests',       ms.total_requests,  mo.total_requests,  false));
    lines.push(row('CPU (cores)',          ms.cpu_cores,       mo.cpu_cores,       true));
    lines.push(row('Heap memory (MB)',     ms.heap_mb,         mo.heap_mb,         true));
    lines.push(row('RSS memory (MB)',      ms.rss_mb,          mo.rss_mb,          true));
    lines.push(``);
    lines.push(`**Data sources:** ${ms.source_file} | ${mo.source_file}`);
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
  }

  lines.push(`## Summary`);
  lines.push(``);
  lines.push(`### Microservices trade-offs`);
  lines.push(`- **Advantages:** Fault isolation (killing one service does not affect others), independent scaling, circuit breaker protection`);
  lines.push(`- **Disadvantages:** Network hop overhead adds latency, more complex deployment, higher total memory footprint`);
  lines.push(``);
  lines.push(`### Monolith trade-offs`);
  lines.push(`- **Advantages:** Lower latency (in-process calls), simpler deployment, lower memory per request`);
  lines.push(`- **Disadvantages:** Single point of failure, all-or-nothing scaling, synchronous checkout blocks under high stock contention`);
  lines.push(``);

  return lines.join('\n');
}

// ── Main ─────────────────────────────────────────────────────────────────────
(async () => {
  console.log('[compare] Building metrics comparison report...');
  console.log(`[compare] Prometheus: ${PROMETHEUS_URL}`);
  console.log(`[compare] Results dir: ${RESULTS_DIR}`);

  const report = await buildReport();

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const jsonPath  = path.join(RESULTS_DIR, `comparison_report_${timestamp}.json`);
  const mdPath    = path.join(RESULTS_DIR, `comparison_report_${timestamp}.md`);

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
  fs.writeFileSync(mdPath,   renderMarkdown(report));

  console.log(`\n[compare] ✓ JSON report: ${jsonPath}`);
  console.log(`[compare] ✓ Markdown report: ${mdPath}`);
  console.log(`\n[compare] Quick summary:`);

  for (const [scenario, archs] of Object.entries(report.scenarios)) {
    const ms = archs.microservices;
    const mo = archs.monolith;
    console.log(`\n  ${scenario.toUpperCase()}:`);
    console.log(`    Throughput — microservices: ${ms.throughput_rps} rps | monolith: ${mo.throughput_rps} rps`);
    console.log(`    p95 latency — microservices: ${ms.latency_p95_ms}ms | monolith: ${mo.latency_p95_ms}ms`);
    console.log(`    Error rate — microservices: ${ms.error_rate_pct}% | monolith: ${mo.error_rate_pct}%`);
    console.log(`    CPU — microservices: ${ms.cpu_cores} cores | monolith: ${mo.cpu_cores} cores`);
    console.log(`    Heap — microservices: ${ms.heap_mb}MB | monolith: ${mo.heap_mb}MB`);
  }
})();
