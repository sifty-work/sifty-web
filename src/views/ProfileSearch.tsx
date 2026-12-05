import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  AvailabilitySection, DemographicsSection, ExperienceSection, LanguagesSection, OtherRequirementsSection, SkillsSection,
} from './ProfileDetails.tsx'
import {
  addExclusion, getExclusions, getProfileReach, getRoleTitles, removeExclusion,
  type Exclusion, type Location, type MeData, type MePatchReq, type ProfileDetailResp, type ProfilePatchReq, type ProfileReachResp, type RoleTitle, type WorkAuthorization,
} from '../api/client.ts'
import { announce, describe, failure, retract } from '../state/messages.ts'
import { usePhone } from '../state/phone.ts'
import { countryName, geoLabel, labelOf, regionLabel } from '../state/profile.ts'
import { BUCKETS, CountryTypeahead, GoalList, fromLists, mapLists, toLists, type GeoItem, type GoalRow, type Lists } from './GoalsTable.tsx'
import { OptionList, useOptionList } from './OptionList.tsx'
import { Chip, Editable, Frow, None, Part, Pick, Row, Seg, orNull } from './ProfileLayout.tsx'
import { type ProfilePageData, useSectionEditor } from './ProfilePage.tsx'
import { number } from './format.ts'

function fmtMoney(amount: number | null | undefined, currency: string | null | undefined): string {
  if (amount == null) return ''
  if (!currency) return amount.toLocaleString()
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount) }
  catch { return `${currency} ${amount.toLocaleString()}` }
}

function range(a: number | null | undefined, b: number | null | undefined, currency: string | null | undefined): string {
  return a != null && b != null ? `${fmtMoney(a, currency)} – ${b.toLocaleString()}` : fmtMoney(a ?? b, currency)
}

function useGeoItems(ref: ProfilePageData['ref']) {
  return useMemo<GeoItem[]>(() => {
    if (!ref) return []
    const regions: GeoItem[] = ref.regions.map((r) => ({
      code: r.name, label: regionLabel(r), group: 'region' as const,
    }))
    const countries: GeoItem[] = ref.countries.map((c) => ({
      code: c.code, label: c.name, group: 'country' as const,
    }))
    return [...regions, ...countries]
  }, [ref])
}

const CRITERIA = [
  { key: 'workMode', title: 'Work mode', options: 'workModes' },
  { key: 'engagementType', title: 'Engagement', options: 'engagement' },
  { key: 'workingTime', title: 'Hours', options: 'workingTime' },
  { key: 'domain', title: 'Domain', options: 'domains' },
] as const

type Crit = (typeof CRITERIA)[number]['key'] | 'locations'

function omit<T extends object>(o: T, key: keyof T): T {
  const { [key]: _, ...rest } = o
  return rest as T
}

function placeBook(items: GeoItem[], ref: ProfilePageData['ref'], saved: Location[]) {
  const text = (l: Location) => geoLabel(l, ref?.countries ?? [], ref?.regions ?? [])
  const origin = new Map(saved.map((l) => [text(l), l]))
  const find = (t: string) => items.find((i) => i.label.toLowerCase() === t.trim().toLowerCase() || i.code.toLowerCase() === t.trim().toLowerCase())
  const loc = (t: string): Location => {
    const whole = find(t)
    const cut = t.lastIndexOf(',')
    const tail = cut > 0 ? find(t.slice(cut + 1)) : undefined
    if (whole) return { country: whole.code }
    return origin.get(t) ?? (tail ? { country: tail.code, city: t.slice(0, cut).trim() } : { country: t })
  }
  return { text, loc, known: (t: string) => items.some((i) => i.code.toLowerCase() === loc(t).country.toLowerCase()) }
}

