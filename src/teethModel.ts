import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const JAW_RADIUS = 0.42
const JAW_BACK = 0.25
/** Height of the part of each tooth that sticks out of the gums. */
const TOOTH_HEIGHT = 0.09
const TOOTH_DEPTH = 0.06
/** Tooth widths from the front middle to the back. The upper front pair are the biggest. */
const UPPER_WIDTHS = [0.165, 0.125, 0.13, 0.11, 0.1, 0.095, 0.095]
const LOWER_WIDTHS = [0.117, 0.117, 0.117, 0.117, 0.117, 0.117, 0.117]
/** Where the two rows of teeth meet. The upper jaw hinges at this height. */
const BITE_Y = 0.47

/** Clack's body, facing -Z. Whoever owns it moves the parts. */
export class TeethModel {
  readonly figure = new THREE.Group()
  readonly upperJaw = new THREE.Group()
  readonly key = new THREE.Group()
  readonly boots: THREE.Mesh[] = []

  /** `material` makes the surface for each colour. */
  constructor(material: (color: number) => THREE.Material) {
    const gums = material(0xd81e59)
    const enamel = material(0xfffaf0)
    const mouth = material(0x5a0f3c)
    const tongue = material(0xff8f9c)
    const boot = material(0xffc928)
    const brass = material(0xc8922e)

    const add = (
      parent: THREE.Object3D,
      geometry: THREE.BufferGeometry,
      surface: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const mesh = new THREE.Mesh(geometry, surface)
      mesh.position.set(x, y, z)
      parent.add(mesh)
      return mesh
    }

    const lowerTop = BITE_Y - TOOTH_HEIGHT
    add(this.figure, jawGeometry(JAW_RADIUS, 0.18), gums, 0, lowerTop - 0.18, 0)
    add(this.figure, jawGeometry(JAW_RADIUS * 0.72, 0.02), mouth, 0, lowerTop, -0.04)
    add(this.figure, new THREE.SphereGeometry(0.2, 10, 6).scale(1, 0.4, 1.2), tongue, 0, lowerTop + 0.02, -0.07)
    add(this.figure, teethGeometry(LOWER_WIDTHS, 0.055, true), enamel, 0, BITE_Y, 0)

    // The hinge is at the back of the mouth, so parts inside are placed relative to it.
    this.upperJaw.position.set(0, BITE_Y, JAW_BACK)
    this.figure.add(this.upperJaw)
    const upper = new THREE.Group()
    upper.position.z = -JAW_BACK
    this.upperJaw.add(upper)
    add(upper, teethGeometry(UPPER_WIDTHS, 0.08, false), enamel, 0, 0, 0)
    add(upper, jawGeometry(JAW_RADIUS * 0.72, 0.02), mouth, 0, TOOTH_HEIGHT - 0.02, -0.04)
    add(upper, jawGeometry(JAW_RADIUS, 0.2), gums, 0, TOOTH_HEIGHT, 0)
    add(upper, domeGeometry(), gums, 0, TOOTH_HEIGHT + 0.2, 0)

    // Solid walls close the back of the mouth, with a round barrel where they pivot.
    const width = JAW_RADIUS * 2
    const wall = new THREE.BoxGeometry(width, TOOTH_HEIGHT, 0.08)
    add(this.figure, wall, gums, 0, BITE_Y - TOOTH_HEIGHT / 2, JAW_BACK - 0.04)
    add(this.upperJaw, wall, gums, 0, TOOTH_HEIGHT / 2, -0.04)
    const barrel = (radius: number, length: number) =>
      new THREE.CylinderGeometry(radius, radius, length, 10).rotateZ(Math.PI / 2)
    add(this.figure, barrel(0.05, width), gums, 0, BITE_Y, JAW_BACK - 0.03)
    add(this.figure, barrel(0.035, width + 0.05), brass, 0, BITE_Y, JAW_BACK - 0.03)
    for (const side of [-1, 1]) {
      this.boots.push(
        add(this.figure, new THREE.SphereGeometry(0.15, 10, 6).scale(0.85, 0.55, 1.4), boot, side * 0.2, 0.08, -0.06),
      )
    }

    this.key.position.set(0, lowerTop - 0.09, JAW_BACK)
    this.figure.add(this.key)
    add(this.key, knobGeometry(), brass, 0, 0, 0)
  }
}

