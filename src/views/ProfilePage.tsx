import { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  checkPhoto, classifyFacts, createQA, deleteQA, deleteSaid, getFactSources, getMe, getProfile, getProfiles, getQA, getSaid, getWork, patchMe, patchProfile, patchSaid,
  PHOTO_URL, removePhoto, updateQA, uploadPhoto,
  type ConfirmedFact, type MeData, type ProfileDetailResp, type ProfileListItem, type ProfilePatchReq, type MePatchReq,
  type QAItem, type ReferenceResp, type SaidItem,
} from '../api/client.ts'
import { announce, describe, failure, retract, silent, type Note } from '../state/messages.ts'
import { useProposals, type UseProposalsResult } from '../state/proposals.ts'
import { useReference } from '../state/profile.ts'
import { Icon } from './Icon.tsx'
import { Refusal } from './Refusal.tsx'

export function NotSet() { return <span className="profile-not-set">Not set</span> }

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="profile-field-block"><span>{label}</span>{children}{hint ? <small>{hint}</small> : null}</label>
}

export function SectionShell({ id, title, description, editLabel, actions, editing, saving, onEdit, onCancel, onSave, children }: {
  id?: string; title: string; description?: string; editLabel?: string; actions?: React.ReactNode; editing: boolean; saving: boolean
  onEdit: () => void; onCancel: () => void; onSave: () => void; children: React.ReactNode
}) {
  return <section className={`profile-card${editing ? ' editing' : ''}`} id={id}>
    <header className="profile-card-head">
      <div><h2>{title}</h2>{editing && description ? <p className="muted">{description}</p> : null}</div>
      <div className="profile-card-actions">
        {actions}
        {editing ? <>
          <button type="button" onClick={onCancel} disabled={saving}>Cancel</button>
          <button type="button" className="primary" onClick={onSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </> : editLabel ? <button type="button" onClick={onEdit}>{editLabel}</button>
          : <button type="button" className="profile-pencil" title="Edit" aria-label={`Edit ${title}`} onClick={onEdit}><Icon name="pencil" size={16}/></button>}
      </div>
    </header>
    <div className="profile-card-body">{children}</div>
  </section>
}

export function useSectionEditor(fill: () => void, commit: () => Promise<unknown>) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const place = useId()

  async function save() {
    setSaving(true); retract(place)
    try { await commit(); setEditing(false) }
    catch (e) { announce(failure(e), place) }
    finally { setSaving(false) }
  }

  return {
    editing, saving,
    onEdit: () => { fill(); retract(place); setEditing(true) },
    onCancel: () => setEditing(false),
    onSave: () => void save(),
  }
}

export function TagInput({ label, title, desc, variant, values, placeholder, onChange }: {
  label: string; title?: string; desc?: string; variant?: string; values: string[]; placeholder?: string; onChange: (v: string[]) => void
}) {
  const [text, setText] = useState('')
  function add(raw: string) {
    const incoming = raw.split(/[\n,]/).map((s) => s.trim()).filter(Boolean)
    if (!incoming.length) return
    const seen = new Set(values.map((s) => s.toLowerCase()))
    const next = [...values]
    for (const item of incoming) if (!seen.has(item.toLowerCase())) { seen.add(item.toLowerCase()); next.push(item) }
    onChange(next); setText('')
  }
  const chips = values.map((v, i) => <span key={`${v}-${i}`} className="profile-tag">{v}
    <button type="button" aria-label={`Remove ${v}`} onClick={(e) => { e.stopPropagation(); onChange(values.filter((_, j) => j !== i)) }}>×</button>
  </span>)
  const addInput = <label className="profile-tag-add"><span aria-hidden="true">+</span>
    <input aria-label={label} value={text} placeholder={placeholder ?? ''}
      onChange={(e) => { const n = e.target.value; if (/[,\n]/.test(n)) add(n); else setText(n) }}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === 'Tab') && text.trim()) { e.preventDefault(); add(text) }
        else if (e.key === 'Backspace' && !text && values.length) onChange(values.slice(0, -1))
      }}
      onPaste={(e) => { const p = e.clipboardData.getData('text'); if (/[,\n]/.test(p)) { e.preventDefault(); add(text + p) } }}
      onBlur={() => { if (text.trim()) add(text) }}/>
  </label>
  if (title) return <div className="profile-what-row">
    <span className="profile-what-op">{label}</span>
    <div className={`profile-what-box${variant ? ` ${variant}` : ''}`}>
      <div className="profile-what-box-head">
        <span className="profile-what-box-title">{title}</span>
        {desc ? <p className="profile-what-box-desc">{desc}</p> : null}
      </div>
      <div className="profile-what-chips">{chips}{addInput}</div>
    </div>
  </div>
  return <div className="profile-field profile-tag-field">
    <span>{label}</span>
    <div className="profile-tag-input" onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
      {chips}
      <input aria-label={label} value={text} placeholder={values.length ? '' : placeholder}
        onChange={(e) => { const n = e.target.value; if (/[,\n]/.test(n)) add(n); else setText(n) }}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === 'Tab') && text.trim()) { e.preventDefault(); add(text) }
          else if (e.key === 'Backspace' && !text && values.length) onChange(values.slice(0, -1))
        }}
        onPaste={(e) => { const p = e.clipboardData.getData('text'); if (/[,\n]/.test(p)) { e.preventDefault(); add(text + p) } }}
        onBlur={() => { if (text.trim()) add(text) }}/>
    </div>
    <small>Press Enter or comma to add.</small>
  </div>
}

