import assert from 'node:assert/strict';
import test from 'node:test';
import { callbackOrigin } from '../src/lib/auth/callback-origin.ts';
import { safeAuthContinuation } from '../src/lib/auth/continuation.ts';

test('production success and failure targets use only the canonical origin', () => {
  for (const request of ['http://localhost:3001/auth/callback', 'https://evil.example/auth/callback']) {
    const origin = callbackOrigin('https://photogenlab.ru', request, true);
    assert.equal(new URL('/auth/auth-code-error', origin).href,
      'https://photogenlab.ru/auth/auth-code-error');
    assert.equal(new URL('/consent', origin).origin, 'https://photogenlab.ru');
  }
});

test('production fails closed on missing or unsafe deployment configuration', () => {
  for (const config of [undefined, '', 'http://photogenlab.ru', 'https://localhost',
    'https://127.0.0.1', 'https://[::1]', 'https://user:pass@photogenlab.ru',
    'https://photogenlab.ru/path', 'https://photogenlab.ru?x=1']) {
    assert.throws(() => callbackOrigin(config, 'http://localhost:3001/', true));
  }
});

test('development retains localhost including the development port', () => {
  assert.equal(callbackOrigin(undefined, 'http://localhost:3001/auth/callback', false),
    'http://localhost:3001');
});

test('external and encoded next values cannot change the redirect destination', () => {
  for (const next of ['https://evil.example', '//evil.example', '/%2f%2fevil.example']) {
    assert.equal(safeAuthContinuation(next), '/dashboard');
  }
});
