/**
 * Baseline scenario: 50 VUs for 5 minutes
 * Traffic mix: 40% product reads, 20% auth, 25% cart, 15% orders
 */
import { authenticate, getProducts, mixedTraffic, THRESHOLDS } from './scenarios.js';

export const options = {
  vus:      50,
  duration: '5m',
  thresholds: THRESHOLDS,
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export default function () {
  const token    = authenticate();
  if (!token) return;
  const products = getProducts(token);
  mixedTraffic(token, products);
}