export function Md({ text }: { text: string }) {
  if (!text.trim()) return null
  const lines = text.split('\n')
  const nodes: React.ReactNode[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (line.trim() === '') { i++; continue }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      const items: string[] = []
      while (i < lines.length && (lines[i].startsWith('- ') || lines[i].startsWith('* '))) {
        items.push(lines[i].slice(2)); i++
      }
      nodes.push(<ul key={i}>{items.map((it, j) => <li key={j}><MdInline text={it}/></li>)}</ul>)
    } else {
      const para: string[] = []
      while (i < lines.length && lines[i].trim() !== '') { para.push(lines[i]); i++ }
      nodes.push(<p key={i}>{para.map((l, j) => <span key={j}><MdInline text={l}/>{j < para.length - 1 ? <br/> : null}</span>)}</p>)
    }
  }
  return <div className="profile-rich-view">{nodes}</div>
}

function MdInline({ text }: { text: string }) {
  const parts: React.ReactNode[] = []
  let rem = text, k = 0
  const push = (node: React.ReactNode) => parts.push(<span key={k++}>{node}</span>)
  while (rem) {
    const bold = rem.match(/\*\*(.+?)\*\*/)
    const ital = rem.match(/_(.+?)_/)
    const link = rem.match(/\[(.+?)\]\((.+?)\)/)
    const first = [bold, ital, link].filter(Boolean).sort((a, b) => (a!.index ?? 999) - (b!.index ?? 999))[0]
    if (!first) { push(rem); break }
    if (first.index) push(rem.slice(0, first.index))
    if (first === bold) push(<strong>{first[1]}</strong>)
    else if (first === ital) push(<em>{first[1]}</em>)
    else push(<a href={first[2]} target="_blank" rel="noreferrer">{first[1]}</a>)
    rem = rem.slice((first.index ?? 0) + first[0].length)
  }
  return <>{parts}</>
}

export type ProfilePageData = {
  me: MeData | null
  profile: ProfileDetailResp | null
  profiles: ProfileListItem[]
  ref: ReferenceResp | null
  loading: boolean
  error: string
  reload: () => void
  refresh: () => Promise<void>
  saveMe: (patch: MePatchReq) => Promise<void>
  saveProfile: (patch: ProfilePatchReq) => Promise<void>
  firstProfileName: () => string
  inherited: Set<string>
}

export function useProfilePage(profileId: number): ProfilePageData {
  const [me, setMe] = useState<MeData | null>(null)
  const [profile, setProfile] = useState<ProfileDetailResp | null>(null)
  const [profiles, setProfiles] = useState<ProfileListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const refData = useReference()

  const reload = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [meData, profs] = await Promise.all([getMe(), getProfiles()])
      setMe(meData); setProfiles(profs.profiles)
      const p = await getProfile(profileId)
      setProfile(p)
    } catch (e) {
      setError(describe(e, 'Failed to load profile'))
    } finally { setLoading(false) }
  }, [profileId])

  useEffect(() => { void reload() }, [reload])

  const refresh = useCallback(async () => {
    try {
      const [meData, p] = await Promise.all([getMe(), getProfile(profileId)])
      setMe(meData); setProfile(p)
    } catch (e) {
      setError(describe(e, 'Failed to refresh profile'))
    }
  }, [profileId])

  const saveMe = useCallback(async (patch: MePatchReq) => {
    const updated = await patchMe(patch)
    setMe(updated)
  }, [])

  const saveProfile = useCallback(async (patch: ProfilePatchReq) => {
    const updated = await patchProfile(profileId, patch)
    setProfile(updated)
  }, [profileId])

  const inherited = new Set(Object.keys(profile?.inherited ?? {}))
  const firstProfileName = useCallback(() => profiles[0]?.name ?? '', [profiles])

  return { me, profile, profiles, ref: refData, loading, error, reload, refresh, saveMe, saveProfile, firstProfileName, inherited }
}

