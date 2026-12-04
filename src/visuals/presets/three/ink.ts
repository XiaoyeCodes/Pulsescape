import {
  WebGLRenderTarget,
  LinearFilter,
  RawShaderMaterial,
  GLSL3,
  PlaneGeometry,
  Mesh,
  Scene,
  Vector2,
} from 'three'
import { fluidFragment } from '../gpu/fluid-shader'
import { type ThreeStage, type Animate } from './stage'
export function inkFlow(s: ThreeStage): Animate {
  const size = 128,
    g = s.renderer
  const targets = Array.from({ length: 4 }, () =>
    s.own(
      new WebGLRenderTarget(size, size, {
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        depthBuffer: false,
        stencilBuffer: false,
      }),
    ),
  )
  const gl = g.getContext() as WebGL2RenderingContext
  const neutral = new Float32Array([0.5, 0.5, 0, 0])
  for (const target of targets) {
    g.setRenderTarget(target)
    gl.clearBufferfv(gl.COLOR, 0, neutral)
  }
  g.setRenderTarget(null)
  const u = {
    state: { value: targets[0].texture },
    pressure: { value: targets[2].texture },
    source: { value: new Vector2() },
    dx: { value: new Vector2(1 / size, 1 / size) },
    pass: { value: 0 },
    dt: { value: 0 },
    inject: { value: 0 },
    time: s.uniforms.t,
    colorA: s.uniforms.c0,
    colorB: s.uniforms.c2,
  }
  const material = s.own(
    new RawShaderMaterial({
      glslVersion: GLSL3,
      defines: { TWO_DYES: 1 },
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      vertexShader: `precision highp float;in vec3 position;out vec2 uv;void main(){uv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: 'precision highp float;\n' + fluidFragment,
    }),
  )
  const geo = s.own(new PlaneGeometry(2, 2)),
    simulation = new Scene()
  const plane = new Mesh(geo, material)
  plane.frustumCulled = false
  simulation.add(plane)
  const ink = new Mesh(geo, material)
  ink.frustumCulled = false
  s.scene.add(ink)
  let velocity = 0,
    pressure = 2
  function bind(pass: number) {
    u.pass.value = pass
    u.state.value = targets[velocity].texture
    u.pressure.value = targets[pressure].texture
    material.uniformsNeedUpdate = true
  }
  function step(pass: number, target: number) {
    bind(pass)
    g.setRenderTarget(targets[target])
    g.render(simulation, s.camera)
  }
  return (f, dt) => {
    const t = s.uniforms.t.value,
      v = s.ctx.values()
    u.source.value.set(
      0.5 + 0.27 * Math.sin(t * 0.83),
      0.5 + 0.23 * Math.cos(t * 1.13),
    )
    u.dt.value = dt * v.speed * (s.ctx.reduced() ? 0.32 : 1)
    u.inject.value =
      (0.07 + f.rms * 0.5 + (f.beat ? 0.5 * f.bpmConfidence : 0)) * v.intensity
    step(0, 1 - velocity)
    velocity = 1 - velocity
    for (let i = 0; i < v.pressure; i++) {
      step(1, 5 - pressure)
      pressure = 5 - pressure
    }
    step(2, 1 - velocity)
    velocity = 1 - velocity
    g.setRenderTarget(null)
    bind(3)
  }
}
