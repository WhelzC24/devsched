import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.scss'
import 'bootstrap/dist/js/bootstrap.bundle.min.js'
import '@fontsource/kodchasan/400.css'
import '@fontsource/kodchasan/500.css'
import '@fontsource/kodchasan/600.css'
import '@fontsource/kodchasan/700.css'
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
