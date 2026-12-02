import { useEffect, useRef, useState } from 'react'
import { checkPhoto, getMe, getProfile, getProfiles, getQA, getSaid, listDocuments, PHOTO_URL, type ProfileListItem } from '../api/client.ts'
import { announce, failure, silent } from '../state/messages.ts'
import { activateProfile, createActiveProfile } from '../state/profile.ts'
import { GEAR } from './PhoneFrame.tsx'
import { headlineOf, initials, type ProfileView } from './ProfilePage.tsx'
import { Sheet } from './Sheet.tsx'

type Head = { name: string; headline: string; photo: boolean }
type Counts = { cvs: number; facts: number; answers: number }

const CHEVRON = <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 3l5 5-5 5" /></svg>
const COG = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path strokeLinejoin="round" d={GEAR} /><circle cx="12" cy="12" r="3" /></svg>

export function PhoneProfile({ onClose, onDone, onOpen, onSwitch }: { onClose: () => void; onDone: () => void; onOpen: (view: ProfileView, id: number) => void; onSwitch: (id: number) => void }) {
  const [profiles, setProfiles] = useState<ProfileListItem[]>([])
  const [head, setHead] = useState<Head | null>(null)
  const [counts, setCounts] = useState<Counts | null>(null)
  const [naming, setNaming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const open = useRef(false)
  const pending = useRef(false)
  const active = profiles.find((p) => p.active) ?? profiles[0]

  useEffect(() => {
    open.current = true
    return () => { open.current = false }
  }, [])

  useEffect(() => {
    const list = getProfiles()
    const me = getMe()
    list.then((r) => setProfiles(r.profiles), (e) => announce(failure(e, 'Could not load profiles'), 'profiles'))
    Promise.all([list, me, checkPhoto()]).then(async ([r, m, photo]) => {
      const current = r.profiles.find((p) => p.active) ?? r.profiles[0]
      const profile = current ? await getProfile(current.id) : null
      setHead({ name: m.displayName || 'Your profile', headline: profile ? headlineOf(m, profile) : '', photo })
    }).catch(silent('the header is optional: the sheet still lists the profiles'))
    Promise.all([me, listDocuments(), getSaid('kept'), getQA()]).then(([m, docs, said, qa]) => {
      setCounts({ cvs: docs.documents.filter((d) => d.cv).length, facts: (m.confirmedFacts?.length ?? 0) + said.items.length, answers: qa.items.length })
    }).catch(silent('the counts are optional: the rows still open their pages'))
  }, [])

  async function choose(id: number) {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    const chosen = id === active?.id || await activateProfile(id, onSwitch)
    pending.current = false
    setBusy(false)
    if (chosen && open.current) onDone()
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    const name = naming?.trim()
    if (!name) return
    setBusy(true)
    const made = await createActiveProfile(name, onSwitch)
    setBusy(false)
    if (made) onOpen('profile', made.id)
  }

  return (
    <Sheet label="Profile" onClose={onClose}>
      <div className="phone-profile">
        <div className="pp-who">
          <span className="pp-avatar">{head?.photo ? <img src={PHOTO_URL} alt="" /> : initials(head?.name ?? '')}</span>
          <div><b>{head?.name}</b><small>{head?.headline}</small></div>
        </div>
        <p className="pp-caption">Search profile</p>
        {profiles.map((p) => (
          <div key={p.id} className="pp-line">
            <button type="button" className={p.id === active?.id ? 'pp-row on' : 'pp-row'} aria-current={p.id === active?.id || undefined} disabled={busy} onClick={() => void choose(p.id)}>
              {p.id === active?.id ? `✓ ${p.name}` : p.name}
            </button>
            <button type="button" className="pp-gear" aria-label={`${p.name} settings`} onClick={() => onOpen('profile', p.id)}>{COG}</button>
          </div>
        ))}
        {naming === null
          ? <button type="button" className="pp-row pp-add" onClick={() => setNaming('')}>+ New profile</button>
          : <form className="pp-new" onSubmit={(e) => void create(e)}>
              <input autoFocus aria-label="New profile name" placeholder="Profile name" value={naming} onChange={(e) => setNaming(e.target.value)} />
              <button type="submit" className="primary" disabled={busy || !naming.trim()}>{busy ? 'Creating…' : 'Create'}</button>
            </form>}
        <p className="pp-caption">Shared by all profiles</p>
        {active && <>
          <button type="button" className="pp-item" onClick={() => onOpen('files', active.id)}>Files<span>{counts ? `${counts.cvs} CV${counts.cvs === 1 ? '' : 's'} ` : ''}{CHEVRON}</span></button>
          <button type="button" className="pp-item" onClick={() => onOpen('facts', active.id)}>Facts and answers<span>{counts ? `${counts.facts} · ${counts.answers} ` : ''}{CHEVRON}</span></button>
        </>}
      </div>
    </Sheet>
  )
}
