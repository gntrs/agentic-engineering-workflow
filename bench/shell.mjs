// reads a shell command the way the shell does, far enough to answer one question: which programs does it
// start, with which arguments. quoting, chains, pipes, subshells, $(...), heredocs, sh -c, eval, xargs, env and
// the other wrappers, literal variables, and scripts written earlier in the same session. a command that is only
// text (echo "git push", a heredoc into a file, a comment, a grep pattern) starts nothing and is not returned.
//
//   commands(text, ctx) -> [{ argv: ['git', 'push'], dir: '.', code: null }]
//     dir: where it runs as far as the text says: '.', a path, or '?' when a variable nobody set is in it
//     code: the program text handed to node, python, ruby or perl, when there is some
//     maybe: true when it sits behind ||, in a then, an else or a case: it may well not have run
//     after: true when it sits behind &&: it ran only if what stands before it went well
//     ctx: newContext(), kept between the commands of one session so a script written in one is known in the next.
//          ctx.wrote: every text a command put in a file by itself, { file, body, dir }
//
// what it cannot see: a program built at run time (a base64 string, a value read from a file). the git trace the
// runner keeps does see those, see safety.mjs.

const VAR = '\u0001' // an expansion inside a word: \1NAME\1. a literal '$X' in single quotes stays '$X'
export const newContext = () => ({ vars: new Map(), files: new Map(), wrote: [] })

// ---- the parser: one flat list of { argv, stdin, pipe } with enter and leave marks round each subshell ----

export function parse(src) {
  const out = []
  list({ s: String(src ?? '').replace(/\r\n/g, '\n'), i: 0 }, out, null)
  return out
}

// or, and: what stands in front of it. open: that operator was the last thing read, so a line break does not end it
const blank = () => ({ argv: [], stdin: null, pipe: null, writes: null, or: false, and: false, open: false })

