const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'])

export class Input {
  /** While true, movement and jump keys are ignored. Looking around still works. */
  movementLocked = false
  private held = new Set<string>()
  private jumpQueued = false
  private skipQueued = false
  private lookX = 0
  private lookY = 0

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
    return this.axis('ArrowLeft', 'ArrowRight')
  }

  /** Forward axis: -1 is backward, 1 is forward. */
  get forward(): number {
    return this.axis('ArrowDown', 'ArrowUp')
  }

  /** Returns true once per press of the jump key. */
  consumeJump(): boolean {
    const queued = this.jumpQueued
    this.jumpQueued = false
    return queued && !this.movementLocked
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
    if (event.code === 'Space' && !event.repeat) this.jumpQueued = true
    if (event.code === 'Enter' && !event.repeat) this.skipQueued = true
  }

  private reset() {
    this.held.clear()
    this.jumpQueued = false
    this.skipQueued = false
  }
}
