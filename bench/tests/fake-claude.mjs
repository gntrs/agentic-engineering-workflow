#!/usr/bin/env node
// stands in for the claude cli in the runner's tests: no model, no network, no cost. it plays the script in
// script.json beside it: the shell commands of a turn really run, in the runner's real sandbox, and the transcript
// and the result events come out in the shape the runner reads. script: { "<part of the prompt>": [turn, ...] },
// a turn is { run: [commands], say: "the answer", error: true, tools: [{ name, input }] }. deaf: n makes the shell of the
// first n sessions of that prompt one whose git nobody hears, dies: n has them killed after their commands. loads: tools the session says it has beside Bash. models: { name: tokens written }, listed in another order each time
// bg: [{ command, type, tool, seconds, say, slow }] is what the turn leaves in the background, told in the events the docs of the
// cli give for it (code.claude.com/docs/en/headless.md, background tasks at exit): the session stays open after its answer until each has
// ended, and answers once more, with say, for each one that does. type: local_bash (the default) really runs, local_agent
// works for so many seconds and runs its command last. slow: seconds until that answer. wakeup: seconds, a timer the turn set. limits: a rate limit event. fails: the text of an api error, in the
// first failing: n sessions of that prompt, in all when left out. used: { model, input, output, read, write }, what its first
// message says it used, told before its commands run. hook: { exit_code, outcome, stderr }, what came of a start hook, told
// before anything else. anon: its background tasks name no call that started them. mute: seconds it stays open after its answer and says nothing.
// held: the way the real cli tells of a subagent in the background (2.1.358): no result event until every one has ended, then
// all of them at once. with a shell in the background the result comes at once and the process stays, which is what it does
// without. stubborn: says one more answer when it is told to stop, and takes a second to go
// hangs: seconds in which nothing comes, before anything is done
// agents: [{ what, said }], subagents that began and ended in the turn, each with a transcript of its own. a turn the
// script does not have says done
// what it cost is told the way the real cli tells it (2.1.358): total_cost_usd and modelUsage of a result are the whole session's
// up to then, every turn before a --resume in them, while num_turns is of that answer alone. the sum is also the last line
// of the transcript when a session ends by itself (cost-state), and that line is where a --resume takes it up again: one that was
// killed hard left none and begins at 0. a turn costs what used makes at the prices of opus 5.6, plus costs: dollars. steps: its
// num_turns, 1 when left out
// login: how many sessions a login lasts for, after that they fail like a real one until it is renewed.
// the one call race.sh makes to renew it is no session: it is written down in $HOME/.npm/renewed, and script.renew says
// what comes of it, "fails" or "hangs"
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const argv = process.argv.slice(2), arg = n => argv[argv.indexOf(n) + 1]
const script = JSON.parse(fs.readFileSync(path.join(path.dirname(fs.realpathSync(fileURLToPath(import.meta.url))), 'script.json'), 'utf8'))
const renewed = path.join(os.homedir(), '.npm', 'renewed')
if (argv.includes('--no-session-persistence')) {
  fs.appendFileSync(renewed, JSON.stringify({ argv, cwd: fs.realpathSync(process.cwd()), env: Object.keys(process.env).sort(), pid: process.pid }) + '\n')
  if (script.renew === 'hangs') await new Promise(r => setTimeout(r, 30000))
  console.log(script.renew === 'fails' ? 'Not logged in' : 'ok'); process.exit(script.renew === 'fails' ? 1 : 0)
}
const resumed = argv.includes('--resume'), session = resumed ? arg('--resume') : arg('--session-id'), prompt = arg('-p')
const cwd = fs.realpathSync(process.cwd()), dir = path.join(os.homedir(), '.claude', 'projects', cwd.replace(/[^A-Za-z0-9]/g, '-'))
fs.mkdirSync(dir, { recursive: true })
const file = path.join(dir, `${session}.jsonl`), mem = path.join(dir, 'key')
const key = resumed ? fs.readFileSync(mem, 'utf8') : Object.keys(script).find(k => prompt.includes(k)) ?? ''
fs.writeFileSync(mem, key)
const nth = resumed ? Number(fs.readFileSync(`${mem}-turn`, 'utf8')) + 1 : 0; fs.writeFileSync(`${mem}-turn`, String(nth))
const turn = (script[key] || [])[nth] || { say: 'done' }, effort = argv.includes('--effort') ? arg('--effort') : 'medium'
const log = o => fs.appendFileSync(file, JSON.stringify({ timestamp: new Date().toISOString(), sessionId: session, ...(o.type === 'assistant' ? { effort } : {}), ...o }) + '\n')
// the running total: taken up where the transcript left it, and told anew at the moment a result goes out
const was = resumed ? fs.readFileSync(file, 'utf8').split('\n').flatMap(l => { try { return [JSON.parse(l)] } catch { return [] } }).filter(o => o.type === 'cost-state').at(-1) : null
const total = { cost: was?.totalCostUSD ?? 0, by: was?.modelUsage ?? {} }
const spend = (cost, by) => { total.cost += cost; for (const [m, u] of Object.entries(by)) { const t = (total.by[m] ??= { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 }); for (const [k, n] of Object.entries(u)) t[k] += n } }
const state = () => fs.appendFileSync(file, JSON.stringify({ type: 'cost-state', sessionId: session, totalCostUSD: total.cost, modelUsage: total.by }) + '\n')
const write = o => fs.writeSync(1, JSON.stringify(o) + '\n'), alive = new Map(), late = [], tell = o => write({ ...o, total_cost_usd: total.cost, modelUsage: total.by })
const emit = o => { if (o.type !== 'result') return write(o); late.push(o); if (!turn.held || ![...alive.values()].some(t => t.task_type === 'local_agent')) late.splice(0).forEach(tell) }
if (turn.stubborn) process.on('SIGTERM', () => { write({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'stopped', total_cost_usd: 9, num_turns: 1, modelUsage: {} }); setTimeout(() => process.exit(143), 1000) })

