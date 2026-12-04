import {
  BufferGeometry,
  BufferAttribute,
  Points,
  ShaderMaterial,
  AdditiveBlending,
  Mesh,
  IcosahedronGeometry,
  CanvasTexture,
  PlaneGeometry,
  MeshBasicMaterial,
  SRGBColorSpace,
  DoubleSide,
} from 'three'
import { type ThreeStage, type Animate } from './stage'
export function particles(s: ThreeStage): Animate {
  const geometry = s.own(new BufferGeometry())
  // gl_VertexID seeds each star. Only a static position attribute is required for the draw count.
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(100000 * 3), 3),
  )
  const material = s.own(
    new ShaderMaterial({
      uniforms: s.uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `uniform float t,kick,energy,amount;uniform vec2 res;varying float glow,hue;
    float hash(float n){return fract(sin(n)*43758.5453);}
    void main(){float id=float(gl_VertexID)+1.,seed=hash(id*3.693),r=pow(hash(id*7.13),.68);
      float a=hash(id*1.773)*6.283+2.8*(1.-r)+t*.15, z=(hash(id*5.03)-.5)*r*1.5;
      vec3 p=vec3(cos(a)*r*3.,sin(a)*r*1.7,z+.34*sin(a*3.+t*.22));
      p*=1.+kick*.85*amount; p.y+=.27*sin(p.x*1.65+t*.46);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp((.7+seed*seed*2.+energy*amount)*res.y/650.*7./(-mv.z),1.,8.);
      hue=r;glow=.11+seed*seed*.65;}`,
      fragmentShader: `uniform vec3 c0,c1,c2;varying float hue,glow;void main(){vec2 d=gl_PointCoord*2.-1.;float spark=exp(-dot(d,d)*3.5);gl_FragColor=vec4(mix(c0,mix(c1,c2,hue),hue),glow*spark);
    #include <colorspace_fragment>
    }`,
    }),
  )
  const cloud = new Points(geometry, material)
  cloud.frustumCulled = false
  s.scene.add(cloud)
  return () => {
    geometry.setDrawRange(0, s.ctx.values().particles)
    cloud.rotation.x = 0.2 * Math.cos(s.uniforms.t.value * 0.25)
  }
}
const noise = `
float hash3(vec3 p){p=fract(p*.3183099+vec3(.11,.47,.73));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`
export function pulseSphere(s: ThreeStage): Animate {
  const geo = s.own(new IcosahedronGeometry(1.4, 24))
  const material = s.own(
    new ShaderMaterial({
      uniforms: s.uniforms,
      vertexShader: `uniform float t,amount,detail,bass,mid,treble;varying vec3 point;varying float height;
 ${noise}
 void main(){vec3 n=normalize(position);
 float broad=noise3(n*2.2+vec3(t*.28,0.,0.))-.5;
 float fine=noise3(n*6.+vec3(0.,-t*.36,0.))-.5;
 float h=broad*(.25+bass*.57)+fine*(.08+mid*.26)+(noise3(n*15.+t*.25)-.5)*treble*.13;
 height=h;point=position*(1.+h*amount*(.4+.10*detail));gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);}`,
      fragmentShader: `uniform vec3 c0,c1,c2;varying vec3 point;varying float height;
 void main(){vec3 n=normalize(cross(dFdx(point),dFdy(point)));float diffuse=max(0.,dot(n,normalize(vec3(-.5,.7,.9))));
 float band=height*15.+point.y*2.;float d=abs(fract(band+.5)-.5)/clamp(fwidth(band),.002,.15);
 float contour=1.-smoothstep(.20,1.20,d);
 vec3 c=mix(c0,c1,clamp(.48+height*2.,0.,1.));
 gl_FragColor=vec4(c*(.025+.44*diffuse*diffuse)+mix(c,c2,.65)*contour*(.15+.42*diffuse),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  const orb = new Mesh(geo, material)
  s.scene.add(orb)
  return () => {
    s.uniforms.detail.value = s.ctx.values().detail
    orb.rotation.set(0.22, s.uniforms.t.value * 0.2, 0.15)
  }
}
export function kineticType(s: ThreeStage): Animate {
  const sheet = document.createElement('canvas')
  sheet.width = 1536
  sheet.height = 512
  const pen = sheet.getContext('2d')!,
    texture = s.own(new CanvasTexture(sheet))
  texture.colorSpace = SRGBColorSpace
  texture.generateMipmaps = false
  const mat = s.own(
    new MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  )
  const text = new Mesh(s.own(new PlaneGeometry(5.8, 5.8 / 3)), mat)
  s.scene.add(text)
  let previous = ''
  return (f) => {
    const words = s.ctx.text(),
      colors = s.ctx.colors(),
      key = JSON.stringify([...words, ...colors])
    if (key !== previous) {
      previous = key
      pen.clearRect(0, 0, sheet.width, sheet.height)
      pen.textAlign = 'center'
      const fill = pen.createLinearGradient(120, 0, 1400, 320)
      fill.addColorStop(0, colors[0])
      fill.addColorStop(0.5, colors[2])
      fill.addColorStop(1, colors[1])
      pen.fillStyle = fill
      pen.font = '800 190px Bahnschrift, sans-serif'
      pen.fillText(words[0], 768, 303, 1440)
      pen.font = '500 52px system-ui, sans-serif'
      pen.fillStyle = colors[2]
      pen.fillText(words[1], 768, 405, 1330)
      texture.needsUpdate = true
    }
    const u = s.uniforms,
      t = u.t.value
    text.scale.setScalar(
      1 + (0.12 * u.beat.value + f.rms * 0.09) * u.amount.value,
    )
    text.rotation.set(
      0.055 * Math.sin(t * 0.5),
      0.21 * Math.sin(t * 0.6),
      0.025 * Math.cos(t),
    )
    text.position.y = 0.1 * Math.sin(t * 0.8)
  }
}
