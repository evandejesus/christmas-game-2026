import * as THREE from 'three'
import { config } from './config.ts'

export class FollowCamera {
  readonly camera = new THREE.PerspectiveCamera(config.camera.fov, 1, 0.1, 1500)
  /** Horizontal orbit angle. At 0 the camera looks along -Z. */
  yaw = 0
  private pitch = config.camera.startPitch
  /** Smoothed copy of the player's position that the camera orbits. */
  private focus = new THREE.Vector3()

  constructor(target: THREE.Vector3) {
    this.focus.copy(target)
    this.place()
  }

  /** Orbits by a pointer movement in pixels. */
  look(delta: { x: number; y: number }) {
    const { lookSensitivity, invertY, minPitch, maxPitch } = config.camera
    this.yaw -= delta.x * lookSensitivity
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + delta.y * lookSensitivity * (invertY ? -1 : 1),
      minPitch,
      maxPitch,
    )
  }

  update(dt: number, target: THREE.Vector3) {
    this.focus.lerp(target, 1 - Math.exp(-config.camera.followSharpness * dt))
    this.place()
  }

  resize(width: number, height: number) {
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private place() {
    const { distance, lookHeight, minHeight } = config.camera
    const lookY = this.focus.y + lookHeight
    const flat = distance * Math.cos(this.pitch)
    this.camera.position.set(
      this.focus.x + flat * Math.sin(this.yaw),
      Math.max(minHeight, lookY + distance * Math.sin(this.pitch)),
      this.focus.z + flat * Math.cos(this.yaw),
    )
    this.camera.lookAt(this.focus.x, lookY, this.focus.z)
  }
}
