// what a session used: dollars, tokens, and the output tokens of each model.
// a session that is gone on with (--resume) tells a running total: total_cost_usd and modelUsage of each result event hold
// everything since the session began, its subagents too, and so does the sum it writes as a last line of its transcript
// each time it ends. so the last word is the whole, and adding up the turns counts the first one twice, or three times. in
// 26 real sessions of two or three turns (cli 2.1.358) that last word was what their answers add up to, in each kind of
// token and in dollars. two fields of a result are its own turn's alone: `usage`, the main thread's, and `num_turns`.
// a session that never got to say it, one the clock stopped or one whose runner was killed, has that last line when it was
// asked to stop. one that was killed hard leaves only the usage of each answer: added up here, at list price, and marked as
// an estimate. that one is a floor: a subagent whose transcript was not kept is not in it
import fs from 'node:fs'
import path from 'node:path'

// dollars for a million tokens: input, output, cache read. a cache write is 1.25 times the input for 5 minutes, twice for
// an hour. the last three are for a prompt over 100,000 tokens, cache included. from the public price list
// (platform.claude.com/docs/en/about-claude/pricing), 2026-12-25. a model that is not here has tokens and no price
export const PRICES = [[/^claude-fable-5-2/, 8, 40, 0.2], [/^claude-fable-5-1/, 10, 50, 0.25], [/^claude-opus-5-[56]/, 4, 20, 0.2], [/^claude-fable-5(?!-\d(?!\d))/, 10, 50, 1],
  [/^claude-opus-5(?!-\d(?!\d))|^claude-opus-4-[5-8]/, 5, 25, 0.5], [/^claude-sonnet-5-[56]/, 2, 10, 0.1], [/^claude-sonnet-5(?!-\d(?!\d))/, 2, 10, 0.2], [/^claude-sonnet-4-[56]/, 3, 15, 0.3],
  [/^claude-haiku-5-5/, 0.1, 0.5, 0.01, 0.5, 2.5, 0.05], [/^claude-haiku-4-5/, 1, 5, 0.1]]
const price = (m, u) => {
  const p = PRICES.find(([re]) => re.test(m)); if (!p) return null
  const [i, o, r] = p.length > 4 && u.input + u.cache_read + u.cache_write > 1e5 ? p.slice(4) : p.slice(1)
  return (u.input * i + u.output * o + u.cache_read * r + (u.cache_write - u.hour) * i * 1.25 + u.hour * i * 2) / 1e6
}

export const events = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').flatMap(l => { try { return [JSON.parse(l)] } catch { return [] } }) : [])

const KINDS = [['input', 'inputTokens'], ['output', 'outputTokens'], ['cache_read', 'cacheReadInputTokens'], ['cache_write', 'cacheCreationInputTokens']]
// a total as the cli tells it. tokens null when it told none, never 0
function told(cost, usage) {
  const by = Object.entries(usage || {})
  return { tokens: by.length ? Object.fromEntries(KINDS.map(([k, n]) => [k, by.reduce((x, [, u]) => x + (u[n] || 0), 0)])) : null, models: Object.fromEntries(by.map(([m, u]) => [m, u.outputTokens || 0])), cost_usd: Number.isFinite(cost) ? cost : null, cost_estimated: false }
}
// the sum a transcript ends with, when no answer came after it
function ownSum(main) {
  const at = main.findLastIndex(o => o.type === 'cost-state'), own = main[at]
  return own && !own.hasUnknownModelCost && !main.slice(at).some(o => o.type === 'assistant') ? told(own.totalCostUSD, own.modelUsage) : null
}
// main: the lines of a transcript. more: its subagents' lines, and the events of the stream. an answer comes once for each
// of its blocks, and in the stream before it is whole: by its id, the biggest numbers seen
function added(main, more = []) {
  const by = new Map()
  for (const o of [...main, ...more]) {
    const u = o.type === 'assistant' && o.message?.usage; if (!u || !o.message.id) continue
    const had = by.get(o.message.id) || { model: o.message.model, input: 0, output: 0, cache_read: 0, cache_write: 0, hour: 0 }
    const now = { input: u.input_tokens, output: u.output_tokens, cache_read: u.cache_read_input_tokens, cache_write: u.cache_creation_input_tokens, hour: u.cache_creation?.ephemeral_1h_input_tokens }
    for (const k of Object.keys(now)) had[k] = Math.max(had[k], now[k] || 0)
    by.set(o.message.id, had)
  }
  const list = [...by.values()].filter(u => u.input + u.output + u.cache_read + u.cache_write)
  if (!list.length) return null
  const priced = list.map(u => [u.model || 'a model with no name', price(u.model || '', u)]), costs = priced.map(x => x[1]).filter(x => x !== null), unpriced = [...new Set(priced.filter(x => x[1] === null).map(x => x[0]))], sum = k => list.reduce((n, u) => n + u[k], 0), models = {}
  for (const u of list) { const m = u.model || 'a model with no name'; models[m] = (models[m] || 0) + u.output }
  return { tokens: { input: sum('input'), output: sum('output'), cache_read: sum('cache_read'), cache_write: sum('cache_write') }, models, cost_usd: costs.length ? costs.reduce((a, b) => a + b, 0) : null, cost_estimated: true, ...(unpriced.length ? { cost_unpriced: unpriced } : {}) }
}
export const spent = (main, more = []) => ownSum(main) ?? added(main, more)