function initials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('')
}

function ProfileHeader({ me, profile, onClose, onReload }: {
  me: MeData; profile: ProfileDetailResp; onClose: () => void; onReload: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [legalName, setLegalName] = useState('')
  const [savingId, setSavingId] = useState(false)
  const [idNote, setIdNote] = useState<Note | null>(null)

  const [headlineEditing, setHeadlineEditing] = useState(false)
  const [headlineDraft, setHeadlineDraft] = useState('')
  const [savingHL, setSavingHL] = useState(false)
  const [hlNote, setHlNote] = useState<Note | null>(null)

  const [photoExists, setPhotoExists] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoNote, setPhotoNote] = useState<Note | null>(null)
  const photoRef = useRef<HTMLInputElement>(null)

  useEffect(() => { void checkPhoto().then(setPhotoExists) }, [])

  function beginEdit() {
    setDisplayName(me.displayName ?? ''); setLegalName(me.legalName ?? '')
    setIdNote(null); setEditing(true)
  }

  async function saveIdentity() {
    setSavingId(true); setIdNote(null)
    try {
      await patchMe({ displayName: displayName || null, legalName: legalName || null })
      onReload(); setEditing(false)
    } catch (e) { setIdNote(failure(e)) }
    finally { setSavingId(false) }
  }

  async function saveHeadline() {
    setSavingHL(true); setHlNote(null)
    try {
      await patchProfile(profile.id, { headline: headlineDraft || null })
      onReload(); setHeadlineEditing(false)
    } catch (e) { setHlNote(failure(e)) }
    finally { setSavingHL(false) }
  }

  async function handlePhoto(file: File) {
    const MAX = 2 * 1024 * 1024
    if (file.size > MAX) { setPhotoNote(failure('Photo must be at most 2 MiB')); return }
    setPhotoBusy(true); setPhotoNote(null); retract('photo')
    try { await uploadPhoto(file); setPhotoExists(true) }
    catch (e) { announce(failure(e, 'Upload failed'), 'photo') }
    finally { setPhotoBusy(false) }
  }

  async function handleRemovePhoto() {
    setPhotoBusy(true); retract('photo')
    try { await removePhoto(); setPhotoExists(false) }
    catch (e) { announce(failure(e, 'Remove failed'), 'photo') }
    finally { setPhotoBusy(false) }
  }

  const exp = me.experience ?? []
  const cur = exp.find((r) => r.current) ?? exp[0]
  const roleLine = [cur?.title, cur?.company].filter(Boolean).join(' · ')
  const computedMeta = roleLine || 'Candidate profile'
  const name = me.displayName || 'Your profile'
  const headline = profile.headline || computedMeta

  return <header className="profile-identity">
    <button type="button" className="profile-avatar" disabled={photoBusy}
      aria-label={photoExists ? 'Change profile photo' : 'Upload profile photo'}
      onClick={() => photoRef.current?.click()}>
      {photoExists ? <img src={PHOTO_URL} alt=""/> : initials(me.displayName ?? '') ? <span>{initials(me.displayName ?? '')}</span> : <Icon name="user" size={28}/>}
      <span className="profile-avatar-cam" aria-hidden="true">{photoBusy ? '…' : '+'}</span>
    </button>
    <input ref={photoRef} type="file" accept=".png,.jpg,.jpeg,.webp" hidden aria-label="Choose profile photo"
      onChange={(e) => { const f = e.target.files?.[0]; if (f) void handlePhoto(f); e.target.value = '' }}/>
    <div className="profile-identity-main">
      {editing ? <div className="profile-identity-editor">
        <div className="profile-fields-grid">
          <Field label="Display name"><input value={displayName} onChange={(e) => setDisplayName(e.target.value)}/></Field>
          <Field label="Legal name"><input value={legalName} onChange={(e) => setLegalName(e.target.value)}/></Field>
        </div>
        <p className="profile-hint">Legal name is optional; used only where a form asks for it.</p>
        <Refusal note={idNote}/>
        <div className="profile-identity-actions">
          <button type="button" onClick={() => setEditing(false)} disabled={savingId}>Cancel</button>
          <button type="button" className="primary" onClick={() => void saveIdentity()} disabled={savingId}>{savingId ? 'Saving…' : 'Save'}</button>
        </div>
      </div> : <>
        <h1>{name}
          <button type="button" className="profile-pencil profile-inline-edit" title="Edit name" aria-label="Edit name" onClick={beginEdit}><Icon name="pencil" size={15}/></button>
        </h1>
        {headlineEditing ? <div className="profile-headline-editor">
          <input className="profile-headline-input" value={headlineDraft} maxLength={160} aria-label="Headline"
            onChange={(e) => setHeadlineDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void saveHeadline() } if (e.key === 'Escape') { e.preventDefault(); setHeadlineEditing(false) } }}/>
          <Refusal note={hlNote}/>
          <div className="profile-headline-actions">
            <button type="button" onClick={() => setHeadlineEditing(false)} disabled={savingHL}>Cancel</button>
            <button type="button" className="primary" onClick={() => void saveHeadline()} disabled={savingHL}>{savingHL ? 'Saving…' : 'Save'}</button>
          </div>
        </div> : <p className="profile-identity-meta">
          {headline}
          <button type="button" className="profile-pencil" title="Edit headline" aria-label="Edit headline"
            onClick={() => { setHeadlineDraft(profile.headline || ''); setHeadlineEditing(true) }}><Icon name="pencil" size={13}/></button>
        </p>}
        <p className="profile-identity-note">
          {me.legalName ? `Legal name: ${me.legalName} · ` : ''}
          {photoExists ? 'Offered when an application form asks for a photo' : 'No photo · click the avatar to add one…'}
        </p>
      </>}
    </div>
    <Refusal note={photoNote}/>
    {!editing ? <div className="profile-identity-actions">
      {photoExists ? <button type="button" onClick={() => void handleRemovePhoto()} disabled={photoBusy}>Remove photo</button> : null}
      <button type="button" className="profile-close" onClick={onClose}>Close</button>
    </div> : null}
  </header>
}

