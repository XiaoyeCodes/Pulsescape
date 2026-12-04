import {
  Color,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Mesh,
  PlaneGeometry,
  Vector2,
  WebGLRenderer,
} from 'three'
import type { RenderContext } from '../../core/types'
import type { AudioFeatures } from '../../../audio/analysis/features'
type Disposable = { dispose(): void }
export type Animate = (f: AudioFeatures, dt: number) => void
export const screenVertex = `
varying vec2 vUv;
void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
`
export class ThreeStage {
  readonly renderer: WebGLRenderer
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(42, 1, 0.05, 120)
  readonly uniforms = {
    t: { value: 0 },
    res: { value: new Vector2(1, 1) },
    energy: { value: 0 },
    bass: { value: 0 },
    mid: { value: 0 },
    treble: { value: 0 },
    phase: { value: 0 },
    beat: { value: 0 },
    kick: { value: 0 },
    amount: { value: 1 },
    detail: { value: 1 },
    bar: { value: 0 },
    c0: { value: new Color() },
    c1: { value: new Color() },
    c2: { value: new Color() },
  }
  private resources: Disposable[] = []
  private lastBar = 0
  private colorKey = ''
  constructor(readonly ctx: RenderContext) {
    const cached = ctx.shared?.get('three') as WebGLRenderer | undefined
    this.renderer =
      cached ??
      new WebGLRenderer({ canvas: ctx.canvas, alpha: false, antialias: true })
    ctx.shared?.set('three', this.renderer)
    this.renderer.resetState()
    this.renderer.setRenderTarget(null)
    this.renderer.setClearColor(0x100e14, 1)
    this.camera.position.set(0, 0, 7)
    const backdrop = this.screen(`
      uniform vec3 c0; uniform vec2 res; varying vec2 vUv;
      void main(){vec2 q=(vUv-.5)*vec2(1.4,1.);float glow=exp(-dot(q,q)*7.);
      float dust=step(.998,fract(sin(dot(floor(vUv*res*.4),vec2(12.9898,78.233)))*43758.5453));
      gl_FragColor=vec4(vec3(.0035,.003,.0045)+c0*(.023*glow+.07*dust),1.);
      #include <colorspace_fragment>
      }`)
    backdrop.renderOrder = -10
  }
  own<T extends Disposable>(value: T): T {
    this.resources.push(value)
    return value
  }
  screen(fragmentShader: string) {
    const material = this.own(
      new ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: screenVertex,
        fragmentShader,
        depthWrite: false,
        depthTest: false,
      }),
    )
    const mesh = new Mesh(this.own(new PlaneGeometry(2, 2)), material)
    mesh.frustumCulled = false
    this.scene.add(mesh)
    return mesh
  }
  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.position.z = Math.max(6.8, 8.3 / this.camera.aspect)
    this.camera.updateProjectionMatrix()
    this.uniforms.res.value.set(w, h)
  }
  update(f: AudioFeatures, dt: number) {
    const u = this.uniforms,
      v = this.ctx.values()
    const motion = v.speed * (this.ctx.reduced() ? 0.32 : 1)
    u.t.value += dt * motion
    u.energy.value = f.rms
    u.amount.value = v.intensity
    u.bass.value = f.bands.bass
    u.mid.value = f.bands.mid
    u.treble.value = f.bands.treble
    u.phase.value = f.beatPhase
    u.beat.value = f.beat ? f.bpmConfidence : u.beat.value * Math.exp(-dt * 5)
    u.kick.value = f.kick ? 1 : u.kick.value * Math.exp(-dt * 5.5)
    if (f.barPhase + 0.5 < this.lastBar) u.bar.value = (u.bar.value + 1) % 4
    this.lastBar = f.barPhase
    const colors = this.ctx.colors(),
      key = colors.join('')
    if (key !== this.colorKey) {
      this.colorKey = key
      u.c0.value.set(colors[0])
      u.c1.value.set(colors[1])
      u.c2.value.set(colors[2])
    }
  }
  render() {
    this.renderer.render(this.scene, this.camera)
  }
  dispose() {
    this.renderer.setRenderTarget(null)
    this.scene.clear()
    for (const resource of this.resources.reverse()) resource.dispose()
    this.resources = []
    this.renderer.renderLists.dispose()
    if (this.ctx.shared) this.renderer.resetState()
    else this.renderer.dispose()
  }
}
