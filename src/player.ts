import * as THREE from 'three'
import { Avatar } from './avatar.ts'
import { config } from './config.ts'
import type { Input } from './input.ts'

export class Player {
  /** Origin is at the player's feet. */
  readonly object = new THREE.Group()
  private avatar = new Avatar()
  private velocity = new THREE.Vector3()
  private targetVelocity = new THREE.Vector2()
  private grounded = true

  constructor() {
    this.object.add(this.avatar.object)
  }

  get position(): THREE.Vector3 {
    return this.object.position
  }

  /** Movement is relative to cameraYaw, so forward is always away from the camera. */
  update(dt: number, input: Input, cameraYaw: number) {
    this.updateHorizontal(dt, input, cameraYaw)
    this.updateVertical(dt, input)
    this.avatar.animate(dt, Math.hypot(this.velocity.x, this.velocity.z), this.grounded)
  }

  private updateHorizontal(dt: number, input: Input, cameraYaw: number) {
    const { moveSpeed, acceleration, deceleration, airControl, turnSharpness, radius } = config.player

    const sin = Math.sin(cameraYaw)
    const cos = Math.cos(cameraYaw)
    const target = this.targetVelocity.set(
      input.right * cos - input.forward * sin,
      -input.right * sin - input.forward * cos,
    )
    const moving = target.lengthSq() > 0
    target.normalize().multiplyScalar(moveSpeed)

    const rate = (moving ? acceleration : deceleration) * (this.grounded ? 1 : airControl)
    const dx = target.x - this.velocity.x
    const dz = target.y - this.velocity.z
    const gap = Math.hypot(dx, dz)
    const step = gap > 0 ? Math.min(1, (rate * dt) / gap) : 0
    this.velocity.x += dx * step
    this.velocity.z += dz * step

    const limit = config.world.groundSize / 2 - radius
    this.position.x = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, -limit, limit)
    this.position.z = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, -limit, limit)

    if (moving) {
      const heading = Math.atan2(-target.x, -target.y)
      const difference = heading - this.object.rotation.y
      const shortest = Math.atan2(Math.sin(difference), Math.cos(difference))
      this.object.rotation.y += shortest * (1 - Math.exp(-turnSharpness * dt))
    }
  }

  private updateVertical(dt: number, input: Input) {
    const { gravity, jumpHeight } = config.player

    // Consumed even in mid-air so that an early press doesn't fire on landing.
    const jumpPressed = input.consumeJump()
    if (jumpPressed && this.grounded) {
      this.velocity.y = Math.sqrt(2 * gravity * jumpHeight)
      this.grounded = false
    }
    if (this.grounded) return

    // The half-gravity term keeps jump height the same at any frame rate.
    this.position.y += this.velocity.y * dt - 0.5 * gravity * dt * dt
    this.velocity.y -= gravity * dt

    if (this.position.y <= 0) {
      this.position.y = 0
      this.velocity.y = 0
      this.grounded = true
    }
  }
}
