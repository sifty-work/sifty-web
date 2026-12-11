import { useState, type KeyboardEvent, type ReactNode } from 'react'

export function useOptionList<T>(items: T[], pick: (item: T) => void, start = -1) {
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(-1)
  const shown = open ? items : []
  const hide = () => { setOpen(false); setCursor(-1) }
  const choose = (item: T) => { pick(item); hide() }
  function onKey(e: KeyboardEvent): boolean {
    if (!shown.length) return false
    if (e.key === 'ArrowDown') setCursor(Math.min(cursor + 1, shown.length - 1))
    else if (e.key === 'ArrowUp') setCursor(Math.max(cursor - 1, start < 0 ? -1 : 0))
    else if (e.key === 'Enter' && shown[cursor] !== undefined) choose(shown[cursor])
    else if (e.key === 'Escape') hide()
    else return false
    e.preventDefault()
    return true
  }
  return { open, hide, onKey, show: () => { setOpen(true); setCursor(start) }, listProps: { items: shown, cursor, onPick: choose } }
}

export function OptionList<T>({ items, cursor, onPick, label, itemKey, render, selected, id, className = 'option-list', itemClassName = 'option-list-item' }: {
  items: T[]; cursor: number; onPick: (item: T) => void; label: string
  itemKey: (item: T) => string; render: (item: T) => ReactNode; selected?: (item: T) => boolean
  id?: string; className?: string; itemClassName?: string
}) {
  if (!items.length) return null
  return <ul id={id} className={className} role="listbox" aria-label={label} onMouseDown={(e) => e.preventDefault()}>
    {items.map((item, i) => <li key={itemKey(item)} id={id && `${id}-${i}`} role="option" aria-selected={selected?.(item) ?? i === cursor}
      className={`${itemClassName}${i === cursor ? ' active' : ''}`}
      onMouseDown={() => onPick(item)}>{render(item)}</li>)}
  </ul>
}
