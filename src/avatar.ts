import * as THREE from 'three'
import { config } from './config.ts'
import { createFaceTexture } from './textures.ts'

/** Height the parts below are modelled at, before scaling to config.player.height. */
const MODEL_HEIGHT = 1.8
const ARM_RADIANS_PER_METRE = 1.2
const MAX_ARM_SWING = 0.5
/** Forward tilt at full speed, in radians. */
const MAX_LEAN = 0.22
const HOVER_BOB = 0.025
const HEAD_Y = 1.42
const HEAD_SCALE = 1.9
/** Sides on the main round parts. Kept low so the outline stays angular. */
const SIDES = 12
/** Half the opening in the hair around the face: two sides, so the hair pieces share corners. */
const FACE_OPENING = (Math.PI * 4) / SIDES

const material = (color: number) => new THREE.MeshLambertMaterial({ color })

const skin = material(0xe3ad8b)
const shell = material(0xffffff)

function part(
  geometry: THREE.BufferGeometry,
  surface: THREE.Material,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, surface)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  return mesh
}

/** An original hovering robot with an oval body. She faces -Z, so her left side is -X. */
export class Avatar {
  readonly object = new THREE.Group()
  /** Holds every part so bobbing and leaning don't disturb the player's position. */
  private figure = new THREE.Group()
  private leftArm = createArm(-1)
  private rightArm = createArm(1)
  private time = 0
  private stride = 0
  private swing = 0

  constructor() {
    this.object.scale.setScalar(config.player.height / MODEL_HEIGHT)
    this.figure.add(createBody(), createHead(), this.leftArm, this.rightArm)
    this.object.add(this.figure)
  }

  animate(dt: number, speed: number, grounded: boolean) {
    this.time += dt
    this.stride += speed * ARM_RADIANS_PER_METRE * dt

    const run = Math.min(1, speed / config.player.moveSpeed)
    // const targetSwing = grounded ? Math.sin(this.stride) * run * MAX_ARM_SWING : 0
    // this.swing = THREE.MathUtils.damp(this.swing, targetSwing, 20, dt)
    // this.leftArm.rotation.x = -this.swing
    // this.rightArm.rotation.x = this.swing

    this.figure.position.y = Math.sin(this.time * 2.5) * HOVER_BOB
    this.figure.rotation.x = THREE.MathUtils.damp(this.figure.rotation.x, -run * MAX_LEAN, 10, dt)
  }
}

function createBody(): THREE.Mesh {
  return part(new THREE.SphereGeometry(0.25, SIDES, 8).scale(1, 1.72, 1), shell, 0, 0.72, 0)
}

/** Oversized head and hair, for toy-like proportions. */
function createHead(): THREE.Group {
  const head = new THREE.Group()
  head.position.y = HEAD_Y
  head.scale.setScalar(HEAD_SCALE)

  const faceWidth = 1.9
  const faceTop = 0.95
  const faceHeight = 1.35
  // Slightly larger than the head and more finely divided, so the head never pokes through it.
  const faceGeometry = new THREE.SphereGeometry(
    0.154, 12, 8,
    Math.PI * 1.5 - faceWidth / 2, faceWidth, faceTop, faceHeight,
  )
  const face = new THREE.Mesh(
    faceGeometry.scale(0.92, 1.12, 0.95),
    new THREE.MeshBasicMaterial({ map: createFaceTexture(), alphaTest: 0.5 }),
  )

  head.add(
    part(new THREE.SphereGeometry(0.15, SIDES, 8).scale(0.92, 1.12, 0.95), skin, 0, 0, 0),
    face,
    createHair(),
  )
  return head
}

function createHair(): THREE.Group {
  const purple = material(0x8e35d6)
  const brown = material(0x170f0a)
  purple.side = THREE.DoubleSide
  brown.side = THREE.DoubleSide

  const hair = new THREE.Group()
  const sideLength = Math.PI - FACE_OPENING

  // Three.js measures sphere angles from -X and cylinder angles from +Z, so the starts differ.
  const halves = [
    { surface: purple, capStart: -Math.PI / 2, sideStart: Math.PI + FACE_OPENING },
    { surface: brown, capStart: Math.PI / 2, sideStart: 0 },
  ]
  for (const { surface, capStart, sideStart } of halves) {
    const cap = new THREE.SphereGeometry(0.178, SIDES / 2, 3, capStart, Math.PI, 0, Math.PI * 0.36)
    const crown = new THREE.SphereGeometry(
      0.178, SIDES / 2 - 2, 1,
      surface === purple ? capStart + FACE_OPENING : capStart, sideLength,
      Math.PI * 0.36, Math.PI * 0.14,
    )
    const lengths = new THREE.CylinderGeometry(0.178, 0.195, 0.24, SIDES / 2 - 2, 1, true, sideStart, sideLength)
    hair.add(
      part(cap, surface, 0, 0.02, 0),
      part(crown, surface, 0, 0.02, 0),
      part(lengths, surface, 0, -0.1, 0),
    )
  }
  return hair
}

/** Origin is at the shoulder so the arm swings from there. */
function createArm(side: number): THREE.Group {
  const arm = new THREE.Group()
  arm.position.set(side * 0.22, 0.97, 0)
  arm.rotation.z = side * 0.45
  arm.add(
    part(new THREE.CylinderGeometry(0.045, 0.05, 0.28, 8), shell, 0, -0.12, 0),
    part(new THREE.SphereGeometry(0.08, 8, 6), shell, 0, -0.3, 0),
  )
  return arm
}
