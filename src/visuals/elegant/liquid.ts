import {
  Color,
  CanvasTexture,
  DoubleSide,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
} from 'three'
import { simplex } from './shaders'
import { radialTexture } from './lighting'
import type { Atelier, Advance } from './types'
export function liquid(a: Atelier): Advance {
  const u = {
    clock: { value: 0 },
    amp: { value: 0.04 },
    ripple: { value: 8 },
    strength: { value: 0 },
  }
  const mat = a.own(
    new MeshPhysicalMaterial({
      roughness: 0.08,
      transmission: 0.95,
      thickness: 1.2,
      ior: 1.45,
      clearcoat: 1,
      attenuationDistance: 1.6,
      iridescence: 0.15,
    }),
  )
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\n' +
          simplex +
          `
 uniform float clock,amp,ripple,strength;
 vec3 dropPoint(vec3 p){vec3 n=normalize(p);float d=simplex3(n*1.55+vec3(clock*.2,clock*.09,0.))*amp;
 float latitude=acos(clamp(n.y,-1.,1.))/3.14159;float front=(latitude-ripple/1.2)*17.;
 d+=strength*.012*exp(-front*front)*exp(-ripple*2.);
 return n*(1.+d);}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 n=normalize(position), tangent=normalize(cross(abs(n.y)>.95?vec3(1,0,0):vec3(0,1,0),n)),bitangent=cross(n,tangent);
 vec3 objectNormal=normalize(cross(dropPoint(n+tangent*.003)-dropPoint(n-tangent*.003),dropPoint(n+bitangent*.003)-dropPoint(n-bitangent*.003)));`,
      )
      .replace(
        '#include <begin_vertex>',
        'vec3 transformed=dropPoint(position);',
      )
  }
  const orb = new Mesh(a.own(new IcosahedronGeometry(1, 64)), mat)
  orb.scale.setScalar(0.82)
  a.scene.add(orb)
  const shadow = new Mesh(
    a.own(new PlaneGeometry(3.1, 3.1)),
    a.own(
      new MeshBasicMaterial({
        color: 0x050505,
        map: a.own(new CanvasTexture(radialTexture())),
        transparent: true,
        opacity: 0.15,
        depthWrite: false,
        side: DoubleSide,
      }),
    ),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -1.08
  a.scene.add(shadow)
  // A soft, opaque-pass light card is visible in the transmission buffer. Its rim fades into the dome.
  const geo = a.own(new SphereGeometry(1, 28, 20))
  let trackedTarget = false
  const cards = Array.from({ length: 4 }, (_, i) => {
    const glow = a.own(
      new ShaderMaterial({
        uniforms: {
          tint: { value: i % 2 ? a.accent : a.primary },
          refraction: { value: 0 },
        },
        vertexShader: `varying vec3 n,v;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);v=-mv.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `uniform vec3 tint;uniform float refraction;varying vec3 n,v;void main(){if(refraction<.5)discard;float core=pow(max(0.,dot(normalize(v),normalize(n))),4.);gl_FragColor=vec4(mix(vec3(.008,.009,.012),tint*2.4,core),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
      }),
    )
    const card = new Mesh(geo, glow)
    card.frustumCulled = false
    card.onBeforeRender = (renderer) => {
      const target = renderer.getRenderTarget()
      const refraction = !!target?.texture.generateMipmaps
      glow.uniforms.refraction.value = Number(refraction)
      glow.uniformsNeedUpdate = true
      if (refraction && !trackedTarget) {
        a.own(target!)
        trackedTarget = true
      }
    }
    card.scale.setScalar(0.62 + i * 0.08)
    a.scene.add(card)
    return card
  })
  return (dt, t, f) => {
    const p = a.params
    u.clock.value += dt * p.flow * (1 + 0.12 * f.mid)
    u.amp.value = (0.04 + 0.08 * f.bass) * p.amplitude
    u.ripple.value += dt
    if (f.beat) {
      u.ripple.value = 0
      u.strength.value = f.beatStrength
    }
    mat.attenuationColor.copy(a.primary)
    mat.color.copy(a.primary).lerp(white, 0.24)
    const physical = a.stage >= 3
    mat.transmission = physical ? p.transmission : 0
    mat.ior = p.ior
    mat.iridescence = physical ? p.dispersion : 0
    mat.roughness = physical ? 0.08 - 0.01 * f.high : 0.72
    mat.clearcoat = physical ? 1 : 0
    orb.position.y = 0.024 * Math.sin(t * 0.14)
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI * 0.5 + 0.45 + 0.09 * Math.sin(t * 0.11 + i)
      cards[i].position.set(
        5.3 * Math.cos(angle),
        1.9 + 0.6 * Math.sin(angle * 2 + t * 0.1),
        5.3 * Math.sin(angle),
      )
    }
  }
}
const white = new Color(0xffffff)