function GoalsSection({ data }: { data: ProfilePageData }) {
  const phone = usePhone()
  const { profile, inherited, firstProfileName, ref } = data
  const eff = profile?.effective
  const items = useGeoItems(ref)
  const book = placeBook(items, ref, eff?.locations ? BUCKETS.flatMap((b) => eff.locations?.[b] ?? []) : [])
  const [pending, setPending] = useState<Partial<Record<Crit, Lists>>>({})

  const saved: Record<Crit, Lists> = {
    workMode: toLists(eff?.workMode), engagementType: toLists(eff?.engagementType), workingTime: toLists(eff?.workingTime), domain: toLists(eff?.domain),
    locations: mapLists(toLists<Location>(eff?.locations), (v) => v.map(book.text)),
  }
  const cur = { ...saved, ...pending }

  const queue = useRef(Promise.resolve())
  function enqueue(patch: ProfilePatchReq, fail: string, done: () => void) {
    queue.current = queue.current
      .then(() => data.saveProfile(patch))
      .then(() => retract('goals'), (e) => announce(failure(e, fail), 'goals'))
      .finally(done)
  }

  function change(key: Crit, lists: Lists) {
    setPending((p) => ({ ...p, [key]: lists })); retract('goals')
    const value = key === 'locations' ? fromLists(mapLists(lists, (v) => v.map(book.loc))) : fromLists(lists)
    enqueue({ [key]: value } as ProfilePatchReq, 'Could not save the goals', () => setPending((p) => (p[key] === lists ? omit(p, key) : p)))
  }

  function saveHours(key: string, value: string) {
    const h = { weekly: eff?.hours?.weekly ?? null, weeklyMin: eff?.hours?.weeklyMin ?? null, weeklyMax: eff?.hours?.weeklyMax ?? null, [key]: value ? Number(value) : null }
    enqueue({ hours: h }, 'Could not save the hours', () => {})
  }

  const from = (key: string) => (inherited.has(key) ? firstProfileName() : undefined)
  const part = BUCKETS.some((b) => b !== 'never' && cur.workingTime[b].includes('part_time'))
  const h = eff?.hours
  const hours = [h?.weekly ? `${h.weekly} h a week` : '', h?.weeklyMin ? `min ${h.weeklyMin}` : '', h?.weeklyMax ? `max ${h.weeklyMax}` : ''].filter(Boolean).join(' · ')
  const hoursFields = ([['weekly', 'Hours a week'], ['weeklyMin', 'Minimum hours'], ['weeklyMax', 'Maximum hours']] as const).map(([k, label], i) => {
    const v = eff?.hours?.[k]
    return <Frow key={`${k}${v}`} label={label} hint={i === 0 && inherited.has('hours') ? `from ${firstProfileName() || 'your first profile'}` : undefined}>
      <input className="pf-in pf-num" type="number" min={1} max={40} aria-label={label} defaultValue={v ?? ''}
        onBlur={(e) => { if (e.target.value !== String(v ?? '')) saveHours(k, e.target.value) }}/>
    </Frow>
  })
  const rows: GoalRow[] = [
    ...CRITERIA.map((c): GoalRow => ({
      key: c.key, title: c.title, lists: cur[c.key], options: ref?.options[c.options] ?? [], from: from(c.key),
      onChange: (l: Lists) => change(c.key, l),
      ...(c.key === 'workingTime' && part ? { summary: hours ? <span className="pf-lv"><i>Hours</i>{hours}</span> : null, extra: hoursFields } : {}),
    })),
    { key: 'locations', title: 'Location', lists: cur.locations, from: from('locations'), suggest: items, known: book.known, onChange: (l: Lists) => change('locations', l) },
  ]

  return <Part title="Goals" text={`What raises the fit and what lowers it. ${phone ? 'Tap' : 'Click'} a row to change it.`}>
    <GoalList rows={rows}/>
  </Part>
}

