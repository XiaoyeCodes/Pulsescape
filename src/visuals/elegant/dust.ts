import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  Points,
  ShaderMaterial,
} from 'three'
import type { Atelier, Advance } from './types'
export function dust(a: Atelier): Advance {
  const u = {
    time: { value: 0 },
    air: { value: 0 },
    drift: { value: 0 },
    strength: { value: 1 },
    depth: { value: 0.6 },
    focus: { value: 6 },
    height: { value: 480 },
    high: { value: 0 },
    gust: { value: 8 },
    heat: { value: 0 },
    primary: { value: a.primary },
    accent: { value: a.accent },
  }
  const group = new Group()
  a.scene.add(group)
  // March between the entry and exit faces of a 3-D box. Both ends and every side taper to zero.
  const beam = a.own(
    new ShaderMaterial({
      uniforms: u,
      side: BackSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `varying vec3 surface,eye;void main(){surface=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 surface,eye;uniform float air,strength;uniform vec3 primary;
 float mist(vec3 p){return .62+.18*sin(dot(p,vec3(3.2,1.8,1.6))+air)*sin(dot(p,vec3(1.1,2.4,-3.4))-air*.73)+.08*sin(p.y*6.+p.x*4.+air*.5);}
 void main(){vec3 ray=normalize(surface-eye),ext=vec3(.98,2.2,.98);
 vec3 inv=1./(sign(ray+.0000001)*max(abs(ray),vec3(.00001)));vec3 lo=(-ext-eye)*inv,hi=(ext-eye)*inv;
 vec3 near3=min(lo,hi),far3=max(lo,hi);float start=max(0.,max(near3.x,max(near3.y,near3.z))),end=min(far3.x,min(far3.y,far3.z));
 float stepSize=max(0.,end-start)/20.,optical=0.;
 for(int i=0;i<20;i++){vec3 p=eye+ray*(start+(float(i)+.5)*stepSize);float width=mix(.46,.16,smoothstep(-2.2,2.2,p.y));
 float radial=dot(p.xz,p.xz)/(width*width);float ends=smoothstep(0.,.80,2.2-abs(p.y));optical+=exp(-2.*radial)*ends*mist(p)*stepSize;}
 float glow=(1.-exp(-optical*.46))*strength;gl_FragColor=vec4(primary,clamp(glow,0.,.7));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  )
  const volume = new Mesh(a.own(new BoxGeometry(1.96, 4.4, 1.96)), beam)
  volume.renderOrder = 1
  group.add(volume)
  const geo = a.own(new BufferGeometry()),
    positions = new Float32Array(4000 * 3)
  let seed = 7381
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < 4000; i++) {
    positions[i * 3] = (random() - 0.5) * 1.55
    positions[i * 3 + 1] = (random() - 0.5) * 4.32
    positions[i * 3 + 2] = (random() - 0.5) * 1.55
  }
  geo.setAttribute('position', new BufferAttribute(positions, 3))
  const material = a.own(
    new ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `uniform float drift,depth,focus,height,high,gust,heat;varying float alpha,blur;varying vec3 axisPosition;
 // Curl of a smooth periodic vector potential. The derivatives give divergence-free local motion.
 vec3 curl(vec3 p){return vec3(-sin(p.y+p.z)-cos(p.x-p.y),-sin(p.z+p.x)-cos(p.y-p.z),-sin(p.x+p.y)-cos(p.z-p.x));}
 void main(){vec3 p=position;float id=float(gl_VertexID);p+=.068*curl(p*1.7+drift*.16);p.y+=.045*sin(drift*.21+id);
 float wind=exp(-pow((p.y+2.-gust*1.6)*2.,2.))*heat;p.x+=.045*wind;
 vec4 mv=modelViewMatrix*vec4(p,1.);float z=-mv.z;blur=clamp(abs(z-focus)*depth*.8,0.,1.);
 gl_PointSize=clamp(height/640.*(1.4+fract(id*.737)*1.4+blur*7.)*5./max(1.,z),1.,22.);
 alpha=(.42+fract(id*.161)*.55)/(1.+blur*3.);if(mod(id,23.)<1.)alpha*=1.+.13*high;
 axisPosition=p;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 primary,accent;varying float alpha,blur;varying vec3 axisPosition;
 void main(){vec3 p=axisPosition;float w=mix(.46,.16,smoothstep(-2.2,2.2,p.y));float lit=exp(-dot(p.xz,p.xz)/(w*w))*smoothstep(0.,.7,2.2-abs(p.y));
 vec2 d=gl_PointCoord*2.-1.;float radius=dot(d,d);if(radius>1.)discard;float disk=exp(-radius*(3.+blur*2.))*(1.-smoothstep(.6,1.,radius));
 gl_FragColor=vec4(mix(accent,primary,.78)*1.7,alpha*lit*disk);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  )
  const motes = new Points(geo, material)
  motes.frustumCulled = false
  motes.renderOrder = 2
  group.add(motes)
  return (dt, t, f) => {
    const p = a.params
    group.rotation.z = (-p.angle * Math.PI) / 180
    geo.setDrawRange(0, p.count)
    u.air.value += dt * 0.13 * (1 + 0.14 * f.mid)
    u.drift.value += dt * p.drift * (1 + 0.14 * f.bass)
    u.strength.value =
      p.light * (1 + 0.09 * f.energy + 0.02 * Math.sin(t * 0.15))
    u.high.value = f.high
    u.depth.value = p.depth
    u.height.value = a.renderer.domElement.height
    u.focus.value = a.camera.position.length()
    u.gust.value += dt
    if (f.beat) {
      u.gust.value = 0
      u.heat.value = f.beatStrength
    }
  }
}
