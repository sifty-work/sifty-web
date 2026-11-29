import { Tile } from '../api/client.ts'

export type MarkKind = 'ok' | 'low' | 'no' | 'none' | 'unknown'

const CHECK_PATH = 'M3.5 8.5l3 3 6-7'
const CROSS_PATH = 'M4.5 4.5l7 7M11.5 4.5l-7 7'

export function Mark({ kind, label }: { kind?: MarkKind, label?: string }) {
  if (!kind) return <span className="ov-mark" />
  const hint = label ? { title: label, 'aria-label': label, role: 'img' } : { 'aria-hidden': true }
  if (kind === 'none' || kind === 'unknown') return <span className={`ov-mark ${kind}`} {...hint}>{kind === 'none' ? '–' : '?'}</span>
  return (
    <span className={`ov-mark ${kind}`} {...hint}>
      <svg viewBox="0 0 16 16">
        <path d={kind === 'no' ? CROSS_PATH : CHECK_PATH} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

const KEY = ['Money', 'Location', 'Work mode', 'Contract']
const FACTS = ['Experience', 'Seniority', 'Company stage', 'Domain', 'Apply by', 'Contract length', 'Citizenship or clearance', 'Relocation', 'Visa']
const NAME_AFTER_VALUE: Record<string, string> = { Seniority: 'level', Money: 'pay', Contract: 'engagement' }

function isStated(tile: Tile): boolean {
  return tile.value.trim() !== '' && tile.value !== 'Not stated'
}

function isPlaceOfWork(tile: Tile): boolean {
  return tile.name === 'Work authorization' && isStated(tile) && tile.value !== 'No restriction'
}

function isMatch(tile: Tile): boolean {
  return isStated(tile) && tile.verdict === '✓'
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function markOf(tile: Tile): MarkKind | undefined {
  if (!isStated(tile)) return undefined
  if (tile.bucket === 'never' || tile.verdict === '✕') return 'no'
  if (tile.bucket === 'unwanted' || tile.verdict === '≈') return 'low'
  return tile.verdict === '✓' ? 'ok' : undefined
}

const DATE_LABEL = /^(Published|Source date) (.*)$/

const DAY_MS = 86_400_000

function ageClass(publishedAt?: string): string {
  const days = publishedAt ? (Date.now() - Date.parse(publishedAt)) / DAY_MS : 0
  return days > 30 ? 'ov-age stale' : days > 14 ? 'ov-age old' : 'ov-age'
}

export function FitFacts({ tiles, published, publishedAt }: { tiles: Tile[], published: string, publishedAt?: string }) {
  const [, dateName, date] = DATE_LABEL.exec(published) ?? []
  const [day, age] = (date ?? '').split(' · ')
  return (
    <dl className="ov-facts">
      {tiles.filter((tile) => KEY.includes(tile.name)).map((tile) => {
        const stated = isStated(tile)
        const kind = markOf(tile)
        return (
          <div key={tile.name}>
            <dt>{tile.name}</dt>
            <dd className={stated ? undefined : 'unknown'} title={tile.full}>
              {stated ? capitalised(tile.value) : 'Not stated'}
              {tile.converted && <span className="ov-approx">{tile.converted}</span>}
              {kind && <Mark kind={kind} label={(tile.verdict === '≈' || tile.verdict === '✕') && tile.line ? tile.line : undefined} />}
            </dd>
          </div>
        )
      })}
      {date && (
        <div>
          <dt>{dateName}</dt>
          <dd><span>{age ? <>{day} · <span className={ageClass(publishedAt)}>{age}</span></> : <span className={ageClass(publishedAt)}>{day}</span>}</span></dd>
        </div>
      )}
    </dl>
  )
}

function lineOrder(a: Tile, b: Tile): number {
  return Number(b.verdict === '✕') - Number(a.verdict === '✕')
}

export function KeyFacts({ tiles }: { tiles: Tile[] }) {
  const rest = tiles.filter((tile) => !KEY.includes(tile.name))
  const facts = [...rest.filter((tile) => !FACTS.includes(tile.name)), ...rest.filter((tile) => FACTS.includes(tile.name))]
  const matching = [...tiles.filter((tile) => KEY.includes(tile.name)), ...facts].filter(isMatch)
  const toCheck = facts.filter((tile) => !isMatch(tile)).sort(lineOrder)
  if (matching.length + toCheck.length === 0) return null

  return (
    <div className="ov-pair">
      {matching.length > 0 && (
        <div>
          <h2>You match</h2>
          <ul className="ov-lines">
            {matching.map((tile) => (
              <li key={tile.name}>
                <Mark kind="ok" />
                <span className="ov-line-text">
                  {isPlaceOfWork(tile) ? `Work authorization in ${tile.value}` : <><b>{capitalised(tile.value)}</b> {NAME_AFTER_VALUE[tile.name] ?? tile.name.toLowerCase()}</>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {toCheck.length > 0 && (
        <div>
          <h2>Check yourself</h2>
          <ul className="ov-lines">
            {toCheck.map((tile) => (
              <li key={tile.name}>
                <Mark kind={tile.verdict === '✕' ? 'no' : isStated(tile) && tile.verdict === '–' ? 'none' : 'unknown'} />
                <span className="ov-line-text">
                  {isPlaceOfWork(tile) ? `Work authorization in ${tile.value}` : <>{tile.name} {isStated(tile) ? <b>{capitalised(tile.value)}</b> : <span className="ov-muted">not stated</span>}</>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

const FIT_WORDS = [
  { min: 85, label: 'Excellent fit' },
  { min: 75, label: 'Strong fit' },
  { min: 55, label: 'Partial fit' },
  { min: 30, label: 'Weak fit' },
  { min: 0, label: 'Poor fit' },
]

export function FitScore({ score }: { score: number }) {
  const word = FIT_WORDS.find((entry) => score >= entry.min) ?? FIT_WORDS[FIT_WORDS.length - 1]
  return (
    <div className="ov-score">
      <div className="ov-score-n">{score}</div>
      <span>{word.label}</span>
    </div>
  )
}
