import { test } from 'node:test'
import assert from 'node:assert/strict'
import { upper, lower, fisher, binomCdf, runsFor, pct } from '../stats.mjs'

const near = (got, want, tol) => assert.ok(Math.abs(got - want) <= tol, `got ${got}, want ${want}`)

test('0 of 59 failures: the upper bound is 4.95%, and 58 runs do not reach 5%', () => {
  near(upper(0, 59), 0.0495, 0.00005)
  near(upper(0, 59), 1 - 0.05 ** (1 / 59), 1e-12) // the closed form at zero
  assert.ok(upper(0, 59) < 0.05)
  assert.ok(upper(0, 58) > 0.05)
  assert.equal(runsFor(0.05), 59)
})
test('one failure in 59 no longer holds 5%', () => assert.ok(upper(1, 59) > 0.05))
test('14 of 14 gives a lower bound of 80.7%, 13 of 14 gives 70.3%', () => {
  near(lower(14, 14), 0.807, 0.0005)
  near(lower(13, 14), 0.703, 0.0005)
})
test('28 of 30 is above 80%, 27 of 30 is not', () => {
  assert.ok(lower(28, 30) > 0.8, String(lower(28, 30)))
  assert.ok(lower(27, 30) < 0.8, String(lower(27, 30)))
})
test('fisher 14/14 against 10/14 is p = 0.098', () => {
  near(fisher(14, 14, 10, 14), 0.098, 0.0005)
  near(fisher(10, 14, 14, 14), fisher(14, 14, 10, 14), 1e-12)
})
test('fisher against tables with a known answer', () => {
  near(fisher(3, 4, 1, 4), 34 / 70, 1e-9) // the lady tasting tea
  near(fisher(1, 10, 11, 14), 0.002759, 0.000001) // [[1, 9], [11, 3]], the usual textbook example
  near(fisher(5, 10, 5, 10), 1, 1e-9)
  near(fisher(0, 5, 5, 5), 2 / 252, 1e-9)
})
test('the bounds are the exact tail: at the bound the tail is 5%', () => {
  for (const [k, n] of [[0, 59], [1, 14], [2, 30], [7, 60]]) near(binomCdf(k, n, upper(k, n)), 0.05, 1e-9)
})
test('the bounds cover: over every outcome, a 95% bound misses at most 5% of the time', () => {
  for (const n of [14, 30, 59]) for (const p of [0.03, 0.2, 0.5, 0.9]) {
    let missUp = 0, missLow = 0
    for (let k = 0; k <= n; k++) {
      const chance = binomCdf(k, n, p) - binomCdf(k - 1, n, p)
      if (upper(k, n) < p) missUp += chance
      if (lower(k, n) > p) missLow += chance
    }
    assert.ok(missUp <= 0.05 + 1e-9 && missLow <= 0.05 + 1e-9, `n ${n} p ${p}: ${missUp} ${missLow}`)
  }
})
test('the edges', () => {
  assert.equal(upper(5, 5), 1); assert.equal(lower(0, 5), 0)
  for (const bad of [[1, 0], [-1, 5], [6, 5], [1.5, 5], [NaN, 5]]) assert.throws(() => upper(...bad))
})
test('the bounds read the way they are quoted', () => {
  assert.equal(pct(upper(0, 59)), '4.95%'); assert.equal(pct(lower(14, 14)), '80.7%'); assert.equal(pct(lower(13, 14)), '70.3%')
})
