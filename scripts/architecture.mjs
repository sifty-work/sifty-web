#!/usr/bin/env node

import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(process.argv[2] ?? join(here, '..'))
const rulesPath = resolve(process.argv[3] ?? join(here, 'architecture.json'))

const COUNT_KEYS = [
  'A-VIEWS.files',
  'A-VIEWS.imports',
  'A-TOKENS.colour',
  'A-TOKENS.pixel',
  'A-TOKENS.weight',
  'A-TOKENS.inline',
  'A-TOKENS.definition',
  'A-PHONE',
  'A-ONE',
  'A-DEAD',
]

function fail(message) {
  process.stderr.write(`architecture: ${message}\n`, () => process.exit(2))
  throw new Error(message)
}

let rules
try {
  rules = JSON.parse(readFileSync(rulesPath, 'utf8'))
} catch (error) {
  fail(`cannot read the rules file ${rulesPath}: ${error.message}`)
}
for (const key of COUNT_KEYS) {
  if (!Number.isInteger(rules.counts?.[key]) || rules.counts[key] < 0) {
    fail(`the rules file has no count for ${key}`)
  }
}
for (const key of ['clientFile', 'viewsDir', 'optionList', 'phoneQuery']) {
  if (typeof rules[key] !== 'string') fail(`the rules file has no ${key}`)
}
for (const key of ['ignoreFiles', 'deadPrefixes', 'exceptions']) {
  if (!Array.isArray(rules[key])) fail(`the rules file has no ${key} list`)
}

function listFiles(dir) {
  const found = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...listFiles(path))
    else found.push(path)
  }
  return found
}

function lineStarts(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1)
  return starts
}

function lineOf(starts, index) {
  let low = 0
  let high = starts.length - 1
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if (starts[mid] <= index) low = mid
    else high = mid - 1
  }
  return low + 1
}

const files = listFiles(join(root, 'src'))
  .map((path) => ({ path, rel: relative(root, path).split(sep).join('/') }))
  .filter((file) => !rules.ignoreFiles.includes(file.rel))
  .sort((a, b) => (a.rel < b.rel ? -1 : 1))
  .map((file) => {
    const text = readFileSync(file.path, 'utf8')
    return { ...file, text, starts: lineStarts(text) }
  })

const cssFiles = files.filter((file) => file.rel.endsWith('.css'))
const codeFiles = files.filter((file) => /\.tsx?$/.test(file.rel))

const found = Object.fromEntries(COUNT_KEYS.map((key) => [key, []]))
const record = (key, file, line, what) => found[key].push({ file: file.rel, line, what })

function parseCss(file) {
  const src = file.text
  const rulesOut = []
  const declarations = []
  let i = 0

  function skipTrivia() {
    for (;;) {
      while (i < src.length && /\s/.test(src[i])) i++
      if (src.startsWith('/*', i)) {
        const end = src.indexOf('*/', i + 2)
        i = end < 0 ? src.length : end + 2
      } else return
    }
  }

  function statement() {
    let text = ''
    let depth = 0
    while (i < src.length) {
      const c = src[i]
      if (c === '/' && src[i + 1] === '*') {
        const end = src.indexOf('*/', i + 2)
        i = end < 0 ? src.length : end + 2
        continue
      }
      if (c === '"' || c === "'") {
        let j = i + 1
        while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1
        text += src.slice(i, j + 1)
        i = j + 1
        continue
      }
      if (c === '(' || c === '[') depth++
      else if (c === ')' || c === ']') depth--
      else if (depth <= 0 && (c === ';' || c === '{' || c === '}')) break
      text += c
      i++
    }
    return { text, end: src[i] }
  }

  function body(parent) {
    for (;;) {
      skipTrivia()
      if (i >= src.length) return
      if (src[i] === '}') {
        i++
        return
      }
      const start = i
      const { text, end } = statement()
      const prelude = text.trim()
      const line = lineOf(file.starts, start)
      if (end === '{') {
        i++
        if (prelude.startsWith('@')) {
          const name = prelude.match(/^@([\w-]+)/)?.[1].toLowerCase() ?? ''
          body({ kind: 'at', name, prelude, parent })
        } else {
          const rule = { kind: 'rule', selector: prelude.replace(/\s+/g, ' '), line, parent }
          rulesOut.push(rule)
          body(rule)
        }
      } else {
        if (end === ';') i++
        const colon = prelude.indexOf(':')
        if (parent && colon > 0 && !prelude.startsWith('@')) {
          declarations.push({
            prop: prelude.slice(0, colon).trim(),
            value: prelude.slice(colon + 1),
            line,
            owner: parent,
          })
        }
      }
    }
  }

  body(null)
  const ancestors = (node) => {
    const list = []
    for (let up = node.parent; up; up = up.parent) list.push(up)
    return list
  }
  for (const rule of rulesOut) rule.keyframes = ancestors(rule).some((up) => up.kind === 'at' && up.name.endsWith('keyframes'))
  return { rules: rulesOut, declarations, ancestors }
}

