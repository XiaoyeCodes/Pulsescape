import { createRoot } from 'react-dom/client'
import App from './app/App'
import './app/style.css'
import { fromHash, applyConfig } from './utils/presets'
import { notify } from './store/player'
import { tr, useLanguage } from './i18n'
document.documentElement.lang = useLanguage.getState().lang
useLanguage.subscribe((s) => {
  document.documentElement.lang = s.lang
})
function restoreScene() {
  try {
    const scene = fromHash(location.hash)
    if (scene) applyConfig(scene)
  } catch {
    notify(tr('Invalid scene link', '场景链接无效'))
  }
}
restoreScene()
window.addEventListener('hashchange', restoreScene)
createRoot(document.getElementById('root')!).render(<App />)

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(import.meta.env.BASE_URL + 'sw.js')
      .catch(() => {})
  })
