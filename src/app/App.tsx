import {useRef} from 'react'
import {Activity,Upload} from 'lucide-react'
import Transport from '../ui/Transport'
import Queue from '../ui/Queue'
import {audio} from '../audio/player'
import {droppedFiles} from '../audio/sources/files'
import {useText} from '../i18n'
import {usePlayer} from '../store/player'
export default function App(){const input=useRef<HTMLInputElement>(null),t=useText(),message=usePlayer(p=>p.message);return <div onDragOver={e=>e.preventDefault()} onDrop={async e=>{e.preventDefault();await audio.importFiles(await droppedFiles(e.dataTransfer))}}><header><Activity/> Pulsescape</header><main><h1>{t('Visualizer Studio','可视化工作室')}</h1><section aria-label="Visual output"><canvas/></section><Transport/><button onClick={()=>input.current?.click()}><Upload/>{t('Add audio','添加音频')}</button><input hidden ref={input} type="file" multiple onChange={e=>void audio.importFiles(Array.from(e.target.files??[]))}/><Queue/>{message&&<p role="alert">{message}</p>}</main></div>}
