import {player,patchPlayer,selected,nextId,updateTrack,notify,type Track} from '../store/player'
import {enqueueFiles} from './sources/files'
import {waveformPeaks} from './sources/synth'
import {tr} from '../i18n'
export class AudioPlayer{
  ctx?:AudioContext
  input?:GainNode
  monitor?:GainNode
  recording?:MediaStreamAudioDestinationNode
  buffer?:AudioBuffer
  protected source?:AudioBufferSourceNode
  protected generation=0
  private offset=0
  private started=0
  protected loaded=''
  private synth?:Worker
  private cancelSynth?:()=>void
  onBuffer?:(buffer:AudioBuffer,id:string)=>void
  onContext?:(ctx:AudioContext,input:GainNode)=>void
  onNewTrack?:()=>void
  async activate(){
    if(!this.ctx){
      this.ctx=new AudioContext({latencyHint:'interactive'})
      this.input=this.ctx.createGain();this.monitor=this.ctx.createGain();this.monitor.gain.value=0
      this.recording=this.ctx.createMediaStreamDestination()
      this.input.connect(this.monitor);this.monitor.connect(this.ctx.destination);this.input.connect(this.recording)
      this.onContext?.(this.ctx,this.input)
    }
    this.syncVolume()
    await this.ctx.resume()
    return this.ctx
  }
  syncVolume(){if(this.monitor&&this.ctx)this.monitor.gain.setTargetAtTime(player().muted||player().live?0:player().volume,this.ctx.currentTime,.015)}
  volume(v:number){patchPlayer({volume:Math.max(0,Math.min(1,v))});this.syncVolume()}
  mute(){patchPlayer({muted:!player().muted});this.syncVolume()}
  position(){return Math.min(this.buffer?.duration??Infinity,this.offset+(player().playing&&this.ctx?this.ctx.currentTime-this.started:0))}
  protected detach(){if(this.source){this.source.onended=null;this.source.stop();this.source.disconnect();this.source=undefined}}
  pause(){this.offset=this.position();this.generation++;this.detach();this.cancelSynth?.();patchPlayer({playing:false,loading:false})}
  reset(){this.pause();this.offset=0;this.loaded='';this.buffer=undefined;this.onNewTrack?.()}
  private async demo(index:number,ctx:AudioContext,id:string){
    const worker=new Worker(new URL('./sources/synth.worker.ts',import.meta.url),{type:'module'})
    this.synth=worker
    try{const {data,peaks}=await new Promise<{data:Float32Array;peaks:number[]}>((resolve,reject)=>{
      this.cancelSynth=()=>reject(new DOMException('Cancelled','AbortError'))
      worker.onmessage=e=>resolve(e.data);worker.onerror=()=>reject(new Error('Synthesis failed'));worker.postMessage(index)})
      const b=ctx.createBuffer(1,data.length,24000);b.getChannelData(0).set(data);updateTrack(id,{peaks});return b
    }finally{worker.terminate();if(this.synth===worker){this.synth=undefined;this.cancelSynth=undefined}}
  }
  protected async decode(t:Track,ctx:AudioContext){
    if(t.kind==='demo')return this.demo(t.demo!,ctx,t.id)
    if(t.file){const b=await ctx.decodeAudioData(await t.file.arrayBuffer());updateTrack(t.id,{peaks:waveformPeaks(b.getChannelData(0))});return b}
    throw new Error(tr('Audio source unavailable','音频源不可用'))
  }
  async play(id=player().current){
    const t=player().queue.find(t=>t.id===id);if(!t)return
    if(this.loaded!==id)this.reset();else this.pause()
    const run=++this.generation
    patchPlayer({current:id,loading:true,live:''})
    try{
      const ctx=await this.activate()
      if(run!==this.generation)return
      if(!this.buffer){const b=await this.decode(t,ctx);if(run!==this.generation)return;this.buffer=b;this.loaded=t.id;updateTrack(t.id,{duration:b.duration});this.onBuffer?.(b,t.id)}
      if(this.offset>=this.buffer.duration-.02)this.offset=0
      this.source=ctx.createBufferSource();this.source.buffer=this.buffer;this.source.connect(this.input!)
      this.source.onended=()=>{this.detach();this.offset=0;patchPlayer({playing:false});const next=nextId(1,true);if(next)void this.play(next)}
      this.started=ctx.currentTime;this.source.start(0,this.offset)
      patchPlayer({playing:true,loading:false})
    }catch(e){if(run===this.generation){patchPlayer({playing:false,loading:false});notify(t.kind==='url'&&e instanceof Error?e.message:tr('This audio file could not be decoded. Try another file or format.','无法解码此音频，请更换文件或格式。'))}}
  }
  toggle(){if(player().playing||player().loading)this.pause();else void this.play()}
  step(n:number){const id=nextId(n);if(id)void this.play(id)}
  seek(t:number){if(player().live)return;const playing=player().playing;this.pause();this.offset=Math.max(0,Math.min(this.buffer?.duration??selected()?.duration??0,t));if(playing)void this.play()}
  async importFiles(files:File[]){
    const tracks=enqueueFiles(files)
    if(tracks.length<files.length)notify(tr('Unsupported file format. Choose an audio file.','不支持此格式，请选择音频文件。'))
    if(tracks.length)await this.play(tracks[0].id)
  }
  remove(id:string){const track=player().queue.find(t=>t.id===id);const q=player().queue.filter(t=>t.id!==id);if(player().current===id){this.reset();patchPlayer({current:q[0]?.id??null})}
    if(track?.cover)URL.revokeObjectURL(track.cover);patchPlayer({queue:q})}
}
export const audio=new AudioPlayer()