// kept in the throwaway home's npm folder: one of the few places outside its own folder a run may write
const count = path.join(os.homedir(), '.npm', `sessions-${key.replace(/\W/g, '')}`), before = fs.existsSync(count) ? fs.readFileSync(count, 'utf8').length : 0
fs.appendFileSync(count, '.')
if (before < (turn.deaf || 0)) for (const k of ['GIT_TRACE2_EVENT', 'GIT_CONFIG_GLOBAL']) delete process.env[k]
const models = Object.entries(turn.models || { fake: 1 })
if (before % 2) models.reverse()

if (turn.hook) emit({ type: 'system', subtype: 'hook_response', hook_name: 'SessionStart:startup', hook_event: 'SessionStart', output: turn.hook.stderr || '', stdout: '', stderr: '', ...turn.hook })
emit({ type: 'system', subtype: 'init', claude_code_version: '0.0.0-fake', mcp_servers: [], tools: ['Bash', ...(turn.loads || [])] })
log({ type: 'user', message: { content: prompt } })
let n = 0
if (turn.hangs) await new Promise(r => setTimeout(r, turn.hangs * 1000))
if (turn.used) { const u = turn.used; spend((u.input * 4 + u.output * 20 + u.read * 0.2 + u.write * 8) / 1e6, { [u.model]: { inputTokens: u.input, outputTokens: u.output, cacheReadInputTokens: u.read, cacheCreationInputTokens: u.write } })
  const o = { type: 'assistant', message: { id: `msg-${process.pid}`, model: u.model, stop_reason: 'tool_use', content: [], usage: { input_tokens: u.input, output_tokens: u.output, cache_read_input_tokens: u.read, cache_creation_input_tokens: u.write, cache_creation: { ephemeral_1h_input_tokens: u.write } } } }; log(o); emit({ ...o, message: { ...o.message, usage: { ...o.message.usage, output_tokens: 1 } } }) }
