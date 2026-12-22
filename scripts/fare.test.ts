import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateFare } from '../src/lib/fare';

test('whole-distance gazette calculation and web rounding bounds in rupees', () => {
  for (const [service, km, gross, low, high] of [
    ['ordinary', 1, 100, 5, 5], ['ordinary', 5, 500, 5, 5], ['ordinary', 99, 9900, 99, 99],
    ['ordinary', 100, 10000, 100, 100], ['ordinary', 101, 10605, 106, 107],
    ['ordinary', 111, 11655, 117, 117], ['ordinary', 2000, 210000, 2100, 2100],
    ['hvac', 80, 12000, 120, 120], ['hvac', 9, 1350, 13, 14],
    ['luxury', 7, 1225, 12, 13], ['super', 7, 1750, 17, 18],
  ] as const) {
    const result = estimateFare(String(km), service);
    assert.deepEqual([result?.gross, result?.low, result?.high], [gross, low, high]);
  }
  for (const s of ['', ' ', '0', '-1', '0.5', '100.5', '2e2', '1,200', '2001', '999999999999999999']) {
    assert.equal(estimateFare(s, 'ordinary'), undefined);
  }
  for (const s of ['city', 'volvo', 'interstate', 'toString']) assert.equal(estimateFare('20', s), undefined);
});
