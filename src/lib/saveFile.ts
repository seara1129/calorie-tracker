import { isIOS } from './platform'

/**
 * Hand a file to the user. On iPhone the share sheet is used ("Save to Files"), because a
 * home-screen app can't show the normal download prompt; elsewhere it downloads directly.
 * Resolves false if the user closed the share sheet without saving.
 */
export async function saveFile(name: string, text: string, type = 'application/json'): Promise<boolean> {
  const blob = new Blob([text], { type })
  const file = new File([blob], name, { type })
  if (isIOS() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false
      // Any other share failure: fall back to a plain download below.
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.append(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return true
}
