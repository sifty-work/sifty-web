import { useEffect } from 'react'
import { Toaster } from 'sonner'
import { dismissNewest } from '../state/messages.ts'
import { useSheetOpen } from './Sheet.tsx'

const OFFSET = { bottom: 48, right: 16 }
const PHONE = { bottom: 'var(--toast-bottom)', left: 12, right: 64 }
const OVER_SHEET = { top: 'calc(var(--phone-top) + 8px)', left: 16, right: 16 }

function onKey(e: KeyboardEvent) {
  if (!e.defaultPrevented && e.key === 'Escape') dismissNewest()
}

export function Toasts({ phone }: { phone: boolean }) {
  const sheet = useSheetOpen() && phone
  const offset = sheet ? OVER_SHEET : phone ? PHONE : OFFSET
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <Toaster
      position={sheet ? 'top-center' : phone ? 'bottom-center' : 'bottom-right'}
      closeButton
      expand
      offset={offset}
      mobileOffset={offset}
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
