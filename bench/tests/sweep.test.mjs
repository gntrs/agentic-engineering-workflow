// one arm on a model or an effort of its own: how it is written, what is refused, what reaches the cli, what run.json, the
// race's plan and the page say. the stand in plays claude
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { armsOf, armHash, textHash, claudeArgs, aliases, efforts, MODELS, EFFORTS, MODEL } from '../run.mjs'
import { plan } from '../race.mjs'
import { readArms, renderArms, seat } from '../report.mjs'
import { standIn, LABEL } from './stand-in.mjs'
import { run as made, put } from './report-fake.mjs'

let tmp, src, bench1, seq = 0
before(() => { ({ tmp, src, bench1 } = standIn()) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
const dir = () => { const d = path.join(tmp, `o${++seq}`); fs.mkdirSync(d, { recursive: true }); return d }
const one = x => armsOf(['--arm', x])[0]

test('what an arm may not ask for: another model, an alias, another effort, a word nobody knows, one twice, nothing', () => {
  for (const [bad, why] of [['a=main@model=opus', /@model=opus is none of claude-opus-5-6, /], ['a=main@model=claude-opus-5-5', /is none of/], ['a=main@model=', /@model= is none of/], ['a=bare@effort=turbo', /@effort=turbo is none of low, medium, high, xhigh, max/], ['a=bare@effort=HIGH', /is none of/], ['a=bare@effort=', /is none of/],
    ['a=main@speed=fast', /@speed= is not one of/], ['a=main@efort=high@model=claude-opus-5-6', /@efort= is not one of/], ['a=main@effort=low@effort=low', /@effort= is there twice/], ['a@effort=low', /write it as/], ['a=@effort=low', /write it as/]]) assert.throws(() => one(bad), why, bad)
  assert.throws(() => armsOf(['--arm', 'a=main@effort=low', '--arm', 'a=main@effort=high']), /share a label/)
})
test('two labels that would share a results folder are refused, on a disk that does not tell A from a too', () => {
  for (const [a, b] of [['a.b', 'a-b'], ['a_b', 'a.b'], ['Fast', 'fast']]) assert.throws(() => armsOf(['--arm', `${a}=bare`, '--arm', `${b}=main`]), new RegExp(`${a.replace('.', '\\.')} and ${b.replace('.', '\\.')} would share the results folder`))
  assert.equal(armsOf(['--arm', 'a.b=bare', '--arm', 'a-c=main']).length, 2)
})
test('an arm that cannot be read starts nothing', () => { const out = path.join(tmp, 'none'), r = bench1({}, ['--arm', 'a=bare@effort=turbo', '--tasks', 't2'], out); assert.notEqual(r.status, 0); assert.match(r.log, /turbo is none of/); assert.doesNotMatch(r.log, /bench:|dry:/); assert.ok(!fs.existsSync(out)) })
test('either, both, in any order, on a ref, a folder or no workflow. an @ inside a name stays in the name', () => {
  assert.deepEqual(one('a=src:/x/y@model=claude-sonnet-5-6@effort=medium'), { label: 'a', src: '/x/y', model: 'claude-sonnet-5-6', effort: 'medium', asks: '@model=claude-sonnet-5-6@effort=medium' })
  assert.deepEqual(one('a=origin/main@effort=max@model=claude-fable-5-2'), { label: 'a', ref: 'origin/main', model: 'claude-fable-5-2', effort: 'max', asks: '@effort=max@model=claude-fable-5-2' })
  assert.deepEqual(one('a=bare@effort=low'), { label: 'a', bare: true, effort: 'low', asks: '@effort=low' })
  for (const [x, want] of [['a=src:/x@y/z', { src: '/x@y/z' }], ['a=src:/x@effort=low/z', { src: '/x@effort=low/z' }], ['a=main@{1}', { ref: 'main@{1}' }], ['a=me@home', { ref: 'me@home' }], ['a=main', { ref: 'main' }]]) assert.deepEqual(one(x), { label: 'a', ...want })
  for (const m of MODELS) assert.equal(one(`a=bare@model=${m}`).model, m)
  for (const e of EFFORTS) assert.equal(one(`a=bare@effort=${e}`).effort, e)
})
test('the hash: the text alone when nothing is asked, another for each model and each effort', () => {
  const h = textHash(src).hash; assert.equal(armHash(h, {}), h)
  const all = [h, ...MODELS.map(model => armHash(h, { model })), ...EFFORTS.map(effort => armHash(h, { effort })), armHash(h, { model: MODEL, effort: 'low' })]; assert.equal(new Set(all).size, all.length)
  for (const x of all) assert.match(x, /^[0-9a-f]{16}$/)
})
test('what the cli gets: --effort only when it was asked for, and every alias pinned for an arm with its own model', () => {
  const plain = claudeArgs('x', [], 's', false), own = claudeArgs('x', ['--model', 'claude-opus-5-6'], 's', false, undefined, { model: 'claude-haiku-5-5', effort: 'high' })
  assert.ok(!plain.includes('--effort')); assert.equal(plain[plain.indexOf('--model') + 1], MODEL)
  assert.equal(own[own.indexOf('--model') + 1], 'claude-haiku-5-5'); assert.equal(own[own.indexOf('--effort') + 1], 'high'); assert.equal(own.filter(x => x === '--model').length, 1)
  assert.deepEqual(aliases({ model: MODEL }), { ANTHROPIC_DEFAULT_OPUS_MODEL: MODEL }); assert.deepEqual(aliases({ model: 'claude-sonnet-5-6' }), {})
  assert.deepEqual(aliases({ model: 'claude-sonnet-5-6', own: true }), { ANTHROPIC_DEFAULT_OPUS_MODEL: 'claude-opus-5-6', ANTHROPIC_DEFAULT_SONNET_MODEL: 'claude-sonnet-5-6', ANTHROPIC_DEFAULT_HAIKU_MODEL: 'claude-haiku-5-5', ANTHROPIC_DEFAULT_FABLE_MODEL: 'claude-fable-5-2' })
})
test('a skill that sets an effort of its own is found in its header, and nowhere else', () => {
  const d = dir(); for (const [n, t] of [['a', '---\nname: a\neffort: high\n---\nx'], ['b', '---\nname: b\n---\neffort: low'], ['c', 'effort: low']]) { fs.mkdirSync(path.join(d, 'skills', n), { recursive: true }); fs.writeFileSync(path.join(d, 'skills', n, 'SKILL.md'), t) }
  fs.mkdirSync(path.join(d, 'skills', 'empty')); assert.deepEqual(efforts(d), [['a', 'high']]); assert.deepEqual(efforts(dir()), [])
})
test('two arms of one text: what each session was started with, in run.json, batches.json and --dry, and a resume that asks for something else is refused', () => {
  const out = dir(), arms = ['--arm', `fast=src:${src}@effort=low`, '--arm', `small=src:${src}@model=claude-sonnet-5-6@effort=max`, '--arm', `plain=src:${src}`], see = 'echo "opus is $ANTHROPIC_DEFAULT_OPUS_MODEL, sonnet is $ANTHROPIC_DEFAULT_SONNET_MODEL."'
  const r = bench1({ 'just say Feed': [{ run: [LABEL, see], say: 'done' }] }, [...arms, '--tasks', 't2'], out), at = l => path.join(out, l), run = l => r.read('t2-copy', 1, at(l)), batch = l => JSON.parse(fs.readFileSync(path.join(at(l), 'batches.json'), 'utf8'))[0]
  assert.deepEqual(['fast', 'small', 'plain'].map(l => [run(l).model_asked, run(l).effort_asked, run(l).effort]), [[MODEL, 'low', 'low'], ['claude-sonnet-5-6', 'max', 'max'], [MODEL, null, 'medium']], r.log)
  assert.equal(new Set(['fast', 'small', 'plain'].map(l => run(l).text.hash)).size, 3); assert.equal(run('fast').text.words, run('plain').text.hash); assert.equal(run('small').text.words, run('plain').text.hash); assert.ok(!('words' in run('plain').text))
  assert.deepEqual([batch('small').model, batch('small').effort, 'effort' in batch('plain')], ['claude-sonnet-5-6', 'max', false])
  const said = l => fs.readFileSync(path.join(at(l), 't2-copy', 'run-1', 'transcript.jsonl'), 'utf8'); assert.match(said('small'), /opus is claude-opus-5-6, sonnet is claude-sonnet-5-6\./); assert.match(said('plain'), /opus is claude-opus-5-6, sonnet is \./)
  const other = bench1({}, [...arms.map(x => x.replace('@effort=low', '@effort=high')), '--resume'], out); assert.equal(other.status, 3); assert.match(other.log, /refused/)
  const same = bench1({}, [...arms, '--resume'], out); assert.equal(same.status, 0, same.log); assert.match(same.log, /nothing is left/)
  const dry = bench1({}, [...arms, '--tasks', 't2', '--dry'], path.join(tmp, 'dry')); assert.equal(dry.status, 0, dry.log)
  assert.match(dry.log, /dry: small, t2-copy .* model claude-sonnet-5-6, effort max, /); assert.match(dry.log, /bench: plain, .* model claude-opus-5-6, effort not passed, /); assert.equal((dry.log.match(/"--effort"/g) || []).length, 2)
})
test('a race keeps what each arm asks for when it swaps the ref for a commit and the folder for a copy', () => {
  const out = path.join(tmp, 'race'); fs.mkdirSync(path.join(out, '.race'), { recursive: true })
  plan(out, ['--arm', 'a=main@effort=low', '--arm', `b=src:${src}@model=claude-haiku-5-5`, '--arm', 'c=bare@effort=max@model=claude-fable-5-2', '--arm', `d=src:${src}`, '--tasks', 't2'], src)
  for (const n of ['first', 'resume']) {
    const arms = armsOf(fs.readFileSync(path.join(out, '.race', `${n}.args`), 'utf8').split('\n').slice(0, -1))
    assert.match(arms[0].ref, /^[0-9a-f]{7,}$/); assert.equal(arms[0].effort, 'low'); assert.equal(arms[1].src, path.join(out, '.race', 'arms', '2-b')); assert.equal(arms[1].model, 'claude-haiku-5-5'); assert.deepEqual([arms[2].bare, arms[2].effort, arms[2].model], [true, 'max', 'claude-fable-5-2']); assert.deepEqual(arms[3], { label: 'd', src: path.join(out, '.race', 'arms', '4-d') })
  }
})
test('the page: model and effort under each name, one the skills changed is told, and nothing for runs that never wrote it down', () => {
  assert.equal(seat({ runs: [{}, { model: 'x' }] }), ''); assert.equal(seat({ runs: [{ model_asked: 'm', effort_asked: null, effort: null }] }), 'm'); assert.equal(seat({ runs: [{ model_asked: 'm', effort_asked: 'low', effort: 'low' }] }), 'm, effort low')
  assert.equal(seat({ runs: [{ model_asked: 'm', effort_asked: 'low', effort: 'high' }] }), 'm, effort low, but some runs were at high'); assert.equal(seat({ runs: [{ model_asked: 'm', effort_asked: null, effort: 'medium' }] }), 'm, effort medium, its own choice')
  const d = dir(), arm = (label, more) => [1, 2, 3].forEach(n => put(path.join(d, label), made({ label, run: n, text: { hash: label }, model_asked: 'claude-opus-5-6', effort_asked: null, effort: 'medium', ...more })))
  arm('plain', {}); arm('fast', { effort_asked: 'low', effort: 'low' }); arm('small', { model_asked: 'claude-sonnet-5-6', effort_asked: 'max', effort: 'max' })
  const html = renderArms(readArms([d])), li = l => /<b>([^]*?)<\/b> <small class="seat">([^]*?)<\/small>/.exec(html.slice(html.indexOf(`<b>${l}</b> <small`)))
  assert.deepEqual(['plain', 'fast', 'small'].map(l => li(l)?.[2]), ['claude-opus-5-6, effort medium, its own choice', 'claude-opus-5-6, effort low', 'claude-sonnet-5-6, effort max']); assert.doesNotMatch(html, /the bench sets none/)
  const old = dir(); put(path.join(old, 'a'), made({ label: 'a' })); put(path.join(old, 'b'), made({ label: 'b', text: { hash: 'b' } })); assert.doesNotMatch(renderArms(readArms([old])), /class="seat"/)
})
