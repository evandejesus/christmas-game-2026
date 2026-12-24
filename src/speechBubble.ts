import * as THREE from 'three'
import { config } from './config.ts'
import { bendAroundMoon, isBehindMoon } from './moon.ts'
import { GLYPH_HEIGHT, GLYPH_WIDTH, drawGlyph, toFontText } from './pixelFont.ts'
import { FRONT_DEPTH, depthBehindPlayer, depthOf, placeOnScreen } from './screenPlacement.ts'

/** The outline and tail are drawn in blocks of this many pixels, chunkier than the lettering. */
const BLOCK = 2
const PADDING_X = 5
const PADDING_Y = 4
const LINE_GAP = 3
const LETTER_GAP = 1
const INK = '#000000'
const PAPER = '#ffffff'
const SHADOW = 'rgba(0, 0, 0, 0.35)'

/** Blocks of the tail, starting over the bottom outline: # is outline, o is inside. */
const TAIL = [
  '#ooo#..',
  '#ooo#..',
  '.#oo#..',
  '..#oo#.',
  '...###.',
  '......#',
]
const TAIL_WIDTH = TAIL[0].length * BLOCK
const TAIL_DROP = (TAIL.length - 1) * BLOCK

/** A pixel-art word bubble that floats over a character. Hidden until say() is called. */
export class SpeechBubble {
  readonly object: THREE.Mesh
  private canvas = document.createElement('canvas')
  private context = this.canvas.getContext('2d')!
  private texture = new THREE.CanvasTexture(this.canvas)
  private speaker: THREE.Object3D
  private height: number
  private playerPosition: THREE.Vector3
  private anchor = new THREE.Vector3()
  private tip = { x: 0, y: 0 }
  private speaking = false
  private remaining = Infinity
  private upcoming: string[] = []
  private secondsEach = 0

