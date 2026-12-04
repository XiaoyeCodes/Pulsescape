import { createRoot } from 'react-dom/client'
import App from './app/App'
import './app/style.css'
import {fromHash,applyConfig} from './utils/presets'
import {notify} from './store/player'
import {tr} from './i18n'
function restoreScene(){try{const scene=fromHash(location.hash);if(scene)applyConfig(scene)}catch{notify(tr('Invalid scene link','场景链接无效'))}}
restoreScene();window.addEventListener('hashchange',restoreScene)
createRoot(document.getElementById('root')!).render(<App />)

