import * as THREE from 'three'

/** Depth that puts something in front of everything else in the scene. */
export const FRONT_DEPTH = 2
/** Clears the back of the player's head, but stays nearer than the ground beyond. */
const BEHIND_PLAYER = 0.6
const PLAYER_MIDDLE = 1.2

const point = new THREE.Vector3()

/** How far in front of the camera a world position is. */
export function depthOf(position: THREE.Vector3, camera: THREE.Camera): number {
  return -point.copy(position).applyMatrix4(camera.matrixWorldInverse).z
}

/** Depth just behind the player, so only the player can cover what is drawn there. */
export function depthBehindPlayer(playerPosition: THREE.Vector3, camera: THREE.Camera): number {
  point.copy(playerPosition).y += PLAYER_MIDDLE
  return depthOf(point, camera) + BEHIND_PLAYER
}

/**
 * Puts an object at a screen position, facing the camera, and returns the scale that makes one
 * unit cover half the screen's height. x and y run from -1 to 1 across the screen.
 */
export function placeOnScreen(
  object: THREE.Object3D, camera: THREE.PerspectiveCamera, x: number, y: number, depth: number,
): number {
  const scale = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  object.position.set(x * camera.aspect * scale, y * scale, -depth).applyMatrix4(camera.matrixWorld)
  object.quaternion.copy(camera.quaternion)
  return scale
}
