import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const REMOVED = new Set([
  '5cebb2460386a5d10dc4d5b6dcd376c0b862fc15337ca5aa881265cba2a2dcc8',
  '0e3c379d15fb6f52cfa5f1e9f0feb44300e08c2d02ec25fcdfeed93b90d47767',
])
const FORBIDDEN = [
  [/«/, 'a left guillemet'],
  [/»/, 'a right guillemet'],
  [/[Ѐ-ӿ]/, 'a Cyrillic letter'],
  [/[\w.+-]+@[\w-]+\.[\w.-]+/, 'an e-mail address'],
  [/\/Users/, '/Users'],
  [/\/Volumes/, '/Volumes'],
  [/development\//, 'development/'],
  [/owner, \d{4}-/i, 'an owner attribution'],
]

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)
const bytes = (path) => readFileSync(join(ROOT, path))

test('TestDesignFolder', async (t) => {
  await t.test('design/ text files hold no quote, Cyrillic, address, private path or removed name', () => {
    const files = git('ls-files', '--', 'design').filter((path) => !bytes(path).includes(0))
    assert.ok(files.length > 30)
    for (const path of files) {
      const text = bytes(path).toString('utf8')
      for (const [pattern, what] of FORBIDDEN) assert.ok(!pattern.test(text), `${path} holds ${what}`)
      for (const word of text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
        assert.ok(!REMOVED.has(createHash('sha256').update(word).digest('hex')), `${path} holds a removed name`)
      }
    }
  })
})
