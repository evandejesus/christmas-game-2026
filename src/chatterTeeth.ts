import * as THREE from 'three'
import { config } from './config.ts'
import { wrapAroundMoon } from './moon.ts'
import { TeethModel } from './teethModel.ts'

const START = { x: 3, z: -6 }
/** How close Clack goes to the edge of the playable area. */
const EDGE_MARGIN = 0.8
const FLEE_DIRECTIONS = 24
/** Metres ahead that Clack checks for the edge while running. */
const LOOK_AHEAD = 3

/** Clack, a wind-up set of teeth that wanders about. Faces -Z, like the player. */
export class ChatterTeeth {
  readonly object = new THREE.Group()
  /** Holds every part so hopping and waddling don't disturb the position on the ground. */
  private figure: THREE.Group
  private upperJaw: THREE.Group
  private key: THREE.Group
  private boots: THREE.Mesh[]
  /** Called each time the player catches Clack. */
  onCaught = () => {}
  private target = new THREE.Vector3()
  private time = 0
  private pause = 0
  private caughtFor = 0
  private tauntFor = 0
  private safeFor = 0
  private fleeing = false
  private stride = 0

  constructor(playerPosition: THREE.Vector3) {
    this.object.position.set(START.x, 0, START.z)
    const model = new TeethModel((color) =>
      wrapAroundMoon(new THREE.MeshLambertMaterial({ color }), playerPosition),
    )
    this.figure = model.figure
    this.upperJaw = model.upperJaw
    this.key = model.key
    this.boots = model.boots
    this.object.add(this.figure)
    this.object.traverse((child) => {
      child.castShadow = true
      child.frustumCulled = false
    })
    this.pickTarget()
  }

  get chattering(): boolean {
    return this.caughtFor <= 0
  }

  /** Clock the jaw moves to. The teeth meet every 1 / chompsPerSecond. */
  get jawTime(): number {
    return this.time
  }

  update(dt: number, playerPosition: THREE.Vector3) {
    this.time += dt
    this.checkCaught(dt, playerPosition)

    if (this.caughtFor > 0) {
      this.caughtFor -= dt
      this.animateCaught()
      return
    }
    if (this.tauntFor > 0) {
      this.tauntFor -= dt
      this.turnTowards(this.headingTo(playerPosition), config.chatterTeeth.fleeTurnSharpness, dt)
      this.animate(dt, 0)
      return
    }

    const { fleeDistance, safeDistance, fleeSpeed, moveSpeed } = config.chatterTeeth
    const distance = this.object.position.distanceTo(playerPosition)
    this.fleeing = distance < (this.fleeing ? safeDistance : fleeDistance)
    if (this.fleeing) {
      this.pause = 0
      this.flee(dt, playerPosition)
      this.animate(dt, fleeSpeed)
    } else if (this.pause > 0) {
      this.pause -= dt
      this.animate(dt, 0)
    } else {
      this.walk(dt)
      this.animate(dt, moveSpeed)
    }
  }

  get taunting(): boolean {
    return this.tauntFor > 0
  }

  /** Stands still facing the player for a while, unless caught. */
  taunt(seconds: number) {
    this.tauntFor = seconds
  }

  private checkCaught(dt: number, playerPosition: THREE.Vector3) {
    const { catchDistance, caughtTime, headStart } = config.chatterTeeth
    this.safeFor -= dt
    const distance = this.object.position.distanceTo(playerPosition)
    if (this.safeFor <= 0 && distance < catchDistance) {
      this.safeFor = caughtTime + headStart
      this.caughtFor = caughtTime
      this.tauntFor = 0
      this.pause = 0
      this.pickTarget()
      this.onCaught()
    }
  }

  private pickTarget() {
    const { wanderRadius } = config.chatterTeeth
    const angle = Math.random() * Math.PI * 2
    const distance = Math.sqrt(Math.random()) * wanderRadius
    this.target.set(Math.cos(angle) * distance, 0, Math.sin(angle) * distance)
  }

