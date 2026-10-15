import { useEffect } from 'react'

export default function useCloseMobileDrawerOnDesktop(isOpen: boolean, closeDrawer: () => void) {
  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)')
    const closeAtDesktop = () => {
      if (isOpen && query.matches) closeDrawer()
    }

    closeAtDesktop()
    query.addEventListener('change', closeAtDesktop)
    return () => query.removeEventListener('change', closeAtDesktop)
  }, [closeDrawer, isOpen])
}
