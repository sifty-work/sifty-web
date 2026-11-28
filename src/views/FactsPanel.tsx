import type { SaidItem } from '../api/client.ts'
import { failure } from '../state/messages.ts'
import { Icon } from './Icon.tsx'
import { Refusal } from './Refusal.tsx'

interface Props {
  items: SaidItem[]
  refusal: string | null
  onDelete: (id: number) => void
}

export function FactsPanel({ items, refusal, onDelete }: Props) {
  return (
    <aside className="app-facts" aria-label="New facts about you">
      <h3>New facts about you</h3>
      <p>From your comments on these answers. Saved to your profile and used in the next applications.</p>
      {refusal && <Refusal note={failure(refusal)} />}
      {items.length === 0 ? (
        <p className="app-facts-empty">Nothing yet. Mention something about yourself in a comment and it appears here.</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <div>
                <span className="app-fact-text">{item.text}</span>
                {item.question && <span className="app-fact-from">{item.question}</span>}
              </div>
              <button className="app-trash" aria-label="Delete this fact" title="Delete this fact" onClick={() => onDelete(item.id)}>
                <Icon name="trash" size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}
