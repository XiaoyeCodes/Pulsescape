import {speed,intensity,type Descriptor,type Param} from './types'
const count=(key:string,name:string,zh:string,min:number,max:number,initial:number):Param=>({key,name,zh,min,max,initial,step:1})
export const catalog:Descriptor[]=[
 {id:'spectra',name:'Spectrum Bars',zh:'频谱柱',renderer:'canvas2d',params:[speed,intensity,count('mirror','Mirror','镜像',0,1,1)],load:()=>import('../presets/spectra')},
 {id:'orbit',name:'Orbital Ring',zh:'频谱环',renderer:'canvas2d',params:[speed,intensity,count('rays','Radial lines','放射线',64,240,160)],load:()=>import('../presets/orbit')},
 {id:'scope',name:'Phase Scope',zh:'相位示波器',renderer:'canvas2d',params:[speed,intensity,count('lobes','Harmonics','谐波数',2,9,3)],load:()=>import('../presets/scope')},
]
export const descriptor=(id:string)=>catalog.find(p=>p.id===id)??catalog[0]
