import { useEffect, useState } from 'react'
import { Button } from './ui/button'

type Protection = 'checking' | 'available' | 'granted' | 'denied' | 'unsupported' | 'error'

/** Mounted only while unsynced work exists. Permission is requested by a click. */
export default function OfflineStorageProtection() {
  const [protection, setProtection] = useState<Protection>('checking')
  useEffect(() => {
    let active = true
    void Promise.resolve().then(async () => {
      const storage = navigator.storage
      if (!storage?.persist) return 'unsupported' as const
      return await storage.persisted?.() ? 'granted' as const : 'available' as const
    }).then(next => {
      if (active) setProtection(next)
    }).catch(() => { if (active) setProtection('available') })
    return () => { active = false }
  }, [])

  async function protect() {
    if (protection !== 'available') return
    setProtection('checking')
    try { setProtection(await navigator.storage.persist() ? 'granted' : 'denied') }
    catch { setProtection('error') }
  }

  return <div className="tw:mt-3 tw:text-sm tw:text-muted-foreground">
    {protection === 'available' && <>
      <p className="tw:mb-2">Ask your browser to keep unsynced changes on this device.</p>
      <Button variant="outline" type="button" onClick={() => void protect()}>Protect saved changes</Button>
    </>}
    {protection === 'checking' && <p className="tw:mb-0">Checking storage protection...</p>}
    {protection === 'granted' && <p className="tw:mb-0">Storage protection enabled. Clearing site data can still remove local changes.</p>}
    {protection === 'denied' && <p className="tw:mb-0">Your browser did not enable storage protection. Keep this site's data until your changes have synced.</p>}
    {protection === 'unsupported' && <p className="tw:mb-0">Storage protection is unavailable in this browser. Keep this site's data until your changes have synced.</p>}
    {protection === 'error' && <p className="tw:mb-0">Your browser could not enable storage protection. Your saved changes can still sync.</p>}
  </div>
}
