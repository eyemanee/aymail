import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';

function request(port, headers) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: '/api/accounts', method: 'OPTIONS', headers }, (res) => {
      res.resume();
      res.on('end', () => resolve(res));
    });
    req.on('error', reject);
    req.end();
  });
}

test('CORS preflight answers Private Network Access only for allowed origins', async () => {
  const app = createApp({
    token: 't'.repeat(40),
    store: {},
    allowedOrigins: ['https://eyemanee.github.io'],
    log: { info() {}, error() {} },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const { port } = server.address();
  try {
    const ok = await request(port, {
      Origin: 'https://eyemanee.github.io',
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Private-Network': 'true',
    });
    assert.equal(ok.statusCode, 204);
    assert.equal(ok.headers['access-control-allow-origin'], 'https://eyemanee.github.io');
    assert.equal(ok.headers['access-control-allow-private-network'], 'true');

    const denied = await request(port, {
      Origin: 'https://evil.example',
      'Access-Control-Request-Private-Network': 'true',
    });
    assert.equal(denied.headers['access-control-allow-origin'], undefined);
    assert.equal(denied.headers['access-control-allow-private-network'], undefined);
  } finally {
    server.close();
  }
});
