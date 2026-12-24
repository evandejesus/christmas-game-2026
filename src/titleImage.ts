/** Pixel art lettering shown over the game. */
export class TitleImage {
  readonly element = new Image()
  private pixelWidth: number

  /** `pixelWidth` is the image file's width. */
  constructor(url: string, description: string, pixelWidth: number) {
    this.element.src = url
    this.element.alt = description
    this.pixelWidth = pixelWidth
  }

  /** Matches the lettering's pixels to the game's, shrinking to fit narrow windows. */
  resize(gameCanvas: HTMLCanvasElement) {
    const gamePixel = parseFloat(gameCanvas.style.width) / gameCanvas.width
    const width = Math.min(this.pixelWidth * gamePixel, window.innerWidth * 0.94)
    this.element.style.width = `${width}px`
  }
}
