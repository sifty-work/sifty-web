import { Fragment } from 'react'
import { type FlagState, getAdminFlags, listAccounts, patchAdminFlag } from '../api/client.ts'
import { useAccountList } from '../state/accounts.ts'
import { Refusal } from './Refusal.tsx'
import { Band, Row, SettingsHead, Switch } from './SettingsBand.tsx'

function Others({ flag, names, change }: { flag: FlagState; names: Map<number, string>; change: (accounts: number[]) => void }) {
  const free = [...names].filter(([id]) => !flag.accounts.includes(id))
  return (
    <Row label="Also on for" wrap>
      {flag.accounts.map((id) => (
        <button key={id} type="button" aria-label={`Remove ${names.get(id) ?? id}`} onClick={() => change(flag.accounts.filter((a) => a !== id))}>{names.get(id) ?? id} ×</button>
      ))}
      {free.length > 0 && (
        <select value="" aria-label={`Add account to ${flag.name}`} onChange={(e) => change([...flag.accounts, Number(e.target.value)])}>
          <option value="">Add account…</option>
          {free.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      )}
    </Row>
  )
}

export function FeaturesPanel() {
  const { rows, notes, loadNote, act } = useAccountList(getAdminFlags)
  const people = useAccountList(listAccounts).rows
  const names = new Map(people?.map((a) => [a.id, a.email || a.login]))

  return (
    <div className="accounts">
      <SettingsHead title="Features" lead="Switch features on for everyone, or for chosen accounts only." />
      <Band title="Flags">
        <Refusal note={loadNote} />
        {rows?.map((f, i) => {
          const change = (c: { global?: boolean; accounts?: number[] }) => void act(i, () => patchAdminFlag(f.name, c))
          return (
            <Fragment key={f.name}>
              <Row label={f.name} small={f.description} note={`Expires ${f.expires}`}>
                {f.locked && <span className="band-note">Set in server config</span>}
                <Switch on={f.global} label={`${f.name} for everyone`} disabled={f.locked} onChange={(on) => change({ global: on })} />
              </Row>
              {!f.global && !f.locked && <Others flag={f} names={names} change={(accounts) => change({ accounts })} />}
              <Refusal note={notes[i]} />
            </Fragment>
          )
        })}
      </Band>
    </div>
  )
}
