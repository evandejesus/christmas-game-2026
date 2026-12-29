import * as THREE from 'three'
import { Avatar } from './avatar.ts'
import { config } from './config.ts'
import type { Input } from './input.ts'

export class Player {
  /** Origin is at the player's feet. */
  readonly object = new THREE.Group()
  private avatar = new Avatar()
  private velocity = new THREE.Vector2()
  private targetVelocity = new THREE.Vector2()

  constructor() {
    this.object.add(this.avatar.object)
  }

  get position(): THREE.Vector3 {
    return this.object.position
  }

  /** Movement is relative to cameraYaw, so forward is always away from the camera. */
  update(dt: number, input: Input, cameraYaw: number) {
    this.updateHorizontal(dt, input, cameraYaw)
    this.avatar.animate(dt, this.velocity.length())
  }

  private updateHorizontal(dt: number, input: Input, cameraYaw: number) {
    const { moveSpeed, acceleration, deceleration, turnSharpness, radius } = config.player

    const sin = Math.sin(cameraYaw)
    const cos = Math.cos(cameraYaw)
    const target = this.targetVelocity.set(
      input.right * cos - input.forward * sin,
      -input.right * sin - input.forward * cos,
    )
    const moving = target.lengthSq() > 0
    target.normalize().multiplyScalar(moveSpeed)

    const rate = moving ? acceleration : deceleration
    const gap = target.distanceTo(this.velocity)
    const step = gap > 0 ? Math.min(1, (rate * dt) / gap) : 0
    this.velocity.lerp(target, step)

    const limit = config.world.groundSize / 2 - radius
    this.position.x = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, -limit, limit)
    this.position.z = THREE.MathUtils.clamp(this.position.z + this.velocity.y * dt, -limit, limit)

    if (moving) {
      const heading = Math.atan2(-target.x, -target.y)
      const difference = heading - this.object.rotation.y
      const shortest = Math.atan2(Math.sin(difference), Math.cos(difference))
      this.object.rotation.y += shortest * (1 - Math.exp(-turnSharpness * dt))
    }
  }
}