  /** `height` is how far above the speaker's feet the tail points. */
  constructor(speaker: THREE.Object3D, height: number, playerPosition: THREE.Vector3) {
    this.speaker = speaker
    this.height = height
    this.playerPosition = playerPosition
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.texture.magFilter = THREE.NearestFilter
    this.texture.minFilter = THREE.NearestFilter
    this.texture.generateMipmaps = false
    this.object = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false }),
    )
    this.object.visible = false
  }

  /** Shows text, replacing any already showing. Without `seconds` it stays until hide(). */
  say(text: string, seconds = Infinity) {
    this.upcoming = []
    this.show(text, seconds)
  }

  /** Shows several lines one after another. */
  sayInOrder(lines: string[], secondsEach: number) {
    this.upcoming = lines.slice(1)
    this.secondsEach = secondsEach
    this.show(lines[0], secondsEach)
  }

  /** Moves on to the next line, or hides after the last one. */
  next() {
    const line = this.upcoming.shift()
    if (line === undefined) this.hide()
    else this.show(line, this.secondsEach)
  }

  /** Time until the last line ends. */
  get secondsLeft(): number {
    return this.speaking ? this.remaining + this.upcoming.length * this.secondsEach : 0
  }

  private show(text: string, seconds: number) {
    this.draw(wrap(toFontText(text), config.dialog.maxLineLength))
    // A texture can't change size once uploaded, so each line needs a fresh one.
    this.texture.dispose()
    this.texture.needsUpdate = true
    this.remaining = seconds
    this.speaking = true
  }

  hide() {
    this.speaking = false
    this.upcoming = []
    this.object.visible = false
  }

  /** Call after the camera has moved. `gameCanvas` sets the pixel size, so the lettering stays sharp. */
  update(dt: number, camera: THREE.PerspectiveCamera, gameCanvas: HTMLCanvasElement) {
    if (!this.speaking) return
    this.remaining -= dt
    if (this.remaining <= 0) this.next()
    if (!this.speaking) return

    this.anchor.copy(this.speaker.position)
    this.anchor.y += this.height
    bendAroundMoon(this.anchor, this.playerPosition)
    camera.updateMatrixWorld()
    const hidden = isBehindMoon(this.anchor, camera.position, this.playerPosition)
    const speakerDepth = depthOf(this.anchor, camera)
    this.anchor.project(camera)
    const onScreen =
      Math.abs(this.anchor.x) <= 1 && Math.abs(this.anchor.y) <= 1 && Math.abs(this.anchor.z) <= 1
    this.object.visible = !hidden && onScreen
    if (!this.object.visible) return

    // Positions are whole game pixels, and the bubble is nudged to stay inside the window.
    const { width, height } = this.canvas
    const x = Math.round(((this.anchor.x + 1) / 2) * gameCanvas.width) - this.tip.x
    const y = Math.round(((1 - this.anchor.y) / 2) * gameCanvas.height) - this.tip.y
    const left = THREE.MathUtils.clamp(x, 1, Math.max(1, gameCanvas.width - width - 1))
    const top = THREE.MathUtils.clamp(y, 1, Math.max(1, gameCanvas.height - height - 1))

    const behindPlayer = depthBehindPlayer(this.playerPosition, camera)
    const depth = speakerDepth > behindPlayer ? behindPlayer : FRONT_DEPTH
    const centreX = ((left + width / 2) / gameCanvas.width) * 2 - 1
    const centreY = 1 - ((top + height / 2) / gameCanvas.height) * 2
    const scale = placeOnScreen(this.object, camera, centreX, centreY, depth)
    const pixel = (2 / gameCanvas.height) * scale
    this.object.scale.set(width * pixel, height * pixel, 1)
  }

  private draw(lines: string[]) {
    const letters = Math.max(...lines.map((line) => line.length))
    const textWidth = letters * (GLYPH_WIDTH + LETTER_GAP) - LETTER_GAP
    const textHeight = lines.length * (GLYPH_HEIGHT + LINE_GAP) - LINE_GAP
    // Leaves room for the tail on very short lines.
    const width = Math.max(textWidth + (BLOCK + PADDING_X) * 2, TAIL_WIDTH + BLOCK * 6)
    const height = textHeight + (BLOCK + PADDING_Y) * 2
    const tailX = Math.round((width * 0.6) / BLOCK) * BLOCK - BLOCK * 2
    const tailY = height - BLOCK

    this.canvas.width = width + BLOCK
    this.canvas.height = height + TAIL_DROP + BLOCK
    this.tip = { x: tailX + TAIL_WIDTH - BLOCK / 2, y: tailY + TAIL.length * BLOCK }

    this.drawShape(BLOCK, BLOCK, width, height, tailX, tailY, SHADOW, SHADOW)
    this.drawShape(0, 0, width, height, tailX, tailY, INK, PAPER)

    this.context.fillStyle = INK
    lines.forEach((line, row) => {
      const lineWidth = line.length * (GLYPH_WIDTH + LETTER_GAP) - LETTER_GAP
      const x = Math.round((width - lineWidth) / 2)
      const y = BLOCK + PADDING_Y + row * (GLYPH_HEIGHT + LINE_GAP)
      ;[...line].forEach((char, i) => drawGlyph(this.context, char, x + i * (GLYPH_WIDTH + LETTER_GAP), y))
    })
  }

  private drawShape(
    x: number, y: number, width: number, height: number,
    tailX: number, tailY: number, outline: string, inside: string,
  ) {
    const fill = (color: string, left: number, top: number, w: number, h: number) => {
      // Clearing first stops overlapping see-through pieces of the shadow from adding up.
      this.context.clearRect(x + left, y + top, w, h)
      this.context.fillStyle = color
      this.context.fillRect(x + left, y + top, w, h)
    }
    // Stepped corners: each row further from the edge is one block wider.
    for (const [color, inset] of [[outline, 0], [inside, BLOCK]] as const) {
      const steps = inset === 0 ? 2 : 1
      for (let step = steps; step >= 0; step--) {
        const side = inset + step * BLOCK
        const end = inset + (steps - step) * BLOCK
        fill(color, side, end, width - side * 2, height - end * 2)
      }
    }
    TAIL.forEach((row, rowIndex) => {
      ;[...row].forEach((cell, column) => {
        if (cell === '.') return
        fill(cell === '#' ? outline : inside, tailX + column * BLOCK, tailY + rowIndex * BLOCK, BLOCK, BLOCK)
      })
    })
  }
}

/** Breaks text into lines at spaces, and splits any single word that is too long to fit. */
function wrap(text: string, maxLength: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (let word of paragraph.split(/\s+/)) {
      if (line && line.length + 1 + word.length > maxLength) {
        lines.push(line)
        line = ''
      }
      while (word.length > maxLength) {
        lines.push(word.slice(0, maxLength))
        word = word.slice(maxLength)
      }
      line = line && word ? `${line} ${word}` : line || word
    }
    lines.push(line)
  }
  return lines
}
