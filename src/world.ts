import * as THREE from 'three'
import { config } from './config.ts'
import { wrapAroundMoon } from './moon.ts'
import { createEarthTexture, createMoonTexture, seededRandom } from './textures.ts'

/** Metres between the points where the ground can bend. */
const SURFACE_SEGMENT = 2
/** Metres covered by one repeat of the moon texture. */
const SURFACE_TILE = 60
const EARTH_RADIUS = 150
const STAR_DISTANCE = 900
const STAR_COUNT = 1200
/** Metres from the player that shadows reach. Beyond this the ground is mostly over the horizon. */
const SHADOW_REACH = 24
const SHADOW_MAP_SIZE = 2048

/**
 * Direction the sunlight travels from, shared by the light and the sun's disc in the sky so the
 * two always agree: shadows fall away from wherever the sun appears to be. Kept under about 35
 * degrees of elevation, the most the follow camera's pitch limit ever points at, or the sun would
 * sit in a patch of sky nobody can ever look at.
 */
const SUN_OFFSET = new THREE.Vector3(30, 21, 20)
const SUN_DISTANCE = 750
const SUN_RADIUS = 45

export class World {
  readonly scene = new THREE.Scene()
  private sun = new Sun()
  private playerPosition: THREE.Vector3

  /** The moon curves away from playerPosition, which is read afresh every frame. */
  constructor(playerPosition: THREE.Vector3) {
    this.playerPosition = playerPosition
    this.scene.background = new THREE.Color(0x000000)
    this.scene.add(
      createSurface(playerPosition),
      createStars(),
      createEarth(),
      createSun(),
      new THREE.HemisphereLight(0xcdd8f0, 0x8a8a92, 1.3),
      this.sun.light,
      this.sun.light.target,
    )
    this.update()
  }

  /** Call after the player has moved. */
  update() {
    this.sun.follow(this.playerPosition)
  }
}

function createSurface(center: THREE.Vector3): THREE.Mesh {
  const { groundSize, moonRadius } = config.world
  // Reaches a quarter of the way round the moon from anywhere the player can stand.
  const size = groundSize + Math.PI * moonRadius
  const texture = createMoonTexture()
  texture.repeat.setScalar(size / SURFACE_TILE)

  const material = wrapAroundMoon(new THREE.MeshLambertMaterial({ map: texture }), center)
  const segments = Math.ceil(size / SURFACE_SEGMENT)
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(size, size, segments, segments), material)
  surface.rotation.x = -Math.PI / 2
  surface.receiveShadow = true
  surface.frustumCulled = false
  return surface
}

function createStars(): THREE.Points {
  const random = seededRandom(41)
  const positions: number[] = []
  const colors: number[] = []
  for (let i = 0; i < STAR_COUNT; i++) {
    const y = random() * 2 - 1
    const angle = random() * Math.PI * 2
    const flat = Math.sqrt(1 - y * y)
    positions.push(
      Math.cos(angle) * flat * STAR_DISTANCE,
      y * STAR_DISTANCE,
      Math.sin(angle) * flat * STAR_DISTANCE,
    )
    const brightness = 0.25 + 0.75 * random() ** 3
    colors.push(brightness, brightness, brightness)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ size: 1, sizeAttenuation: false, vertexColors: true }),
  )
}

function createEarth(): THREE.Group {
  const texture = createEarthTexture()
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_RADIUS, 12, 8),
    new THREE.MeshLambertMaterial({
      map: texture,
      // Keeps the side facing away from the sun readable.
      emissive: 0xffffff,
      emissiveMap: texture,
      emissiveIntensity: 0.2,
    }),
  )
  // Turns Africa and the Atlantic towards the player's starting point.
  globe.rotation.y = -Math.PI / 2 + 0.2

  const earth = new THREE.Group()
  earth.position.set(-170, 85, -600)
  earth.rotation.z = 0.3
  earth.add(globe)
  return earth
}

/** The sun's disc, fixed in the sky like the stars so it doesn't shift as the player walks. */
function createSun(): THREE.Mesh {
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(SUN_RADIUS, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff6d2 }),
  )
  sun.position.copy(SUN_OFFSET).normalize().multiplyScalar(SUN_DISTANCE)
  sun.frustumCulled = false
  return sun
}

/** Sunlight whose shadow map covers only the area around the player, to keep shadows sharp. */
class Sun {
  readonly light = new THREE.DirectionalLight(0xfffaf0, 3)
  private offset = SUN_OFFSET
  private toWorld = new THREE.Quaternion()
  private toLight = new THREE.Quaternion()

  constructor() {
    const { shadow } = this.light
    this.light.castShadow = true
    shadow.mapSize.setScalar(SHADOW_MAP_SIZE)
    shadow.camera.left = -SHADOW_REACH
    shadow.camera.right = SHADOW_REACH
    shadow.camera.top = SHADOW_REACH
    shadow.camera.bottom = -SHADOW_REACH
    shadow.camera.far = this.offset.length() + SHADOW_REACH * 2

    this.toWorld.setFromRotationMatrix(
      new THREE.Matrix4().lookAt(this.offset, new THREE.Vector3(), this.light.up),
    )
    this.toLight.copy(this.toWorld).invert()
  }

  follow(position: THREE.Vector3) {
    // Moving by whole shadow pixels stops the edges of shadows from shimmering.
    const pixel = (SHADOW_REACH * 2) / SHADOW_MAP_SIZE
    const target = this.light.target.position.copy(position).applyQuaternion(this.toLight)
    target.x = Math.round(target.x / pixel) * pixel
    target.y = Math.round(target.y / pixel) * pixel
    target.applyQuaternion(this.toWorld)
    this.light.position.copy(target).add(this.offset)
  }
}
