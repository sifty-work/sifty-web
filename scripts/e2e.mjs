#!/usr/bin/env node

import { spawnSync } from 'node:child_process'
import { globSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..')
const args = process.argv.slice(2)

function refuse(message) {
  console.error(message)
  process.exit(1)
}

if (args.length === 0) refuse('Name the tests you need. All tests run only in an audit or a production release (--all).')

const all = args.length === 1 && args[0] === '--all'
const files = all ? globSync('e2e/*.test.mjs', { cwd: root }).sort() : args

if (files.length === 0) refuse('No e2e tests found.')
for (const file of files) {
  if (!statSync(resolve(root, file), { throwIfNoEntry: false })?.isFile()) refuse(`Not a test file: ${file}`)
}

const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit', cwd: root })
process.exit(result.status ?? 1)
