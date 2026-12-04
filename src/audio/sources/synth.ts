export const demos = [
  {id:'demo-pulse',title:'Neon Drift',artist:'Pulsescape',style:'Electronic',bpm:128,bars:32},
  {id:'demo-dust',title:'Midnight Tape',artist:'Pulsescape',style:'Lo-fi Hip Hop',bpm:90,bars:24},
  {id:'demo-air',title:'Slow Orbit',artist:'Pulsescape',style:'Ambient',bpm:72,bars:16}
] as const
const tau=2*Math.PI
/** Deterministic, original synthesis. No samples, network calls or speaker output. */
export function synthesize(index:number,sampleRate=24000,limit=Infinity){
  const demo=demos[index],beat=60/demo.bpm
  const out=new Float32Array(Math.floor(Math.min(limit,beat*4*demo.bars)*sampleRate))
  let rng=73641
  const bass=[55,55,65.406,48.999],notes=[0,7,12,3,10,7,15,12]
  for(let i=0;i<out.length;i++){
    const t=i/sampleRate,b=t/beat,n=Math.floor(b),p=(b-n)*beat,root=bass[Math.floor(b/8)%4]
    rng=(Math.imul(rng,1664525)+1013904223)>>>0
    const noise=rng/2147483648-1
    let v:number
    if(index===2){
      const swell=.72+.28*Math.cos(tau*b)
      v=swell*(.13*Math.sin(tau*110*t)+.08*Math.sin(tau*164.81*t+.4*Math.sin(t*.34))+.06*Math.sin(tau*220.12*t))+.028*Math.exp(-p*14)*Math.sin(tau*660*t)
    }else{
      const kick=(index===0||n%2===0? .83:.32)*Math.exp(-p*17)*Math.sin(tau*(48*p+3.3*(1-Math.exp(-p*35))))
      const snare=n%2===1?.39*Math.exp(-p*28)*noise:0
      const hatTime=(b%1 < (index===1?.59:.5)?b%1:b%1-(index===1?.59:.5))*beat
      const hat=.12*Math.exp(-hatTime*83)*noise
      const low=.20*Math.sin(tau*root*t)*Math.exp(-p*3.8)*(1-Math.exp(-p*25))
      const note=root*4*2**(notes[Math.floor(b*2)%8]/12)
      const lead=.065*Math.sin(tau*note*t+.65*Math.sin(tau*note*2*t))*Math.exp(-hatTime*8)
      v=kick+snare+hat+low+lead
    }
    out[i]=Math.tanh(v)*Math.min(1,(out.length-i)/(sampleRate*.10),i/(sampleRate*.006))
  }
  return out
}
export function waveformPeaks(data:Float32Array,count=160){
  const step=Math.max(1,Math.floor(data.length/count))
  return Array.from({length:count},(_,i)=>{
    let peak=0
    for(let j=i*step;j<Math.min(data.length,(i+1)*step);j+=Math.max(1,Math.floor(step/256)))peak=Math.max(peak,Math.abs(data[j]))
    return peak
  })
}