function Tags({ label, values, placeholder, hint, onChange, suggest }: {
  label: string; values: string[]; placeholder: string; hint: string; onChange: (v: string[]) => void; suggest?: boolean
}) {
  const [text, setText] = useState('')
  const [titles, setTitles] = useState<{ q: string; list: RoleTitle[] }>({ q: '', list: [] })
  const wanted = suggest && text.replace(/\s/g, '').length >= 2
  useEffect(() => {
    if (!wanted) return
    let current = true
    const timer = setTimeout(() => {
      getRoleTitles(text.trim()).then((list) => current && setTitles({ q: text.trim(), list }), () => current && setTitles({ q: text.trim(), list: [] }))
    }, 250)
    return () => { current = false; clearTimeout(timer) }
  }, [wanted, text])
  const have = new Set(values.map((v) => v.toLowerCase()))
  const list = useOptionList(wanted && titles.q === text.trim() ? titles.list.filter((t) => !have.has(t.title.toLowerCase())).slice(0, 8) : [], (t) => { onChange([...values, t.title]); setText('') })
  function add(raw: string) {
    const next = [...values]
    for (const item of raw.split(/[\n,]/).map((s) => s.trim()).filter(Boolean)) if (!have.has(item.toLowerCase())) { have.add(item.toLowerCase()); next.push(item) }
    if (next.length !== values.length) onChange(next)
    setText('')
  }
  return <Frow label={label} hint={hint}>
    {values.map((v) => <Chip key={v} label={v} onRemove={() => onChange(values.filter((x) => x !== v))}>{v}</Chip>)}
    <span className="pf-suggest"><input className="pf-in pf-add" aria-label={label} placeholder={placeholder} value={text}
      onChange={(e) => { const n = e.target.value; if (/[,\n]/.test(n)) add(n); else { setText(n); list.show() } }}
      onKeyDown={(e) => {
        if (list.onKey(e)) return
        if ((e.key === 'Enter' || e.key === 'Tab') && text.trim()) { e.preventDefault(); add(text) }
        else if (e.key === 'Backspace' && !text && values.length) onChange(values.slice(0, -1))
      }}
      onPaste={(e) => { const p = e.clipboardData.getData('text'); if (/[,\n]/.test(p)) { e.preventDefault(); add(text + p) } }}
      onBlur={() => { list.hide(); add(text) }}/>
    <OptionList {...list.listProps} label={`${label} suggestions`} itemKey={(t) => t.title}
      render={(t) => <>{t.title} · <small>{t.count}</small></>}/></span>
  </Frow>
}

function SearchSection({ data }: { data: ProfilePageData }) {
  const { profile } = data
  const eff = profile?.effective
  const [reach, setReach] = useState<ProfileReachResp | null>(null)
  const id = profile?.id
  const terms = JSON.stringify([eff?.targetRoles, eff?.keywords, eff?.allOf])

  const [stamp, setStamp] = useState(0)
  useEffect(() => {
    if (id == null) return
    let live = true
    void getProfileReach(id).then((r) => { if (live) setReach(r) })
      .catch((e) => announce(failure(`The search counts could not be loaded. ${describe(e, '')}`.trim()), 'search-reach'))
    return () => { live = false }
  }, [id, terms, stamp])
  const [f, setF] = useState<{ roles: string[]; words: string[]; all: string[] }>({ roles: [], words: [], all: [] })
  const [except, setExcept] = useState<Exclusion[]>([])

  useEffect(() => {
    if (!profile) return
    void getExclusions(profile.id).then((r) => setExcept(r.exclusions.filter((e) => e.kind === 'word')))
      .catch((e) => announce(failure(`The blacklisted words could not be loaded. ${describe(e, '')}`.trim()), 'excluded-words'))
  }, [profile])

  const editor = useSectionEditor(
    () => setF({ roles: eff?.targetRoles ?? [], words: eff?.keywords ?? [], all: eff?.allOf ?? [] }),
    () => data.saveProfile({ targetRoles: orNull(f.roles), keywords: orNull(f.words), allOf: orNull(f.all) }),
  )

  async function changeExcept(next: string[]) {
    if (!profile) return
    retract('excluded-words')
    const words = (r: { exclusions: Exclusion[] }) => r.exclusions.filter((e) => e.kind === 'word')
    try {
      let list = except
      for (const v of next.filter((x) => !list.some((e) => e.value === x))) list = words(await addExclusion('word', v, profile.id))
      for (const e of list.filter((x) => !next.includes(x.value))) list = words(await removeExclusion(e.id, profile.id))
      setExcept(list)
      setStamp((n) => n + 1)
    } catch (e) { announce(failure(e, 'Could not change the blacklisted words'), 'excluded-words') }
  }

  const count = (counts: { term: string; count: number }[] | undefined, t: string) => counts?.find((c) => c.term === t.trim())?.count
  const line = (v?: string[], counts?: { term: string; count: number }[]) => v?.length
    ? v.map((t, i) => {
      const n = count(counts, t)
      return <span key={t}>{i ? ', ' : ''}{t}{n == null ? null : <i className="pf-count">{number(n)}</i>}</span>
    })
    : <None/>

  return <Editable title="Search" text="What Sifty looks for when it collects vacancies for this profile." editor={editor}
    rows={<>
      <Row label="Roles" hint="in the title">{line(eff?.targetRoles, reach?.roles)}</Row>
      <Row label="Words" hint="anywhere in the listing">{line(eff?.keywords, reach?.keywords)}</Row>
      <Row label="All of these">{line(eff?.allOf, reach?.allOf)}</Row>
      <Row label="Except">{line(except.map((e) => e.value))}</Row>
    </>}
    after={reach ? <p className="pf-hint pf-reach">{`${number(reach.unseen)} of ${number(reach.total)} collected roles match no profile's search`}</p> : null}
    form={<>
      <Tags label="Roles" suggest values={f.roles} placeholder="Add a role" hint="looked for in the title" onChange={(roles) => setF((x) => ({ ...x, roles }))}/>
      <Tags label="Words" values={f.words} placeholder="Add a word" hint="at least one must appear; when roles are set, the title must also hold one" onChange={(words) => setF((x) => ({ ...x, words }))}/>
      <Tags label="All of these" values={f.all} placeholder="Add a term" hint="every term must appear in the listing" onChange={(all) => setF((x) => ({ ...x, all }))}/>
      <Tags label="Except" values={except.map((e) => e.value)} placeholder="Add a word" hint="hides a listing when found in its title or company; applies at once" onChange={(v) => void changeExcept(v)}/>
    </>}/>
}

