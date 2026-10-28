import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './styles/layers.css'
import './styles/legacy.scss'
import './styles/ui.css'
import 'bootstrap/dist/js/bootstrap.bundle.min.js'
// Latin subsets only. The previous Kodchasan import pulled latin, latin-ext,
// Thai, and Vietnamese for four weights — 16 font files precached by the
// service worker for a campus app that ships an English interface.
// Archivo sets headings and controls; Plex Sans sets body and data; Plex Mono
// carries course codes, class codes, student IDs, and timestamps.
import '@fontsource/archivo/latin-600.css'
import '@fontsource/archivo/latin-700.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-500.css'
import '@fontsource/ibm-plex-sans/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { initDarkMode } from './pages/preferencesStorage'
import { captureOAuthRedirectError } from './lib/oauthRedirectError'

initDarkMode()
// Must run before BrowserRouter mounts: the router's bounce from `/` to `/auth`
// discards the URL fragment Supabase reports OAuth failures in.
captureOAuthRedirectError()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
