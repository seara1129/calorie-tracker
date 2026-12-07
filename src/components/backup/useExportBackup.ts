import { useCallback, useState } from 'react'
import { useToast } from '../Toast'
import { backupFileName, buildBackup, markExported } from '../../db/backup'
import { saveFile } from '../../lib/saveFile'

/** Save a backup file and remember when. Returns [run, busy]. */
export function useExportBackup(): [() => Promise<void>, boolean] {
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const run = useCallback(async () => {
    setBusy(true)
    try {
      const file = await buildBackup()
      const saved = await saveFile(backupFileName(), JSON.stringify(file))
      if (saved) {
        markExported()
        toast({ message: 'Backup saved' })
      }
    } catch {
      toast({ message: 'Couldn’t make the backup. Try again.' })
    } finally {
      setBusy(false)
    }
  }, [toast])

  return [run, busy]
}
