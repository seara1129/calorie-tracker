import { useMemo, useSyncExternalStore } from 'react'

// Hash routing keeps deep links working on GitHub Pages without a 404 fallback.
export const TABS = ['today', 'history', 'progress', 'settings'] as const
export type Tab = (typeof TABS)[number]

export interface Route {
  tab: Tab
  param?: string
}

function parse(hash: string): Route {
  const [tab, param] = hash.replace(/^#\/?/, '').split('/')
  if (!(TABS as readonly string[]).includes(tab ?? '')) return { tab: 'today' }
  return { tab: tab as Tab, param: param || undefined }
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

const getHash = () => window.location.hash

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, getHash)
  return useMemo(() => parse(hash), [hash])
}

export const hrefFor = (tab: Tab, param?: string) => `#/${tab}${param ? `/${param}` : ''}`

export function navigate(tab: Tab, param?: string, { replace = false } = {}) {
  const href = hrefFor(tab, param)
  if (replace) window.location.replace(href)
  else window.location.hash = href.slice(1)
}