const PERIODS = [{ value: 'month', label: 'a month' }, { value: 'year', label: 'a year' }]
const TAXES = [{ value: 'gross', label: 'before taxes' }, { value: 'net', label: 'after taxes' }]

type Form = {
  min: string; target: string; currency: string; period: string; tax: string; crypto: string; equity: boolean
  drMin: string; drTarget: string; drCurrency: string
  city: string; country: string; relocation: string; places: string[]; zones: string[]; auths: WorkAuthorization[]
}

function formOf(eff: ProfileDetailResp['effective'] | undefined, me: MeData | null): Form {
  const c = eff?.compensation
  const n = (v?: number | null) => (v == null ? '' : String(v))
  return {
    min: n(c?.cashMin), target: n(c?.cashTarget), currency: c?.currency ?? '', period: c?.period ?? '', tax: c?.grossNet ?? '',
    crypto: c?.crypto ?? '', equity: c?.equityOnTop ?? false,
    drMin: n(c?.dayRates?.min), drTarget: n(c?.dayRates?.target), drCurrency: c?.dayRates?.currency ?? '',
    city: me?.currentLocation?.city ?? '', country: me?.currentLocation?.country ?? '', relocation: eff?.relocation ?? '', places: eff?.relocationPlaces ?? [],
    zones: eff?.timeZones ?? [], auths: me?.workAuthorizations ?? [],
  }
}

function PlaceChips({ values, items, place, addLabel, onChange, extra }: {
  values: string[]; items: GeoItem[]; place: (code: string) => string; addLabel: string; onChange: (values: string[]) => void; extra?: (code: string) => ReactNode
}) {
  return <>
    {values.map((v) => <Chip key={v} label={place(v)} onRemove={() => onChange(values.filter((x) => x !== v))}>{place(v)}{extra?.(v)}</Chip>)}
    <CountryTypeahead value="" allItems={items.filter((i) => !values.includes(i.code))} label={addLabel} placeholder={addLabel}
      onChange={(v) => { if (v && !values.includes(v)) onChange([...values, v]) }}/>
  </>
}

