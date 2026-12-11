import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const SCRIPT = fileURLToPath(new URL('./architecture.mjs', import.meta.url))
const FIXTURES = fileURLToPath(new URL('./fixtures/architecture/', import.meta.url))

function run(fixture, rules = 'zero.json') {
  const result = spawnSync(process.execPath, [SCRIPT, `${FIXTURES}${fixture}`, `${FIXTURES}${rules}`], {
    encoding: 'utf8',
  })
  return { status: result.status, output: `${result.stdout}${result.stderr}` }
}

test('a screen importing a request function from the API client fails A-VIEWS and passes without it', () => {
  const importing = run('views-with-request')
  assert.notEqual(importing.status, 0)
  assert.match(importing.output, /src\/views\/Screen\.tsx:1 A-VIEWS /)
  assert.match(importing.output, /listVacancies/)

  const clean = run('views-without-request')
  assert.equal(clean.status, 0, clean.output)
  assert.doesNotMatch(clean.output, /A-VIEWS /)
})

test('a style value outside the tokens or a phone rule under max-width 767px fails naming its file, line and requirement', () => {
  const literal = run('style-literal')
  assert.notEqual(literal.status, 0)
  assert.match(literal.output, /src\/page\.css:2 A-TOKENS /)

  const tokens = run('style-token')
  assert.equal(tokens.status, 0, tokens.output)

  const media = run('phone-media')
  assert.notEqual(media.status, 0)
  assert.match(media.output, /src\/page\.css:3 A-PHONE /)

  const scoped = run('phone-scoped')
  assert.equal(scoped.status, 0, scoped.output)
})

test('a count passes at its number, fails above it and passes below it', () => {
  const equal = run('count', 'count/rules-equal.json')
  assert.equal(equal.status, 0, equal.output)

  const oneLess = run('count', 'count/rules-one-less.json')
  assert.notEqual(oneLess.status, 0)
  assert.match(oneLess.output, /FAIL A-PHONE: 3 found, the number recorded is 2/)

  const oneMore = run('count', 'count/rules-one-more.json')
  assert.equal(oneMore.status, 0, oneMore.output)
})
