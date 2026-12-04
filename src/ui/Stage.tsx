import {useEffect,useRef} from 'react'
import {Maximize,AudioWaveform} from 'lucide-react'
import {VisualEngine} from '../visuals/core/engine'
import {useStudio} from '../store/studio'
import {descriptor} from '../visuals/core/catalog'
import {useText} from '../i18n'
export default function Stage(){const canvas=useRef<HTMLCanvasElement>(null),effect=useStudio(s=>s.effect),p=descriptor(effect),t=useText()
 useEffect(()=>{const engine=new VisualEngine(canvas.current!);return()=>engine.dispose()},[])
 return <div className="stage"><canvas ref={canvas} aria-label={t('Audio visualization','音频可视化')}/><div className="stage-top"><span className="livechip"><i/>{t('Live preview','实时预览')}</span><span className="enginechip">{p.renderer==='webgl'?'WebGL 2':'Canvas 2D'}</span></div><div className="stage-bottom"><div><small><AudioWaveform/>{t('ACTIVE EFFECT','当前效果')}</small><strong>{t(p.name,p.zh)}</strong></div><button title={t('Fullscreen preview','全屏预览')} onClick={()=>{const el=canvas.current?.parentElement;if(document.fullscreenElement)void document.exitFullscreen();else void el?.requestFullscreen()}}><Maximize size={16}/></button></div></div>}
