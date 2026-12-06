import { useEffect } from 'react'

let activeModalLocks = 0

/**
 * Prevents background page scrolling while a modal is open and cleanly restores
 * normal scrolling once all modals close. Uses overflow locking instead of
 * position:fixed on body to avoid Android WebView keyboard focus jumping.
 */
export function useModalScrollLock(isLocked: boolean): void {
  useEffect(() => {
    if (!isLocked) return

    activeModalLocks += 1
    if (activeModalLocks === 1) {
      document.documentElement.classList.add('modal-scroll-locked')
      document.body.classList.add('modal-scroll-locked')
    }

    return () => {
      activeModalLocks = Math.max(0, activeModalLocks - 1)
      if (activeModalLocks === 0) {
        document.documentElement.classList.remove('modal-scroll-locked')
        document.body.classList.remove('modal-scroll-locked')
      }
    }
  }, [isLocked])
}
