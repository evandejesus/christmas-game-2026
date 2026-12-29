import titleUrl from './assets/title.png'
import { GLYPH_HEIGHT, GLYPH_WIDTH, drawGlyph, toFontText } from './pixelFont.ts'
import { TitleImage } from './titleImage.ts'
import { isTouchDevice } from './touchControls.ts'

const TITLE_WIDTH = 330
const PROMPT = isTouchDevice() ? 'Tap to start' : 'Press Enter'
const PROMPT_SCALE = 2

/** The title and a blinking prompt, laid over the game until dismissed. */
export class TitleScreen {
  private element = document.createElement('div')
  private title = new TitleImage(titleUrl, 'Teeth Chase. Merry Christmas Sam', TITLE_WIDTH)
  private prompt = createPrompt()

  constructor() {
    this.element.id = 'title'
    this.element.append(this.title.element, this.prompt)
    document.body.append(this.element)
  }

  get active(): boolean {
    return this.element.isConnected
  }

  dismiss() {
    this.element.remove()
  }

  resize(gameCanvas: HTMLCanvasElement) {
    this.title.resize(gameCanvas)
    const pixel = this.title.element.clientWidth / TITLE_WIDTH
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