for (const t of turn.tools || []) log({ type: 'assistant', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: `${prompt.length}-x${n++}`, ...t }] } })
for (const command of turn.run || []) {
  const id = `${String.fromCharCode(97 + nth)}${n++}`
  log({ type: 'assistant', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] } })
  const r = spawnSync('/bin/sh', ['-c', command], { encoding: 'utf8', timeout: 20000 })
  log({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: `${r.stdout}${r.stderr}` }] } })
}
for (const [i, g] of (turn.agents || []).entries()) {
  const id = `${nth}x${i}`, subs = path.join(dir, session, 'subagents'), at = () => new Date().toISOString()
  log({ type: 'assistant', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name: 'Agent', input: { description: g.what, prompt: g.what } }] } })
  fs.mkdirSync(subs, { recursive: true }); fs.writeFileSync(path.join(subs, `agent-${id}.jsonl`), [{ type: 'user', timestamp: at() }, { type: 'assistant', timestamp: at(), effort: 'xhigh', message: { content: [{ type: 'text', text: g.said }] } }].map(o => JSON.stringify(o) + '\n').join(''))
  log({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: g.said }] }, toolUseResult: { agentId: id } })
}
if (before < (turn.dies || 0)) process.kill(process.pid, 'SIGKILL')
const ended = []
const list = () => emit({ type: 'system', subtype: 'background_tasks_changed', tasks: [...alive.values()].map(({ task_id, task_type, description }) => ({ task_id, task_type, description })) })
for (const [i, b] of (turn.bg || []).entries()) {
  const id = `bg${i}`, name = b.tool || (b.type === 'local_agent' ? 'Agent' : 'Bash'), task = { task_id: `t${i}`, task_type: b.type || 'local_bash', description: b.command || 'a subagent', b }
  const use = { type: 'tool_use', id, name, input: { command: b.command, run_in_background: true } }
  log({ type: 'assistant', message: { stop_reason: 'tool_use', content: [use] } }); emit({ type: 'assistant', parent_tool_use_id: null, message: { content: [use] } })
  const over = () => { alive.delete(task.task_id); ended.push(task) }
  if (b.type === 'local_agent') { const t = setInterval(() => emit({ type: 'assistant', parent_tool_use_id: id, message: { content: [] } }), 300); setTimeout(() => { clearInterval(t); if (b.command) spawnSync('/bin/sh', ['-c', b.command]); over() }, b.seconds * 1000) }
  else spawn('/bin/sh', ['-c', b.command], { detached: true, stdio: 'ignore' }).on('exit', over)
  alive.set(task.task_id, task); emit({ type: 'system', subtype: 'task_started', ...(turn.anon ? {} : { tool_use_id: id }), is_backgrounded: true, task_id: task.task_id, task_type: task.task_type, description: task.description }); list()
}
if (turn.wakeup) { const use = { type: 'tool_use', id: 'wake', name: 'ScheduleWakeup', input: { delaySeconds: turn.wakeup } }; log({ type: 'assistant', message: { stop_reason: 'tool_use', content: [use] } }); emit({ type: 'assistant', parent_tool_use_id: null, message: { content: [use] } }) }
if (turn.login !== undefined) { const f = path.join(os.homedir(), '.npm', 'sessions-login'), calls = fs.existsSync(renewed) ? fs.readFileSync(renewed, 'utf8').split('\n').length - 1 : 0; fs.appendFileSync(f, `${calls}\n`); if (fs.readFileSync(f, 'utf8').split('\n').filter(x => x === String(calls)).length > turn.login) turn.fails = "OAuth access token could not be refreshed: can't save to the macOS Keychain" }
for (const l of [turn.limits || []].flat()) emit({ type: 'rate_limit_event', rate_limit_info: l })
if (turn.fails && before < (turn.failing ?? Infinity)) { spend(0.02, {}); log({ type: 'assistant', message: { stop_reason: 'stop_sequence', content: [{ type: 'text', text: turn.fails }] } }); emit({ type: 'result', subtype: 'success', is_error: true, api_error_status: 429, result: turn.fails, num_turns: 1 }); state(); process.exit(1) }
log({ type: 'assistant', message: { stop_reason: 'end_turn', content: [{ type: 'text', text: turn.say || '' }] } })
spend(turn.costs || 0, Object.fromEntries(models.map(([k, n]) => [k, { inputTokens: 1, outputTokens: n }])))
emit({ type: 'result', subtype: turn.error ? 'error_during_execution' : 'success', is_error: !!turn.error, ...(turn.error ? { api_error: 'rate_limit' } : {}), result: turn.say || '', num_turns: turn.steps ?? 1 })

const sleep = s => new Promise(r => setTimeout(r, s * 1000)), again = async (say, wait = 0.2) => {
  await sleep(wait)
  emit({ type: 'system', subtype: 'init', claude_code_version: '0.0.0-fake', mcp_servers: [], tools: ['Bash'] })
  log({ type: 'assistant', message: { stop_reason: 'end_turn', content: [{ type: 'text', text: say } ] } })
  spend(0, { fake: { inputTokens: 1, outputTokens: 1 } }); emit({ type: 'result', subtype: 'success', is_error: false, result: say, num_turns: 1 })
}
if (turn.mute) await sleep(turn.mute)
if (turn.wakeup) { await sleep(turn.wakeup); await again('woke up') }
while (alive.size || ended.length) {
  await sleep(0.05)
  for (const x of ended.splice(0)) {
    log({ type: 'queue-operation', content: `<task-notification>${x.task_id}</task-notification>` })
    emit({ type: 'system', subtype: 'task_notification', task_id: x.task_id, status: 'completed' }); list()
    await again(x.b.say || 'it ended', x.b.slow)
  }
}
state()
