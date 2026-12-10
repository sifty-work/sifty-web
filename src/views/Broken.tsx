export function Broken({ title, rest, above }: { title: string; rest?: string; above?: boolean }) {
  return (
    <div className={above ? 'msg broken above' : 'msg broken'} role="alert">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.75 17.75 16.5H2.25z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M10 8v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /><circle cx="10" cy="14.2" r="1" fill="currentColor" /></svg>
      <p><span className="t">{title}</span>{rest}</p>
    </div>
  )
}
