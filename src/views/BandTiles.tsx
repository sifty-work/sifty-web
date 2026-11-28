import { Tile } from '../api/client.ts'

export type MarkKind = 'ok' | 'low' | 'no'

const CHECK_PATH = 'M3.5 8.5l3 3 6-7'
const CROSS_PATH = 'M4.5 4.5l7 7M11.5 4.5l-7 7'

export function Mark({ kind }: { kind?: MarkKind }) {
  if (!kind) return <span className="ov-mark" />
  return (
    <span className={`ov-mark ${kind}`} aria-hidden="true">
      <svg viewBox="0 0 16 16">
        <path d={kind === 'no' ? CROSS_PATH : CHECK_PATH} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

const KEY = ['Money', 'Location', 'Work mode', 'Contract']
const FACTS = ['Experience', 'Seniority', 'Company stage', 'Domain', 'Apply by', 'Contract length', 'Citizenship or clearance', 'Relocation', 'Visa']
const NAME_AFTER_VALUE: Record<string, string> = { Seniority: 'level' }

const NOT_VALUES = ['Not stated', 'Not checked']

function isStated(tile: Tile): boolean {
  return tile.value.trim() !== '' && !NOT_VALUES.includes(tile.value)
}

function isPlaceOfWork(tile: Tile): boolean {
  return tile.name === 'Work authorization' && isStated(tile) && tile.value !== 'No restriction'
}

function isMatch(tile: Tile): boolean {
  return isStated(tile) && (tile.verdict === '✓' || tile.verdict === '–')
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function markOf(tile: Tile): MarkKind | undefined {
  if (!isStated(tile)) return undefined
  if (tile.bucket === 'never' || tile.verdict === '✕') return 'no'
  if (tile.bucket === 'unwanted') return 'low'
  return tile.verdict === '✓' ? 'ok' : undefined
}

export function FitFacts({ tiles }: { tiles: Tile[] }) {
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
              {kind && <Mark kind={kind} />}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function lineOrder(a: Tile, b: Tile): number {
  return Number(b.verdict === '✕') - Number(a.verdict === '✕')
}

export function KeyFacts({ tiles }: { tiles: Tile[] }) {
  const rest = tiles.filter((tile) => !KEY.includes(tile.name))
  const facts = [...rest.filter((tile) => !FACTS.includes(tile.name)), ...rest.filter((tile) => FACTS.includes(tile.name))]
  const matching = facts.filter(isMatch)
  const toCheck = facts.filter((tile) => !isMatch(tile)).sort(lineOrder)
  if (facts.length === 0) return null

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
                <Mark kind={isStated(tile) && tile.verdict === '✕' ? 'no' : undefined} />
                <span className="ov-line-text">
                  {isPlaceOfWork(tile) ? `Work authorization in ${tile.value}` : (
                    <>
                      {tile.name}{' '}
                      {isStated(tile) ? <b>{capitalised(tile.value)}</b> : <span className="ov-muted">{tile.value.trim() ? tile.value.toLowerCase() : 'not stated'}</span>}
                    </>
                  )}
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
