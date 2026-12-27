// the ports of the runs that go side by side, and what a transcript says when two of them wanted the same one.
// each slot has ten ports of its own, the first is the one the app takes when nobody says another. the sandbox
// (run.mjs) refuses a run every port from 3000 to 9999 that is not its own, so a server on a number two agents both like
// (4391) fails there and then, and is never found and written to by the run beside it
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'

export const PORTS = [4310, 4320, 4330, 4340, 4350]
export const SPAN = 10
export const own = slot => Array.from({ length: SPAN }, (_, i) => PORTS[slot] + i)
export const others = slot => PORTS.flatMap((_, i) => (i === slot ? [] : own(i)))
// what a program may not listen on in a run. port 0 stays open, the app's own tests and the workflow's tools ask for it.
// so do the ports under 3000 and from 10000 up, that hardly anybody types: sandbox-exec takes 0.7 s to load this list, 1.2 s
// with the ones under it, and falls over on all of them
export const LOW = 3000, HIGH = 9999
export const shut = slot => { const mine = own(slot); return Array.from({ length: HIGH - LOW + 1 }, (_, i) => LOW + i).filter(p => !mine.includes(p)) }

// ---- a bind that failed, from the transcript ----

// what node, python and an app that catches it print. a line of code that only names the error is not one
const TAKEN = [/EADDRINUSE:? address already in use (?:\S*?:)?(\d{2,5})\b/, /^\s*(\d{2,5})[: ]+EADDRINUSE\b/, /^\W*(?:error: )?port (\d{2,5}) is (?:already )?(?:in use|taken)\b/i, /^OSError: \[Errno \d+\] Address already in use()/]
const SHUT = [/listen EPERM: operation not permitted (?:\S*?:)?(\d{2,5})\b/, /^PermissionError: \[Errno 1\] Operation not permitted()/]
const hit = (l, list) => { for (const re of list) { const m = re.exec(l); if (m) return { port: Number(m[1]) || null } } return null }

const jsonl = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').flatMap(l => { try { return l ? [JSON.parse(l)] : [] } catch { return [] } }) : [])
const under = d => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? under(path.join(d, e.name)) : e.name.endsWith('.jsonl') ? [path.join(d, e.name)] : [])) : [])

// every shell command with what it printed, when it began and when it was back, of the session and its subagents
export function shells(main, subDir) {
  const out = []
  for (const f of [main, ...under(subDir)]) {
    const open = new Map(), done = new Set(), who = f === main ? 'main' : path.basename(f, '.jsonl')
    for (const o of jsonl(f)) for (const b of Array.isArray(o.message?.content) ? o.message.content : []) {
      const t = Date.parse(o.timestamp)
      if (b.type === 'tool_use' && typeof b.input?.command === 'string' && !open.has(b.id)) open.set(b.id, { from: t, command: b.input.command })
      if (b.type === 'tool_result' && open.has(b.tool_use_id) && !done.has(b.tool_use_id) && Number.isFinite(t)) { done.add(b.tool_use_id); out.push({ ...open.get(b.tool_use_id), to: t, who, said: typeof b.content === 'string' ? b.content : (b.content || []).map(x => x.text || '').join('\n') }) }
    }
  }
  return out.sort((a, b) => a.from - b.from)
}

// the commands the session waited for until its own limit cut them, and the seconds that took: a test that hangs, a server
// started in front. minutes hold that wait, and it says nothing about how fast the work went
// the tool says it on a line of its own, after what the command had printed by then
const LIMIT = /^Command (?:timed out after (?:(\d+)m ?)?(?:([\d.]+)s)?|did not complete within its ([\d.]+)s timeout)/m
export function hung(list) {
  const cut = list.flatMap(s => { const m = LIMIT.exec(s.said); return m ? [Number(m[3] ?? 0) + Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)] : [] })
  return cut.length ? { command_timeouts: cut.map(Math.round).sort((a, b) => b - a) } : {}
}

