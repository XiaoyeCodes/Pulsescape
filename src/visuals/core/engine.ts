import type {VisualPreset} from './types'
import {descriptor} from './catalog'
import {getPalette} from '../palettes'
import {studio,useStudio} from '../../store/studio'
import {selected} from '../../store/player'
import {analysis,frameFeatures} from '../../audio/analysis-link'
export let output:HTMLCanvasElement|undefined
export class VisualEngine{
 private active?:VisualPreset;private layer?:HTMLCanvasElement;private ticket=0;private raf=0;private stop:()=>void;private observer:ResizeObserver
 private w=1;private h=1;private last=0;private frames=0;private elapsed=0;private disposed=false
 private g:CanvasRenderingContext2D
 constructor(readonly screen:HTMLCanvasElement){
   output=screen;this.g=screen.getContext('2d',{alpha:false})!
   this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(screen);this.resize();void this.switch()
   this.stop=useStudio.subscribe((s,old)=>{if(s.effect!==old.effect)void this.switch()});this.raf=requestAnimationFrame(this.frame)
 }
 private resize(){const rect=this.screen.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.5);this.w=Math.max(2,Math.round(rect.width*dpr));this.h=Math.max(2,Math.round(rect.height*dpr))
 this.screen.width=this.w;this.screen.height=this.h;this.active?.resize(this.w,this.h);analysis.width=this.w;analysis.height=this.h}
 private async switch(){const ticket=++this.ticket,preset=(await descriptor(studio().effect).load()).default()
 if(this.disposed||ticket!==this.ticket)return
 const layer=document.createElement('canvas');preset.init({canvas:layer,values:()=>studio().values,colors:()=>getPalette(studio().palette).colors,text:()=>[selected()?.title??'Pulsescape',selected()?.artist??''],reduced:()=>studio().reduced})
 this.active?.dispose();this.layer=layer;this.active=preset;preset.resize(this.w,this.h)
 }
 private frame=(now:number)=>{if(this.disposed)return
 const dt=Math.min(.1,(now-(this.last||now))/1000);this.last=now;this.frames++;this.elapsed+=dt
 if(this.elapsed>=1){analysis.fps=this.frames/this.elapsed;this.frames=0;this.elapsed=0}
 const start=performance.now();if(this.active&&this.layer){const f=frameFeatures();this.active.update(f,dt);this.active.render();this.g.drawImage(this.layer,0,0,this.w,this.h)}
 analysis.frameMs=performance.now()-start;this.raf=requestAnimationFrame(this.frame)}
 dispose(){this.disposed=true;this.ticket++;cancelAnimationFrame(this.raf);this.stop();this.observer.disconnect();this.active?.dispose();if(output===this.screen)output=undefined}
}