/** The top of the head, cut off flat so it lines up with the back of the jaw. */
function domeGeometry(): THREE.BufferGeometry {
  const radius = JAW_RADIUS * 0.96
  const dome = new THREE.SphereGeometry(radius, 20, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1)
  const position = dome.getAttribute('position')
  for (let i = 0; i < position.count; i++) {
    position.setZ(i, Math.min(position.getZ(i), JAW_BACK))
  }
  dome.computeVertexNormals()
  return dome
}

/** A winding knob facing +Z. Its even bumps show it turning without ever looking lopsided. */
function knobGeometry(): THREE.BufferGeometry {
  const bumps = 6
  const disc = (radius: number, length: number, x: number, y: number, z: number) =>
    new THREE.CylinderGeometry(radius, radius, length, 10).rotateX(Math.PI / 2).translate(x, y, z)
  const pieces = [disc(0.03, 0.08, 0, 0, 0.04), disc(0.065, 0.06, 0, 0, 0.1)]
  for (let i = 0; i < bumps; i++) {
    const angle = (i / bumps) * Math.PI * 2
    pieces.push(disc(0.024, 0.06, Math.cos(angle) * 0.065, Math.sin(angle) * 0.065, 0.1))
  }
  return mergeGeometries(pieces)
}

/** A horseshoe-shaped slab, rounded at the front and rising from y = 0. */
function jawGeometry(radius: number, height: number): THREE.BufferGeometry {
  const outline = new THREE.Shape()
  outline.moveTo(radius, -JAW_BACK)
  // absarc drops the starting corner unless a line already leads to it.
  outline.lineTo(radius, 0)
  outline.absarc(0, 0, radius, 0, Math.PI, false)
  outline.lineTo(-radius, -JAW_BACK)
  return new THREE.ExtrudeGeometry(outline, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 10,
  }).rotateX(-Math.PI / 2)
}

/**
 * One row of teeth as a single mesh, biting edge at y = 0. The teeth taper into rounded roots that
 * lie over the front of the gums, so the gums show as points between them.
 */
function teethGeometry(halfWidths: number[], rootHeight: number, pointsUp: boolean): THREE.BufferGeometry {
  const teeth: THREE.BufferGeometry[] = []
  for (const side of [-1, 1]) {
    let along = 0
    halfWidths.forEach((width, index) => {
      // Shorter roots towards the back.
      const root = rootHeight * (1 - 0.06 * index)
      const tooth = toothGeometry(width, TOOTH_HEIGHT + root)
      if (pointsUp) tooth.rotateZ(Math.PI)
      placeOnJaw(tooth, side, along + width / 2)
      teeth.push(tooth)
      along += width
    })
  }
  return mergeGeometries(teeth)
}

/** A tooth facing +Z, with its biting edge at y = 0 and its root at the top. */
function toothGeometry(width: number, height: number): THREE.BufferGeometry {
  const bevel = 0.012
  const half = width / 2 - bevel
  const corner = half * 0.45
  const top = height - bevel
  const shoulder = TOOTH_HEIGHT * 0.95

  const outline = new THREE.Shape()
  outline.moveTo(-half + corner, bevel)
  outline.lineTo(half - corner, bevel)
  outline.quadraticCurveTo(half, bevel, half, bevel + corner)
  outline.lineTo(half, shoulder)
  outline.bezierCurveTo(half, shoulder + (top - shoulder) * 0.7, half * 0.5, top, 0, top)
  outline.bezierCurveTo(-half * 0.5, top, -half, shoulder + (top - shoulder) * 0.7, -half, shoulder)
  outline.lineTo(-half, bevel + corner)
  outline.quadraticCurveTo(-half, bevel, -half + corner, bevel)

  return new THREE.ExtrudeGeometry(outline, {
    depth: TOOTH_DEPTH,
    bevelSize: bevel,
    bevelThickness: 0.018,
    bevelSegments: 2,
    curveSegments: 4,
  }).translate(0, 0, -TOOTH_DEPTH)
}

/** Moves a tooth to a distance along the jaw, measured from the front middle towards one side. */
function placeOnJaw(tooth: THREE.BufferGeometry, side: number, along: number) {
  const curve = (Math.PI / 2) * JAW_RADIUS
  const angle = Math.min(along / JAW_RADIUS, Math.PI / 2)
  tooth.rotateY(Math.PI - side * angle)
  tooth.translate(
    side * Math.sin(angle) * JAW_RADIUS,
    0,
    -Math.cos(angle) * JAW_RADIUS + Math.max(0, along - curve),
  )
}
