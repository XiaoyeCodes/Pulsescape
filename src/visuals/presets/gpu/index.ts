import { descriptor } from '../../core/catalog'
import type { RenderContext, VisualPreset } from '../../core/types'
import { silence } from '../../../audio/analysis/features'
import { Resources, rgb } from './resources'
import { Fluid } from './fluid'
import {
  quad,
  surface,
  terrainFragment,
  fragment,
  fragments,
  points,
  pointsFragment,
} from './shaders'
type Uniforms = Record<string, WebGLUniformLocation | null>
export function gpuPreset(id: string): VisualPreset {
  let ctx: RenderContext,
    gl: WebGL2RenderingContext,
    r: Resources,
    program: WebGLProgram,
    back: WebGLProgram,
    uniforms: Uniforms,
    backUniforms: Uniforms,
    vao: WebGLVertexArrayObject,
    texture: WebGLTexture,
    fluid: Fluid | undefined
  let f = silence(),
    w = 2,
    h = 2,
    t = 1,
    dt = 0.016,
    pulse = 0,
    bar = 0,
    lastPhase = 0,
    count = 0,
    lastHistory = 0
  const hist = new Uint8Array(64 * 64)
  const locations = (p: WebGLProgram) =>
    Object.fromEntries(
      't res c0 c1 c2 amount energy bass phase pulse detail bar history'
        .split(' ')
        .map((k) => [k, gl.getUniformLocation(p, k)]),
    )
  function upload(p: WebGLProgram, u: Uniforms) {
    const c = ctx.colors(),
      v = ctx.values()
    gl.useProgram(p)
    gl.uniform2f(u.res, w, h)
    gl.uniform1f(u.t, t)
    gl.uniform1f(u.energy, f.rms * v.intensity)
    gl.uniform1f(u.bass, f.bands.bass)
    gl.uniform1f(u.pulse, pulse)
    gl.uniform1f(u.amount, v.intensity)
    gl.uniform1f(u.bar, (bar % 4) / 4)
    gl.uniform1f(u.phase, f.beatPhase)
    gl.uniform1f(u.detail, v.lines ?? v.sides ?? v.folds ?? 1)
    gl.uniform3fv(u.c0, rgb(c[0]))
    gl.uniform3fv(u.c1, rgb(c[1]))
    gl.uniform3fv(u.c2, rgb(c[2]))
  }
  return {
    ...descriptor(id),
    init(c) {
      ctx = c
      gl = c.canvas.getContext('webgl2', {
        alpha: false,
        antialias: true,
        preserveDrawingBuffer: false,
      })!
      if (!gl) throw Error('WebGL 2 unavailable')
      r = new Resources(gl)
      vao = r.vao()
      gl.bindVertexArray(vao)
      back = r.program(quad, fragment(fragments.background))
      backUniforms = locations(back)
      if (id === 'terrain') {
        program = r.program(surface, terrainFragment)
        const nx = 200,
          nz = 100,
          mesh = new Float32Array((nx + 1) * (nz + 1) * 2),
          indices = new Uint16Array(nx * nz * 6)
        for (let j = 0; j <= nz; j++)
          for (let i = 0; i <= nx; i++) {
            const k = (j * (nx + 1) + i) * 2
            mesh[k] = i / nx
            mesh[k + 1] = j / nz
          }
        for (let j = 0; j < nz; j++)
          for (let i = 0; i < nx; i++) {
            const k = j * (nx + 1) + i
            indices.set(
              [k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1],
              (j * nx + i) * 6,
            )
          }
        gl.bindBuffer(gl.ARRAY_BUFFER, r.buffer())
        gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW)
        gl.enableVertexAttribArray(0)
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, r.buffer())
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
        count = indices.length
        texture = r.texture()
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.R8,
          64,
          64,
          0,
          gl.RED,
          gl.UNSIGNED_BYTE,
          hist,
        )
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      } else if (id === 'particles') program = r.program(points, pointsFragment)
      else if (id === 'fluid') {
        fluid = new Fluid(r)
        program = back
      } else
        program = r.program(
          quad,
          fragment(id === 'tunnel' ? fragments.tunnel : fragments.fractal),
        )
      uniforms = locations(program)
    },
    resize(width, height) {
      w = width
      h = height
      ctx.canvas.width = w
      ctx.canvas.height = h
    },
    update(features, delta) {
      f = features
      dt = delta
      const v = ctx.values(),
        s = ctx.reduced() ? 0.35 : 1
      t +=
        dt *
        v.speed *
        s *
        (id === 'tunnel' && f.bpm ? 1 + (f.bpm / 90 - 1) * f.bpmConfidence : 1)
      pulse = f.kick && !ctx.reduced() ? 1 : Math.max(0, pulse - dt * 2.5)
      if (f.barPhase < lastPhase) bar++
      lastPhase = f.barPhase
    },
    render() {
      gl.bindVertexArray(vao)
      gl.viewport(0, 0, w, h)
      gl.disable(gl.DEPTH_TEST)
      gl.disable(gl.CULL_FACE)
      gl.disable(gl.BLEND)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      if (fluid) {
        const c = ctx.colors()
        fluid.render(
          w,
          h,
          t,
          dt,
          0.085 + (f.beat ? 0.3 : 0) + f.rms * 0.4,
          ctx.values().pressure,
          rgb(c[0]),
          rgb(c[2]),
        )
        return
      }
      upload(back, backUniforms)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      upload(program, uniforms)
      if (id === 'terrain') {
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        if (t - lastHistory > 0.035) {
          lastHistory = t
          hist.copyWithin(64, 0, hist.length - 64)
          for (let k = 0; k < 64; k++) hist[k] = f.spectrum[k] * 255
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            0,
            0,
            64,
            64,
            gl.RED,
            gl.UNSIGNED_BYTE,
            hist,
          )
        }
        gl.uniform1i(uniforms.history, 0)
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
      } else if (id === 'particles') {
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
        gl.drawArrays(gl.POINTS, 0, ctx.values().particles)
        gl.disable(gl.BLEND)
      } else gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      r?.dispose()
      if (gl) {
        gl.bindVertexArray(null)
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.useProgram(null)
      }
    },
  }
}
