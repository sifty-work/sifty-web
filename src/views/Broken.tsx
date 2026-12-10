type Tone = 'broken' | 'info'

const GLYPH = {
  broken: (
    <>
      <path d="M10 2.75 17.75 16.5H2.25z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M10 8v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="10" cy="14.2" r="1" fill="currentColor" />
    </>
  ),
  info: (
    <>
      <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 9v5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="10" cy="6.4" r="1" fill="currentColor" />
    </>
  ),
}

export function Broken({ title, rest, above, tone = 'broken' }: { title: string; rest?: string; above?: boolean; tone?: Tone }) {
  return (
    <div className={above ? `msg ${tone} above` : `msg ${tone}`} role={tone === 'broken' ? 'alert' : 'status'}>
      <svg viewBox="0 0 20 20" aria-hidden="true">{GLYPH[tone]}</svg>
      <p><span className="t">{title}</span>{rest}</p>
    </div>
  )
}
