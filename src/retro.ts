import * as THREE from 'three'
import { config } from './config.ts'

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D image;
  uniform float levels;
  varying vec2 vUv;

  const float BAYER[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );

  void main() {
    vec3 color = sRGBTransferOETF(vec4(clamp(texture2D(image, vUv).rgb, 0.0, 1.0), 1.0)).rgb;
    ivec2 cell = ivec2(gl_FragCoord.xy) % 4;
    float threshold = (BAYER[cell.y * 4 + cell.x] + 0.5) / 16.0;
    gl_FragColor = vec4(floor(color * (levels - 1.0) + threshold) / (levels - 1.0), 1.0);
  }
`

/** Draws the scene at low resolution, then reduces it to a few colours with a dither pattern. */
export class RetroRenderer {
  private renderer = new THREE.WebGLRenderer({ antialias: false })
  private target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    magFilter: THREE.NearestFilter,
    minFilter: THREE.NearestFilter,
  })
  private screen = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        image: { value: this.target.texture },
        levels: { value: config.graphics.colorLevels },
      },
      depthTest: false,
      depthWrite: false,
    }),
  )
  private screenCamera = new THREE.Camera()

  constructor() {
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.BasicShadowMap
    this.screen.frustumCulled = false
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement
  }

  /** Fills the window, scaling by a whole number of screen pixels so every game pixel is the same size. */
  resize(windowWidth: number, windowHeight: number) {
    const ratio = window.devicePixelRatio
    const scale = Math.max(1, Math.round((windowHeight * ratio) / config.graphics.verticalResolution))
    // Rounded up, so the canvas may run slightly past the window but never leaves a gap.
    const width = Math.ceil((windowWidth * ratio) / scale)
    const height = Math.ceil((windowHeight * ratio) / scale)
    this.renderer.setSize(width, height, false)
    this.target.setSize(width, height)
    this.canvas.style.width = `${(width * scale) / ratio}px`
    this.canvas.style.height = `${(height * scale) / ratio}px`
  }

  /** Prepares the shaders before the first frame, so the game doesn't start with a hitch. */
  async start(views: { scene: THREE.Scene; camera: THREE.Camera }[], onFrame: (time: number) => void) {
    // Shaders depend on where they draw to, so each is prepared with its own target selected.
    this.renderer.setRenderTarget(this.target)
    const viewsReady = views.map(({ scene, camera }) => this.renderer.compileAsync(scene, camera))
    this.renderer.setRenderTarget(null)
    const screenReady = this.renderer.compileAsync(this.screen, this.screenCamera)
    await Promise.all([...viewsReady, screenReady])
    this.renderer.setAnimationLoop(onFrame)
  }

  render(scene: THREE.Scene, camera: THREE.Camera) {
    this.renderer.setRenderTarget(this.target)
    this.renderer.render(scene, camera)
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.screen, this.screenCamera)
  }
}
