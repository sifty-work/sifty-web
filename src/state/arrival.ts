import { getVacancy } from '../api/client.ts'
import { announce, failure } from './messages.ts'
import { activateProfile } from './profile.ts'
import { saveQuery } from './vacancies.ts'

export interface Arrival {
  vacancy: string | null
  profile: string | null
  search: string | null
  apply: boolean
}

export function addressed(): boolean {
  const query = new URLSearchParams(location.search)
  return query.has('vacancy') || query.has('search')
}

export function readArrival(): Arrival | null {
  if (!addressed()) return null
  const query = new URLSearchParams(location.search)
  const arrival = { vacancy: query.get('vacancy'), profile: query.get('profile'), search: query.get('search'), apply: query.get('apply') === '1' }
  if (arrival.vacancy === null && arrival.search !== null) saveQuery(arrival.search)
  return arrival
}

function whole(text: string | null): number | null {
  return text !== null && /^[1-9]\d*$/.test(text) ? Number(text) : null
}

function clear(names = ['vacancy', 'profile', 'search', 'apply']) {
  const query = new URLSearchParams(location.search)
  for (const name of names) query.delete(name)
  const rest = query.toString()
  history.replaceState(history.state, '', location.pathname + (rest ? `?${rest}` : '') + location.hash)
}

export function showApplying(id: number | null) {
  if (id === null) {
    if (new URLSearchParams(location.search).has('apply')) clear(['vacancy', 'profile', 'apply'])
    return
  }
  const query = new URLSearchParams(location.search)
  query.delete('profile')
  query.set('vacancy', String(id))
  query.set('apply', '1')
  history.replaceState(history.state, '', `${location.pathname}?${query.toString()}${location.hash}`)
}

export function takeSettings(open: (panel: string) => void) {
  const panel = new URLSearchParams(location.search).get('settings')
  if (panel) { clear(['settings']); open(panel) }
}

export async function arrive(arrival: Arrival, onSwitch: (id: number) => void, open: (id: number, stage: string, apply: boolean) => void) {
  try {
    if (arrival.vacancy === null) return
    const id = whole(arrival.vacancy)
    const profile = whole(arrival.profile)
    if (id === null || (arrival.profile !== null && profile === null)) throw new Error('This link does not name a vacancy.')
    const { stage } = await getVacancy(id, profile)
    if (profile !== null && !(await activateProfile(profile, onSwitch))) return
    open(id, stage, arrival.apply)
  } catch (e) {
    announce(failure(e, 'Could not open the vacancy'), 'arrival')
  } finally {
    clear()
  }
}
