import { useEffect, useState } from 'react'
import { useDismiss } from '../dismiss.ts'
import { patchProfile, type Experience, type Language, type MePatchReq, type ProfilePatchReq, type Skill } from '../api/client.ts'
import { announce, failure, retract } from '../state/messages.ts'
import { labelOf } from '../state/profile.ts'
import { type FormAnswers, getFormAnswers, setFormAnswers, useExtension } from '../state/extension.ts'
import { DateInput, fmtMY, parseMY } from './DateInputs.tsx'
import { Band, Editable, Frow, None, Part, Pick, Row, Seg, orNull } from './ProfileLayout.tsx'
import { type ProfilePageData, Md, useSectionEditor } from './ProfilePage.tsx'

const LEVELS = ['Expert', 'Proficient', 'Beginner']
const levelOf = (s: Skill) => LEVELS.find((l) => l.toLowerCase() === (s.level ?? '').toLowerCase()) ?? ''

type Item = { name: string; source?: string }
type Held = { skills: Skill[]; absent: Item[] }

function groups(h: Held) {
  return [...LEVELS, ''].map((key) => ({ key, label: key || 'No level', items: h.skills.filter((s) => levelOf(s) === key) as Item[] }))
    .filter((g) => g.key || g.items.length)
    .concat([{ key: 'absent', label: 'Don’t have', items: h.absent }])
}

export function SkillsSection({ data }: { data: ProfilePageData }) {
  const { me, profile } = data
  const mine: Held = { skills: me?.skills ?? [], absent: me?.absentSkills ?? [] }
  const [held, setHeld] = useState<Held>(mine)
  const [menu, setMenu] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [level, setLevel] = useState('Proficient')
  const [copyBusy, setCopyBusy] = useState(false)
  useDismiss(menu !== null, () => setMenu(null), '.pf-pop, .pf-chip-btn')

  const editor = useSectionEditor(
    () => { setHeld({ skills: mine.skills.map((s) => ({ ...s })), absent: mine.absent.map((s) => ({ ...s })) }); setMenu(null); setName('') },
    () => data.saveMe({ skills: orNull(held.skills), absentSkills: orNull(held.absent) } as MePatchReq),
  )

  function put(skill: string, to: string) {
    const same = (x: Item) => x.name.toLowerCase() === skill.toLowerCase()
    const old = held.skills.find(same)
    setHeld({
      skills: [...held.skills.filter((x) => !same(x)), ...(LEVELS.includes(to) ? [{ ...old, name: skill, level: to }] : [])],
      absent: [...held.absent.filter((x) => !same(x)), ...(to === 'absent' ? [{ name: skill }] : [])],
    })
    setMenu(null)
  }

  async function copyToSearch() {
    if (!profile) return
    setCopyBusy(true); retract('skills')
    try {
      const existing = new Set((profile.effective.keywords ?? []).map((k) => k.toLowerCase()))
      const toAdd = mine.skills.map((s) => s.name).filter((n) => !existing.has(n.toLowerCase()))
      if (toAdd.length) {
        await patchProfile(profile.id, { keywords: [...(profile.effective.keywords ?? []), ...toAdd] })
        await data.reload()
      }
    } catch (e) { announce(failure(e, 'Could not copy skills to search'), 'skills') } finally { setCopyBusy(false) }
  }

  const names = (items: Item[]) => items.length
    ? items.map((s, i) => <span key={s.name} title={s.source ? `From ${s.source}` : undefined}>{i ? ', ' : ''}{s.name}</span>)
    : <None/>
  const moves: [string, string][] = [...LEVELS.map((l): [string, string] => [l, l]), ['absent', 'Don’t have']]

  return <Editable title="Skills" text="Your level decides whether a requirement counts as met. Copy them to Search to find more vacancies." editor={editor}
    rows={groups(mine).map((g) => <Row key={g.key} label={g.label} hint={g.key === 'absent' ? 'marked on vacancies' : undefined}
      tone={g.key === 'Expert' ? 'strong' : g.key === 'Beginner' || g.key === 'absent' ? 'dim' : undefined}>{names(g.items)}</Row>)}
    after={mine.skills.length && profile ? <button type="button" className="pf-link" disabled={copyBusy} onClick={() => void copyToSearch()}>
      {copyBusy ? 'Copying…' : 'Copy all skills to Search'}</button> : null}
    form={<>
      <p className="pf-ehint">Click a skill to change its level or remove it.</p>
      {groups(held).map((g) => <Frow key={g.key} label={g.label}>
        {g.items.length ? g.items.map((s) => {
          const id = `${g.key}|${s.name}`
          return <span key={id} className="pf-pophost">
            <button type="button" className={`pf-chip pf-chip-btn${g.key === 'absent' ? ' no' : ''}`} aria-haspopup="menu" aria-expanded={menu === id}
              onClick={() => setMenu(menu === id ? null : id)}>{s.name}</button>
            {menu === id ? <div className="pf-pop" role="menu" aria-label={`Move ${s.name}`}>
              {moves.map(([to, text]) => <button key={to} type="button" role="menuitemradio" aria-checked={to === g.key} className={to === g.key ? 'on' : undefined} onClick={() => put(s.name, to)}>{text}</button>)}
              <button type="button" role="menuitem" className="rm" onClick={() => put(s.name, '')}>Remove</button>
            </div> : null}
          </span>
        }) : <None/>}
      </Frow>)}
      <Frow label="Add">
        <input className="pf-in pf-mid" aria-label="Add a skill" placeholder="Skill name, then Enter" value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) { e.preventDefault(); put(name.trim(), level); setName('') } }}/>
        <Seg label="Level of the new skill" value={level} options={LEVELS.map((l): [string, string] => [l, l])} onChange={setLevel}/>
      </Frow>
    </>}/>
}