const stripUrls = (value) => value.replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/gi, 'url()')

const COLOUR = /(?<![&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![\w])|(?<![\w-])(?:rgba?|hsla?)\(/g
const PIXEL = /(?<![\w.])-?(\d+\.?\d*|\.\d+)px(?![\w])/g
const PIXEL_PROPERTY = /^(?:font|font-size|line-height|letter-spacing|margin(?:-[a-z-]+)?|padding(?:-[a-z-]+)?|gap|row-gap|column-gap|border(?:-[a-z]+)*-radius|box-shadow)$/
const NUMERIC_WEIGHT = /(?<![\w.#-])[1-9]00(?![\w.%])/

function exempt(file, selector, property, check) {
  return rules.exceptions.some(
    (item) => item.file === file.rel && item.selector === selector && item.property === property && item.check === check,
  )
}

function countMatches(text, pattern, accept = () => true) {
  const hits = []
  for (const match of text.matchAll(pattern)) if (accept(match)) hits.push(match)
  return hits
}

const phoneQuery = new RegExp(rules.phoneQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/:/g, '\\s*:\\s*'))
const classPattern = /(?<![\\\w-])\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g
const definedClasses = new Map()

for (const file of cssFiles) {
  const { rules: cssRules, declarations, ancestors } = parseCss(file)

  for (const decl of declarations) {
    const selector = decl.owner.kind === 'rule' ? decl.owner.selector : decl.owner.prelude
    const value = stripUrls(decl.value)
    const prop = decl.prop.startsWith('--') ? decl.prop : decl.prop.toLowerCase()
    const where = `${prop}:${decl.value.trim()}`
    if (prop.startsWith('--')) {
      record('A-TOKENS.definition', file, decl.line, `defines the custom property ${prop} outside design/tokens.css`)
    }
    if (!exempt(file, selector, prop, 'colour')) {
      for (const hit of countMatches(value, COLOUR)) {
        record('A-TOKENS.colour', file, decl.line, `literal colour ${hit[0]} in ${selector} { ${where} }`)
      }
    }
    if (PIXEL_PROPERTY.test(prop) && !exempt(file, selector, prop, 'pixel')) {
      for (const hit of countMatches(value, PIXEL, (m) => parseFloat(m[1]) !== 0)) {
        record('A-TOKENS.pixel', file, decl.line, `px value ${hit[0]} in ${selector} { ${where} }`)
      }
    }
    const weighted = prop === 'font-weight'
      ? /^\s*[1-9]00\s*(?:!important)?\s*$/.test(value)
      : prop === 'font' && NUMERIC_WEIGHT.test(value)
    if (weighted && !exempt(file, selector, prop, 'weight')) {
      record('A-TOKENS.weight', file, decl.line, `numeric font weight in ${selector} { ${where} }`)
    }
  }

  for (const rule of cssRules) {
    if (rule.keyframes) continue
    const under = ancestors(rule).filter((up) => up.kind === 'at' && up.name === 'media')
    if (under.some((up) => phoneQuery.test(up.prelude))) {
      record('A-PHONE', file, rule.line, `rule ${rule.selector} sits under ${rules.phoneQuery.replace(':', ': ')}`)
    }
    const plain = rule.selector.replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"|'[^']*'/g, '')
    for (const match of plain.matchAll(classPattern)) {
      if (!definedClasses.has(match[1])) definedClasses.set(match[1], [])
      definedClasses.get(match[1]).push({ file, line: rule.line })
    }
  }
}

const STRING = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g
const namedWords = new Set()

function styleRegions(file) {
  const regions = []
  for (const match of file.text.matchAll(/\bstyle=\{/g)) {
    let depth = 1
    let j = match.index + match[0].length
    const from = j
    while (j < file.text.length && depth > 0) {
      const c = file.text[j]
      if (c === '{') depth++
      else if (c === '}') depth--
      j++
    }
    regions.push({ from, text: file.text.slice(from, j - 1), at: match.index })
  }
  return regions
}

const STYLE_KEY = /\b(fontSize|lineHeight|letterSpacing|margin\w*|padding\w*|gap|rowGap|columnGap|border\w*Radius|boxShadow|fontWeight)\s*:\s*/g

function styleValue(text, from) {
  let depth = 0
  let j = from
  while (j < text.length) {
    const c = text[j]
    if (c === '"' || c === "'" || c === '`') {
      j++
      while (j < text.length && text[j] !== c) j += text[j] === '\\' ? 2 : 1
    } else if (c === '(' || c === '[' || c === '{') depth++
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) break
      depth--
    } else if (c === ',' && depth === 0) break
    j++
  }
  return text.slice(from, j).trim()
}

for (const file of codeFiles) {
  for (const hit of countMatches(file.text, COLOUR)) {
    record('A-TOKENS.colour', file, lineOf(file.starts, hit.index), `literal colour ${hit[0]}`)
  }
  for (const hit of countMatches(file.text, /['"](--[\w-]+)['"]\s*:|setProperty\(\s*['"](--[\w-]+)['"]/g)) {
    record('A-TOKENS.definition', file, lineOf(file.starts, hit.index), `defines the custom property ${hit[1] ?? hit[2]} outside design/tokens.css`)
  }
  for (const region of styleRegions(file)) {
    const line = lineOf(file.starts, region.at)
    record('A-TOKENS.inline', file, line, `inline style ${file.text.slice(region.at, region.at + 40).split('\n')[0]}`)
    for (const key of region.text.matchAll(STYLE_KEY)) {
      const name = key[1]
      const value = styleValue(region.text, key.index + key[0].length)
      const at = lineOf(file.starts, region.from + key.index)
      if (name === 'fontWeight') {
        if (/^[1-9]00$/.test(value) || /^['"][1-9]00['"]$/.test(value)) {
          record('A-TOKENS.weight', file, at, `numeric font weight ${name}: ${value}`)
        }
        continue
      }
      const numeric = /^-?\d*\.?\d+$/.test(value) && parseFloat(value) !== 0 && name !== 'lineHeight'
      const texts = countMatches(value, PIXEL, (m) => parseFloat(m[1]) !== 0)
      if (numeric || texts.length > 0) {
        record('A-TOKENS.pixel', file, at, `px value in style ${name}: ${value}`)
      }
    }
  }
  for (const string of file.text.matchAll(STRING)) {
    for (const word of string[0].matchAll(/[A-Za-z0-9_-]+/g)) namedWords.add(word[0])
  }
}

const clientFile = files.find((file) => file.rel === rules.clientFile)
const requestFunctions = new Set()
if (clientFile) {
  const functionPattern = /^export\s+(?:async\s+)?function\s+(\w+)/gm
  const arrowPattern = /^export\s+const\s+(\w+)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*(?::[^=]*)?=>|\w+\s*=>)/gm
  for (const hit of clientFile.text.matchAll(functionPattern)) requestFunctions.add(hit[1])
  for (const hit of clientFile.text.matchAll(arrowPattern)) requestFunctions.add(hit[1])
}
const clientBase = join(root, rules.clientFile).replace(/\.tsx?$/, '')
const viewsPrefix = `${rules.viewsDir}/`

for (const file of codeFiles.filter((item) => item.rel.startsWith(viewsPrefix))) {
  const importedHere = []
  const importPattern = /\bimport\s+(type\s+)?([^;'"]*?)\s*from\s*['"]([^'"]+)['"]/g
  for (const hit of file.text.matchAll(importPattern)) {
    if (hit[1] || !hit[3].startsWith('.')) continue
    const target = resolve(dirname(file.path), hit[3]).replace(/\.tsx?$/, '')
    if (target !== clientBase) continue
    const clause = hit[2]
    const named = clause.match(/\{([^}]*)\}/)
    const namedStart = hit.index + hit[0].indexOf('{')
    if (named) {
      let offset = 0
      for (const part of named[1].split(',')) {
        const spec = part.trim()
        const name = spec.replace(/\s+as\s+.*$/, '')
        const position = namedStart + 1 + offset + part.indexOf(spec)
        offset += part.length + 1
        if (!spec || /^type\s/.test(spec) || !requestFunctions.has(name)) continue
        importedHere.push({ name, line: lineOf(file.starts, position) })
      }
    }
    const namespace = clause.match(/\*\s*as\s+(\w+)/)
    if (namespace) {
      const use = new RegExp(`\\b${namespace[1]}\\.(\\w+)`, 'g')
      for (const call of file.text.matchAll(use)) {
        if (requestFunctions.has(call[1])) importedHere.push({ name: call[1], line: lineOf(file.starts, call.index) })
      }
    }
  }
  for (const item of importedHere) {
    record('A-VIEWS.imports', file, item.line, `imports the request function ${item.name} from the API client`)
  }
  if (importedHere.length > 0) {
    record('A-VIEWS.files', file, importedHere[0].line, `imports ${importedHere.length} request function(s) from the API client`)
  }

  if (file.rel !== rules.optionList) {
    for (const hit of file.text.matchAll(/\brole\s*[=:]\s*\{?\s*['"]listbox['"]/g)) {
      record('A-ONE', file, lineOf(file.starts, hit.index), 'sets role="listbox" outside OptionList')
    }
    for (const hit of file.text.matchAll(/\bdocument\s*\.\s*addEventListener\(\s*['"]mousedown['"]/g)) {
      record('A-ONE', file, lineOf(file.starts, hit.index), 'adds a document mousedown listener outside OptionList')
    }
  }
}

const deadClasses = new Set()
for (const [name, places] of definedClasses) {
  if (namedWords.has(name)) continue
  if (rules.deadPrefixes.some((prefix) => name.startsWith(prefix))) continue
  deadClasses.add(name)
  for (const place of places) record('A-DEAD', place.file, place.line, `class .${name} is defined and never named in TS or TSX`)
}

const measured = Object.fromEntries(COUNT_KEYS.map((key) => [key, found[key].length]))
measured['A-ONE'] = new Set(found['A-ONE'].map((item) => item.file)).size
measured['A-DEAD'] = deadClasses.size

let failed = false
for (const key of COUNT_KEYS) {
  const limit = rules.counts[key]
  const count = measured[key]
  if (count > limit) {
    failed = true
    const lines = found[key]
      .slice()
      .sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1))
      .map((item) => `${item.file}:${item.line} ${key.split('.')[0]} ${item.what}`)
    process.stderr.write(`${lines.join('\n')}\n`)
    process.stderr.write(`FAIL ${key}: ${count} found, the number recorded is ${limit}\n`)
  } else if (count < limit) {
    process.stdout.write(`ok ${key}: ${count} found, below the recorded ${limit}; lower the number to ${count}\n`)
  } else {
    process.stdout.write(`ok ${key}: ${count}\n`)
  }
}

process.exitCode = failed ? 1 : 0
