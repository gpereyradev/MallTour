import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/fraunces'
import { TourProvider } from './tour-context'
import { App } from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <TourProvider><App /></TourProvider>
      </HashRouter>
    </MotionConfig>
  </StrictMode>,
)