function MoneySection({ data }: { data: ProfilePageData }) {
  const { profile, me, ref, inherited, firstProfileName } = data
  const eff = profile?.effective
  const opts = ref?.options
  const [f, setF] = useState<Form>(() => formOf(eff, me))
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }))
  const num = (s: string) => (s ? Number(s) : null)
  const currencies = (opts?.currencies ?? []).map((o) => ({ value: o.value, label: o.value }))

  const editor = useSectionEditor(() => setF(formOf(eff, me)), async () => {
    const min = num(f.min), target = num(f.target), drMin = num(f.drMin), drTarget = num(f.drTarget)
    const hasComp = min != null || target != null || f.currency || f.period
    await data.saveProfile({
      compensation: hasComp ? {
        cashMin: min, cashTarget: target, currency: f.currency || undefined, period: f.period || undefined, grossNet: f.tax || undefined,
        crypto: f.crypto || undefined, equityOnTop: f.equity || null,
        dayRates: drMin != null || drTarget != null ? { min: drMin, target: drTarget, currency: f.drCurrency || undefined } : null,
      } : null,
    } as ProfilePatchReq)
  })

  const c = eff?.compensation
  const paid = (c?.cashMin != null || c?.cashTarget != null)
  const day = c?.dayRates && (c.dayRates.min != null || c.dayRates.target != null) ? c.dayRates : null

  return <Editable title="Money" text="Used for the fit and to answer application forms." editor={editor}
    rows={<>
      <Row label="Salary" hint={inherited.has('compensation') ? `from ${firstProfileName() || 'your first profile'}` : undefined} tone={inherited.has('compensation') ? 'dim' : undefined}>
        {paid ? <><b>{range(c?.cashMin, c?.cashTarget, c?.currency)}</b>{` ${[PERIODS.find((p) => p.value === c?.period)?.label, TAXES.find((t) => t.value === c?.grossNet)?.label].filter(Boolean).join(', ')}`}</> : <None/>}
      </Row>
      <Row label="Day rate">{day ? <b>{range(day.min, day.target, day.currency)}</b> : <None/>}</Row>
      <Row label="Payment">{[labelOf(opts?.paymentMethods ?? [], c?.crypto || 'crypto_accepted'), c?.equityOnTop ? 'equity or tokens welcome on top of base pay' : ''].filter(Boolean).join(' · ')}</Row>
    </>}
    form={<>
      <Frow label="Salary">
        <span className="pf-pair">
          <input className="pf-in" type="number" min={0} aria-label="Minimum salary" value={f.min} onChange={(e) => set({ min: e.target.value })}/><span>–</span>
          <input className="pf-in" type="number" min={0} aria-label="Desired salary" value={f.target} onChange={(e) => set({ target: e.target.value })}/>
        </span>
        <Pick label="Currency" blank="Currency" value={f.currency} options={currencies} onChange={(currency) => set({ currency })}/>
        <Pick label="Period" blank="Period" value={f.period} options={PERIODS} onChange={(period) => set({ period })}/>
        <Pick label="Taxes" blank="Taxes" value={f.tax} options={TAXES} onChange={(tax) => set({ tax })}/>
      </Frow>
      <Frow label="Day rate">
        <span className="pf-pair">
          <input className="pf-in" type="number" min={0} aria-label="Minimum day rate" value={f.drMin} onChange={(e) => set({ drMin: e.target.value })}/><span>–</span>
          <input className="pf-in" type="number" min={0} aria-label="Target day rate" value={f.drTarget} onChange={(e) => set({ drTarget: e.target.value })}/>
        </span>
        <Pick label="Day rate currency" blank="Currency" value={f.drCurrency} options={currencies} onChange={(drCurrency) => set({ drCurrency })}/>
        <small className="pf-hint">a day</small>
      </Frow>
      <Frow label="Payment">
        <Seg label="Payment method" value={f.crypto || 'crypto_accepted'} options={(opts?.paymentMethods ?? []).map((o): [string, string] => [o.value, o.label])} onChange={(crypto) => set({ crypto })}/>
      </Frow>
      <Frow label="Equity, tokens">
        <Seg label="Equity or tokens" value={f.equity ? 'top' : ''} options={[['', 'No'], ['top', 'On top of base pay']]} onChange={(v) => set({ equity: v === 'top' })}/>
      </Frow>
    </>}/>
}