const blankRole: Experience = { title: '', company: '' }

const when = (v?: string) => { const m = v?.match(/(\d{4})(?:-(\d{1,2}))?|(\d{1,2})\/(\d{4})/); return m ? (m[4] ? +m[4] * 12 + +m[3] : +m[1] * 12 + +(m[2] ?? 0)) : 0 }

function years(r: Experience): string {
  const from = r.start?.match(/\d{4}/)?.[0]
  const open = r.current || !r.end || /present|now/i.test(r.end)
  const to = open ? 'now' : r.end?.match(/\d{4}/)?.[0]
  return from && from === to ? from : [from, to].filter(Boolean).join(' – ')
}

export function ExperienceSection({ data }: { data: ProfilePageData }) {
  const exp = data.me?.experience ?? []
  const [open, setOpen] = useState<number | null>(null)
  const [draft, setDraft] = useState<Experience>(blankRole)
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<Experience>) => setDraft((d) => ({ ...d, ...p }))

  function begin(i: number) {
    retract('experience'); setOpen(i)
    setDraft(i < 0 ? blankRole : { ...exp[i], end: exp[i].current ? undefined : exp[i].end })
  }

  async function commit(next: Experience[]) {
    setBusy(true); retract('experience')
    try { await data.saveMe({ experience: orNull(next) } as MePatchReq); setOpen(null) }
    catch (e) { announce(failure(e), 'experience') }
    finally { setBusy(false) }
  }

  function save() {
    if ([draft.start, draft.end].some((d) => d && !parseMY(d))) return announce(failure('Dates are a month and a year, like 06/2021.'), 'experience')
    const role = { ...draft, start: draft.start || undefined, end: draft.end || undefined, current: !draft.end && !!draft.start ? true : undefined, summary: draft.summary || undefined }
    void commit(open === -1 ? [role, ...exp] : exp.map((r, i) => (i === open ? role : r)))
  }

  const date = (k: 'start' | 'end', label: string) => <input className="pf-in pf-sm" aria-label={label} placeholder="MM/YYYY" value={draft[k] ?? ''}
    onChange={(e) => set({ [k]: e.target.value })} onBlur={() => { const d = parseMY(draft[k] ?? ''); if (d) set({ [k]: fmtMY(d) }) }}/>
  const band = <div className="pf-row-band">
    <Band busy={busy} onSave={save} onCancel={() => setOpen(null)}
      extra={open !== null && open >= 0 ? <button type="button" className="pf-danger" disabled={busy} onClick={() => void commit(exp.filter((_, i) => i !== open))}>Delete</button> : null}>
      <Frow label="Role"><input className="pf-in pf-wide" aria-label="Role" value={draft.title} onChange={(e) => set({ title: e.target.value })}/></Frow>
      <Frow label="Company"><input className="pf-in pf-wide" aria-label="Company" value={draft.company} onChange={(e) => set({ company: e.target.value })}/></Frow>
      <Frow label="Dates" hint="Leave empty if it is your current role">{date('start', 'Start')}<span>–</span>{date('end', 'End')}</Frow>
      <Frow label="What you did"><textarea className="pf-in pf-wide" aria-label="What you did" value={draft.summary ?? ''} onChange={(e) => set({ summary: e.target.value })}/></Frow>
    </Band>
  </div>

  return <Part title="Experience" text="From your CV. Sifty writes answers from it.">
    <div className="pf-rows">
      {open === -1 ? band : null}
      {exp.map((r, i) => ({ r, i })).sort((a, b) => when(b.r.start || b.r.end) - when(a.r.start || a.r.end)).map(({ r, i }) => open === i ? <div key={i}>{band}</div>
        : <Row key={i} label={years(r)} onOpen={() => begin(i)}>
          <b>{r.title}</b> · {r.company}{r.summary ? <Md text={r.summary}/> : null}
        </Row>)}
      {exp.length || open === -1 ? null : <Row label="Roles"><None/></Row>}
      <div className="pf-row"><div/><div className="pf-rv"><button type="button" className="pf-more" onClick={() => begin(-1)}>+ Add a role</button></div></div>
    </div>
  </Part>
}

