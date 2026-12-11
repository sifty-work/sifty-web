import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import { Icon } from './Icon.tsx'
import { OptionList, useOptionList } from './OptionList.tsx'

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
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const current = options.findIndex((o) => o.value === value)
  const shown = options[current]?.label ?? placeholder
  const list = useOptionList(options, (option) => { if (option.value !== value) onChange(option.value) }, Math.max(current, 0))
  const open = list.open && !disabled
  const cursor = list.listProps.cursor

  const { hide } = list
  useEffect(() => {
    if (list.open && disabled) hide()
  }, [list.open, disabled])

  function onKeyDown(e: KeyboardEvent) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault()
      list.show()
    } else list.onKey(e)
  }

  return (
    <span className="menu-button">
      <button
        type="button"
        ref={button}
        className={`menu-button-trigger${current < 0 ? ' placeholder' : ''}${mono && current >= 0 ? ' mono' : ''}`}
        aria-label={`${label}: ${shown}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open && cursor >= 0 ? `${id}-list-${cursor}` : undefined}
        disabled={disabled}
        onClick={() => {
          if (open) list.hide()
          else {
            button.current?.focus()
            list.show()
          }
        }}
        onKeyDown={onKeyDown}
        onBlur={list.hide}
      >
        {shown}
        <Icon name="chevron" size={14} />
      </button>
      {open && (
        <OptionList
          {...list.listProps}
          id={`${id}-list`}
          label={label}
          className="menu-button-list"
          itemClassName="menu-button-item"
          itemKey={(o) => o.value}
          render={(o) => o.label}
          selected={(o) => o.value === value}
        />
      )}
    </span>
  )
}
