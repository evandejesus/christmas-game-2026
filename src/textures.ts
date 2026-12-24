import * as THREE from 'three'

type Point = [number, number]

/** Repeatable random numbers, so the scenery looks the same on every load. */
export function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, context: canvas.getContext('2d')! }
}

function toTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestMipmapNearestFilter
  return texture
}

const CRATERS = 70
/** Clear ground kept between craters, in texture pixels. */
const CRATER_GAP = 5

/** Scatters craters so that none touch, even across the edges where the texture repeats. */
function placeCraters(size: number, random: () => number) {
  // The biggest go first, while there is still room for them.
  const radii = Array.from({ length: CRATERS }, () => 3 + 32 * random() ** 3).sort((a, b) => b - a)
  const placed: { x: number; y: number; radius: number }[] = []
  const wrapped = (distance: number) => Math.min(Math.abs(distance), size - Math.abs(distance))

  for (const radius of radii) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const x = random() * size
      const y = random() * size
      const clear = placed.every(
        (other) => Math.hypot(wrapped(x - other.x), wrapped(y - other.y)) >= radius + other.radius + CRATER_GAP,
      )
      if (!clear) continue
      placed.push({ x, y, radius })
      break
    }
  }
  return placed
}

/** Grainy grey dust with shaded craters. The edges match up, so it can be tiled. */
export function createMoonTexture(): THREE.CanvasTexture {
  const size = 512
  const { canvas, context } = createCanvas(size, size)
  const random = seededRandom(7)

  context.fillStyle = '#8f8f93'
  context.fillRect(0, 0, size, size)

  /** Draws at every wrapped position, so circles crossing an edge continue on the other side. */
  const drawCircle = (x: number, y: number, radius: number, fill: string | CanvasGradient) => {
    context.fillStyle = fill
    for (const offsetX of [-size, 0, size]) {
      for (const offsetY of [-size, 0, size]) {
        context.save()
        context.translate(x + offsetX, y + offsetY)
        context.beginPath()
        context.arc(0, 0, radius, 0, Math.PI * 2)
        context.fill()
        context.restore()
      }
    }
  }

  for (let i = 0; i < 24; i++) {
    const radius = 35 + random() * 70
    const shade = random() < 0.5 ? '55, 55, 65' : '205, 205, 200'
    const patch = context.createRadialGradient(0, 0, 0, 0, 0, radius)
    patch.addColorStop(0, `rgba(${shade}, 0.3)`)
    patch.addColorStop(1, `rgba(${shade}, 0)`)
    drawCircle(random() * size, random() * size, radius, patch)
  }
  for (const { x, y, radius } of placeCraters(size, random)) {
    drawCircle(x, y, radius, '#bcbcb8')
    // Shaded across the bowl, dark on the side nearest the sun, so it reads as a dip.
    const bowl = context.createLinearGradient(radius * 0.6, radius * 0.5, -radius * 0.6, -radius * 0.5)
    bowl.addColorStop(0, '#46464e')
    bowl.addColorStop(1, '#a2a2a2')
    drawCircle(x, y, radius * 0.82, bowl)
  }
  for (let i = 0; i < 26000; i++) {
    context.fillStyle = random() < 0.5 ? 'rgba(40, 40, 48, 0.16)' : 'rgba(235, 235, 230, 0.16)'
    context.fillRect(Math.floor(random() * size), Math.floor(random() * size), 1, 1)
  }

  const texture = toTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  return texture
}

/** Bold drawn-on features with a transparent background, laid over the front of the head. */
export function createFaceTexture(): THREE.CanvasTexture {
  const { canvas, context } = createCanvas(64, 64)
  const ellipse = (x: number, y: number, radiusX: number, radiusY: number, color: string) => {
    context.fillStyle = color
    context.beginPath()
    context.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2)
    context.fill()
  }

  context.lineCap = 'round'
  context.strokeStyle = '#17121a'
  context.lineWidth = 3
  for (const side of [-1, 1]) {
    const x = 32 + side * 14
    ellipse(x, 30, 4.5, 8, '#17121a')
    ellipse(x - 1.5, 26, 1.7, 2.4, '#ffffff')
    context.beginPath()
    context.moveTo(x + side * 3, 24)
    // context.lineTo(x + side * 8, 20)
    context.stroke()
  }
  // context.beginPath()
  // context.arc(32, 40, 5.5, 0.25, Math.PI - 0.25)
  // context.stroke()

  return toTexture(canvas)
}

/** Rough continent outlines as [longitude, latitude]. */
const CONTINENTS: Point[][] = [
  [[-165, 65], [-125, 70], [-85, 70], [-60, 55], [-68, 45], [-81, 28], [-97, 27], [-88, 15], [-79, 8], [-105, 21], [-123, 38], [-130, 55]],
  [[-79, 8], [-60, 9], [-35, -7], [-41, -22], [-57, -36], [-68, -54], [-74, -45], [-71, -18], [-81, -4]],
  [[-17, 15], [-6, 35], [11, 37], [32, 31], [43, 11], [51, 11], [40, -12], [33, -28], [19, -35], [12, -16], [9, 4], [-8, 5]],
  [[-9, 37], [-2, 49], [8, 57], [12, 65], [28, 71], [70, 72], [110, 75], [170, 67], [142, 52], [122, 38], [120, 24], [106, 10], [98, 16], [88, 22], [78, 8], [70, 22], [57, 26], [45, 13], [35, 30], [28, 39], [18, 41]],
  [[114, -22], [131, -12], [142, -11], [153, -27], [146, -39], [130, -32], [115, -34]],
  [[-55, 60], [-22, 70], [-30, 82], [-60, 80], [-70, 76]],
]

export function createEarthTexture(): THREE.CanvasTexture {
  const width = 256
  const height = 128
  const { canvas, context } = createCanvas(width, height)
  const random = seededRandom(23)
  const toX = (longitude: number) => ((longitude + 180) / 360) * width
  const toY = (latitude: number) => ((90 - latitude) / 180) * height

  context.fillStyle = '#1c5fae'
  context.fillRect(0, 0, width, height)

  context.fillStyle = '#4c8f45'
  context.strokeStyle = '#4c8f45'
  context.lineJoin = 'round'
  context.lineWidth = 2
  for (const outline of CONTINENTS) {
    context.beginPath()
    for (const [longitude, latitude] of outline) context.lineTo(toX(longitude), toY(latitude))
    context.closePath()
    context.fill()
    context.stroke()
  }

  context.fillStyle = '#c2a566'
  context.beginPath()
  context.ellipse(toX(12), toY(23), 14, 4, 0, 0, Math.PI * 2)
  context.fill()

  context.fillStyle = '#f4f8fb'
  context.fillRect(0, 0, width, toY(80))
  context.fillRect(0, toY(-72), width, height)

  context.fillStyle = '#dfe9f2'
  for (let i = 0; i < 26; i++) {
    context.beginPath()
    context.ellipse(
      random() * width, toY(65 - random() * 130),
      5 + random() * 10, 1 + random() * 1.5,
      (random() - 0.5) * 0.5, 0, Math.PI * 2,
    )
    context.fill()
  }
  return toTexture(canvas)
}
