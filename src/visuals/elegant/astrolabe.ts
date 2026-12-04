import {
  AdditiveBlending,
  CanvasTexture,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  Quaternion,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from 'three'
import type { Atelier, Advance } from './types'
import { radialTexture } from './lighting'
export function astrolabe(a: Atelier): Advance {
  const limitHighlight = (fragment: string) =>
    fragment.replace(
      '#include <opaque_fragment>',
      'outgoingLight*=min(1.,.83/max(.001,dot(outgoingLight,vec3(.2126,.7152,.0722))));\n#include <opaque_fragment>',
    )
  const thickness = { value: 0 },
    metal = a.own(
      new MeshPhysicalMaterial({
        metalness: 1,
        roughness: 0.25,
        anisotropy: 0.8,
        clearcoat: 0.3,
      }),
    )
  metal.onBeforeCompile = (shader) => {
    shader.uniforms.tubeDelta = thickness
    shader.fragmentShader = limitHighlight(shader.fragmentShader)
    shader.vertexShader =
      'uniform float tubeDelta;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed=position+normal*tubeDelta;',
      )
  }
  const axes: Vector3[] = [],
    paths: Group[] = [],
    angles: number[] = [],
    base: Quaternion[] = []
  for (let i = 0; i < 5; i++) {
    const g = new Group()
    g.rotation.set(0.43 + i * 0.57, -0.42 + i * 0.65, i * 0.24)
    base.push(g.quaternion.clone())
    axes.push(
      new Vector3(Math.cos(i * 1.91), 0.65, Math.sin(i * 2.27)).normalize(),
    )
    angles.push(0)
    const ring = new Mesh(
      a.own(new TorusGeometry(0.78 + i * 0.118, 0.012, 16, 224)),
      metal,
    )
    g.add(ring)
    a.scene.add(g)
    paths.push(g)
  }
  const coreMat = a.own(
      new MeshPhysicalMaterial({ roughness: 0.24, emissiveIntensity: 1.4 }),
    ),
    core = new Mesh(a.own(new SphereGeometry(0.115, 48, 32)), coreMat)
  a.scene.add(core)
  const dotGeo = a.own(new SphereGeometry(0.024, 14, 10)),
    sprite = a.own(new CanvasTexture(radialTexture()))
  const tracks = Array.from({ length: 5 }, (_, i) => {
    const group = new Group(),
      material = a.own(
        new MeshPhysicalMaterial({ roughness: 0.27, emissiveIntensity: 0.15 }),
      ),
      point = new Mesh(dotGeo, material)
    group.add(point)
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = limitHighlight(shader.fragmentShader)
    }
    const tail = Array.from({ length: 4 }, (_, j) => {
      const light = new Sprite(
        a.own(
          new SpriteMaterial({
            map: sprite,
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            opacity: 0.16 / (j + 1),
          }),
        ),
      )
      light.scale.setScalar(0.052 - j * 0.006)
      group.add(light)
      return light
    })
    a.scene.add(group)
    return { group, material, point, tail, ring: i, phase: i * 1.78, flight: 1 }
  })
  const turn = new Quaternion(),
    tilt = new Quaternion(),
    y = new Vector3(0, 1, 0)
  let birth = 0
  return (dt, t, f) => {
    const p = a.params,
      n = p.count
    thickness.value = p.tube - 0.012
    metal.color.copy(a.primary).lerp(a.accent, 0.38)
    metal.roughness = 0.38 - 0.17 * p.polish
    metal.metalness = a.stage >= 3 ? 1 : 0.05
    coreMat.color.copy(a.accent)
    coreMat.emissive.copy(a.primary)
    const luminance =
      0.2126 * a.primary.r + 0.7152 * a.primary.g + 0.0722 * a.primary.b
    coreMat.emissiveIntensity =
      (1.24 / Math.max(0.12, luminance)) *
      (1 + 0.1 * f.energy + 0.035 * Math.sin(t * 0.15))
    for (let i = 0; i < 5; i++) {
      paths[i].visible = i < n
      angles[i] +=
        ((dt * 6.283) / (36 + i * 11)) * p.speed * (1 + 0.14 * f.bass)
      turn.setFromAxisAngle(axes[i], angles[i]).multiply(base[i])
      tilt.setFromAxisAngle(
        y,
        0.13 * Math.sin(t * 0.12 + i) * (0.4 + f.mid * 0.6),
      )
      turn.multiply(tilt)
      paths[i].quaternion.slerp(turn, 1 - Math.exp(-dt * 3))
    }
    if (f.beat && p.points) {
      const dot = tracks[birth % p.points]
      birth++
      dot.ring = Math.floor(Math.random() * n)
      dot.flight = 0
    }
    for (let i = 0; i < 5; i++) {
      const dot = tracks[i]
      dot.group.visible = i < p.points
      if (!dot.group.visible) continue
      const ring = dot.ring % n,
        r = 0.78 + ring * 0.118
      dot.group.quaternion.copy(paths[ring].quaternion)
      dot.phase += dt * (0.14 + i * 0.011)
      dot.flight = Math.min(1, dot.flight + dt / 1.4)
      const k = dot.flight * dot.flight * (3 - 2 * dot.flight)
      dot.point.position.set(
        r * k * Math.cos(dot.phase),
        r * k * Math.sin(dot.phase),
        0,
      )
      dot.material.color.copy(a.accent)
      dot.material.emissive.copy(a.primary)
      dot.material.emissiveIntensity = 0.18 * (1 + 0.14 * f.high)
      for (let j = 0; j < dot.tail.length; j++) {
        const tail = dot.tail[j],
          phase = dot.phase - (j + 1) * 0.028 * (1 + 0.14 * f.high)
        tail.position.set(r * k * Math.cos(phase), r * k * Math.sin(phase), 0)
        tail.material.color.copy(a.primary)
      }
    }
  }
}
