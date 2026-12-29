import * as THREE from 'three'
import { config } from './config.ts'
import { TeethModel } from './teethModel.ts'
import { isTouchDevice } from './touchControls.ts'

const FOV = 45
const DISTANCE = 1.05
/** On phones the screen is narrow and portrait, so the teeth are backed off to keep them on screen. */
const TOUCH_DISTANCE_SCALE = 1.45
/** Height of the middle of the open mouth. */
const MOUTH_Y = 0.53
/** Screen shape the model fills without stretching. Wider windows widen the grin to match. */
const NATURAL_ASPECT = 0.88

/** A giant copy of Clack that snaps at the screen. Drawn in place of the world while active. */
export class Jumpscare {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 10)
  private model = new TeethModel((color) => new THREE.MeshLambertMaterial({ color }))
  private distance = DISTANCE * (isTouchDevice() ? TOUCH_DISTANCE_SCALE : 1)
  private elapsed = Infinity
  private scares = 0

  constructor() {
    this.scene.background = new THREE.Color(0x000000)
    const light = new THREE.DirectionalLight(0xffffff, 3)
    light.position.set(-0.6, 0.3, -2)
    this.scene.add(this.model.figure, new THREE.HemisphereLight(0xcdd8f0, 0x8a8a92, 0.9), light)
    // The model faces -Z, so looking along +Z meets it head on.
    this.camera.rotation.y = Math.PI
  }

  get active(): boolean {
    return this.elapsed < config.jumpscare.duration
  }

  /** Only the first scare has the greeting. */
  get showsGreeting(): boolean {
    return this.active && this.scares === 1 && this.elapsed >= config.jumpscare.greetingAfter
  }

  start() {
    this.elapsed = 0
    this.scares++
  }

  update(dt: number) {
    if (!this.active) return
    const { bitesPerSecond, mouthOpening, shake } = config.jumpscare
    // Starts wide open and snaps shut faster than it opens.
    const bite = Math.abs(Math.cos(this.elapsed * Math.PI * bitesPerSecond))
    this.model.upperJaw.rotation.x = Math.sqrt(bite) * mouthOpening
    this.camera.position.set(
      Math.sin(this.elapsed * 71) * shake,
      MOUTH_Y + Math.sin(this.elapsed * 97) * shake,
      -this.distance,
    )
    this.elapsed += dt
  }

  resize(width: number, height: number) {
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.model.figure.scale.x = Math.max(1, this.camera.aspect / NATURAL_ASPECT)
  }
}
