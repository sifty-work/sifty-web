import { useEffect } from 'react'
import { Toaster } from 'sonner'
import { dismissNewest } from '../state/messages.ts'

const OFFSET = { bottom: 48, right: 16 }
const PHONE = { bottom: 'var(--toast-bottom)', left: 12, right: 64 }

function onKey(e: KeyboardEvent) {
  if (!e.defaultPrevented && e.key === 'Escape') dismissNewest()
}

export function Toasts({ phone }: { phone: boolean }) {
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <Toaster
      position={phone ? 'bottom-center' : 'bottom-right'}
      closeButton
      expand
      offset={phone ? PHONE : OFFSET}
      mobileOffset={phone ? PHONE : OFFSET}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: 'toast',
          error: 'toast-failure',
          success: 'toast-report',
          closeButton: 'toast-close',
          actionButton: 'toast-action',
        },
      }}
    />
  )
}
