import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles/layers.css'
import './styles/ui.css'
import App from './App'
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
