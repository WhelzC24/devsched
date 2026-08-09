import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import '@fontsource/kodchasan/400.css'
import '@fontsource/kodchasan/500.css'
import '@fontsource/kodchasan/600.css'
import '@fontsource/kodchasan/700.css'
import { initDarkMode } from './pages/preferencesStorage'
import "@/styles/globals.css";

initDarkMode()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