function PlaceSection({ data }: { data: ProfilePageData }) {
  const { profile, me, ref } = data
  const eff = profile?.effective
  const opts = ref?.options
  const items = useGeoItems(ref)
  const [f, setF] = useState<Form>(() => formOf(eff, me))
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }))

  const editor = useSectionEditor(() => setF(formOf(eff, me)), async () => {
    await Promise.all([
      data.saveProfile({ relocation: f.relocation || null, relocationPlaces: f.relocation === 'places' ? f.places : null, timeZones: orNull(f.zones) } as ProfilePatchReq),
      data.saveMe({
        currentLocation: f.country ? { country: f.country, city: f.city || undefined } : null, workAuthorizations: orNull(f.auths),
      } as MePatchReq),
    ])
  })

  const place = (l: Location) => geoLabel(l, ref?.countries ?? [], ref?.regions ?? [])
  const zone = (code: string) => ref?.timeZoneBands.find((b) => b.code === code)?.label ?? code
  const can = (me?.workAuthorizations ?? []).map((w) => place({ country: w.country }) + (w.status && w.status !== 'eligible' ? ` (${labelOf(opts?.workAuthorization ?? [], w.status)})` : '')).join(', ')
  const lives = me?.currentLocation?.country ? place(me.currentLocation) : ''
  const placeName = (code: string) => ref?.regions.find((r) => r.name.toUpperCase() === code.toUpperCase() || r.code.toUpperCase() === code.toUpperCase())?.name ?? countryName(ref?.countries ?? [], code)
  const relocation = { no: 'not open to relocation', yes: 'open to relocation anywhere' }[eff?.relocation ?? ''] ??
    (eff?.relocation === 'places' && eff.relocationPlaces?.length ? `open to relocation to ${eff.relocationPlaces.map(placeName).join(', ')}` : '')

  return <Editable title="Place" text="Used for the fit, the Shortlist check and application forms." editor={editor}
    rows={<>
      <Row label="Lives in">{lives ? <b>{lives}</b> : <None/>}</Row>
      <Row label="Relocation">{relocation || <None/>}</Row>
      <Row label="Can work in">{can || <None/>}</Row>
      <Row label="Time zones">{eff?.timeZones?.length ? eff.timeZones.map(zone).join(', ') : <None/>}</Row>
    </>}
    form={<>
      <Frow label="Lives in">
        <span className="pf-pair">
          <input className="pf-in" aria-label="City" placeholder="City" value={f.city} onChange={(e) => set({ city: e.target.value })}/><span/>
          <CountryTypeahead value={f.country} allItems={items} label="Country" placeholder="Country" onChange={(country) => set({ country })}/>
        </span>
      </Frow>
      <Frow label="Relocation">
        <Seg label="Willing to relocate" value={f.relocation} options={(opts?.relocation ?? []).map((o): [string, string] => [o.value, o.label])}
          onChange={(v) => set({ relocation: v === f.relocation ? '' : v })}/>
      </Frow>
      {f.relocation === 'places' ? <Frow label="Relocation places">
        <PlaceChips values={f.places} items={items} place={(c) => place({ country: c })} addLabel="Add a relocation place" onChange={(places) => set({ places })}/>
      </Frow> : null}
      <Frow label="Can work in">
        <PlaceChips values={f.auths.map((w) => w.country)} items={items} place={(c) => place({ country: c })} addLabel="Add a country or region"
          onChange={(codes) => set({ auths: codes.map((c) => f.auths.find((w) => w.country === c) ?? { country: c }) })}
          extra={(c) => {
            const w = f.auths.find((x) => x.country === c)
            return w ? <Pick label={`${place({ country: c })} status`} blank="Status" value={w.status ?? ''} options={opts?.workAuthorization ?? []}
              onChange={(status) => set({ auths: f.auths.map((x) => x === w ? { ...w, status: status || undefined } : x) })}/> : null
          }}/>
      </Frow>
      <Frow label="Time zones">
        {f.zones.map((z) => <Chip key={z} label={zone(z)} onRemove={() => set({ zones: f.zones.filter((x) => x !== z) })}>{zone(z)}</Chip>)}
        <Pick label="Add a time zone" blank="Add a time zone" value="" options={(ref?.timeZoneBands ?? []).filter((b) => !f.zones.includes(b.code)).map((b) => ({ value: b.code, label: b.label }))}
          onChange={(v) => { if (v) set({ zones: [...f.zones, v] }) }}/>
      </Frow>
    </>}/>
}

export function ProfileTab(data: ProfilePageData) {
  const phone = usePhone()
  return <div className="pf-page">
    {phone && data.profile ? <p className="pf-which">Search profile: <b>{data.profile.name}</b>{data.profile.active ? ' · active' : ''}</p> : null}
    <GoalsSection data={data}/>
    <SearchSection data={data}/>
    <MoneySection data={data}/>
    <PlaceSection data={data}/>
    <SkillsSection data={data}/>
    <ExperienceSection data={data}/>
    <AvailabilitySection data={data}/>
    <OtherRequirementsSection data={data}/>
    <LanguagesSection data={data}/>
    <DemographicsSection data={data}/>
  </div>
}