type FactFilter = 'all' | 'have' | 'dont' | 'comment'
const FACT_FILTERS: [FactFilter, string][] = [['all', 'All'], ['have', 'You have'], ['dont', 'You don’t'], ['comment', 'From comments']]
const MARKS = {
  have: <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>,
  dont: <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>,
}

const TOPICS = ['Skills and tools', 'Experience and roles', 'Domains', 'Work conditions', 'Education', 'Other']

type FactRow = { key: string; text: string; full: string; topic: string; have: boolean; source: string; index?: number; id?: number }

function Fold({ title, count, open, onToggle, children }: { title: string; count: number; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return <div className="ans-group">
    <button type="button" className="ans-head" aria-expanded={open} onClick={onToggle}>
      <span className={`ans-chev${open ? ' open' : ''}`} aria-hidden="true">›</span><b>{title}</b><span>{count}</span>
    </button>
    {open ? children : null}
  </div>
}

function FactLine({ row, onFlip, onEdit, onRemove }: {
  row: FactRow; onFlip: () => void; onEdit: (text: string) => Promise<boolean>; onRemove: () => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const mark = <svg viewBox="0 0 16 16" aria-hidden="true">{row.have ? MARKS.have : MARKS.dont}</svg>

  async function save() {
    const text = (draft ?? '').trim()
    if (text && (text === row.full || (await onEdit(text)))) setDraft(null)
  }

  return <li className="facts-item">
    {row.id === undefined
      ? <button type="button" className={`facts-mark ${row.have ? 'ok' : 'no'}`} aria-label={row.have ? 'You have this. Switch to you don’t' : 'You don’t have this. Switch to you have'} onClick={onFlip}>{mark}</button>
      : <span className="facts-mark ok">{mark}</span>}
    <span className="facts-text">
      {draft === null
        ? <span role="button" tabIndex={0} className="facts-words" title="Click to edit" onClick={() => setDraft(row.full)} onKeyDown={(e) => { if (e.key === 'Enter') setDraft(row.full) }}>{row.text}</span>
        : <input value={draft} autoFocus aria-label="Fact" onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null); else if (e.key === 'Enter' && !e.nativeEvent.isComposing) void save() }}/>}
      {row.source ? <small>{row.source}</small> : null}
    </span>
    <button type="button" className="facts-remove" aria-label={`Remove ${row.text}`} onClick={onRemove}><Icon name="trash" size={16}/></button>
  </li>
}

