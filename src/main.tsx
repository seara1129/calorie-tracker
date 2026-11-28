import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted fonts (bundled and precached, so they work offline).
import '@fontsource-variable/plus-jakarta-sans/wght.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles/index.css'
import { App } from './App'
import { requestPersistentStorage } from './lib/storage'

void requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