// a told total can be over what the answers add up to: one of them was not kept, or the cli made a call it shows nobody. up to 4%
// in 498 real runs. over this many times is something else, a cli that tells the total of more than this session maybe, so it is
// said: kept as it was told, with how many times over it is. dollars and tokens are both held, the larger one is the word
export const OVER = 1.25
const size = x => (x?.tokens ? KINDS.reduce((n, [k]) => n + (x.tokens[k] || 0), 0) : 0)
export function overSeen(told, seen) {
  if (!told || !seen) return null
  const by = [told.cost_usd > 0 && seen.cost_usd > 0 && !seen.cost_unpriced ? told.cost_usd / seen.cost_usd : 0, size(seen) ? size(told) / size(seen) : 0]
  return Math.max(...by) > OVER ? Number(Math.max(...by).toFixed(2)) : null
}

// the whole of a session. results: every result event it gave, over all its turns. cut: its last turn never ended, so no result
// holds it. a running total only goes up, so the biggest one told is the last. and it is never under what the answers add up
// to: when it is by more than 1%, the session began to count again on the way (one that was killed hard lost its count), and the
// answers are the better witness. null when nobody said anything
export function sessionCost(results, main = [], more = [], { cut = false } = {}) {
  const big = l => l.reduce((a, b) => (!a || size(b) > size(a) || (size(b) === size(a) && (b.cost_usd ?? -1) > (a.cost_usd ?? -1)) ? b : a), null)
  const own = ownSum(main), said = results.filter(Boolean).map(r => told(r.total_cost_usd, r.modelUsage)), seen = added(main, more), best = big([...(cut ? [] : said), ...(own ? [own] : [])])
  if (best && (!seen || size(best) >= size(seen) * 0.99)) { const over = overSeen(best, seen); return over ? { ...best, cost_over_seen: over } : best }
  const last = big(said)
  // no price for any of its models: what it said before is all there is in dollars, and too low
  return seen ? { ...seen, cost_usd: seen.cost_usd ?? last?.cost_usd ?? null } : last
}

// the model that wrote the most. the order the cli lists them in is not the same each time
export const most = models => Object.keys(models || {}).sort((a, b) => models[b] - models[a] || a.localeCompare(b))[0] || null

const subagentLines = dir => { const subs = path.join(dir, 'subagents'); return fs.existsSync(subs) ? fs.readdirSync(subs).filter(f => f.endsWith('.jsonl')).flatMap(f => events(path.join(subs, f))) : [] }
// what the answers kept in a run folder add up to, null when it kept none
export const seenIn = dir => added(events(path.join(dir, 'transcript.jsonl')), [...subagentLines(dir), ...events(path.join(dir, 'stream.jsonl'))])
// the same from a run folder: the transcript, its subagents and the raw stream
export function spentIn(dir) {
  return spent(events(path.join(dir, 'transcript.jsonl')), [...subagentLines(dir), ...events(path.join(dir, 'stream.jsonl'))])
}
export function sessionCostIn(dir, o) {
  const stream = events(path.join(dir, 'stream.jsonl'))
  return sessionCost(stream.filter(x => x.type === 'result'), events(path.join(dir, 'transcript.jsonl')), [...subagentLines(dir), ...stream], o)
}
