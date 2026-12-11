import { listVacancies, type Row } from '../api/client.ts'

export function Screen(props: { rows: Row[] }) {
  void listVacancies
  return props.rows.length
}
