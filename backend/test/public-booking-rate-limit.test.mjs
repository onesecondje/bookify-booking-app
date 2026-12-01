import assert from 'node:assert/strict';
import test from 'node:test';
import { createPublicBookingRateLimit } from '../src/bookings/public-booking-rate-limit.ts';

test('limits one phone for the same business and expires attempts individually', () => {
  let time = 0;
  const consume = createPublicBookingRateLimit(() => time);
  assert.equal(consume('STUDIO', '+12025550123'), null);
  time = 1000;
  for (let attempt = 0; attempt < 3; attempt++) {
    assert.equal(consume('studio', '12025550123'), null);
  }
  assert.equal(consume('studio', '+12025550123'), 899);
  assert.equal(consume('other', '+12025550123'), null);
  time = 900_000;
  assert.equal(consume('studio', '+12025550123'), null);
  assert.equal(consume('studio', '+12025550123'), 1);
});

test('limits rotating numbers and business IDs with a shared cap', () => {
  let time = 0;
  const consume = createPublicBookingRateLimit(() => time);
  for (let attempt = 0; attempt < 40; attempt++) {
    assert.equal(
      consume(`studio-${attempt}`, `+120255501${String(attempt).padStart(2, '0')}`),
      null,
    );
  }
  assert.equal(consume('another', '+12025550199'), 900);
  time = 900_000;
  assert.equal(consume('another', '+12025550199'), null);
});
