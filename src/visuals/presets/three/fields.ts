import {
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  DataTexture,
  RedFormat,
  LinearFilter,
  DoubleSide,
} from 'three'
import { type ThreeStage, type Animate } from './stage'
export function terrainWave(s: ThreeStage): Animate {
  const n = 64,
    data = new Uint8Array(n * n),
    history = s.own(new DataTexture(data, n, n, RedFormat))
  history.minFilter = history.magFilter = LinearFilter
  history.needsUpdate = true
  const material = s.own(
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: { ...s.uniforms, history: { value: history } },
      vertexShader: `uniform sampler2D history;uniform float t,bass,amount;varying vec2 surface;varying float height,depth;
 float hill(vec2 p,vec2 center,vec2 radii){vec2 d=(p-center)/radii;return exp(-dot(d,d));}
 void main(){surface=uv;float x=uv.x,z=uv.y,time=t*.13;
 float bend=.085*sin(z*8.+time)+.037*cos(z*19.-time);
 float ridges=1.6*hill(uv,vec2(.28+bend,.57),vec2(.115,.47))+1.12*hill(uv,vec2(.63-.08*cos(z*7.+time),.6),vec2(.14,.42))+.9*hill(uv,vec2(.86+.05*sin(z*10.),.4),vec2(.09,.37));
 float fold=sin(x*17.+z*9.+sin(z*8.+time)*1.8+time)*.23*sin(z*3.14159);
 height=(ridges+fold)*(.77+.23*amount)+texture2D(history,vec2(x,1.-z)).r*1.35*amount;
 vec3 world=vec3((x-.5)*12.,height-.96,(z-.5)*5.5);
 world.y+=.09*bass;vec4 mv=modelViewMatrix*vec4(world,1.);depth=-mv.z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 c0,c1,c2;uniform float detail;varying vec2 surface;varying float height,depth;
 void main(){vec2 g=surface*vec2(180.,detail);vec2 d=abs(fract(g+.5)-.5)/max(fwidth(g),vec2(.001));
 float lines=1.-smoothstep(.15,1.25,d.y),crossline=(1.-smoothstep(.12,.92,d.x))*.2;
 float crest=smoothstep(.0,1.7,height);vec3 c=mix(c0,mix(c1,c2,crest),crest);
 float fade=.24+.76*smoothstep(.0,.25,surface.y)*(1.-smoothstep(.67,1.,surface.y)*.73);
 gl_FragColor=vec4(vec3(.005,.003,.006)+c*(.035+fade*(lines+crossline)*(.48+.9*crest)),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  const mesh = new Mesh(s.own(new PlaneGeometry(1, 1, 200, 110)), material)
  mesh.frustumCulled = false
  mesh.rotation.set(0.36, -0.13, -0.025)
  s.scene.add(mesh)
  let elapsed = 0
  return (f, dt) => {
    elapsed += dt * s.ctx.values().speed
    s.uniforms.detail.value = s.ctx.values().lines
    if (elapsed >= 0.025) {
      elapsed %= 0.025
      data.copyWithin(n, 0, data.length - n)
      for (let i = 0; i < n; i++) data[i] = Math.round(f.spectrum[i] * 255)
      history.needsUpdate = true
    }
  }
}
export function neonTunnel(s: ThreeStage): Animate {
  let travel = 0
  const mesh =
    s.screen(`uniform float detail,t,energy,amount,beat;uniform vec2 res;uniform vec3 c0,c1,c2;varying vec2 vUv;
 void main(){vec2 p=(vUv-.5)*vec2(res.x/res.y,1.)*2.;p-=.12*vec2(sin(t*.19),cos(t*.23));
 float a=atan(p.y,p.x)+.16*sin(t*.32),sector=6.283185/detail;
 float apothem=max(.025,length(p)*cos(mod(a+sector*.5,sector)-sector*.5));
 float z=1./apothem;float ring=abs(fract(z*.92-t)-.5);
 float rail=abs(fract(a/sector+.5)-.5);float near=smoothstep(.04,.42,apothem);
 float wire=exp(-ring*38.)+.34*exp(-ring*8.)+.55*exp(-rail*48.);
 vec3 c=mix(c0,mix(c1,c2,.35),.5+.48*sin(z*1.8-t*.65));
 gl_FragColor=vec4(vec3(.004,.003,.007)+c*(wire+.06)*near*(.72+energy*amount+beat*.15),1.);
 #include <colorspace_fragment>
 }`)
  const clock = { value: 0 }
  mesh.material.uniforms = { ...s.uniforms, t: clock }
  return (f, dt) => {
    const v = s.ctx.values(),
      rate = f.bpm > 0 ? 1 + (f.bpm / 60 - 1) * f.bpmConfidence : 1
    travel += dt * v.speed * (s.ctx.reduced() ? 0.32 : 1) * rate
    clock.value = travel
    s.uniforms.detail.value = v.sides
  }
}
export function kaleidoscope(s: ThreeStage): Animate {
  s.screen(`uniform vec2 res;uniform vec3 c0,c1,c2;uniform float detail,bar,t,energy,bass,amount;varying vec2 vUv;
 void main(){vec2 p=(vUv-.5)*vec2(res.x/res.y,1.)*1.78;float r=length(p),n=detail+bar,sector=6.283185/n;
 float a=abs(mod(atan(p.y,p.x)+t*.055+.5*sector,sector)-.5*sector);
 vec2 q=r*vec2(cos(a),sin(a));vec3 col=vec3(.003,.003,.007);
 for(int i=0;i<4;i++){float k=float(i);q=abs(fract(q*(1.55+energy*.16)+.5)-.5);
 float wave=abs(length(q)-(.19+.042*sin(t*.5+k+bass*amount)));
 vec3 color=mix(c0,mix(c1,c2,.65),k/3.);
 col+=color*(.47*exp(-wave*110.)+.09*exp(-wave*24.))*(.65+energy*amount);}
 gl_FragColor=vec4(col*(1.-smoothstep(.65,1.63,r)),1.);
 #include <colorspace_fragment>
 }`)
  return () => {
    s.uniforms.detail.value = s.ctx.values().folds
  }
}
