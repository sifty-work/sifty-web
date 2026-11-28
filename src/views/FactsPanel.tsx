import type { SaidItem } from '../api/client.ts'
import { failure } from '../state/messages.ts'
import { Refusal } from './Refusal.tsx'

interface Props {
  items: SaidItem[]
  refusal: string | null
  onDelete: (id: number) => void
}

export function FactsPanel({ items, refusal, onDelete }: Props) {
  if (items.length === 0) return refusal ? <Refusal note={failure(refusal)} /> : null

  return (
    <section className="app-facts" aria-label="New facts about you">
      <div className="app-facts-title">New facts about you</div>
      {refusal && <Refusal note={failure(refusal)} />}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <span>
              <b>{item.text}</b>
              {item.question && <small>{item.question}</small>}
            </span>
            <button className="app-trash" aria-label="Delete this fact" onClick={() => onDelete(item.id)}>
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </li>
        ))}
      </ul>
      <p className="app-facts-note">From your comments. Saved to your profile and used in the next applications.</p>
    </section>
  )
}
