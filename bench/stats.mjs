// the numbers a small sample supports. exact binomial bounds (clopper-pearson, one sided) and fisher's exact
// test (two sided). no approximation, no dependency. a bound is about the runs it was counted over: the same
// text, the same model, the same prompts. it says nothing about other prompts.

// log factorials, summed once and kept
const LF = [0]
const lf = n => { for (let i = LF.length; i <= n; i++) LF.push(LF[i - 1] + Math.log(i)); return LF[n] }
const lchoose = (n, k) => lf(n) - lf(k) - lf(n - k)

function whole(k, n) {
  if (!Number.isInteger(k) || !Number.isInteger(n) || n < 1 || k < 0 || k > n) throw new Error(`k of n needs whole numbers with 0 <= k <= n and n >= 1, got ${k} of ${n}`)
}

// P(X <= k) for X ~ binomial(n, p)
export function binomCdf(k, n, p) {
  if (k < 0) return 0
  if (k >= n) return 1
  if (p <= 0) return 1
  if (p >= 1) return 0
  let s = 0
  for (let i = 0; i <= k; i++) s += Math.exp(lchoose(n, i) + i * Math.log(p) + (n - i) * Math.log1p(-p))
  return Math.min(1, s)
}

// f falls from above target to below it as p goes 0 to 1
function solve(f, target) {
  let lo = 0, hi = 1
  for (let i = 0; i < 200 && hi - lo > 1e-15; i++) { const m = (lo + hi) / 2; if (f(m) > target) lo = m; else hi = m }
  return (lo + hi) / 2
}

// the highest rate that would still show k or fewer in n with chance 1 - conf. 0 of 59 gives 4.95%
export function upper(k, n, conf = 0.95) {
  whole(k, n)
  return k === n ? 1 : solve(p => binomCdf(k, n, p), 1 - conf)
}

// the lowest rate that would still show k or more in n with chance 1 - conf. 14 of 14 gives 80.7%
export function lower(k, n, conf = 0.95) {
  whole(k, n)
  return k === 0 ? 0 : 1 - upper(n - k, n, conf)
}

// fisher's exact test, two sided: a of n1 against b of n2. sums every table with the same totals that is no
// more likely than the one seen. the 1e-7 keeps an equally likely table in despite rounding
export function fisher(a, n1, b, n2) {
  whole(a, n1); whole(b, n2)
  const k = a + b, N = n1 + n2
  const logp = x => lchoose(n1, x) + lchoose(n2, k - x) - lchoose(N, k)
  const seen = logp(a)
  let p = 0
  for (let x = Math.max(0, k - n2); x <= Math.min(k, n1); x++) if (logp(x) <= seen + 1e-7) p += Math.exp(logp(x))
  return Math.min(1, p)
}

// the runs without a single failure it takes for the upper bound to reach a rate: 5% takes 59
export function runsFor(rate, conf = 0.95) {
  if (!(rate > 0 && rate < 1)) throw new Error('rate is between 0 and 1')
  return Math.ceil(Math.log(1 - conf) / Math.log(1 - rate) - 1e-9)
}

// 4.95%, 80.7%: two decimals under 10%, one above
export const pct = p => `${(p * 100).toFixed(p < 0.1 ? 2 : 1)}%`
