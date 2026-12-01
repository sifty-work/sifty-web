import { useState, type KeyboardEvent, type ReactNode } from 'react'

export function useOptionList<T>(items: T[], pick: (item: T) => void) {
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(-1)
  const shown = open ? items : []
  const hide = () => { setOpen(false); setCursor(-1) }
  const choose = (item: T) => { pick(item); hide() }
  function onKey(e: KeyboardEvent): boolean {
    if (!shown.length) return false
    if (e.key === 'ArrowDown') setCursor(Math.min(cursor + 1, shown.length - 1))
    else if (e.key === 'ArrowUp') setCursor(Math.max(cursor - 1, -1))
    else if (e.key === 'Enter' && shown[cursor] !== undefined) choose(shown[cursor])
    else if (e.key === 'Escape') hide()
    else return false
    e.preventDefault()
    return true
  }
  return { open, hide, onKey, show: () => { setOpen(true); setCursor(-1) }, listProps: { items: shown, cursor, onPick: choose } }
}

export function OptionList<T>({ items, cursor, onPick, label, itemKey, render, selected }: {
  items: T[]; cursor: number; onPick: (item: T) => void; label: string
  itemKey: (item: T) => string; render: (item: T) => ReactNode; selected?: (item: T) => boolean
}) {
  if (!items.length) return null
  return <ul className="option-list" role="listbox" aria-label={label} onMouseDown={(e) => e.preventDefault()}>
    {items.map((item, i) => <li key={itemKey(item)} role="option" aria-selected={selected?.(item) ?? i === cursor}
      className={`option-list-item${i === cursor ? ' active' : ''}`}
      onMouseDown={() => onPick(item)}>{render(item)}</li>)}
  </ul>
}
