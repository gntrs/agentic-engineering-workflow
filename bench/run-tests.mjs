#!/usr/bin/env node
// the bench's own tests, no model and no cost: every *.test.mjs under tasks/ and tests/, or only the files named.
//   node bench/run-tests.mjs [--test-name-pattern=...] [file ...]
// the files are listed here because `node --test <folder>` fails on node 22 and 24, and a glob needs node 21 or a
// shell that expands it.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const find = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => { const p = path.join(dir, e.name); return e.isDirectory() ? find(p) : e.name.endsWith('.test.mjs') ? [p] : [] })

const args = process.argv.slice(2), named = args.filter(a => !a.startsWith('-'))
const files = named.length ? named : ['tasks', 'tests'].flatMap(d => find(path.join(HERE, d))).sort()
if (!files.length) { console.error('no tests found'); process.exit(1) }
const r = spawnSync(process.execPath, ['--test', ...args.filter(a => a.startsWith('-')), ...files], { stdio: 'inherit' })
process.exit(r.status ?? 1)
