import { UNREACHABLE_TEXT } from '../api/client.ts'

export function OfflineNotice() {
  return <p className="muted">{UNREACHABLE_TEXT}</p>
}
