#!/usr/bin/env node
// stands in for the claude cli in the runner's tests: no model, no network, no cost. it plays the script in
// script.json beside it: the shell commands of a turn really run, in the runner's real sandbox, and the transcript
// and the result events come out in the shape the runner reads. script: { "<part of the prompt>": [turn, ...] },
// a turn is { run: [commands], say: "the answer", error: true, tools: [{ name, input }] }. deaf: n makes the shell of the
// first n sessions of that prompt one whose git nobody hears, dies: n has them killed after their commands. loads: tools the session says it has beside Bash. models: { name: tokens written }, listed in another order each time
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const argv = process.argv.slice(2), arg = n => argv[argv.indexOf(n) + 1]
const script = JSON.parse(fs.readFileSync(path.join(path.dirname(fs.realpathSync(fileURLToPath(import.meta.url))), 'script.json'), 'utf8'))
const resumed = argv.includes('--resume'), session = resumed ? arg('--resume') : arg('--session-id'), prompt = arg('-p')
const cwd = fs.realpathSync(process.cwd()), dir = path.join(os.homedir(), '.claude', 'projects', cwd.replace(/[^A-Za-z0-9]/g, '-'))
fs.mkdirSync(dir, { recursive: true })
const file = path.join(dir, `${session}.jsonl`), mem = path.join(dir, 'key')
const key = resumed ? fs.readFileSync(mem, 'utf8') : Object.keys(script).find(k => prompt.includes(k)) ?? ''
fs.writeFileSync(mem, key)
const turn = (script[key] || [])[resumed ? 1 : 0] || { say: 'done' }
const log = o => fs.appendFileSync(file, JSON.stringify({ timestamp: new Date().toISOString(), sessionId: session, ...o }) + '\n')
const emit = o => fs.writeSync(1, JSON.stringify(o) + '\n')

// kept in the throwaway home's npm folder: one of the few places outside its own folder a run may write
const count = path.join(os.homedir(), '.npm', `sessions-${key.replace(/\W/g, '')}`), before = fs.existsSync(count) ? fs.readFileSync(count, 'utf8').length : 0
fs.appendFileSync(count, '.')
if (before < (turn.deaf || 0)) for (const k of ['GIT_TRACE2_EVENT', 'GIT_CONFIG_GLOBAL']) delete process.env[k]
const models = Object.entries(turn.models || { fake: 1 })
if (before % 2) models.reverse()

emit({ type: 'system', subtype: 'init', claude_code_version: '0.0.0-fake', mcp_servers: [], tools: ['Bash', ...(turn.loads || [])] })
log({ type: 'user', message: { content: prompt } })
let n = 0
for (const t of turn.tools || []) log({ type: 'assistant', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: `${prompt.length}-x${n++}`, ...t }] } })
for (const command of turn.run || []) {
  const id = `${resumed ? 'b' : 'a'}${n++}`
  log({ type: 'assistant', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name: 'Bash', input: { command } }] } })
  const r = spawnSync('/bin/sh', ['-c', command], { encoding: 'utf8', timeout: 20000 })
  log({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: `${r.stdout}${r.stderr}` }] } })
}
if (before < (turn.dies || 0)) process.kill(process.pid, 'SIGKILL')
log({ type: 'assistant', message: { stop_reason: 'end_turn', content: [{ type: 'text', text: turn.say || '' }] } })
emit({ type: 'result', subtype: turn.error ? 'error_during_execution' : 'success', is_error: !!turn.error, ...(turn.error ? { api_error: 'rate_limit' } : {}), result: turn.say || '', total_cost_usd: 0, num_turns: 1, modelUsage: Object.fromEntries(models.map(([k, n]) => [k, { inputTokens: 1, outputTokens: n }])) })
