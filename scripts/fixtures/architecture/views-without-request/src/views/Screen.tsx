import type { Row } from '../api/client.ts'

export function Screen(props: { rows: Row[] }) {
  return props.rows.length
}
