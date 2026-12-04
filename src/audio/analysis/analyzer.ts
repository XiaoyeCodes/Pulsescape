import {FFT} from './fft'
import {bands,bandEdges,bandNames,silence,clamp} from './features'
import {BeatClock,estimateTempo,median} from './tempo'
export class Analyzer{
  private fft:FFT;private prev:Float32Array;private bin:Uint8Array;private band:Int8Array;private smooth=new Float32Array(64)
  private history:number[]=[];private envelope:number[]=[];private lastOnset=-1;private index=0;private priorBands=bands();private clock=new BeatClock()
  constructor(readonly rate:number,readonly size=2048,readonly hop=512){
    this.fft=new FFT(size);this.prev=new Float32Array(size/2);this.bin=new Uint8Array(size/2);this.band=new Int8Array(size/2)
    for(let i=0;i<size/2;i++){const hz=i*rate/size;this.bin[i]=clamp(Math.floor(Math.log2(Math.max(20,hz)/20)/Math.log2(1000)*64),0,63)
      this.band[i]=bandEdges.findIndex((edge,j)=>j<6&&hz>=edge&&hz<bandEdges[j+1])}
  }
  analyze(samples:Float32Array,time:number,sensitivity=1){
    const mags=this.fft.transform(samples),f=silence(),rate=this.rate/this.hop
    let flux=0,weight=0,centroid=0,power=0
    for(let i=0;i<samples.length;i++)power+=samples[i]**2
    f.rms=Math.sqrt(power/samples.length)
    for(let i=1;i<mags.length;i++){
      const mag=mags[i],log=Math.log1p(mag*40);flux+=Math.max(0,log-this.prev[i]);this.prev[i]=log
      f.spectrum[this.bin[i]]=Math.max(f.spectrum[this.bin[i]],clamp(log/3.7))
      if(this.band[i]>=0){const key=bandNames[this.band[i]];f.bands[key]+=mag*mag}
      weight+=mag;centroid+=mag*i*this.rate/this.size
    }
    for(const key of bandNames)f.bands[key]=clamp(Math.sqrt(f.bands[key]))
    for(let i=0;i<64;i++){this.smooth[i]=.8*this.smooth[i]+.2*f.spectrum[i];f.spectrum[i]=this.smooth[i]}
    for(let i=0;i<f.waveform.length;i++)f.waveform[i]=samples[Math.floor(i*samples.length/f.waveform.length)]
    f.time=time;f.spectralCentroid=centroid/(weight||1);f.spectralFlux=flux/Math.sqrt(mags.length)
    const threshold=median(this.history)*(1.45/Math.max(.3,sensitivity))+.006/Math.max(.3,sensitivity)
    f.onset=f.spectralFlux>threshold&&time-this.lastOnset>.13
    if(f.onset)this.lastOnset=time
    f.kick=f.onset&&f.bands.bass+f.bands.sub>this.priorBands.bass+this.priorBands.sub+.012
    f.snare=f.onset&&f.bands.mid>this.priorBands.mid+.012
    f.hihat=f.onset&&f.bands.treble+f.bands.highMid>this.priorBands.treble+this.priorBands.highMid+.008
    this.priorBands=f.bands;this.history.push(f.spectralFlux);if(this.history.length>Math.ceil(rate*.37))this.history.shift()
    this.envelope.push(f.spectralFlux);if(this.envelope.length>rate*8)this.envelope.shift()
    const tempo=this.index++%Math.max(1,Math.round(rate))===0?estimateTempo(this.envelope,rate):undefined
    Object.assign(f,this.clock.advance(time,f.onset,tempo))
    f.bpm=this.clock.bpm;f.bpmConfidence=this.clock.confidence*clamp(f.rms*8+.12)
    return f
  }
}
