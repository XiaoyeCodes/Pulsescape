import type {AudioFeatures} from '../../audio/analysis/features'
export interface Param{key:string;name:string;zh:string;min:number;max:number;step:number;initial:number}
export type ParamSchema=readonly Param[]
export interface RenderContext{canvas:HTMLCanvasElement;values:()=>Record<string,number>;colors:()=>readonly string[];text:()=>[string,string];reduced:()=>boolean}
export interface VisualPreset{id:string;name:string;renderer:'canvas2d'|'webgl';params:ParamSchema;init(ctx:RenderContext):void;update(f:AudioFeatures,dt:number):void;render():void;resize(w:number,h:number):void;dispose():void}
export type Descriptor=Pick<VisualPreset,'id'|'name'|'renderer'|'params'>&{zh:string;load:()=>Promise<{default:()=>VisualPreset}>}
export const speed:Param={key:'speed',name:'Motion speed',zh:'运动速度',min:.1,max:2,step:.05,initial:.7}
export const intensity:Param={key:'intensity',name:'Intensity',zh:'强度',min:.2,max:2,step:.05,initial:1}
export function defaults(schema:ParamSchema){return Object.fromEntries(schema.map(p=>[p.key,p.initial]))}
export function cleanParams(schema:ParamSchema,values:Record<string,unknown>){return Object.fromEntries(schema.map(p=>{const v=values[p.key];return [p.key,typeof v==='number'&&Number.isFinite(v)?Math.max(p.min,Math.min(p.max,v)):p.initial]}))}
