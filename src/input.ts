const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'])

export class Input {
  /** While true, movement keys are ignored. Looking around still works. */
  movementLocked = false
  private held = new Set<string>()
  private skipQueued = false
  private lookX = 0
  private lookY = 0
  private touchRight = 0
  private touchForward = 0

  /** Clicking lookSurface captures the pointer so its movement can steer the camera. */
  constructor(target: Window, lookSurface: HTMLElement) {
    target.addEventListener('keydown', this.onKeyDown)
    target.addEventListener('keyup', (event) => this.held.delete(event.code))
    target.addEventListener('blur', () => this.reset())

    lookSurface.addEventListener('click', async () => {
      try {
        await lookSurface.requestPointerLock()
      } catch {
        // Browsers refuse a new lock for about a second after Esc; the next click works.
      }
    })
    lookSurface.addEventListener('mousemove', (event) => {
      if (document.pointerLockElement !== lookSurface) return
      this.lookX += event.movementX
      this.lookY += event.movementY
    })
  }

  /** Strafe axis: -1 is left, 1 is right. */
  get right(): number {
    if (this.movementLocked) return 0
    return clamp(this.axis('ArrowLeft', 'ArrowRight') + this.touchRight)
  }

  /** Forward axis: -1 is backward, 1 is forward. */
  get forward(): number {
    if (this.movementLocked) return 0
    return clamp(this.axis('ArrowDown', 'ArrowUp') + this.touchForward)
  }

  /** Returns true once per press of Enter. */
  consumeSkip(): boolean {
    const queued = this.skipQueued
    this.skipQueued = false
    return queued
  }

  /** Returns the pointer movement in pixels since the last call. */
  consumeLook(): { x: number; y: number } {
    const look = { x: this.lookX, y: this.lookY }
    this.lookX = 0
    this.lookY = 0
    return look
  }

  /** Sets the virtual joystick's axes, each from -1 to 1. Used by touch controls. */
  setTouchMove(right: number, forward: number) {
    this.touchRight = right
    this.touchForward = forward
  }

  /** Adds to the pending look movement, in the same units as mouse movement. */
  addLook(x: number, y: number) {
    this.lookX += x
    this.lookY += y
  }

  /** Queues a skip, as if Enter had been pressed. Used by touch taps. */
  queueSkip() {
    this.skipQueued = true
  }

  private axis(negative: string, positive: string): number {
    if (this.movementLocked) return 0
    return Number(this.held.has(positive)) - Number(this.held.has(negative))
  }

  private onKeyDown = (event: KeyboardEvent) => {
    // macOS sends no keyup for keys released while Cmd is held, which would leave them stuck.
    if (event.metaKey || event.ctrlKey) {
      this.reset()
      return
    }
    if (!GAME_KEYS.has(event.code)) return
    event.preventDefault()
    this.held.add(event.code)
    if (event.code === 'Enter' && !event.repeat) this.queueSkip()
  }

  private reset() {
    this.held.clear()
    this.skipQueued = false
    this.touchRight = 0
    this.touchForward = 0
  }
}

/** Clamps to -1..1, so keyboard and touch input added together can't overshoot. */
function clamp(value: number): number {
  return Math.min(1, Math.max(-1, value))
}
