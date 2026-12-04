import {
  AdditiveBlending,
  CanvasTexture,
  CircleGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  Vector4,
} from 'three'
import { radialTexture } from './lighting'
import type { Atelier, Advance } from './types'
export function water(a: Atelier): Advance {
  const moonPosition = new Vector3(-4.5, 2.6, -32)
  const disc = new Mesh(
    a.own(new SphereGeometry(1.12, 40, 28)),
    a.own(new MeshBasicMaterial()),
  )
  disc.position.copy(moonPosition)
  a.scene.add(disc)
  const halo = new Sprite(
    a.own(
      new SpriteMaterial({
        map: a.own(new CanvasTexture(radialTexture())),
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        opacity: 0.14,
      }),
    ),
  )
  halo.scale.set(9, 9, 1)
  halo.position.copy(moonPosition)
  a.scene.add(halo)
  const rings = Array.from({ length: 8 }, () => new Vector4(0, 0, -100, 0))
  // Two old, shallow ripples give the oblique idle view scale before the first musical beat.
  rings[6].set(-0.35, 0.15, -2.2, 0.62)
  rings[7].set(0.4, -0.2, -3.8, 0.52)
  const u = {
    rings: { value: rings },
    clock: { value: 0 },
    flow: { value: 0 },
    amp: { value: 0 },
    spread: { value: 1 },
    calm: { value: 0.7 },
    physical: { value: a.stage >= 3 ? 1 : 0 },
    reflectivity: { value: 1 },
    fogDensity: { value: 0.03 },
    spark: { value: 0 },
    sun: { value: moonPosition },
    primary: { value: a.primary },
    accent: { value: a.accent },
  }
  const surface = new Mesh(
    a.own(new CircleGeometry(60, 192)),
    a.own(
      new ShaderMaterial({
        side: DoubleSide,
        uniforms: u,
        vertexShader: `varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
        fragmentShader: `varying vec3 world;uniform vec4 rings[8];uniform vec3 sun,primary,accent;uniform float physical,clock,flow,amp,spread,calm,reflectivity,fogDensity,spark;
 void main(){vec2 p=world.xz;vec2 slope=(1.-.84*calm)*.042*vec2(cos(p.x*2.5+p.y*1.4+flow)+.45*cos(p.y*5.-flow),sin(p.y*2.9+p.x*.8-flow));
 float crest=0.;for(int i=0;i<8;i++){vec2 delta=p-rings[i].xy;float r=length(delta),age=clock-rings[i].z;
 float wave=r-age*spread*1.12,phase=wave*10.;float env=rings[i].w*exp(-r*.20-age*.30-wave*wave*1.6);
 float h=sin(phase)*env;crest+=h;slope+=amp*(10.*cos(phase)-3.2*wave*sin(phase))*env*delta/max(.001,r);}
 vec3 n=normalize(vec3(-slope.x,1.,-slope.y)),v=normalize(cameraPosition-world),ref=reflect(-v,n),lightDir=normalize(sun-world);
 float fresnel=.05+.95*pow(1.-clamp(dot(v,n),0.,1.),3.);
 float angular=max(0.,dot(ref,lightDir));float streak=pow(angular,220.)*.33+pow(angular,1700.)*1.15;
 float skyArc=exp(-pow((ref.y-.095)*11.,2.))*(.35+.65*pow(.5+.5*cos(atan(ref.z,ref.x)*2.),2.));
 vec3 col=mix(vec3(.005,.008,.012),accent*(.10+skyArc*.34),fresnel)+primary*(streak*(.13+.87*fresnel)*reflectivity*(1.+spark*.06));
 // Broad studio skylight still grazes the wave crests when the moon is behind the viewer.
 col+=accent*(.025+.16*max(0.,n.x*.8-n.z*.45))+mix(accent,primary,.27)*(.39*max(0.,crest)+.09*smoothstep(.035,.20,length(slope)));
 col=mix(vec3(.045,.046,.05)+.16*max(0.,n.x+n.z),col,physical);float haze=1.-exp(-pow(length(world-cameraPosition)*fogDensity,2.));
 col=mix(col,vec3(.013,.015,.019),haze);gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
      }),
    ),
  )
  surface.rotation.x = -Math.PI / 2
  a.scene.add(surface)
  let cursor = 0,
    nextIdle = 0.3
  return (dt, t, f) => {
    const p = a.params
    u.clock.value = t
    u.flow.value += dt * 0.19 * (1 + 0.14 * f.mid)
    u.amp.value = 0.036 * p.amplitude * (1 + 0.14 * f.bass)
    u.spread.value = p.spread
    u.calm.value = p.calm
    u.reflectivity.value = p.reflection
    u.fogDensity.value = p.fog
    u.spark.value = f.high
    if (f.beat || t >= nextIdle) {
      const angle = cursor * 2.39996 + t * 0.14
      rings[cursor].set(
        0.5 * Math.sin(angle),
        0.46 * Math.cos(angle),
        t,
        f.beat ? 0.4 + 0.6 * f.beatStrength : 0.44,
      )
      cursor = (cursor + 1) % 8
      nextIdle = t + 4.2
    }
    disc.material.color
      .copy(a.primary)
      .multiplyScalar(2.8 * (1 + 0.08 * f.energy + 0.025 * Math.sin(t * 0.14)))
    halo.material.color.copy(a.primary)
  }
}
