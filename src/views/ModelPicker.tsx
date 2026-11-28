import { useEffect, useRef, useState } from 'react'
import type { ProviderView } from '../api/client.ts'
import type { Rewriting } from '../state/application.ts'

const KINDS: Record<string, string> = { 'cli-claude': 'Claude Code', 'cli-opencode': 'opencode', ollama: 'Ollama' }

const nameOf = (p: ProviderView) => p.model || p.name

function subtitle(p: ProviderView): string {
  const here = p.kind in KINDS || p.cost === 'local'
  return `${KINDS[p.kind] ?? 'API'} · ${here ? 'on this computer' : p.cost === 'paid' ? 'your key' : 'free'}`
}

interface Props {
  rewriting: Rewriting
  onChoose: (name: string) => Promise<void>
}

export function ModelPicker({ rewriting, onChoose }: Props) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLSpanElement>(null)
  const current = rewriting.choices.find((p) => p.name === rewriting.provider)

  useEffect(() => {
    if (!open) return
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <span className="app-model" ref={box}>
      <span>Model:</span>
      <button className="app-model-button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
        {current ? nameOf(current) : rewriting.provider}
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="app-model-menu" role="listbox">
          {rewriting.choices.map((p) => (
            <button
              key={p.name}
              role="option"
              aria-selected={p.name === rewriting.provider}
              className={p.name === rewriting.provider ? 'current' : undefined}
              onClick={() => { setOpen(false); void onChoose(p.name) }}
            >
              <strong>{nameOf(p)}</strong>
              <span>{subtitle(p)}</span>
            </button>
          ))}
          <p>Used for the next rewrite of every answer.</p>
        </div>
      )}
    </span>
  )
}
