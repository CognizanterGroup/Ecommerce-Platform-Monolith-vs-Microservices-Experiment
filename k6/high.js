/**
 * High load scenario: 2000 VUs for 10 minutes
 */
import { authenticate, getProducts, mixedTraffic, THRESHOLDS } from './scenarios.js';

export const options = {
  vus:      2000,
  duration: '10m',
  thresholds: THRESHOLDS,
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export default function () {
  const token    = authenticate();
  if (!token) return;
  const products = getProducts(token);
  mixedTraffic(token, products);
}
