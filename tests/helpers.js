const request = require('supertest');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3003';

function api() {
  return request(BASE_URL);
}

async function registerAndLogin(email, password = 'TestPass123!') {
  await api().post('/auth/register').send({ email, password });
  const res = await api().post('/auth/login').send({ email, password });
  return res.body.token;
}

async function seedToken() {
  return registerAndLogin(`seed-${Date.now()}@test.com`);
}

module.exports = { api, registerAndLogin, seedToken };