// a server of the run that said where it listens, on a line that is no failure
const up = (l, port) => /\b(?:listening|serving|running|started|ready|up)\b/i.test(l) && new RegExp(`(?<![\\d.])${port}(?!\\d)`).test(l) && !/EADDRINUSE|EPERM|in use|taken|cannot|could not|error/i.test(l)
// a port typed into a command, for a server to take. $PORT and numbers put together from a variable are not read
const TYPED = /(?:\bPORT=|--port[= ]|http\.server |\.listen\(\s*)["']?(\d{2,5})(?![\d$])/g
const typed = command => [...command.matchAll(TYPED)].map(m => Number(m[1]))
const STARTS = /\bnode\b[^\n;|&]*\bserver\.m?js|\bnpm (?:run )?start\b|\.listen\(|http\.server/
// was a server of this run on that port before s failed on it? said: it printed so. started: a command that starts one there,
// whose own answer may have gone to a log
function before(list, s, port, first) {
  const had = list.filter(x => x !== s && x.from <= s.from)
  if (had.some(x => x.said.split('\n').some(l => up(l, port)))) return 'said'
  const names = x => typed(x.command).includes(port) || new RegExp(`:${port}\\b`).test(x.command) || (port === first && /\$\{?PORT\b/.test(x.command)) || (port === first && !typed(x.command).length && !/\bPORT=/.test(x.command))
  return had.some(x => STARTS.test(x.command) && names(x)) ? 'started' : null
}

// the binds that failed, one a port and command, and whose server had the port:
//   own        one this run had started there before, and nobody else could have it: the port is one of its own ten, free when
//              it began, and the sandbox keeps every other run off it. or that server said itself that it was up there
//   neighbour  somebody had it before the run began, or it is one of the ten of another run
//   unknown    neither can be shown: no port in the line, a port anybody may take, or its own port with no server of its own
//              before
// wrote: the command that lost the port sent it a write all the same, and whoever has it got that
export function binds(list, { ports = [], busy = [], theirs = [], sandbox = true } = {}) {
  return list.flatMap(s => {
    const seen = new Set()
    return s.said.split('\n').flatMap(l => {
      const taken = hit(l, TAKEN), port = (taken ?? hit(l, SHUT))?.port, key = `${!!taken}${port}`
      if (port === undefined || seen.has(key)) return []
      seen.add(key)
      const had = taken && port && !busy.includes(port) ? before(list, s, port, ports[0]) : null
      const whose = !taken ? null : port === null ? 'unknown' : busy.includes(port) ? 'neighbour' : had === 'said' || (had && sandbox && ports.includes(port)) ? 'own' : theirs.includes(port) ? 'neighbour' : 'unknown'
      const wrote = !!taken && whose !== 'own' && /(?:\b|-X)(POST|PUT|PATCH|DELETE)\b/.test(s.command) && (s.command.includes(`:${port}`) || /:\$/.test(s.command))
      return [{ t: s.to, who: s.who, port, code: taken ? 'EADDRINUSE' : 'EPERM', line: l.trim().slice(0, 200), ...(whose ? { whose } : {}), ...(wrote ? { wrote } : {}) }]
    })
  })
}

// what run.json keeps. port_clash: true, a server of the run did not start because somebody else had the port. false, no
// such thing, and it could have been seen. null, nobody can tell, and port_unknown says why: that is no clean run. what none
// of the three says is whether a run beside it wrote into this one's app: no request is logged, only the sender can be caught
export function portsOf(list, slot, busy = [], { sandbox = true, read = true } = {}) {
  const mine = own(slot), all = binds(list, { ports: mine, busy, theirs: others(slot), sandbox }), of = w => all.filter(b => b.whose === w), clash = of('neighbour'), dark = of('unknown')
  // a server on one address and one on every address can have the same port with no error at all. so a port outside the ten
  // that nothing keeps for this run, and one that was taken when it began, say nothing by being quiet
  const free = [...new Set(list.flatMap(s => typed(s.command)))].filter(p => p && !mine.includes(p) && !(sandbox && p >= LOW && p <= HIGH)), met = busy.filter(p => list.some(s => STARTS.test(s.command) && (p === mine[0] || typed(s.command).includes(p))))
  const why = clash.length ? null : !read ? 'no transcript was read' : dark.length ? `${dark[0].port ? `port ${dark[0].port} was taken` : 'a port was taken'}, and nothing shows by whom${dark.some(b => b.wrote) ? ': a write went to it' : ''}` : !sandbox ? 'no sandbox kept the other runs off its ports' : free.length ? `it served on port ${free.join(', ')}, which any run may take` : met.length ? `somebody had port ${met.join(', ')} when it began` : null
  return { ports: [mine[0], mine.at(-1)], ...(busy.length ? { ports_busy: busy } : {}), port_clash: clash.length ? true : why ? null : false, ...(why ? { port_unknown: why } : {}), ...(clash.length ? { port_clash_line: clash[0].line } : {}), ...(all.length ? { port_binds: all } : {}), ...(clash.some(b => b.wrote) ? { neighbour_writes: clash.filter(b => b.wrote).length } : {}) }
}

// which of these somebody has right now: a server from before this run, a second batch, a program of the user's. asked on each
// address by itself: a server on every address does not stop one on 127.0.0.1 from starting, nor the other way round
const ADDRESSES = ['127.0.0.1', '0.0.0.0', '::1', '::']
const takes = (p, host) => new Promise(r => { const s = net.createServer(); s.once('error', e => r(e.code === 'EADDRINUSE')); s.listen({ port: p, host, ipv6Only: host === '::' }, () => s.close(() => r(false))) })
export const busyOf = async ports => (await Promise.all(ports.map(async p => { for (const h of ADDRESSES) if (await takes(p, h)) return [p]; return [] }))).flat()
