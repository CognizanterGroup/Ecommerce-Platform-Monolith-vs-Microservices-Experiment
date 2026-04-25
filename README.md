# Ecommerce Platform — Monolith vs Microservices Experiment

A controlled benchmarking platform that runs two **functionally identical** e-commerce backends side by side under equal resource constraints, then measures which architecture performs better and where each breaks down.

---

## What this project is

| | Microservices | Monolith |
|---|---|---|
| **Entry point** | NGINX gateway → 4 services | Single Express app |
| **Port** | `3003` | `4000` |
| **Database** | PostgreSQL (shared schema) | PostgreSQL (same schema) |
| **Cache** | Redis (product cache + cart) | Redis (same) |
| **Messaging** | RabbitMQ (async order flow) | Direct function call |
| **CPU limit** | 2 vCPU total across all services | 2 vCPU |
| **RAM limit** | 4 GB total across all services | 4 GB |
| **Observability** | Prometheus + Grafana + Winston | Same |

Both systems expose the **same API contract** (`contracts/openapi.yaml`) and pass the **same 55 Jest tests**.

---

## Architecture

### Microservices

```
Client
  └── NGINX API Gateway (:3003)
        ├── /auth      → auth-service      (:3000)  0.5 CPU / 512 MB
        ├── /products  → product-service   (:3001)  0.5 CPU / 1 GB
        ├── /cart      → cart-service      (:3004)  0.5 CPU / 1 GB
        └── /orders    → order-service     (:3002)  0.5 CPU / 1 GB

Async order flow (RabbitMQ):
  cart-service  ──HTTP──►  order-service  ──[order.created]──►  order-service consumer
  order-service ──[inventory.update]──►  product-service  ──[order.completed]──►  order-service
```

### Monolith

```
Client
  └── Express App (:4000)
        ├── /auth     → auth module      ─┐
        ├── /products → product module    ├─ Direct function calls (no network)
        ├── /cart     → cart module      ─┤
        └── /orders   → order module    ─┘
```

Order checkout in the monolith runs as a **single PostgreSQL transaction** (create order + decrement stock + mark COMPLETED). No RabbitMQ involved.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js 20, Express 4 |
| Database | PostgreSQL 16 (raw SQL via `pg`) |
| Cache / Cart storage | Redis 7 (`ioredis`) |
| Message broker | RabbitMQ 3.12 (`amqplib`) |
| API Gateway | NGINX 1.25 (`auth_request` JWT delegation) |
| Circuit breaker | `opossum` (cart → order-service) |
| Metrics | `prom-client` → Prometheus → Grafana |
| Logging | `winston` (JSON structured) |
| Tests | Jest + Supertest (55 tests) |
| Load testing | k6 |
| Containers | Docker + Docker Compose |

---

## Project Structure

