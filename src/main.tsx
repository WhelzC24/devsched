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

initDarkMode()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
