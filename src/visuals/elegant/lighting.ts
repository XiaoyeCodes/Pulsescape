import {
  AmbientLight,
  BackSide,
  Color,
  DirectionalLight,
  Mesh,
  PMREMGenerator,
  ShaderMaterial,
  SphereGeometry,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Atelier } from './types'
export function studioEnvironment(renderer: WebGLRenderer) {
  const room = new RoomEnvironment(),
    filter = new PMREMGenerator(renderer)
  try {
    return filter.fromScene(room, 0.035)
  } finally {
    room.dispose()
    filter.dispose()
  }
}
export function lightSet(a: Atelier, environment: WebGLRenderTarget) {
  a.scene.environment = environment.texture
  a.scene.environmentIntensity = 0.72
  const key = new DirectionalLight(0xffe4c7, 2.3),
    rim = new DirectionalLight(0xcbdbea, 1.8)
  key.position.set(-3, 5, 4)
  rim.position.set(3, 2, -4)
  a.scene.add(key, rim, new AmbientLight(0xe9e5df, 0.22))
  // A direction-based gradient has no corners or back wall when the camera orbits.
  const dome = new Mesh(
    a.own(new SphereGeometry(92, 32, 24)),
    a.own(
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: {
          refraction: { value: 0 },
          warm: { value: a.primary },
          base: { value: new Color('#0a0b0e') },
          glow: { value: new Color('#22242a') },
        },
        vertexShader: `varying vec3 direction;void main(){vec4 world=modelMatrix*vec4(position,1.);direction=world.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*world;}`,
        fragmentShader: `uniform vec3 base,glow,warm;uniform float refraction;varying vec3 direction;void main(){vec3 n=normalize(direction);float band=exp(-pow((n.y-.09)*2.7,2.));float az=atan(n.z,n.x);float ribbon=n.y+.14+.26*sin(az*2.);float softbox=exp(-ribbon*ribbon*32.);float windowLight=.5+.5*cos(az*4.+n.y*7.);vec3 sky=mix(base,glow,band*.72)+refraction*warm*(.025+softbox*(.13+1.48*windowLight*windowLight));gl_FragColor=vec4(sky,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
      }),
    ),
  )
  dome.onBeforeRender = (r) => {
    dome.material.uniforms.refraction.value = Number(
      !!r.getRenderTarget()?.texture.generateMipmaps,
    )
    dome.material.uniformsNeedUpdate = true
  }
  dome.renderOrder = -100
  a.scene.add(dome)
}
export function radialTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const g = c.getContext('2d')!,
    r = g.createRadialGradient(48, 48, 0, 48, 48, 48)
  r.addColorStop(0, 'white')
  r.addColorStop(0.3, 'rgba(255,255,255,.6)')
  r.addColorStop(0.72, 'rgba(255,255,255,.09)')
  r.addColorStop(1, 'transparent')
  g.fillStyle = r
  g.fillRect(0, 0, 96, 96)
  return c
}
