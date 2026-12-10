import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from './Icon.tsx'

export interface MenuOption {
  value: string
  label: string
}

interface Props {
  label: string
  value: string
  options: MenuOption[]
  placeholder: string
  onChange: (value: string) => void
  disabled?: boolean
  mono?: boolean
}

export function MenuButton({ label, value, options, placeholder, onChange, disabled, mono }: Props) {
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(0)
  const box = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const id = useId()
  const current = options.findIndex((o) => o.value === value)
  const shown = options[current]?.label ?? placeholder

  const show = () => {
    if (disabled || options.length === 0) return
    setCursor(Math.max(current, 0))
    setOpen(true)
  }
  const close = (refocus: boolean) => {
    setOpen(false)
    if (refocus) button.current?.focus()
  }
  const pick = (option: MenuOption | undefined) => {
    close(true)
    if (option && option.value !== value) onChange(option.value)
  }

  useEffect(() => {
    if (open && disabled) setOpen(false)
  }, [open, disabled])

  useEffect(() => {
    if (!open) return
    list.current?.focus()
    const outside = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) close(true)
    }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [open])

  function onButtonKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    if (!open) show()
  }

  function onListKey(e: KeyboardEvent) {
    const last = options.length - 1
    if (e.key === 'ArrowDown') setCursor(Math.min(cursor + 1, last))
    else if (e.key === 'ArrowUp') setCursor(Math.max(cursor - 1, 0))
    else if (e.key === 'Home') setCursor(0)
    else if (e.key === 'End') setCursor(last)
    else if (e.key === 'Enter' || e.key === ' ') pick(options[cursor])
    else if (e.key === 'Escape') close(true)
    else if (e.key === 'Tab') { close(false); return }
    else return
    e.preventDefault()
  }

  return (
    <span className="menu-button" ref={box}>
      <button
        type="button"
        ref={button}
        className={`menu-button-trigger${current < 0 ? ' placeholder' : ''}${mono && current >= 0 ? ' mono' : ''}`}
        aria-label={`${label}: ${shown}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        disabled={disabled}
        onClick={() => (open ? close(true) : show())}
        onKeyDown={onButtonKey}
      >
        {shown}
        <Icon name="chevron" size={14} />
      </button>
      {open && (
        <ul
          id={`${id}-list`}
          ref={list}
          className="menu-button-list"
          role="listbox"
          aria-label={label}
          aria-activedescendant={`${id}-${cursor}`}
          tabIndex={-1}
          onKeyDown={onListKey}
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === current}
              className={`menu-button-item${i === cursor ? ' active' : ''}`}
              onMouseEnter={() => setCursor(i)}
              onClick={() => pick(o)}
            >
              {o.label}
            </li>
          ))}
        </ul>
      )}
    </span>
  )
}
