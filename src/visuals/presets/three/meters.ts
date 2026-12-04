import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  TorusGeometry,
  MeshBasicMaterial,
  BufferGeometry,
  BufferAttribute,
  Line,
  LineBasicMaterial,
  DynamicDrawUsage,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { type ThreeStage, type Animate } from './stage'
function lights(s: ThreeStage) {
  s.scene.add(new AmbientLight(0xffffff, 1.1))
  const light = new DirectionalLight(0xffffff, 3.1)
  light.position.set(-3, 5, 6)
  s.scene.add(light)
}
export function spectrumBars(s: ThreeStage): Animate {
  lights(s)
  const n = 64,
    group = new Group(),
    pose = new Object3D(),
    col = new Color(),
    peaks = new Float32Array(n)
  const mat = s.own(
    new MeshStandardMaterial({ roughness: 0.32, metalness: 0.24 }),
  )
  const bars = s.own(
    new InstancedMesh(
      s.own(new RoundedBoxGeometry(0.09, 1, 0.23, 2, 0.026)),
      mat,
      n,
    ),
  )
  const caps = s.own(
    new InstancedMesh(
      s.own(new BoxGeometry(0.092, 0.026, 0.24)),
      s.own(new MeshBasicMaterial()),
      n,
    ),
  )
  group.add(bars, caps)
  group.rotation.set(0.12, -0.13, 0)
  s.scene.add(group)
  return (f, dt) => {
    const v = s.ctx.values(),
      u = s.uniforms,
      mirror = v.mirror > 0.5
    for (let i = 0; i < n; i++) {
      const k = mirror ? Math.round(Math.abs((2 * i) / (n - 1) - 1) * 63) : i
      const idle =
        0.11 +
        0.48 * Math.abs(Math.sin(k * 0.1 + u.t.value) * Math.cos(k * 0.24))
      const height =
        0.05 + (f.rms < 0.001 ? idle : f.spectrum[k]) * 2.3 * v.intensity
      const base = mirror ? -height * 0.36 : -0.85
      pose.position.set((i - (n - 1) / 2) * 0.105, base + height * 0.5, 0)
      pose.scale.set(1, height, 1)
      pose.updateMatrix()
      bars.setMatrixAt(i, pose.matrix)
      peaks[i] = Math.max(base + height + 0.055, peaks[i] - dt * 0.72 * v.speed)
      pose.position.y = peaks[i]
      pose.scale.y = 1
      pose.updateMatrix()
      caps.setMatrixAt(i, pose.matrix)
      col.copy(u.c0.value).lerp(u.c2.value, i / n)
      bars.setColorAt(i, col)
      caps.setColorAt(i, u.c2.value)
    }
    for (const m of [bars, caps]) {
      m.instanceMatrix.needsUpdate = true
      m.instanceColor!.needsUpdate = true
    }
  }
}
export function orbitalRing(s: ThreeStage): Animate {
  lights(s)
  const group = new Group(),
    pose = new Object3D(),
    col = new Color(),
    coreMat = s.own(new MeshBasicMaterial())
  group.add(new Mesh(s.own(new TorusGeometry(1.13, 0.015, 8, 192)), coreMat))
  const rays = s.own(
    new InstancedMesh(
      s.own(new BoxGeometry(0.019, 1, 0.055)),
      s.own(new MeshStandardMaterial({ metalness: 0.35, roughness: 0.28 })),
      240,
    ),
  )
  rays.frustumCulled = false
  group.add(rays)
  s.scene.add(group)
  return (f) => {
    const v = s.ctx.values(),
      u = s.uniforms,
      n = Math.round(v.rays)
    rays.count = n
    group.rotation.set(
      0.24,
      0.24 * Math.sin(u.t.value * 0.34),
      u.t.value * 0.12,
    )
    group.scale.setScalar(1 + 0.11 * u.beat.value * v.intensity + 0.07 * f.rms)
    coreMat.color.copy(u.c1.value)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        k = Math.round(63 * Math.abs(Math.sin(a * 0.5)))
      const level =
        f.rms > 0.001
          ? f.spectrum[k]
          : 0.18 +
            0.13 * Math.sin(a * 7 + u.t.value) +
            0.14 * Math.cos(a * 3 - u.t.value * 0.5)
      const h = 0.06 + Math.max(0.01, level) * 1.5 * v.intensity,
        r = 1.17 + h / 2
      pose.position.set(
        Math.cos(a) * r,
        Math.sin(a) * r,
        0.07 * Math.sin(a * 5 + u.t.value),
      )
      pose.rotation.z = a - Math.PI / 2
      pose.scale.set(1, h, 1)
      pose.updateMatrix()
      rays.setMatrixAt(i, pose.matrix)
      col.copy(u.c0.value).lerp(u.c2.value, 0.5 + 0.5 * Math.sin(a))
      rays.setColorAt(i, col)
    }
    rays.instanceMatrix.needsUpdate = true
    rays.instanceColor!.needsUpdate = true
  }
}
export function phaseScope(s: ThreeStage): Animate {
  const count = 512,
    history = Array.from({ length: 10 }, (_, i) => {
      const positions = new Float32Array(count * 3),
        attribute = new BufferAttribute(positions, 3).setUsage(DynamicDrawUsage)
      const geometry = s.own(new BufferGeometry())
      geometry.setAttribute('position', attribute)
      const material = s.own(
        new LineBasicMaterial({
          transparent: true,
          opacity: Math.exp(-i * 0.36),
          depthWrite: false,
        }),
      )
      const line = new Line(geometry, material)
      line.frustumCulled = false
      line.renderOrder = 10 - i
      s.scene.add(line)
      return { positions, attribute, material, line }
    })
  let elapsed = 0
  return (f, dt) => {
    const v = s.ctx.values(),
      u = s.uniforms,
      t = u.t.value
    elapsed += dt
    if (elapsed >= 1 / 40) {
      elapsed %= 1 / 40
      for (let i = history.length - 1; i > 0; i--) {
        history[i].positions.set(history[i - 1].positions)
        history[i].attribute.needsUpdate = true
      }
    }
    const head = history[0]
    for (let i = 0; i < count; i++) {
      const a = (i / (count - 1)) * Math.PI * 2,
        k = Math.floor((i / (count - 1)) * (f.waveform.length - 1)),
        sample = f.waveform[k] * v.intensity
      head.positions[i * 3] =
        2.38 * Math.sin(a * v.lobes + t * 0.63 + sample * 0.55)
      head.positions[i * 3 + 1] =
        1.25 * Math.sin(a * 2 + Math.sin(t * 0.52) + sample * 0.85)
      head.positions[i * 3 + 2] = 0.47 * Math.cos(a * 3 + t * 0.37)
    }
    head.attribute.needsUpdate = true
    history.forEach((layer, i) => {
      layer.material.color
        .copy(u.c2.value)
        .lerp(u.c0.value, i / (history.length - 1))
      layer.line.position.z = -i * 0.038
      layer.line.rotation.y = 0.2 * Math.sin(t * 0.2)
    })
  }
}