function FactsColumn({ me, saveMe, round }: { me: MeData; saveMe: ProfilePageData['saveMe']; round: number }) {
  const [comments, setComments] = useState<SaidItem[]>([])
  const [sources, setSources] = useState<Record<string, string>>({})
  const [filter, setFilter] = useState<FactFilter>('all')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [loadNote, setLoadNote] = useState<Note | null>(null)
  const confirmed = me.confirmedFacts ?? []

  useEffect(() => {
    void Promise.all([getSaid('kept'), getFactSources()]).then(([said, found]) => { setComments(said.items); setSources(found) })
      .catch((e) => setLoadNote(failure(`Facts could not be loaded. ${describe(e, '')}`.trim())))
  }, [round])

  async function change(run: () => Promise<unknown>, fallback: string) {
    retract('facts')
    try { await run(); return true } catch (e) { announce(failure(e, fallback), 'facts'); return false }
  }
  const saveFacts = (next: ConfirmedFact[], fallback: string) =>
    change(() => saveMe({ confirmedFacts: next.length ? next : null } as MePatchReq), fallback)

  const rows: FactRow[] = [
    ...confirmed.map((f, index) => ({ key: `c${index}`, index, text: f.wording || f.statement || f.text, full: f.wording || f.text, topic: f.topic || 'Other', have: f.have, source: sources[f.text] ?? '' })).reverse(),
    ...comments.map((c) => ({ key: `s${c.id}`, id: c.id, text: c.statement || c.text, full: c.text, topic: c.topic || 'Other', have: true, source: ['Your comment', [c.title, c.company].filter(Boolean).join(', ')].filter(Boolean).join(' · ') })),
  ]
  const needle = query.trim().toLowerCase()
  const shown = rows.filter((r) => (filter === 'all' || (filter === 'comment' ? r.id !== undefined : filter === 'have' ? r.have : !r.have))
    && (!needle || `${r.text} ${r.full} ${r.source}`.toLowerCase().includes(needle)))
  const topics = TOPICS.map((name) => ({ name, rows: shown.filter((r) => r.topic === name) })).filter((g) => g.rows.length)

  function edit(row: FactRow) {
    return (text: string) => row.id !== undefined
      ? change(async () => { await patchSaid(row.id!, { text }); setComments((p) => p.map((c) => c.id === row.id ? { ...c, text, statement: '' } : c)) }, 'Could not save the fact')
      : saveFacts(confirmed.map((f, i) => i === row.index ? { ...f, wording: text === f.text ? undefined : text } : f), 'Could not save the fact')
  }
  function remove(row: FactRow) {
    if (row.id === undefined) return void saveFacts(confirmed.filter((_, i) => i !== row.index), 'Could not remove the fact')
    void change(async () => { await deleteSaid(row.id!); setComments((p) => p.filter((c) => c.id !== row.id)) }, 'Could not remove the fact')
  }

  return <section className="facts-col" aria-label="Facts about you">
    <div className="facts-colh">
      <div className="facts-sh"><h2>Facts about you</h2><span>{rows.length}</span></div>
      <input className="facts-search" placeholder="Search facts" aria-label="Search facts" value={query} onChange={(e) => setQuery(e.target.value)}/>
      <div className="facts-seg" role="group" aria-label="Show">
        {FACT_FILTERS.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
      </div>
    </div>
    <div className="facts-scroll">
      <Refusal note={loadNote}/>
      {topics.map((g, i) => <Fold key={g.name} title={g.name} count={g.rows.length} open={!!needle || (open[g.name] ?? i < 2)} onToggle={() => setOpen((p) => ({ ...p, [g.name]: !(p[g.name] ?? i < 2) }))}>
        <ul className="facts-list">
          {g.rows.map((row) => <FactLine key={row.key} row={row} onEdit={edit(row)} onRemove={() => remove(row)}
            onFlip={() => void saveFacts(confirmed.map((f, i) => i === row.index ? { ...f, have: !f.have } : f), 'Could not change the fact')}/>)}
        </ul>
      </Fold>)}
      {!shown.length && !loadNote ? <p className="facts-empty">{rows.length ? 'Nothing found' : 'No facts yet. Mark requirements on a vacancy, or keep facts from your comments.'}</p> : null}
    </div>
  </section>
}

function FactsSheet({ me, saveMe, profiles, refresh }: { me: MeData; saveMe: ProfilePageData['saveMe']; profiles: ProfileListItem[]; refresh: () => Promise<void> }) {
  const [round, setRound] = useState(0)
  useEffect(() => {
    let live = true
    const sorting = async () => { const w = await getWork(); return [...w.running, ...w.waiting].some((j) => j.kind === 'classify_facts') }
    void (async () => {
      if (!(await classifyFacts()).pending) return
      while (live && await sorting()) await new Promise((done) => setTimeout(done, 3000))
      if (live) { await refresh(); setRound((n) => n + 1) }
    })().catch(silent('sorting is optional: the tab shows the facts as they are'))
    return () => { live = false }
  }, [])
  return <div className="facts-sheet">
    <FactsColumn me={me} saveMe={saveMe} round={round}/>
    <AnswersColumn round={round}/>
    <FactsNotes profiles={profiles}/>
  </div>
}

function FactsNotes({ profiles }: { profiles: ProfileListItem[] }) {
  return <aside className="facts-side">
    <div className="facts-cap">How facts get here</div>
    <p>When you answer “I have it” or “I don’t” on a vacancy, and when you tell Sifty something about you while it writes an answer.</p>
    <p>Click ✓ or ✕ to switch a fact. Remove one and Sifty will ask again next time.</p>
    <div className="facts-cap far">Answers</div>
    <p>Answers you approved or edited on Application pages. Sifty offers them again when a new form asks the same thing.</p>
    <div className="facts-cap far">Shared</div>
    <p>Facts and answers are shared across all your profiles: {profiles.map((p) => p.name).join(', ')}.</p>
  </aside>
}

function answerDate(iso: string): string {
  const d = new Date(iso), now = new Date()
  if (d.toDateString() === now.toDateString()) return 'Today'
  return `${d.getDate()} ${d.toLocaleString('en', { month: 'short' })}${d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`}`
}

const groupOf = (it: QAItem) => it.heading ? `h${it.heading}` : `q${it.group || it.question}`

function AnswersColumn({ round }: { round: number }) {
  const [items, setItems] = useState<QAItem[]>([])
  const [loading, setLoading] = useState(true)
  const [loadNote, setLoadNote] = useState<Note | null>(null)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [query, setQuery] = useState('')
  const [edit, setEdit] = useState<{ id: number; question: string; answer: string } | null>(null)
  const [add, setAdd] = useState({ question: '', answer: '' })
  const [busy, setBusy] = useState(false)

  const reload = useCallback(() => getQA().then((r) => { setItems(r.items); setLoadNote(null) })
    .catch((e) => setLoadNote(failure(`Saved answers could not be loaded. ${describe(e, '')}`.trim())))
    .finally(() => setLoading(false)), [])
  useEffect(() => { void reload() }, [reload, round])

  async function submit(run: () => Promise<unknown>, fallback: string, done?: () => void) {
    setBusy(true); retract('answers')
    try { await run(); await reload(); done?.() } catch (e) { announce(failure(e, fallback), 'answers') } finally { setBusy(false) }
  }
  const toggle = (key: string) => setOpen((p) => ({ ...p, [key]: !p[key] }))

  const needle = query.trim().toLowerCase()
  const groups: { key: string; title: string; items: QAItem[] }[] = []
  for (const it of items.filter((x) => !needle || `${x.question} ${x.company} ${x.title} ${x.answer}`.toLowerCase().includes(needle))) {
    const key = groupOf(it)
    const g = groups.find((x) => x.key === key)
    if (g) g.items.push(it); else groups.push({ key, title: it.heading || it.question, items: [it] })
  }

  return <section className="facts-col" aria-label="Answers">
    <div className="facts-colh">
      <div className="facts-sh"><h2>Answers</h2><span>{items.length}</span></div>
      <input className="facts-search" placeholder="Search answers" aria-label="Search answers" value={query} onChange={(e) => setQuery(e.target.value)}/>
    </div>
    <div className="facts-scroll">
      {loading ? <p className="facts-empty">Loading…</p> : null}
      <Refusal note={loadNote}/>
      {!loading && !loadNote && !items.length ? <p className="facts-empty">No saved answers yet.</p> : null}
      {items.length > 0 && !groups.length ? <p className="facts-empty">Nothing found</p> : null}
      {groups.map((g, i) => {
        const unfolded = !!needle || (open[`g${g.key}`] ?? i < 2)
        return <Fold key={g.key} title={g.title} count={g.items.length} open={unfolded} onToggle={() => setOpen((p) => ({ ...p, [`g${g.key}`]: !(p[`g${g.key}`] ?? i < 2) }))}>
          <ul className="ans-rows">
            {g.items.map((it) => {
              const shown = !!open[`r${it.id}`]
              return <li key={it.id}>
                <button type="button" className="ans-row" aria-expanded={shown} onClick={() => toggle(`r${it.id}`)}>
                  <b>{it.company}</b><span>{it.title}</span><i>{answerDate(it.updatedAt)}</i>
                </button>
                {shown && edit?.id === it.id ? <div className="ans-body">
                  <div className="profile-fields">
                    <Field label="Question"><input value={edit.question} onChange={(e) => setEdit({ ...edit, question: e.target.value })}/></Field>
                    <Field label="Answer"><textarea rows={4} value={edit.answer} onChange={(e) => setEdit({ ...edit, answer: e.target.value })}/></Field>
                  </div>
                  <div className="profile-document-actions">
                    <button type="button" disabled={busy || !edit.question.trim()} onClick={() => void submit(() => updateQA(it.id, edit.question.trim(), edit.answer.trim()), 'Could not save the answer', () => setEdit(null))}>{busy ? 'Saving…' : 'Save'}</button>
                    <button type="button" onClick={() => setEdit(null)}>Cancel</button>
                  </div>
                </div> : null}
                {shown && edit?.id !== it.id ? <div className="ans-body">
                  <p>{it.answer}</p>
                  <div className="ans-actions">
                    <button type="button" aria-label="Edit this answer" title="Edit" disabled={busy} onClick={() => setEdit({ id: it.id, question: it.question, answer: it.answer })}><Icon name="pencil" size={16}/></button>
                    <button type="button" aria-label="Delete this answer" title="Delete" disabled={busy} onClick={() => void submit(() => deleteQA(it.id), 'Could not delete the answer')}><Icon name="trash" size={16}/></button>
                  </div>
                </div> : null}
              </li>
            })}
          </ul>
        </Fold>
      })}
      {!loading && !loadNote ? <details className="profile-qa-add">
        <summary>Add an answer</summary>
        <div className="profile-fields">
          <Field label="Question"><input value={add.question} onChange={(e) => setAdd({ ...add, question: e.target.value })} placeholder="e.g. What is your notice period?"/></Field>
          <Field label="Answer"><textarea rows={3} value={add.answer} onChange={(e) => setAdd({ ...add, answer: e.target.value })} placeholder="e.g. Two weeks"/></Field>
        </div>
        <div className="profile-document-actions">
          <button type="button" disabled={busy || !add.question.trim()} onClick={() => void submit(() => createQA(add.question.trim(), add.answer.trim()), 'Could not add the answer', () => setAdd({ question: '', answer: '' }))}>{busy ? 'Saving…' : 'Add'}</button>
        </div>
      </details> : null}
    </div>
  </section>
}

const LINKEDIN_PREFIX = 'https://www.linkedin.com/in/'
const GITHUB_PREFIX = 'https://github.com/'
const X_PREFIX = 'https://x.com/'

function toHandle(url: string, prefix: string): string {
  if (!url) return ''
  return url.startsWith(prefix) ? url.slice(prefix.length).replace(/\/$/, '') : url
}
function toUrl(handle: string, prefix: string): string {
  if (!handle) return ''
  return handle.startsWith('https://') || handle.startsWith('http://') ? handle : prefix + handle.replace(/\/$/, '')
}

export function ContactsSection({ me, onSave, extra }: { me: MeData; onSave: (patch: MePatchReq) => Promise<void>; extra?: (editing: boolean) => React.ReactNode }) {
  const [d, setD] = useState({ email: '', phone: '', linkedin: '', github: '', x: '', website: '' })

  const editor = useSectionEditor(
    () => setD({
      email: me.email ?? '', phone: me.phone ?? '',
      linkedin: toHandle(me.linkedin ?? '', LINKEDIN_PREFIX),
      github: toHandle(me.github ?? '', GITHUB_PREFIX),
      x: toHandle(me.x ?? '', X_PREFIX),
      website: me.website ?? '',
    }),
    () => onSave({
      email: d.email || null, phone: d.phone || null,
      linkedin: toUrl(d.linkedin, LINKEDIN_PREFIX) || null,
      github: toUrl(d.github, GITHUB_PREFIX) || null,
      x: toUrl(d.x, X_PREFIX) || null,
      website: d.website || null,
    }),
  )

  const anyContact = !!(me.email || me.phone || me.linkedin || me.github || me.x || me.website)
  const liHandle = toHandle(me.linkedin ?? '', LINKEDIN_PREFIX)
  const ghHandle = toHandle(me.github ?? '', GITHUB_PREFIX)
  const xHandle = toHandle(me.x ?? '', X_PREFIX)

  return <SectionShell id="profile-contacts" title="Contacts and links"
    description="Contact details used only when an application form asks. LinkedIn, GitHub and X take a handle; the full URL is stored."
    {...editor}>
    {editor.editing ? <div className="profile-fields">
      <Field label="Email"><input type="email" value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })}/></Field>
      <Field label="Phone"><input type="tel" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })}/></Field>
      <Field label="LinkedIn" hint={LINKEDIN_PREFIX + 'your-handle'}>
        <input value={d.linkedin} placeholder="your-handle" onChange={(e) => setD({ ...d, linkedin: e.target.value })}/>
      </Field>
      <Field label="GitHub" hint={GITHUB_PREFIX + 'your-handle'}>
        <input value={d.github} placeholder="your-handle" onChange={(e) => setD({ ...d, github: e.target.value })}/>
      </Field>
      <Field label="X" hint={X_PREFIX + 'your-handle'}>
        <input value={d.x} placeholder="your-handle" onChange={(e) => setD({ ...d, x: e.target.value })}/>
      </Field>
      <Field label="Website"><input type="url" value={d.website} placeholder="https://" onChange={(e) => setD({ ...d, website: e.target.value })}/></Field>
    </div> : <div className="profile-read">
      {me.email ? <div className="profile-read-line"><strong>Email</strong> {me.email}</div> : null}
      {me.phone ? <div className="profile-read-line"><strong>Phone</strong> {me.phone}</div> : null}
      {liHandle ? <div className="profile-read-line"><strong>LinkedIn</strong> <a href={me.linkedin} target="_blank" rel="noreferrer">{liHandle}</a></div> : null}
      {ghHandle ? <div className="profile-read-line"><strong>GitHub</strong> <a href={me.github} target="_blank" rel="noreferrer">{ghHandle}</a></div> : null}
      {xHandle ? <div className="profile-read-line"><strong>X</strong> <a href={me.x} target="_blank" rel="noreferrer">{xHandle}</a></div> : null}
      {me.website ? <div className="profile-read-line"><strong>Website</strong> <a href={me.website} target="_blank" rel="noreferrer">{me.website.replace(/^https?:\/\/(www\.)?/, '')}</a></div> : null}
      {!anyContact ? <NotSet/> : null}
    </div>}
    {extra?.(editor.editing)}
  </SectionShell>
}

type Tab = 'files' | 'profile' | 'facts'

export type FilesTabProps = {
  me: MeData
  saveMe: (patch: MePatchReq) => Promise<void>
  proposals: UseProposalsResult
  onOpenSettings: () => void
}

type ProfilePageProps = {
  profileId: number
  onClose: () => void
  onOpenSettings: () => void
  profileTab?: React.ComponentType<ProfilePageData>
  filesTab?: React.ComponentType<FilesTabProps>
}

export function ProfilePage({ profileId, onClose, onOpenSettings, profileTab: ProfileTab, filesTab: FilesTab }: ProfilePageProps) {
  const data = useProfilePage(profileId)
  const proposals = useProposals(data.refresh)
  const [tab, setTab] = useState<Tab>('profile')
  const { me, profile, loading, error } = data

  return <section className="profile-screen" aria-label="Candidate profile">
    <div className="profile-inner">
      {loading ? <p>Loading profile…</p> : null}
      <Refusal note={error ? failure(error) : null}/>
      {!loading && me && profile
        ? <ProfileHeader me={me} profile={profile} onClose={onClose} onReload={data.reload}/>
        : !loading ? <header className="profile-head">
            <h1>Candidate profile</h1>
            <button type="button" onClick={onClose}>Close</button>
          </header> : null}

      {!loading && me && profile ? <>
        <div className="profile-tabs">
          <div className="profile-tabs-seg">
            <button type="button" aria-pressed={tab === 'files'} onClick={() => setTab('files')}>Files{proposals.count ? <span className="profile-tab-badge">{proposals.count}</span> : null}</button>
            <button type="button" aria-pressed={tab === 'profile'} onClick={() => setTab('profile')}>Profile</button>
            <button type="button" aria-pressed={tab === 'facts'} onClick={() => setTab('facts')}>Facts and answers</button>
          </div>
        </div>

        {tab === 'files' && FilesTab ? <FilesTab me={me} saveMe={data.saveMe} proposals={proposals} onOpenSettings={onOpenSettings}/> : null}

        {tab === 'profile' && ProfileTab ? <ProfileTab {...data}/> : null}
        {tab === 'profile' && !ProfileTab ? <p className="profile-hint">Profile sections loading…</p> : null}

        {tab === 'facts' ? <FactsSheet me={me} saveMe={data.saveMe} profiles={data.profiles} refresh={data.refresh}/> : null}
      </> : null}
    </div>
  </section>
}
