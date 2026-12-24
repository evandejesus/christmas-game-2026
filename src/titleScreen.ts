import titleUrl from './assets/title.png'
import { GLYPH_HEIGHT, GLYPH_WIDTH, drawGlyph, toFontText } from './pixelFont.ts'

/** Size of title.png in game pixels. */
const TITLE_WIDTH = 330
const PROMPT = 'Press Enter'
const PROMPT_SCALE = 2

/** The title and a blinking prompt, laid over the game until dismissed. */
export class TitleScreen {
  private element = document.createElement('div')
  private title = new Image()
  private prompt = createPrompt()

  constructor() {
    this.element.id = 'title'
    this.title.src = titleUrl
    this.title.alt = 'Teeth Chase. Merry Christmas Sam'
    this.element.append(this.title, this.prompt)
    document.body.append(this.element)
  }

  get active(): boolean {
    return this.element.isConnected
  }

  dismiss() {
    this.element.remove()
  }

  /** Matches the title's pixels to the game's, shrinking to fit narrow windows. */
  resize(gameCanvas: HTMLCanvasElement) {
    const gamePixel = parseFloat(gameCanvas.style.width) / gameCanvas.width
    const pixel = Math.min(gamePixel, (window.innerWidth * 0.94) / TITLE_WIDTH)
    this.title.style.width = `${TITLE_WIDTH * pixel}px`
    this.prompt.style.width = `${this.prompt.width * pixel}px`
  }
}

function createPrompt(): HTMLCanvasElement {
  const text = [...toFontText(PROMPT)]
  const canvas = document.createElement('canvas')
  canvas.width = (text.length * (GLYPH_WIDTH + 1) + 1) * PROMPT_SCALE
  canvas.height = (GLYPH_HEIGHT + 2) * PROMPT_SCALE
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', PROMPT)
  const context = canvas.getContext('2d')!
  context.scale(PROMPT_SCALE, PROMPT_SCALE)

  const draw = (color: string, x: number, y: number) => {
    context.fillStyle = color
    text.forEach((char, i) => drawGlyph(context, char, 1 + i * (GLYPH_WIDTH + 1) + x, 1 + y))
  }
  // A black outline keeps it readable over the bright ground.
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) draw('#000000', x, y)
  draw('#8ff4ee', 0, 0)
  return canvas
}
