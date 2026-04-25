/**
 * Spike scenario: 0 → 3000 VUs over 5 minutes
 * Ramp up 2 min, hold 1 min, ramp down 2 min
 */
import { authenticate, getProducts, mixedTraffic, THRESHOLDS } from './scenarios.js';

export const options = {
  stages: [
    { duration: '2m', target: 3000 },
    { duration: '1m', target: 3000 },
    { duration: '2m', target: 0 },
  ],
  thresholds: {
    ...THRESHOLDS,
    http_req_duration: ['p(95)<3000'],  // relaxed threshold for spike
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export default function () {
  const token    = authenticate();
  if (!token) return;
  const products = getProducts(token);
  mixedTraffic(token, products);
}