  private walk(dt: number) {
    const { moveSpeed, turnSharpness } = config.chatterTeeth
    this.turnTowards(this.headingTo(this.target), turnSharpness, dt)
    this.moveForward(moveSpeed * dt)

    if (this.object.position.distanceTo(this.target) < 1) {
      this.pause = 0.3 + Math.random() * 1.2
      this.pickTarget()
    }
  }

  /** Runs in whichever direction leads best away from the player without hitting the edge. */
  private flee(dt: number, playerPosition: THREE.Vector3) {
    const { fleeSpeed, fleeTurnSharpness } = config.chatterTeeth
    const { position, rotation } = this.object
    const away = this.headingTo(playerPosition) + Math.PI
    const limit = config.world.groundSize / 2 - EDGE_MARGIN

    let best = away
    let bestScore = -Infinity
    for (let i = 0; i < FLEE_DIRECTIONS; i++) {
      const heading = away + (i / FLEE_DIRECTIONS) * Math.PI * 2
      const x = Math.abs(position.x - Math.sin(heading) * LOOK_AHEAD)
      const z = Math.abs(position.z - Math.cos(heading) * LOOK_AHEAD)
      const overshoot = Math.max(0, x - limit) + Math.max(0, z - limit)
      // Favouring the current direction stops it dithering between two equal ways out.
      const score = Math.cos(heading - away) + 0.4 * Math.cos(heading - rotation.y) - overshoot
      if (score > bestScore) {
        bestScore = score
        best = heading
      }
    }

    this.turnTowards(best, fleeTurnSharpness, dt)
    // Slows for sharp turns, so it spins round before running instead of charging at the player.
    this.moveForward(fleeSpeed * Math.max(0, Math.cos(best - rotation.y)) * dt)
  }

  /** The rotation that faces a point. */
  private headingTo(point: THREE.Vector3): number {
    const { position } = this.object
    return Math.atan2(position.x - point.x, position.z - point.z)
  }

  private turnTowards(heading: number, sharpness: number, dt: number) {
    const difference = heading - this.object.rotation.y
    const shortest = Math.atan2(Math.sin(difference), Math.cos(difference))
    this.object.rotation.y += shortest * (1 - Math.exp(-sharpness * dt))
  }

  private moveForward(distance: number) {
    const { position, rotation } = this.object
    const limit = config.world.groundSize / 2 - EDGE_MARGIN
    position.x = THREE.MathUtils.clamp(position.x - Math.sin(rotation.y) * distance, -limit, limit)
    position.z = THREE.MathUtils.clamp(position.z - Math.cos(rotation.y) * distance, -limit, limit)
  }

  private animate(dt: number, speed: number) {
    const { chompsPerSecond, mouthOpening } = config.chatterTeeth
    this.upperJaw.rotation.x = Math.abs(Math.sin(this.time * Math.PI * chompsPerSecond)) * mouthOpening
    this.key.rotation.z = this.time * 4

    // Steps quicken with speed, but less than in proportion, so running doesn't become a blur.
    this.stride += dt * 8 * Math.sqrt(speed)
    const step = speed > 0 ? Math.sin(this.stride) : 0
    this.figure.position.y = Math.abs(step) * 0.04
    this.figure.rotation.z = step * 0.08
    this.boots[0].position.y = 0.08 + Math.max(0, step) * 0.1
    this.boots[1].position.y = 0.08 + Math.max(0, -step) * 0.1
  }

  /** Clamps shut and hops, then sits still until released. */
  private animateCaught() {
    const elapsed = config.chatterTeeth.caughtTime - this.caughtFor
    this.upperJaw.rotation.x = 0
    this.figure.rotation.z = 0
    this.figure.position.y = elapsed < 0.5 ? Math.sin((elapsed / 0.5) * Math.PI) * 0.6 : 0
  }
}
