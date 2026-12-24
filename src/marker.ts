import * as THREE from 'three'
import { config } from './config.ts'
import { bendAroundMoon } from './moon.ts'
import { FRONT_DEPTH, depthBehindPlayer, placeOnScreen } from './screenPlacement.ts'

const SIDES = 6
/** Half the diamond's height, as a fraction of half the screen's height. */
const SIZE = 0.045
/** Width compared with height. */
const SLIMNESS = 0.5
/** Gap kept between the diamond and the edge of the screen, in the same units as SIZE. */
const EDGE_GAP = 0.05
/** Bigger at the bottom, to clear the controls hint. */
const BOTTOM_GAP = 0.27
const SPIN_SPEED = 1.8
/** Extra depth that keeps it behind word bubbles. */
const BEHIND_BUBBLES = 0.2
/** Slightly different cyans, so the facets show without needing light. */
const SHADES = [0x00ffff, 0x00c8dc, 0x7dffff, 0x00a5c3, 0x37f0ff, 0x00d7eb]

/**
 * A spinning diamond that shows where something is once it's far from the player. It floats over
 * the target, or sits on the horizon or the edge of the screen when the target is out of sight.
 */
export class Marker {
  readonly object: THREE.Mesh
  private target: THREE.Object3D
  private height: number
  private playerPosition: THREE.Vector3
  private direction = new THREE.Vector3()
  private toMoon = new THREE.Vector3()
  private toCamera = new THREE.Quaternion()
  private spin = 0

  /** `height` is how far above the target's feet the bottom tip floats. */
  constructor(target: THREE.Object3D, height: number, playerPosition: THREE.Vector3) {
    this.target = target
    this.height = height
    this.playerPosition = playerPosition
    this.object = new THREE.Mesh(
      diamondGeometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true }),
    )
    this.object.visible = false
  }

  /** Call after the camera has moved. */
  update(dt: number, camera: THREE.PerspectiveCamera) {
    this.object.visible = this.target.position.distanceTo(this.playerPosition) > config.marker.distance
    if (!this.object.visible) return

    camera.updateMatrixWorld()
    const { direction } = this
    direction.copy(this.target.position)
    direction.y += this.height
    bendAroundMoon(direction, this.playerPosition)
    direction.sub(camera.position)
    this.raiseToHorizon(camera.position)
    direction.applyQuaternion(this.toCamera.copy(camera.quaternion).invert())

    // Screen position, where 1 is half the screen's height.
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const behind = direction.z > 0
    const forward = Math.max(Math.abs(direction.z), 1e-4) * halfHeight
    let x = direction.x / forward
    let y = direction.y / forward + SIZE
    if (behind) y = -Math.abs(y)

    const limitX = camera.aspect - SIZE * SLIMNESS - EDGE_GAP
    const limitY = 1 - SIZE - (y < 0 ? BOTTOM_GAP : EDGE_GAP)
    const overshoot = Math.max(Math.abs(x) / limitX, Math.abs(y) / limitY)
    const atEdge = behind || overshoot > 1
    if (atEdge) {
      x /= overshoot
      y /= overshoot
    }

    const depth = atEdge ? FRONT_DEPTH : depthBehindPlayer(this.playerPosition, camera) + BEHIND_BUBBLES
    const scale = placeOnScreen(this.object, camera, x / camera.aspect, y, depth)
    this.object.scale.setScalar(SIZE * scale)
    this.spin += SPIN_SPEED * dt
    this.object.rotateY(this.spin)
  }

  /** Tilts the direction up to the horizon if it points into the moon. */
  private raiseToHorizon(eye: THREE.Vector3) {
    const { moonRadius } = config.world
    const { direction, toMoon, playerPosition } = this
    toMoon.set(playerPosition.x, -moonRadius, playerPosition.z).sub(eye)
    const horizon = Math.asin(Math.min(1, moonRadius / toMoon.length()))
    if (direction.angleTo(toMoon) >= horizon) return

    toMoon.normalize()
    direction.addScaledVector(toMoon, -direction.dot(toMoon)).normalize()
    direction.multiplyScalar(Math.sin(horizon)).addScaledVector(toMoon, Math.cos(horizon))
  }
}

/** Two tall pyramids joined at the base, 2 high, with a flat shade on each facet. */
function diamondGeometry(): THREE.BufferGeometry {
  const positions: number[] = []
  const colors: number[] = []
  const color = new THREE.Color()
  for (let side = 0; side < SIDES; side++) {
    const [a, b] = [side, side + 1].map((i) => {
      const angle = (i / SIDES) * Math.PI * 2
      return [Math.sin(angle) * SLIMNESS, 0, Math.cos(angle) * SLIMNESS]
    })
    positions.push(...a, ...b, 0, 1, 0, ...b, ...a, 0, -1, 0)
    for (const shade of [SHADES[side], SHADES[(side + 3) % SIDES]]) {
      color.setHex(shade)
      for (let corner = 0; corner < 3; corner++) colors.push(color.r, color.g, color.b)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}