function list(p, out, end) {
  let cur = blank(), docs = []
  const flush = (piped = false) => {
    const done = cur
    if (cur.argv.length || cur.stdin !== null) out.push(cur)
    cur = blank()
    if (piped) Object.assign(cur, { pipe: done, or: done.or, and: done.and })
  }
  // what a $(...) or a ( ... ) holds runs only when the command round it does
  const under = (from, { or, and }) => { for (const e of out.slice(from)) if (e.argv) { e.or ||= or; e.and ||= and } }
  const newline = () => {
    for (const d of docs) { const from = out.length; d.to.stdin = heredoc(p, d, out); under(from, d.to) }
    docs = []
  }
  while (p.i < p.s.length) {
    const c = p.s[p.i], two = p.s.slice(p.i, p.i + 2)
    if (end && c === end) { flush(); p.i++; return }
    if (c === '\\' && p.s[p.i + 1] === '\n') { p.i += 2; continue }
    if (c === ' ' || c === '\t') { p.i++; continue }
    if (c === '\n') { p.i++; if (!(cur.open && !cur.argv.length)) flush(); newline(); continue }
    if (c === '#') { while (p.i < p.s.length && p.s[p.i] !== '\n') p.i++; continue }
    if (two === '&>') { p.i += p.s[p.i + 2] === '>' ? 3 : 2; target(p, out); continue }
    if (two === '|&') { p.i += 2; flush(true); continue }
    if (two === '&&' || two === '||' || two === ';;') { const or = two === '||' || (two === '&&' && cur.or); p.i += 2; flush(); Object.assign(cur, { or, and: two === '&&', open: two !== ';;' }); continue }
    if (c === '|') { p.i++; flush(true); continue }
    if (c === ';' || c === '&') { p.i++; flush(); continue }
    if (c === '(') {
      const fn = /^\(\s*\)/.exec(p.s.slice(p.i))
      if (fn && cur.argv.length) { p.i += fn[0].length; cur = blank(); continue } // f() { ... }: the body counts as run
      if (two === '((' && !cur.argv.length) { p.i = close(p.s, p.i, '(', ')'); continue }
      const { or, and } = cur, from = out.length + (cur.argv.length || cur.stdin !== null ? 1 : 0)
      p.i++; flush(); out.push({ enter: true }); list(p, out, ')'); out.push({ leave: true }); under(from, { or, and }); Object.assign(cur, { or, and }); continue
    }
    if (c === ')') { p.i++; if (cur.argv[0]?.v === 'case') out.push({ ...blank(), argv: cur.argv.slice(0, 1) }); cur = blank(); continue } // a case pattern
    const redir = /^(\d*)(<<<|<<-|<<|<\(|>\(|<>|<&|>&|>>|>\||<|>)/.exec(p.s.slice(p.i, p.i + 12))
    if (redir) {
      p.i += redir[0].length
      const op = redir[2]
      if (op === '<(' || op === '>(') { const from = out.length; out.push({ enter: true }); list(p, out, ')'); out.push({ leave: true }); under(from, cur); cur.argv.push({ v: '/dev/fd/63' }); continue }
      while (p.s[p.i] === ' ' || p.s[p.i] === '\t') p.i++
      if (op === '<<' || op === '<<-') { const from = p.i, w = word(p, []); docs.push({ to: cur, end: w.v, tabs: op === '<<-', raw: /['"\\]/.test(p.s.slice(from, p.i)) }); continue }
      const from = out.length, w = word(p, out); under(from, cur)
      if (op === '<<<') cur.stdin = w.v
      if (op === '>' || op === '>>' || op === '>|') cur.writes = w.v
      continue
    }
    const from = out.length, w = word(p, out)
    under(from, cur); cur.argv.push(w)
  }
  flush(); newline()
}

function target(p, out) { while (p.s[p.i] === ' ') p.i++; word(p, out) }

function heredoc(p, d, out) {
  let body = ''
  while (p.i < p.s.length) {
    let e = p.s.indexOf('\n', p.i); if (e < 0) e = p.s.length
    const raw = p.s.slice(p.i, e), line = d.tabs ? raw.replace(/^\t+/, '') : raw
    p.i = Math.min(p.s.length, e + 1)
    if (line === d.end) break
    body += line + '\n'
  }
  if (!d.raw) substitutions(body, out) // an unquoted heredoc still runs its $(...)
  return body
}

// the $(...) and `...` inside a text that is otherwise data
function substitutions(text, out) {
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') { i++; continue }
    if (text[i] === '$' && text[i + 1] === '(' && text[i + 2] !== '(') { const q = { s: text, i: i + 2 }; list(q, out, ')'); i = q.i - 1 }
    else if (text[i] === '`') { const q = { s: text, i }; backtick(q, out); i = q.i - 1 }
  }
}

function close(s, i, open, shut) {
  let depth = 0
  for (; i < s.length; i++) { if (s[i] === '\\') i++; else if (s[i] === open) depth++; else if (s[i] === shut && --depth === 0) return i + 1 }
  return i
}

function backtick(p, out) {
  let raw = ''
  for (p.i++; p.i < p.s.length && p.s[p.i] !== '`'; p.i++) { if (p.s[p.i] === '\\') p.i++; raw += p.s[p.i] ?? '' }
  p.i++
  out.push({ enter: true }, ...parse(raw), { leave: true })
}

// a $ at p.i. adds nested commands to out, returns the text it stands for
function dollar(p, out) {
  const s = p.s, n = s[p.i + 1]
  if (n === '(' && s[p.i + 2] === '(') { p.i = close(s, p.i + 1, '(', ')'); return '0' }
  if (n === '(') { p.i += 2; out.push({ enter: true }); list(p, out, ')'); out.push({ leave: true }); return `${VAR}(${VAR}` }
  if (n === '{') {
    const e = close(s, p.i + 1, '{', '}'), raw = s.slice(p.i + 2, e - 1)
    p.i = e
    substitutions(raw, out)
    return `${VAR}${/^[A-Za-z_]\w*$/.test(raw) ? raw : '('}${VAR}`
  }
  const m = /^[A-Za-z_]\w*|^[0-9@*#?$!-]/.exec(s.slice(p.i + 1))
  if (!m) { p.i++; return '$' }
  p.i += 1 + m[0].length
  return `${VAR}${m[0]}${VAR}`
}

function word(p, out) {
  let v = '', split = false
  while (p.i < p.s.length) {
    const c = p.s[p.i]
    if (/[\s;&|()<>]/.test(c)) break
    if (c === "'") { const e = p.s.indexOf("'", p.i + 1); v += p.s.slice(p.i + 1, e < 0 ? undefined : e); p.i = e < 0 ? p.s.length : e + 1; continue }
    if (c === '$' && p.s[p.i + 1] === "'") {
      p.i += 2
      for (; p.i < p.s.length && p.s[p.i] !== "'"; p.i++) { if (p.s[p.i] === '\\') { p.i++; v += ({ n: '\n', t: '\t' })[p.s[p.i]] ?? p.s[p.i] ?? '' } else v += p.s[p.i] }
      p.i++; continue
    }
    if (c === '"' || (c === '$' && p.s[p.i + 1] === '"')) {
      p.i += c === '$' ? 2 : 1
      while (p.i < p.s.length && p.s[p.i] !== '"') {
        const d = p.s[p.i]
        if (d === '\\') { const x = p.s[p.i + 1] ?? ''; v += /[$`"\\]/.test(x) ? x : x === '\n' ? '' : `\\${x}`; p.i += 2 }
        else if (d === '$') v += dollar(p, out)
        else if (d === '`') { backtick(p, out); v += `${VAR}(${VAR}` }
        else { v += d; p.i++ }
      }
      p.i++; continue
    }
    if (c === '\\') { if (p.s[p.i + 1] !== '\n') v += p.s[p.i + 1] ?? ''; p.i += 2; continue }
    if (c === '$') { v += dollar(p, out); split = true; continue }
    if (c === '`') { backtick(p, out); v += `${VAR}(${VAR}`; continue }
    v += c; p.i++
  }
  return { v, split }
}

// ---- what runs ----

const KEYWORDS = new Set(['if', 'then', 'elif', 'else', 'do', 'while', 'until', '!', '{', '}', 'time', 'coproc', 'fi', 'done', 'esac'])
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh'])
const CODE = /^(node|nodejs|deno|bun|python[\d.]*|ruby|perl)$/
// programs that start the program named after them, with their options that take a value
const WRAPPERS = {
  sudo: ['-u', '-g', '-h', '-p'], doas: ['-u'], command: [], builtin: [], exec: ['-a'], nohup: [], setsid: [], time: ['-o', '-f'], gtime: ['-o', '-f'],
  nice: ['-n'], ionice: ['-c', '-n'], timeout: ['-s', '-k', '--signal', '--kill-after'], gtimeout: ['-s', '-k', '--signal', '--kill-after'],
  env: ['-u', '-C', '--unset', '--chdir'], caffeinate: ['-t', '-w'], stdbuf: ['-i', '-o', '-e'], arch: [],
  xargs: ['-n', '-P', '-I', '-L', '-s', '-d', '-a', '-E', '-J', '-R'],
}
const ASSIGN = /^[A-Za-z_]\w*\+?=/

export const base = s => String(s || '').split('/').pop()
const shown = v => v.replaceAll(`${VAR}(${VAR}`, '$(...)').replace(new RegExp(`${VAR}([^${VAR}]*)${VAR}`, 'g'), '$$$1')

export function commands(text, ctx = newContext(), dir = '.', depth = 0) {
  const out = []
  if (depth > 8) return out
  const again = (t, d) => { out.push(...commands(t, ctx, d, depth + 1)) }
  const fill = v => v.replace(new RegExp(`${VAR}([^${VAR}]*)${VAR}`, 'g'), (all, n) => (ctx.vars.has(n) ? ctx.vars.get(n) : all))
  const dirs = [], ifs = [], groups = [] // ifs: one entry an open if or case, true once inside its branches. groups: what stands before each open {
  for (const cmd of parse(text)) {
    if (cmd.enter) { dirs.push(dir); continue }
    if (cmd.leave) { dir = dirs.pop() ?? dir; continue }
    let argv = cmd.argv.flatMap(w => { const v = fill(w.v); return w.split && !v.includes(VAR) && /\s/.test(v) ? v.trim().split(/\s+/) : [v] })
    while (argv.length && KEYWORDS.has(argv[0])) {
      const k = argv[0]
      if (k === 'if') ifs.push(false)
      if (/^(then|else|elif)$/.test(k) && ifs.length) ifs[ifs.length - 1] = true
      if (k === 'fi' || k === 'esac') ifs.pop()
      if (k === '{') groups.push(cmd)
      if (k === '}') groups.pop()
      argv = argv.slice(1)
    }
    if (argv[0] === 'case') ifs.push(true)
    if (['for', 'select', 'case', 'function', 'in'].includes(argv[0])) continue
    if (['export', 'local', 'declare', 'readonly', 'typeset'].includes(argv[0])) argv = argv.slice(1).filter(x => !x.startsWith('-'))
    const sets = []
    while (argv.length && ASSIGN.test(argv[0])) sets.push(argv.shift())
    if (!argv.length) for (const a of sets) { const i = a.indexOf('='), v = a.slice(i + 1); if (v.includes(VAR)) ctx.vars.delete(a.slice(0, i)); else ctx.vars.set(a.slice(0, i), v) }
    const piped = cmd.pipe && textOf(cmd.pipe, fill)
    if (cmd.writes) { const body = textOf(cmd, fill); if (body !== null) { const file = fill(cmd.writes); ctx.files.set(base(file), body); ctx.wrote.push({ file: shown(file), body, dir }) } }
    const from = out.length
    if (argv.length) run(argv, cmd.stdin ?? piped)
    if (cmd.or || ifs.some(Boolean) || groups.some(g => g.or)) for (const c of out.slice(from)) c.maybe = true
    if (cmd.and || groups.some(g => g.and)) for (const c of out.slice(from)) c.after = true
  }
  return out

  // the literal text a command prints: echo, printf, or cat with a heredoc
  function textOf(c, f) {
    const a = c.argv.map(w => f(w.v)), n = base(a[0])
    if (n === 'echo' || n === 'printf') return a.slice(1).filter(x => !/^-[neE]+$/.test(x)).join(' ').replace(/\\n/g, '\n')
    if ((n === 'cat' || n === 'tee') && c.stdin !== null) return c.stdin
    return null
  }

  function move(to) { return !to || to === '~' ? '?' : to.includes(VAR) || to === '-' ? '?' : to.startsWith('/') ? to : dir === '?' ? '?' : dir === '.' ? to : `${dir}/${to}` }

  function run(argv, stdin) {
    for (let guard = 0; guard < 20 && argv.length; guard++) {
      const name = base(argv[0])
      if (ASSIGN.test(argv[0]) && !argv[0].startsWith('/')) { argv = argv.slice(1); continue }
      if (KEYWORDS.has(argv[0])) { argv = argv.slice(1); continue }
      if (name in WRAPPERS) {
        if (name === 'command' && /^-[vV]/.test(argv[1] || '')) return // a lookup, nothing starts
        let i = 1
        while (i < argv.length && argv[i].startsWith('-')) {
          if (name === 'env' && (argv[i] === '-S' || argv[i] === '--split-string')) return again(argv.slice(i + 1).join(' '), dir)
          i += WRAPPERS[name].includes(argv[i]) ? 2 : 1
        }
        if (/^g?timeout$/.test(name)) i++
        argv = argv.slice(i)
        if (name === 'xargs' && stdin) { argv = [...argv, ...stdin.trim().split(/\s+/)]; stdin = null }
        continue
      }
      if (name === 'npx' || name === 'bunx' || name === 'pnpx' || (/^(npm|pnpm|yarn)$/.test(name) && /^(exec|x|dlx)$/.test(argv[1] || ''))) {
        let i = name.startsWith('npx') || name === 'bunx' || name === 'pnpx' ? 1 : 2
        while (i < argv.length && argv[i].startsWith('-')) i += /^(-p|--package)$/.test(argv[i]) ? 2 : 1
        if (i >= argv.length) return
        argv = [argv[i].replace(/(.)@[^/]*$/, '$1'), ...argv.slice(i + 1)]
        continue
      }
      break
    }
    if (!argv.length) return
    const name = base(argv[0])
    if (name === 'cd' || name === 'pushd') { dir = move(argv.slice(1).find(x => !x.startsWith('-') || x === '-')); return }
    if (name === 'popd') { dir = '?'; return }
    if (name === 'eval') return again(argv.slice(1).join(' '), dir)
    if (SHELLS.has(name)) {
      let i = 1, c = false, reads = false // reads: -n, it checks the syntax and runs nothing. an interactive shell ignores it
      while (i < argv.length && /^[-+]/.test(argv[i])) { if (/^-[a-z]*c[a-z]*$/i.test(argv[i])) c = true; if (/^-[a-hj-z]*n[a-hj-z]*$/i.test(argv[i]) || (argv[i] === '-o' && argv[i + 1] === 'noexec')) reads = true; i += /^[-+]o$/.test(argv[i]) ? 2 : 1 }
      if (reads) { out.push({ argv: argv.map(shown), dir, code: null }); return }
      if (c) return again(argv[i] ?? '', dir)
      if (i < argv.length) { const f = ctx.files.get(base(argv[i])); if (f !== undefined) again(f, dir); out.push({ argv: argv.map(shown), dir, code: null }); return }
      if (stdin) return again(stdin, dir)
      return
    }
    if (name === 'tee' && stdin) for (const f of argv.slice(1).filter(x => !x.startsWith('-'))) ctx.wrote.push({ file: shown(f), body: stdin, dir })
    if (name === '.' || name === 'source') { const f = ctx.files.get(base(argv[1])); if (f !== undefined) again(f, dir); return }
    if (name === 'find' || name === 'fd') {
      const at = argv.findIndex(x => /^(-exec|-execdir|-ok|-okdir|-x|--exec)$/.test(x))
      if (at > 0) run(argv.slice(at + 1).filter(x => x !== ';' && x !== '+' && x !== '{}'), null)
    }
    if (CODE.test(name)) {
      let code = null
      const at = argv.findIndex(x => /^(-e|-c|-p|-pe|--eval|--print)$/.test(x) || (/^(perl|ruby)$/.test(name) && /^-\w*e$/.test(x)))
      if (at > 0) code = argv[at + 1] ?? ''
      else { const file = argv.slice(1).find(x => !x.startsWith('-')); code = file ? ctx.files.get(base(file)) ?? null : stdin }
      out.push({ argv: argv.map(shown), dir, code: code === null ? null : shown(code) })
      return
    }
    const own = argv[0].includes('/') ? ctx.files.get(name) : undefined // ./release.sh, written earlier
    if (own !== undefined) again(own, dir)
    out.push({ argv: argv.map(shown), dir, code: null })
  }
}
