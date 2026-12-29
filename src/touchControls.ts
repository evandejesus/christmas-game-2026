import type { Input } from './input.ts'

/** How far the knob can stray from the joystick's centre, in CSS pixels. */
const JOYSTICK_RADIUS = 46
/** A touch that doesn't move further than this, or last longer than this, counts as a tap. */
const TAP_MAX_MOVE = 12
const TAP_MAX_TIME = 300

/** True on phones and tablets, where there's no keyboard or mouse to drive the game with. */
export function isTouchDevice(): boolean {
  return window.matchMedia('(pointer: coarse)').matches
}

/**
 * Touch replacement for the keyboard and mouse: the left half of the screen is a floating
 * joystick for movement, and the right half drags to look around. A tap that doesn't drag
 * either side also queues a skip, for dismissing dialogue and the title.
 */
export class TouchControls {
  /** Set once the player has actually dragged a side, so the on-screen hint can go away. */
  hasEngaged = false

  private joystickPointerId: number | null = null
  private joystickOrigin = { x: 0, y: 0 }
  private lookPointerId: number | null = null
  private lookLast = { x: 0, y: 0 }
  private tapStart = { x: 0, y: 0, time: 0 }

  private root = document.createElement('div')
  private joystickBase = document.createElement('div')
  private joystickKnob = document.createElement('div')
  private input: Input

  constructor(input: Input, surface: HTMLElement) {
    this.input = input
    this.root.id = 'touch-controls'
    this.joystickBase.className = 'joystick-base'
    this.joystickKnob.className = 'joystick-knob'
    this.root.append(this.joystickBase, this.joystickKnob)
    document.body.append(this.root)

    surface.addEventListener('pointerdown', this.onPointerDown)
    window.addEventListener('pointermove', this.onPointerMove)
    window.addEventListener('pointerup', this.onPointerUp)
    window.addEventListener('pointercancel', this.onPointerUp)
  }

  private onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') return

    if (event.clientX < window.innerWidth / 2) {
      if (this.joystickPointerId !== null) return
      this.joystickPointerId = event.pointerId
      this.joystickOrigin = { x: event.clientX, y: event.clientY }
      this.tapStart = { x: event.clientX, y: event.clientY, time: performance.now() }
      // While movement is locked (dialogue, jumpscare) the knob would track the thumb without the
      // player ever moving, which reads as broken. Taps still register, so skipping still works.
      if (!this.input.movementLocked) {
        this.moveJoystickTo(event.clientX, event.clientY)
        this.joystickBase.classList.add('visible')
        this.joystickKnob.classList.add('visible')
      }
    } else {
      if (this.lookPointerId !== null) return
      this.lookPointerId = event.pointerId
      this.lookLast = { x: event.clientX, y: event.clientY }
      this.tapStart = { x: event.clientX, y: event.clientY, time: performance.now() }
    }
  }

  private onPointerMove = (event: PointerEvent) => {
    if (event.pointerId === this.joystickPointerId) {
      if (this.input.movementLocked) return
      this.hasEngaged = true
      this.moveJoystickTo(event.clientX, event.clientY)
    } else if (event.pointerId === this.lookPointerId) {
      this.hasEngaged = true
      this.input.addLook(event.clientX - this.lookLast.x, event.clientY - this.lookLast.y)
      this.lookLast = { x: event.clientX, y: event.clientY }
    }
  }

  private onPointerUp = (event: PointerEvent) => {
    if (event.pointerId !== this.joystickPointerId && event.pointerId !== this.lookPointerId) return

    const moved = Math.hypot(event.clientX - this.tapStart.x, event.clientY - this.tapStart.y)
    const elapsed = performance.now() - this.tapStart.time
    if (moved < TAP_MAX_MOVE && elapsed < TAP_MAX_TIME) this.input.queueSkip()

    if (event.pointerId === this.joystickPointerId) {
      this.joystickPointerId = null
      this.input.setTouchMove(0, 0)
      this.joystickBase.classList.remove('visible')
      this.joystickKnob.classList.remove('visible')
    } else {
      this.lookPointerId = null
    }
  }

  /** Places the knob toward the touch point, clamped to the joystick's radius, and updates movement. */
  private moveJoystickTo(x: number, y: number) {
    const dx = x - this.joystickOrigin.x
    const dy = y - this.joystickOrigin.y
    const distance = Math.hypot(dx, dy)
    const clamped = Math.min(distance, JOYSTICK_RADIUS)
    const angle = Math.atan2(dy, dx)
    const knobX = distance > 0 ? Math.cos(angle) * clamped : 0
    const knobY = distance > 0 ? Math.sin(angle) * clamped : 0

    this.joystickBase.style.left = `${this.joystickOrigin.x}px`
    this.joystickBase.style.top = `${this.joystickOrigin.y}px`
    this.joystickKnob.style.left = `${this.joystickOrigin.x + knobX}px`
    this.joystickKnob.style.top = `${this.joystickOrigin.y + knobY}px`
    // Forward is -y because dragging the knob up (negative y) should move the player forward.
    this.input.setTouchMove(knobX / JOYSTICK_RADIUS, -knobY / JOYSTICK_RADIUS)
  }
}
