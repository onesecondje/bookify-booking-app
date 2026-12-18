import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthLimiter } from '../src/auth/auth-limiter.ts';

test('authentication quotas are separate per email and router and release failed work', async () => {
  const customers = createAuthLimiter();
  const owners = createAuthLimiter();
  const email = 'quota@example.test';
  const response = {
    set(name, value) {
      assert.equal(name, 'Retry-After');
      assert.ok(Number(value) > 0);
      return this;
    },
    status(code) {
      assert.equal(code, 429);
      return this;
    },
    json() {},
  };
  let calls = 0;
  const attempt = async () => {
    calls += 1;
    throw new Error('test failure');
  };
  for (let i = 0; i < 12; i += 1) {
    await assert.rejects(customers(email, response, attempt), /test failure/);
  }
  await customers(email, response, attempt);
  await assert.rejects(customers('other@example.test', response, attempt), /test failure/);
  await assert.rejects(owners(email, response, attempt), /test failure/);
  assert.equal(calls, 14);
});