```
/
├── microservices/
│   ├── api-gateway/        NGINX config + Dockerfile
│   ├── auth-service/       JWT register/login/validate + PostgreSQL
│   ├── product-service/    CRUD + Redis cache + inventory consumer
│   ├── cart-service/       Redis cart + opossum circuit breaker
│   └── order-service/      State machine (CREATED→PROCESSING→COMPLETED→FAILED)
├── monolith/
│   └── src/modules/        auth / product / cart / order
├── shared/                 pg pool, ioredis, broker, auth middleware, metrics, logger
├── infrastructure/
│   ├── docker-compose.shared.yml        PostgreSQL, Redis, RabbitMQ, Prometheus, Grafana
│   ├── docker-compose.microservices.yml Microservices with resource limits
│   ├── docker-compose.monolith.yml      Monolith with resource limits
│   ├── init.sql                         PostgreSQL schema
│   ├── prometheus/prometheus.yml
│   └── grafana/provisioning/            Auto-provisioned dashboard
├── contracts/openapi.yaml  Single source of truth for both architectures
├── tests/                  55 Jest + Supertest tests (run against either arch)
├── seed/seed.js            Truncate → insert 3 users + 10 products + warm Redis
├── k6/                     4 load scenarios + mixed-traffic helper
├── scripts/                4 failure injection scripts
└── observability/
    └── compare-metrics.js  Generates comparison report (JSON + Markdown)
```

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (with Compose V2)
- [Node.js 20+](https://nodejs.org/) and npm
- [k6](https://k6.io/docs/getting-started/installation/) (for load tests)
- [psql CLI](https://www.postgresql.org/docs/current/app-psql.html) (for schema apply in CI)

---

## Quick Start

### 1. Copy environment file

```bash
cp .env.example .env
```

No changes needed for local Docker runs — defaults point to the Docker network hostnames.

### 2. Start shared infrastructure

```bash
docker compose -f infrastructure/docker-compose.shared.yml pull
```
```bash

docker compose -f infrastructure/docker-compose.shared.yml up -d

```

This starts PostgreSQL, Redis, RabbitMQ, Prometheus, and Grafana.

| Service | URL |
|---------|-----|
| RabbitMQ Management | http://localhost:15672 (guest / guest) |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3010 (admin / admin) |

Wait ~15 seconds for PostgreSQL to initialise the schema from `infrastructure/init.sql`.

### 3. Seed the database

```bash
cd seed && npm install && cd ..
node seed/seed.js
```

This inserts 3 test users, 10 products, and 2 completed orders, then warms the Redis cache.

**Test credentials (seeded):**

| Email | Password |
|-------|---------|
| `admin@ecommerce.test` | `Admin123!` |
| `user1@ecommerce.test` | `User1Pass!` |
| `user2@ecommerce.test` | `User2Pass!` |

---

## Running the Microservices

### With Docker (recommended)

```bash
docker network create ecommerce

docker compose \
  -f infrastructure/docker-compose.shared.yml \
  -f infrastructure/docker-compose.microservices.yml \
  up -d --build
```

The NGINX gateway is available at **http://localhost:3003**.

### Locally (without Docker)

Install dependencies in each service:

```bash
cd shared               && npm install && cd ..
cd microservices/auth-service    && npm install && cd ../..
cd microservices/product-service && npm install && cd ../..
cd microservices/cart-service    && npm install && cd ../..
cd microservices/order-service   && npm install && cd ../..
```

Start each service in a separate terminal (ensure PostgreSQL, Redis, and RabbitMQ are running):

```bash
# Terminal 1
cd microservices/auth-service && PORT=3000 node index.js

# Terminal 2
cd microservices/product-service && PORT=3001 node index.js

# Terminal 3
cd microservices/cart-service && PORT=3004 node index.js

# Terminal 4
cd microservices/order-service && PORT=3002 node index.js
```

Call the services directly (no NGINX needed locally):

```bash
# Register
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","password":"MyPass123!"}'

# Login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","password":"MyPass123!"}'

# List products (use token from login response)
curl http://localhost:3001/products \
  -H "Authorization: Bearer <token>"
```

---

## Running the Monolith

### With Docker

```bash
docker compose \
  -f infrastructure/docker-compose.shared.yml \
  -f infrastructure/docker-compose.monolith.yml \
  up -d --build
```

The monolith is available at **http://localhost:4000**.

### Locally

```bash
cd monolith && npm install
PORT=4000 node index.js
```

The API is identical to the microservices — same endpoints, same request/response shapes.

---

## API Reference

All endpoints are defined in [`contracts/openapi.yaml`](contracts/openapi.yaml). Quick reference:

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/register` | — | Register user |
| POST | `/auth/login` | — | Login, returns JWT |
| GET | `/auth/validate` | ✓ | Validate token |
| GET | `/products` | ✓ | List all products |
| POST | `/products` | ✓ | Create product |
| GET | `/products/:id` | ✓ | Get product (Redis cached) |
| PUT | `/products/:id` | ✓ | Update product + bust cache |
| DELETE | `/products/:id` | ✓ | Delete product + bust cache |
| GET | `/cart` | ✓ | View cart (Redis) |
| POST | `/cart/add` | ✓ | Add item to cart |
| POST | `/cart/remove` | ✓ | Remove item from cart |
| DELETE | `/cart` | ✓ | Clear cart |
| POST | `/cart/checkout` | ✓ | Checkout → creates order |
| POST | `/orders` | ✓ | Create order directly |
| GET | `/orders` | ✓ | List user's orders |
| GET | `/orders/:id` | ✓ | Get order by ID |

**Authorization header format:** `Authorization: Bearer <token>`

---

## Running Tests

Tests are architecture-agnostic — point `BASE_URL` at either system.

```bash
# Install test dependencies
npm install

# Run against microservices (default port 3003)
BASE_URL=http://localhost:3003 npm run test:microservices

# Run against monolith (port 4000)
BASE_URL=http://localhost:4000 npm run test:monolith
```

Both must pass all **55 tests** before results are considered valid for comparison.

Test breakdown:

| File | Tests | Coverage |
|------|-------|---------|
| `tests/auth.test.js` | 13 | Register, login, validate |
| `tests/products.test.js` | 13 | CRUD, cache, auth guards |
| `tests/cart.test.js` | 11 | Add, remove, merge, checkout |
| `tests/orders.test.js` | 10 | Create, get, list, status |
| `tests/integration/flow.test.js` | 8 | Full end-to-end journey |

---

## Load Testing

### Run all 4 scenarios against both architectures

```bash
bash k6/run-all.sh both
```

This saves JSON summaries to `observability/results/`.

### Run a single scenario

```bash
# Against microservices
k6 run -e BASE_URL=http://localhost:3003 k6/baseline.js

# Against monolith
k6 run -e BASE_URL=http://localhost:4000 k6/baseline.js
```

### Scenarios

| File | VUs | Duration | Purpose |
|------|-----|----------|---------|
| `baseline.js` | 50 | 5 min | Establish normal-operation baseline |
| `moderate.js` | 500 | 10 min | Sustained moderate traffic |
| `high.js` | 2000 | 10 min | High sustained load |
| `spike.js` | 0 → 3000 | 5 min | Sudden traffic spike |

**Traffic mix per scenario:** 40% product reads · 20% auth · 25% cart · 15% orders

---

## Generating the Comparison Report

After running k6 against both architectures:

```bash
node observability/compare-metrics.js
```

This reads the k6 summary JSONs and queries Prometheus live, then produces:

- `observability/results/comparison_report_<timestamp>.json`
- `observability/results/comparison_report_<timestamp>.md`

The report compares **per scenario**:

| Metric | Source |
|--------|--------|
| Throughput (req/s) | k6 `http_reqs.rate` |
| Latency avg / p50 / p95 / p99 | k6 `http_req_duration` |
| Error rate (%) | k6 `http_req_failed.rate` |
| CPU usage (cores) | Prometheus `process_cpu_seconds_total` |
| Heap memory (MB) | Prometheus `nodejs_heap_size_used_bytes` |
| RSS memory (MB) | Prometheus `process_resident_memory_bytes` |

Example output:

```
BASELINE:
  Throughput  — microservices: 312 rps | monolith: 487 rps
  p95 latency — microservices: 84ms    | monolith: 52ms
  Error rate  — microservices: 0.1%    | monolith: 0.0%
  CPU         — microservices: 0.82    | monolith: 0.61 cores
  Heap        — microservices: 312 MB  | monolith: 198 MB
```

---

## Failure Injection

Run while k6 is active to capture blast radius and recovery metrics in Grafana.

```bash
# Kill a single microservice container
bash scripts/failure-kill-service.sh ecommerce_product

# Stop PostgreSQL for 30 seconds
bash scripts/failure-stop-postgres.sh 30

# Stop Redis (tests graceful degradation)
bash scripts/failure-stop-redis.sh 30

# Kill product-service + cart-service simultaneously
bash scripts/failure-kill-multiple.sh
```

Each script writes timestamped events to `observability/results/failures/failure_log.jsonl` for MTTD / MTTR analysis.

**Expected behaviour:**
- Killing one microservice: other services remain up (fault isolation)
- Killing the monolith process: 100% outage (single point of failure)
- Redis down: cart 503, product reads degrade to DB (slower but alive)
- Postgres down: all writes fail, reads from Redis cache survive briefly

---

## Observability

### Grafana Dashboard

Open **http://localhost:3010** (admin / admin) → Dashboards → **Ecommerce Platform Comparison**

Pre-wired panels:
- Request rate (req/s) per service
- Latency percentiles p50 / p95 / p99
- Error rate 5xx and 4xx
- CPU usage per process
- Heap + RSS memory per process

### Prometheus

Open **http://localhost:9090** and query directly:

```promql
# Throughput
rate(product_http_requests_total[1m])

# p99 latency
histogram_quantile(0.99, rate(monolith_http_request_duration_seconds_bucket[5m]))

# Error rate
sum(rate(auth_http_requests_total{status_code=~"5.."}[1m])) / sum(rate(auth_http_requests_total[1m]))
```

---

## Stopping Everything

```bash
# Stop microservices (keep infra)
docker compose -f infrastructure/docker-compose.microservices.yml down

# Stop monolith (keep infra)
docker compose -f infrastructure/docker-compose.monolith.yml down

# Stop all infra
docker compose -f infrastructure/docker-compose.shared.yml down

# Nuclear option — remove volumes too
docker compose -f infrastructure/docker-compose.shared.yml down -v
```

---

## Architecture Trade-offs

| Concern | Microservices | Monolith |
|---------|--------------|---------|
| **Latency** | Higher (network hops between services) | Lower (in-process calls) |
| **Fault isolation** | One service dies, others keep running | Any crash = full outage |
| **Scaling** | Scale individual bottlenecks | Scale everything or nothing |
| **Deployment complexity** | High (5 containers + NGINX) | Low (1 container) |
| **Memory footprint** | Higher (4 Node.js processes) | Lower (1 process) |
| **Checkout under contention** | Async — order stays in PROCESSING briefly | Synchronous — immediate COMPLETED or 400 |
| **Cache coherence** | Product cache shared via Redis across services | Same |
| **Circuit breaking** | Yes (opossum on cart→order) | N/A |


# 1. Start infrastructure + microservices
npm run micro:up

# 2. Seed data
npm run seed

# 3. Run tests against microservices
npm run test:microservices

# 4. Run k6 load tests (saves results to observability/results/)
bash k6/run-all.sh microservices

# 5. Switch to monolith
npm run mono:up
npm run test:monolith
bash k6/run-all.sh monolith

# 6. Generate comparison report
npm run report
# → observability/results/comparison_report_<timestamp>.md
