import { MathUtils, PerspectiveCamera, Spherical, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { Shot } from './spec'
export class StudioOrbit {
  readonly controls: OrbitControls
  private readonly home: Spherical
  private readonly start = new Spherical()
  private readonly interpolated = new Spherical()
  private readonly startTarget = new Vector3()
  private readonly offset = new Vector3()
  private dragging = false
  private idle = 6
  private resetElapsed = -1
  private readonly panOffset = new Vector3()
  private readonly clampTarget = () => {
    const target = this.controls.target
    this.panOffset.copy(target)
    target.clampScalar(-0.28, 0.28)
    this.camera.position.sub(this.panOffset.sub(target))
  }
  private readonly press = () => {
    this.dragging = true
    this.idle = 0
    this.resetElapsed = -1
    this.controls.autoRotate = false
    this.surface.style.cursor = 'grabbing'
  }
  private readonly release = () => {
    this.dragging = false
    this.idle = 0
    this.surface.style.cursor = 'grab'
  }
  private readonly doubleClick = () => {
    if (this.controls.enabled) this.resetView()
  }
  constructor(
    readonly camera: PerspectiveCamera,
    private surface: HTMLElement,
    shot: Shot,
  ) {
    this.home = new Spherical(
      shot.distance,
      MathUtils.degToRad(shot.polar),
      MathUtils.degToRad(shot.azimuth),
    )
    camera.position.setFromSpherical(this.home)
    const c = (this.controls = new OrbitControls(camera, surface))
    c.enableDamping = true
    c.dampingFactor = 0.06
    c.rotateSpeed = 0.6
    c.zoomSpeed = 0.7
    c.panSpeed = 0.65
    c.minDistance = shot.min
    c.maxDistance = shot.max
    c.minPolarAngle = MathUtils.degToRad(shot.low)
    c.maxPolarAngle = MathUtils.degToRad(shot.high)
    c.addEventListener('change', this.clampTarget)
    c.addEventListener('start', this.press)
    c.addEventListener('end', this.release)
    surface.addEventListener('dblclick', this.doubleClick)
    surface.style.cursor = 'grab'
    c.update()
  }
  resetView() {
    const c = this.controls
    c.autoRotate = false
    // Flush the damping residual before interpolating the orbit, so reset never crosses the object.
    c.enableDamping = false
    c.update()
    c.enableDamping = true
    this.startTarget.copy(c.target)
    this.start.setFromVector3(
      this.offset.copy(this.camera.position).sub(c.target),
    )
    this.resetElapsed = 0
    this.idle = 0
  }
  setInteractive(enabled: boolean) {
    this.controls.enabled = enabled
    this.surface.style.cursor = enabled ? 'grab' : ''
    if (!enabled) {
      this.dragging = false
      this.idle = 6
    }
  }
  update(dt: number, speed: number) {
    const c = this.controls
    if (this.resetElapsed >= 0) {
      this.resetElapsed += dt
      const u = Math.min(1, this.resetElapsed / 1.2),
        k = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2
      const angle = Math.atan2(
        Math.sin(this.home.theta - this.start.theta),
        Math.cos(this.home.theta - this.start.theta),
      )
      this.interpolated.set(
        MathUtils.lerp(this.start.radius, this.home.radius, k),
        MathUtils.lerp(this.start.phi, this.home.phi, k),
        this.start.theta + k * angle,
      )
      c.target.copy(this.startTarget).multiplyScalar(1 - k)
      this.camera.position.setFromSpherical(this.interpolated).add(c.target)
      c.update(0)
      if (u === 1) this.resetElapsed = -1
      return
    }
    if (!this.dragging) this.idle += dt
    const u = MathUtils.clamp((this.idle - 4) / 1.5, 0, 1)
    c.autoRotate = !this.dragging && u > 0
    c.autoRotateSpeed = speed * u * u * (3 - 2 * u)
    c.update(dt)
  }
  dispose() {
    const c = this.controls
    c.removeEventListener('change', this.clampTarget)
    c.removeEventListener('start', this.press)
    c.removeEventListener('end', this.release)
    this.surface.removeEventListener('dblclick', this.doubleClick)
    c.dispose()
    this.surface.style.cursor = ''
    this.surface.style.touchAction = ''
  }
}
