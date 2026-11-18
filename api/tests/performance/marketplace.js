import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    browse_and_search: {
      executor: 'constant-vus',
      vus: 10,
      duration: '1m',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<3000'],
  },
};

const baseUrl = __ENV.API_BASE_URL || 'http://localhost:5000/api/v1';

export default function () {
  const browse = http.get(`${baseUrl}/opportunities?limit=20`);
  check(browse, { 'browse returns 200': (response) => response.status === 200 });
  const search = http.get(`${baseUrl}/opportunities?q=tutoring&limit=20`);
  check(search, { 'search returns 200': (response) => response.status === 200 });
  sleep(1);
}
