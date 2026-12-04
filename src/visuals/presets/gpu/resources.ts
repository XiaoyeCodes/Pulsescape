/** All raw GL allocations belong to one preset and are released at a switch. */
export class Resources {
  private releases: (() => void)[] = []
  constructor(readonly gl: WebGL2RenderingContext) {}
  program(v: string, f: string) {
    const gl = this.gl,
      p = gl.createProgram()!
    this.releases.push(() => gl.deleteProgram(p))
    for (const [type, src] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as const) {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, src)
      gl.compileShader(sh)
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const err = gl.getShaderInfoLog(sh)
        gl.deleteShader(sh)
        throw Error(err || 'Shader compile failed')
      }
      gl.attachShader(p, sh)
      gl.deleteShader(sh)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p) || 'Shader link failed')
    return p
  }
  buffer() {
    const gl = this.gl,
      b = gl.createBuffer()!
    this.releases.push(() => gl.deleteBuffer(b))
    return b
  }
  texture() {
    const gl = this.gl,
      tex = gl.createTexture()!
    this.releases.push(() => gl.deleteTexture(tex))
    return tex
  }
  target() {
    const gl = this.gl,
      fb = gl.createFramebuffer()!
    this.releases.push(() => gl.deleteFramebuffer(fb))
    return fb
  }
  vao() {
    const gl = this.gl,
      v = gl.createVertexArray()!
    this.releases.push(() => gl.deleteVertexArray(v))
    return v
  }
  dispose() {
    for (const release of this.releases.reverse()) release()
    this.releases = []
  }
}
export const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
