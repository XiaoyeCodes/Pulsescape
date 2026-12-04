import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  IcosahedronGeometry,
  ShaderMaterial,
  Mesh,
  Color,
  Vector3,
} from 'three'
import { descriptor } from '../../core/catalog'
import type { RenderContext, VisualPreset } from '../../core/types'
export default function sphere(): VisualPreset {
  let ctx: RenderContext,
    g: WebGLRenderer,
    scene: Scene,
    cam: PerspectiveCamera,
    geometry: IcosahedronGeometry,
    material: ShaderMaterial,
    mesh: Mesh
  const u = {
    t: { value: 0 },
    amp: { value: 0 },
    bands: { value: new Vector3() },
    colorA: { value: new Color() },
    colorB: { value: new Color() },
  }
  return {
    ...descriptor('sphere'),
    init(c) {
      ctx = c
      const cached = c.shared?.get('three') as WebGLRenderer | undefined
      g =
        cached ??
        new WebGLRenderer({ canvas: c.canvas, alpha: false, antialias: true })
      c.shared?.set('three', g)
      g.resetState()
      g.setClearColor(0x100e14)
      scene = new Scene()
      cam = new PerspectiveCamera(43, 1, 0.1, 30)
      cam.position.z = 3.45
      geometry = new IcosahedronGeometry(1, 4)
      material = new ShaderMaterial({
        uniforms: u,
        wireframe: true,
        vertexShader: `uniform float t,amp;uniform vec3 bands;varying float height;void main(){vec3 p=position;float n=sin(p.x*3.+t)*cos(p.z*4.-t*.4)+.45*sin(p.y*7.+t);height=n*.23+.5;p*=1.+n*(.10+amp*.20)+dot(abs(normal),bands)*.15;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
        fragmentShader: `uniform vec3 colorA,colorB;varying float height;void main(){gl_FragColor=vec4(mix(colorA,colorB,height),1.);}`,
      })
      mesh = new Mesh(geometry, material)
      scene.add(mesh)
    },
    resize(w, h) {
      g.setSize(w, h, false)
      cam.aspect = w / h
      cam.updateProjectionMatrix()
    },
    update(f, dt) {
      const v = ctx.values()
      u.t.value += dt * v.speed * (ctx.reduced() ? 0.3 : 1)
      u.amp.value = (f.rms + 0.08) * v.intensity * v.detail * 0.22
      u.bands.value.set(f.bands.bass, f.bands.mid, f.bands.treble)
      mesh.rotation.y = u.t.value * 0.25
      mesh.rotation.x = 0.3 * Math.sin(u.t.value * 0.15)
      u.colorA.value.set(ctx.colors()[0])
      u.colorB.value.set(ctx.colors()[2])
    },
    render() {
      g.render(scene, cam)
    },
    dispose() {
      geometry?.dispose()
      material?.dispose()
      scene?.clear()
      g?.renderLists.dispose()
      if (ctx?.shared) g?.resetState()
      else g?.dispose()
    },
  }
}