const unit = (n: number, label: string) => `${n} ${n === 1 ? label.toLowerCase().replace(/s$/, '') : label.toLowerCase()}`.trim()

export function AvailabilitySection({ data }: { data: ProfilePageData }) {
  const { me, ref } = data
  const opts = ref?.options
  const [d, setD] = useState({ value: '', unit: '', from: '' })
  const a = me?.availability

  const editor = useSectionEditor(
    () => setD({ value: a?.noticeValue != null ? String(a.noticeValue) : '', unit: a?.noticeUnit ?? '', from: a?.startDate ?? '' }),
    () => {
      const value = d.value !== '' ? Number(d.value) : null
      return data.saveMe({ availability: value != null || d.unit || d.from ? { noticeValue: value, noticeUnit: d.unit || undefined, startDate: d.from || undefined } : null } as MePatchReq)
    },
  )

  return <Editable title="Availability" text="Notice period and earliest start date." editor={editor}
    rows={a && (a.noticeValue != null || a.startDate) ? <>
      {a.noticeValue != null ? <Row label="Notice">{unit(a.noticeValue, a.noticeUnit ? labelOf(opts?.noticeUnits ?? [], a.noticeUnit) : '')}</Row> : null}
      {a.startDate ? <Row label="Available from">{a.startDate}</Row> : null}
    </> : <Row label="Notice"><None/></Row>}
    form={<>
      <Frow label="Notice">
        <input className="pf-in pf-num" type="number" min={0} aria-label="Notice" placeholder="e.g. 2" value={d.value} onChange={(e) => setD({ ...d, value: e.target.value })}/>
        <Pick label="Unit" blank="Unit" value={d.unit} options={opts?.noticeUnits ?? []} onChange={(unit) => setD({ ...d, unit })}/>
      </Frow>
      <Frow label="Available from"><DateInput label="Available from" value={d.from} onChange={(from) => setD({ ...d, from })}/></Frow>
    </>}/>
}

export function OtherRequirementsSection({ data }: { data: ProfilePageData }) {
  const text = data.profile?.effective.otherRequirements ?? ''
  const [draft, setDraft] = useState('')
  const editor = useSectionEditor(() => setDraft(text), () => data.saveProfile({ otherRequirements: draft.trim() || null } as ProfilePatchReq))

  return <Editable title="Other requirements" text="Plain text with Markdown. Used by the Shortlist check and preparation; Fit does not interpret it." editor={editor}
    rows={<Row label="Requirements">{text ? <span className="pf-pre">{text}</span> : <None/>}</Row>}
    form={<Frow label="Requirements"><textarea className="pf-in pf-wide" rows={5} aria-label="Other requirements" value={draft} onChange={(e) => setDraft(e.target.value)}/></Frow>}/>
}

export function LanguagesSection({ data }: { data: ProfilePageData }) {
  const opts = data.ref?.options
  const mine = data.me?.languages ?? []
  const [langs, setLangs] = useState<Language[]>([])
  const editor = useSectionEditor(() => setLangs(mine.map((l) => ({ ...l }))), () => data.saveMe({ languages: orNull(langs) } as MePatchReq))
  const update = (i: number, p: Partial<Language>) => setLangs((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)))

  return <Editable title="Languages" text="Used by the detailed assessment and preparation." editor={editor}
    rows={mine.length ? mine.map((l, i) => <Row key={i} label={l.name}>{l.level ? labelOf(opts?.languageLevels ?? [], l.level) : <None text="Level not set"/>}</Row>) : <Row label="Languages"><None/></Row>}
    form={<>
      {langs.map((l, i) => <Frow key={i} label={i ? '' : 'Language'}>
        <input className="pf-in pf-mid" aria-label={`Language ${i + 1}`} placeholder="e.g. English" value={l.name} onChange={(e) => update(i, { name: e.target.value })}/>
        <Pick label={`Level of language ${i + 1}`} blank="Level" value={l.level ?? ''} options={opts?.languageLevels ?? []} onChange={(level) => update(i, { level: level || undefined })}/>
        <button type="button" className="pf-x" aria-label={`Remove language ${i + 1}`} onClick={() => setLangs((x) => x.filter((_, j) => j !== i))}>×</button>
      </Frow>)}
      <Frow label={langs.length ? '' : 'Language'}><button type="button" className="pf-more" onClick={() => setLangs((x) => [...x, { name: '' }])}>+ Add a language</button></Frow>
    </>}/>
}

