import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App.tsx'
import { loadData } from './data'

const root = createRoot(document.getElementById('root')!)
const te = localStorage.getItem('pp-lang') !== 'en'

root.render(<p className="boot-note">{te ? 'పుస్తకాల కొట్టు తెరుస్తున్నాం…' : 'Opening the stall…'}</p>)

loadData()
  .then(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
  .catch(() =>
    root.render(
      <p className="boot-note">
        {te ? 'పాటల జాబితా అందలేదు. పేజీని మళ్లీ తెరవండి.' : 'The song list did not load. Reload the page to try again.'}
      </p>,
    ),
  )
