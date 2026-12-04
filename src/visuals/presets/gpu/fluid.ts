import { fluidFragment } from './fluid-shader'
import { Resources } from './resources'
import { quad, head } from './shaders'
/** Semi-Lagrangian advection and Jacobi pressure projection on a bounded grid.
 * Signed velocity / pressure are encoded around 0.5 to work on RGBA8 GPUs. */
export class Fluid {
  private program: WebGLProgram
  private ping = 0
  private pong = 2
  private tex: WebGLTexture[] = []
  private fb: WebGLFramebuffer[] = []
  private size = 128
  constructor(private r: Resources) {
    const g = r.gl
    this.program = r.program(quad, head + fluidFragment)
    for (let i = 0; i < 4; i++) {
      const tex = r.texture(),
        fb = r.target()
      this.tex.push(tex)
      this.fb.push(fb)
      g.bindTexture(g.TEXTURE_2D, tex)
      g.texImage2D(
        g.TEXTURE_2D,
        0,
        g.RGBA8,
        this.size,
        this.size,
        0,
        g.RGBA,
        g.UNSIGNED_BYTE,
        null,
      )
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR)
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR)
      for (const key of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
        g.texParameteri(g.TEXTURE_2D, key, g.CLAMP_TO_EDGE)
      g.bindFramebuffer(g.FRAMEBUFFER, fb)
      g.framebufferTexture2D(
        g.FRAMEBUFFER,
        g.COLOR_ATTACHMENT0,
        g.TEXTURE_2D,
        tex,
        0,
      )
      g.clearColor(0.5, 0.5, 0, 0)
      g.clear(g.COLOR_BUFFER_BIT)
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null)
  }
  render(
    w: number,
    h: number,
    t: number,
    dt: number,
    inject: number,
    passes: number,
    c0: number[],
    c2: number[],
  ) {
    const g = this.r.gl,
      p = this.program,
      loc = (s: string) => g.getUniformLocation(p, s)
    g.useProgram(p)
    g.viewport(0, 0, this.size, this.size)
    g.uniform2f(loc('dx'), 1 / this.size, 1 / this.size)
    g.uniform1i(loc('state'), 0)
    g.uniform1i(loc('pressure'), 1)
    g.uniform2f(
      loc('source'),
      0.5 + 0.27 * Math.sin(t * 0.83),
      0.5 + 0.23 * Math.cos(t * 1.13),
    )
    g.uniform1f(loc('time'), t)
    g.uniform1f(loc('dt'), dt)
    g.uniform1f(loc('inject'), inject)
    g.uniform3fv(loc('colorA'), c0)
    g.uniform3fv(loc('colorB'), c2)
    const draw = (pass: number, target: number) => {
      g.activeTexture(g.TEXTURE0)
      g.bindTexture(g.TEXTURE_2D, this.tex[this.ping])
      g.activeTexture(g.TEXTURE1)
      g.bindTexture(g.TEXTURE_2D, this.tex[this.pong])
      g.bindFramebuffer(g.FRAMEBUFFER, target < 0 ? null : this.fb[target])
      g.uniform1i(loc('pass'), pass)
      g.drawArrays(g.TRIANGLES, 0, 3)
    }
    draw(0, 1 - this.ping)
    this.ping = 1 - this.ping
    for (let i = 0; i < passes; i++) {
      draw(1, 5 - this.pong)
      this.pong = 5 - this.pong
    }
    draw(2, 1 - this.ping)
    this.ping = 1 - this.ping
    g.viewport(0, 0, w, h)
    draw(3, -1)
    g.activeTexture(g.TEXTURE0)
  }
}