export function DemographicsSection({ data }: { data: ProfilePageData }) {
  const opts = data.ref?.options
  const extension = useExtension()
  const [answers, setAnswers] = useState<FormAnswers>({})
  const [editing, setEditing] = useState<FormAnswers>({})
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (!extension) return
    setLoadError(null)
    void getFormAnswers(extension).then((a) => { setAnswers(a) }).catch((e: unknown) => { setLoadError(e instanceof Error ? e.message : 'Could not read answers') })
  }, [extension])

  const editor = useSectionEditor(
    () => setEditing({ ...answers }),
    async () => {
      if (!extension) return
      await setFormAnswers(extension, editing)
      setAnswers({ ...editing })
    },
  )

  if (extension === undefined) {
    return <section className="pf-section"><h2>Application form answers</h2></section>
  }

  if (!extension) {
    return (
      <section className="pf-section">
        <h2>Application form answers</h2>
        <p className="muted">These answers stay only in the Sifty extension on this computer. Sifty's server never receives them. They fill application forms when you use the extension.</p>
        <p className="muted"><a href="https://www.sifty.work" target="_blank" rel="noopener noreferrer">Install the Sifty extension</a></p>
      </section>
    )
  }

  if (loadError) {
    return (
      <section className="pf-section">
        <h2>Application form answers</h2>
        <p className="muted">These answers stay only in the Sifty extension on this computer. Sifty's server never receives them. They fill application forms when you use the extension.</p>
        <p className="signin-error" role="alert">{loadError}</p>
      </section>
    )
  }

  function toggleRace(v: string) {
    const cur = editing.race?.codes ?? []
    if (v === 'prefer_not_to_say') setEditing({ ...editing, race: { codes: ['prefer_not_to_say'] } })
    else setEditing({ ...editing, race: { ...editing.race, codes: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur.filter((x) => x !== 'prefer_not_to_say'), v] } })
  }

  const pickSingle = (key: 'gender' | 'ethnicity' | 'disability' | 'veteran', label: string) => <Frow key={key} label={label}>
    <Pick label={label} blank="Prefer not to say" value={editing[key]?.codes[0] ?? ''} options={opts?.[key === 'veteran' ? 'veteranStatus' : key] ?? []} onChange={(v) => setEditing({ ...editing, [key]: v ? { codes: [v] } : undefined })}/>
  </Frow>

  const noted = (text: string, note?: string) => (text && note ? `${text} (${note})` : text)
  const shown = [
    ['Gender', noted(labelOf(opts?.gender ?? [], answers.gender?.codes[0] ?? ''), answers.gender?.self)],
    ['Race', noted((answers.race?.codes ?? []).map((v) => labelOf(opts?.race ?? [], v)).join(', '), answers.race?.self)],
    ['Ethnicity', labelOf(opts?.ethnicity ?? [], answers.ethnicity?.codes[0] ?? '')],
    ['Disability', labelOf(opts?.disability ?? [], answers.disability?.codes[0] ?? '')],
    ['Veteran status', labelOf(opts?.veteranStatus ?? [], answers.veteran?.codes[0] ?? '')],
  ].filter(([, v]) => v)

  return <Editable title="Application form answers" text="These answers stay only in the Sifty extension on this computer. Sifty's server never receives them. They fill application forms when you use the extension." editor={editor}
    rows={shown.length ? shown.map(([label, v]) => <Row key={label} label={label}>{v}</Row>) : <Row label="Answers"><None/></Row>}
    form={<>
      {pickSingle('gender', 'Gender')}
      {editing.gender?.codes[0] === 'self_describe' ? <Frow label=""><input className="pf-in pf-mid" aria-label="Gender self-description" placeholder="Self-description" value={editing.gender?.self ?? ''} onChange={(e) => setEditing({ ...editing, gender: { ...editing.gender, codes: editing.gender?.codes ?? [], self: e.target.value } })}/></Frow> : null}
      <Frow label="Race">
        {(opts?.race ?? []).map((o) => <button key={o.value} type="button" className="pf-chip" aria-pressed={(editing.race?.codes ?? []).includes(o.value)} onClick={() => toggleRace(o.value)}>{o.label}</button>)}
      </Frow>
      {editing.race?.codes?.length && !editing.race.codes.includes('prefer_not_to_say') ? <Frow label=""><input className="pf-in pf-mid" aria-label="Race self-description" placeholder="Self-description" value={editing.race?.self ?? ''} onChange={(e) => setEditing({ ...editing, race: { ...editing.race, codes: editing.race?.codes ?? [], self: e.target.value } })}/></Frow> : null}
      {pickSingle('ethnicity', 'Ethnicity')}{pickSingle('disability', 'Disability status')}{pickSingle('veteran', 'Veteran status')}
    </>}/>
}
