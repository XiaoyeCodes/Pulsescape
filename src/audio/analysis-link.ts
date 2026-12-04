import moduleURL from './worklets/features.worklet.ts?worker&url'
import {audio} from './player'
import {bands,bandNames,silence,clamp,type AudioFeatures} from './analysis/features'
import {player} from '../store/player'
import {clearGrid,correct,prepareGrid} from './offline'
audio.onBuffer=prepareGrid
export const analysis={display:silence(),latest:silence(),mode:'Standby',sensitivity:1,gains:bands(1),fps:0,frameMs:0,width:0,height:0}
let worklet:AudioWorkletNode|undefined,fallback:Worker|undefined,latch={kick:false,snare:false,hihat:false,onset:false,beat:false}
function receive(f:AudioFeatures){analysis.latest=f;for(const key of ['kick','snare','hihat','onset','beat'] as const)latch[key] ||= f[key]}
export function frameFeatures():AudioFeatures{
  if(!player().playing){analysis.display=silence();return analysis.display}
  const f={...analysis.latest,...latch,time:audio.position(),bands:{...analysis.latest.bands}};latch={kick:false,snare:false,hihat:false,onset:false,beat:false}
  for(const k of bandNames)f.bands[k]=clamp(f.bands[k]*analysis.gains[k])
  analysis.display=correct(f);return analysis.display
}
export function setSensitivity(v:number){analysis.sensitivity=v;worklet?.port.postMessage({sensitivity:v})}
audio.onNewTrack=()=>{clearGrid();analysis.latest=silence();worklet?.port.postMessage({reset:true});fallback?.postMessage({reset:true,rate:audio.ctx?.sampleRate})}
audio.onContext=async(ctx,input)=>{
  try{await ctx.audioWorklet.addModule(moduleURL);worklet=new AudioWorkletNode(ctx,'pulse-features',{numberOfOutputs:0});worklet.port.onmessage=e=>receive(e.data);input.connect(worklet);analysis.mode='AudioWorklet'}
  catch{const node=ctx.createAnalyser();node.fftSize=2048;input.connect(node);fallback=new Worker(new URL('./worklets/fallback.worker.ts',import.meta.url),{type:'module'});fallback.onmessage=e=>receive(e.data);analysis.mode='AnalyserNode'
    const pull=()=>{if(player().playing){const samples=new Float32Array(2048);node.getFloatTimeDomainData(samples);fallback!.postMessage({samples,time:ctx.currentTime,rate:ctx.sampleRate,sensitivity:analysis.sensitivity},[samples.buffer])}requestAnimationFrame(pull)};pull()}
}

