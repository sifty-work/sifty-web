import { Fragment, useState } from 'react'
import { type Account, approveRequest, declineRequest, deleteAccount, deleteWaitlistEntry, listAccessRequests, listAccounts, listWaitlist, patchAccount, resetAccountPassword } from '../api/client.ts'
import { useAccountList } from '../state/accounts.ts'
import { Modal } from './Dialogs.tsx'
import { Icon } from './Icon.tsx'
import { Refusal } from './Refusal.tsx'
import { Band, Row, SettingsHead, Switch } from './SettingsBand.tsx'
import { shortDate } from './format.ts'

export function RequestsPanel({ onChanged }: { onChanged: () => void }) {
  const { rows, notes, loadNote, act } = useAccountList(listAccessRequests, onChanged)
  const [models, setModels] = useState<Record<number, boolean>>({})

  return (
    <div className="accounts">
      <SettingsHead title="Access requests" lead="People who asked for an account. They can sign in once you approve them." />
      <Band title="Waiting" note="Decline removes the request and frees its login.">
        <Refusal note={loadNote} />
        {rows?.length === 0 && <p className="muted">No requests waiting.</p>}
        {rows?.map((r) => (
          <Fragment key={r.id}>
            <Row label={r.login} small={r.email} note={`Asked ${shortDate(r.requestedAt ?? r.createdAt)}`}>
              <span className="band-note">Mac Mini model</span>
              <Switch on={models[r.id] ?? false} label={`Mac Mini model for ${r.login}`} onChange={(on) => setModels({ ...models, [r.id]: on })} />
              <button className="primary" onClick={() => void act(r.id, () => approveRequest(r.id, models[r.id] ?? false))}>Approve</button>
              <button className="no-button" onClick={() => void act(r.id, () => declineRequest(r.id))}>Decline</button>
            </Row>
            <Refusal note={notes[r.id]} />
          </Fragment>
        ))}
      </Band>
    </div>
  )
}

export function WaitlistPanel() {
  const { rows, notes, loadNote, act } = useAccountList(listWaitlist)

  return (
    <div className="accounts">
      <SettingsHead title={rows ? `Waitlist · ${rows.length}` : 'Waitlist'} lead="Addresses left on the sign-in page to hear once when Sifty opens. Newest first." />
      <Band title="Addresses" note="Delete removes the address for good, for example when its owner asks.">
        <Refusal note={loadNote} />
        {rows?.length === 0 && <p className="muted">Nobody is on the waitlist.</p>}
        {rows?.map((w) => (
          <Fragment key={w.id}>
            <Row label={w.email} note={`Joined ${shortDate(w.joinedAt)}`}>
              <button className="no-button" onClick={() => void act(w.id, () => deleteWaitlistEntry(w.id))}>Delete</button>
            </Row>
            <Refusal note={notes[w.id]} />
          </Fragment>
        ))}
      </Band>
    </div>
  )
}

export function AccountsPanel({ onChanged }: { onChanged: () => void }) {
  const { rows, notes, loadNote, act } = useAccountList(listAccounts, onChanged)
  const [reset, setReset] = useState<{ login: string; password: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [doomed, setDoomed] = useState<Account | null>(null)
  const [typed, setTyped] = useState('')

  function close() {
    setReset(null)
    setCopied(false)
  }

  function copy(password: string) {
    void navigator.clipboard.writeText(password).then(() => setCopied(true), () => setCopied(false))
  }

  return (
    <div className="accounts">
      <SettingsHead title="Accounts" lead="Everyone who can sign in to this Sifty. Vacancies are shared; everything else is per account." />
      <Band title="People" note="Mac Mini model: the account may use Sifty's models on the owner's Mac Mini.">
        <Refusal note={loadNote} />
        {rows?.map((a) => (
          <Fragment key={a.id}>
            <Row
              label={a.you ? `${a.login} · you` : a.login}
              small={[a.email, a.admin ? 'Administrator' : 'Member'].filter(Boolean).join(' · ')}
              note={a.disabled ? 'Disabled' : a.lastSignIn ? `Last sign-in ${shortDate(a.lastSignIn)}` : 'Never signed in'}
            >
              <span className="band-note">Mac Mini model</span>
              <Switch on={a.models} label={`Mac Mini model for ${a.login}`} onChange={(on) => void act(a.id, () => patchAccount(a.id, { models: on }))} />
              {!a.you && <button onClick={() => void act(a.id, async () => setReset({ login: a.login, password: await resetAccountPassword(a.id) }))}>Reset password</button>}
              {!a.you && <button onClick={() => void act(a.id, () => patchAccount(a.id, { disabled: !a.disabled }))}>{a.disabled ? 'Enable' : 'Disable'}</button>}
              {!a.you && (
                <button type="button" className="row-remove" title="Delete" aria-label={`Delete ${a.login}`} onClick={() => { setTyped(''); setDoomed(a) }}>
                  <Icon name="trash" size={16} />
                </button>
              )}
            </Row>
            <Refusal note={notes[a.id]} />
          </Fragment>
        ))}
      </Band>
      {reset && (
        <Modal title={`New password for ${reset.login}`} onClose={close}>
          <p>Give this temporary password to {reset.login}. It is shown once; {reset.login} sets a new one at the next sign-in. Their sessions are signed out.</p>
          <p><code>{reset.password}</code></p>
          <div className="draft-actions">
            <button className="primary" onClick={() => copy(reset.password)}>{copied ? 'Copied' : 'Copy'}</button>
            <button onClick={close}>Done</button>
          </div>
        </Modal>
      )}
      {doomed && (
        <Modal title={`Delete account ${doomed.login}?`} onClose={() => setDoomed(null)}>
          <p>This permanently deletes the account and all its data: My data, profiles, decisions, applications, answers, files and facts. This cannot be undone.</p>
          <p className="muted">Shared vacancies and sources stay.</p>
          <label>
            Type {doomed.login} to confirm
            <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoFocus />
          </label>
          <div className="draft-actions">
            <button onClick={() => setDoomed(null)}>Keep account</button>
            <button className="no-button" disabled={typed !== doomed.login} onClick={() => { const id = doomed.id; setDoomed(null); void act(id, () => deleteAccount(id)) }}>Permanently delete</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
