import { useMemo, useState, type ReactNode } from 'react'
import { OptionList, useOptionList } from './OptionList.tsx'
import { Frow, Row, Seg } from './ProfileLayout.tsx'

export const BUCKETS = ['preferred', 'possible', 'unwanted', 'never'] as const
export type Bucket = (typeof BUCKETS)[number]
export type Lists<T = string> = Record<Bucket, T[]>
type Option = { value: string; label: string }

const NAME: Record<Bucket, string> = { preferred: 'Prefer', possible: 'Fine', unwanted: 'Avoid', never: 'Never' }
const LEVELS: [string, string][] = [...BUCKETS.map((b): [string, string] => [b, NAME[b]]), ['', '—']]

export function mapLists<A, B>(l: Lists<A>, f: (v: A[]) => B[]): Lists<B> {
  return { preferred: f(l.preferred), possible: f(l.possible), unwanted: f(l.unwanted), never: f(l.never) }
}

export function toLists<T = string>(b?: Partial<Lists<T>> | null): Lists<T> {
  return mapLists({ preferred: b?.preferred ?? [], possible: b?.possible ?? [], unwanted: b?.unwanted ?? [], never: b?.never ?? [] }, (v) => v)
}

export function fromLists<T>(l: Lists<T>): Partial<Lists<T>> {
  return Object.fromEntries(BUCKETS.filter((b) => l[b].length).map((b) => [b, l[b]]))
}

function move(l: Lists, value: string, bucket: string): Lists {
  const next = mapLists(l, (v) => v.filter((x) => x !== value))
  if (bucket) next[bucket as Bucket] = [...next[bucket as Bucket], value]
  return next
}

export type GoalRow = {
  key: string; title: string; lists: Lists; onChange: (l: Lists) => void; from?: string
  options?: Option[]; suggest?: GeoItem[]; known?: (v: string) => boolean; summary?: ReactNode; extra?: ReactNode
}

export type GeoItem = { code: string; label: string; group: 'region' | 'country' }

export function CountryTypeahead({ value, onChange, label, allItems, placeholder }: {
  value: string; onChange: (v: string) => void; label: string; allItems: GeoItem[]; placeholder?: string
}) {
  const [text, setText] = useState(() => {
    const found = allItems.find((i) => i.code === value)
    return found ? found.label : value
  })
  const [shownValue, setShownValue] = useState(value)
  if (shownValue !== value) {
    setShownValue(value)
    const found = allItems.find((i) => i.code === value)
    setText(found ? found.label : value)
  }

  const matches = useMemo(() => {
    if (!text.trim()) return allItems.slice(0, 50)
    const q = text.toLowerCase()
    return allItems.filter((i) => i.label.toLowerCase().includes(q) || i.code.toLowerCase().includes(q)).slice(0, 60)
  }, [text, allItems])

  const list = useOptionList(matches, (item) => { onChange(item.code); setText(item.label) })

  function handleBlur() {
    list.hide()
    const found = allItems.find((i) => i.label.toLowerCase() === text.toLowerCase())
    if (found) onChange(found.code)
    else if (text.trim()) onChange(text.trim())
  }

  return <div className="country-typeahead">
    <input aria-label={label} aria-autocomplete="list" aria-expanded={list.open}
      value={text} placeholder={placeholder ?? 'Country or region…'}
      onChange={(e) => { setText(e.target.value); list.show() }}
      onFocus={list.show} onBlur={handleBlur} onKeyDown={list.onKey}/>
    <OptionList {...list.listProps} label={label} itemKey={(i) => i.code} render={(i) => i.label} selected={(i) => i.code === value}/>
  </div>
}

export function GoalList({ rows }: { rows: GoalRow[] }) {
  const [open, setOpen] = useState<string | null>(null)
  const [bucket, setBucket] = useState('preferred')

  return <div className="pf-rows">{rows.map((row) => {
    const label = (v: string) => row.options?.find((o) => o.value === v)?.label ?? v
    const listed = BUCKETS.flatMap((b) => row.lists[b])
    const ordered = (b: Bucket) => row.options ? row.options.map((o) => o.value).filter((v) => row.lists[b].includes(v)) : row.lists[b]
    const shown = BUCKETS.filter((b) => row.lists[b].length)
    const editing = open === row.key
    return <div key={row.key} className={`pf-goal${editing ? ' editing' : ''}`}>
      <Row label={row.title} hint={row.from === undefined ? undefined : `from ${row.from || 'your first profile'}`} tone={row.from === undefined ? undefined : 'dim'}
        onOpen={() => setOpen(editing ? null : row.key)}>
        {shown.map((b) => <span key={b} className="pf-lv"><i>{NAME[b]}</i>{ordered(b).map(label).join(', ')}</span>)}
        {row.summary}
        {shown.length || row.summary ? null : <span className="pf-none">No preference</span>}
      </Row>
      {editing ? <div className="pf-gedit">
        {(row.options?.map((o) => o.value) ?? listed).map((v) => <div key={v} className="pf-gopt">
          <span className={row.known && !row.known(v) ? 'invalid' : undefined} title={row.known && !row.known(v) ? 'Not a known place: it matches nothing' : undefined}>{label(v)}</span>
          <Seg label={`${row.title}, ${label(v)}`} value={BUCKETS.find((b) => row.lists[b].includes(v)) ?? ''} options={LEVELS}
            onChange={(b) => row.onChange(move(row.lists, v, b))}/>
        </div>)}
        {row.suggest ? <Frow label="Add">
          <CountryTypeahead value="" label={`Add to ${row.title}`} placeholder="Add a country, region or city"
            allItems={row.suggest.filter((i) => !listed.includes(i.label))}
            onChange={(v) => row.onChange(move(row.lists, row.suggest?.find((i) => i.code === v)?.label ?? v, bucket))}/>
          <Seg label="Add as" value={bucket} options={LEVELS.slice(0, 4)} onChange={setBucket}/>
        </Frow> : null}
        {row.extra}
        <div className="pf-gdone"><button type="button" onClick={() => setOpen(null)}>Done</button></div>
      </div> : null}
    </div>
  })}</div>
}
