import '@fontsource-variable/nunito'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@psape/pilot'
createRoot(document.getElementById('root')!).render(<StrictMode><App workspace="moev"/></StrictMode>)
