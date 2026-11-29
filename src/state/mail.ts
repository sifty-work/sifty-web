import { announce, failure } from './messages.ts'

const MAILTO_LIMIT = 1800

export interface Letter {
  address: string
  subject: string
  letter: string
}

const crlf = (s: string) => s.replace(/\r?\n/g, '\r\n')

export const mailtoUrl = (m: Letter) =>
  `mailto:${encodeURIComponent(m.address).replace('%40', '@')}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(crlf(m.letter))}`

export const tooLongForMail = (m: Letter) => mailtoUrl(m).length > MAILTO_LIMIT

export async function copyLetter(m: Letter): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(`${m.subject}\n\n${m.letter}`)
    announce({ kind: 'report', text: 'Copied' }, 'application-copy')
    return true
  } catch (err) {
    announce(failure(err, 'Could not copy'), 'application-copy')
    return false
  }
}
