import * as THREE from 'three'
import greetingUrl from './assets/title-english.png'
import glassBreakUrl from './assets/minecraft-glass-break.mp3'
import './style.css'
import { FollowCamera } from './camera.ts'
import { ChatterSound } from './chatterSound.ts'
import { ChatterTeeth } from './chatterTeeth.ts'
import { config } from './config.ts'
import { Input } from './input.ts'
import { Jumpscare } from './jumpscare.ts'
import { Marker } from './marker.ts'
import { Player } from './player.ts'
import { RetroRenderer } from './retro.ts'
import { SoundEffect, createTone } from './soundEffect.ts'
import { SpeechBubble } from './speechBubble.ts'
import { TitleImage } from './titleImage.ts'
import { TitleScreen } from './titleScreen.ts'
import { isTouchDevice, TouchControls } from './touchControls.ts'
import { World } from './world.ts'

const OPENING_LINES = isTouchDevice()
  ? ['catch me', 'left side: drag to move', 'right side: drag to look']
  : ['catch me', 'use the arrow keys to move']

/** Caps the step after a stall, such as a backgrounded tab, so the player doesn't leap. */
const MAX_STEP = 0.05

const retro = new RetroRenderer()
document.querySelector<HTMLDivElement>('#app')!.append(retro.canvas)

const input = new Input(window, retro.canvas)
const touchControls = isTouchDevice() ? new TouchControls(input, retro.canvas) : null
const player = new Player()
const world = new World(player.position)
const followCamera = new FollowCamera(player.position)
const chatterTeeth = new ChatterTeeth(player.position)
const marker = new Marker(chatterTeeth.object, 1.3, player.position)
world.scene.add(player.object, chatterTeeth.object, marker.object)

const playerBubble = new SpeechBubble(player.object, 1.95, player.position)
const chatterTeethBubble = new SpeechBubble(chatterTeeth.object, 1.05, player.position)

world.scene.add(playerBubble.object, chatterTeethBubble.object)

const jumpscare = new Jumpscare()
const title = new TitleScreen()
const greeting = new TitleImage(greetingUrl, 'Merry Christmas Sam', 338)
greeting.element.id = 'greeting'
greeting.element.hidden = true
document.body.append(greeting.element)
chatterTeeth.taunt(Infinity)

function startOpening() {
  title.dismiss()
  chatterTeethBubble.sayInOrder(OPENING_LINES, config.chatterTeeth.openingLineTime)
  chatterTeeth.taunt(chatterTeethBubble.secondsLeft)
}

const listener = new THREE.AudioListener()
followCamera.camera.add(listener)
const chatterSound = new ChatterSound(listener)
chatterTeeth.object.add(chatterSound.audio)

const { volume, tonePitch, toneVolume, duration } = config.jumpscare
const glassBreak = new SoundEffect(listener, glassBreakUrl, volume)
const ringing = new SoundEffect(listener, createTone(listener.context, tonePitch, duration), toneVolume)
chatterTeeth.onCaught = () => {
  jumpscare.start()
  glassBreak.play()
  ringing.play()
}

// Browsers keep sound off until the page is clicked or a key is pressed. iOS Safari's unlock
// heuristic doesn't reliably honour 'pointerdown', so the first tap on a touch device could fail
// to resume the context, leaving the opening line silent until a later, differently-typed gesture
// (such as the tap that advances to the next line) happened to succeed instead.
for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, () => void listener.context.resume())
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) void listener.context.suspend()
  else void listener.context.resume()
})

const hint = document.querySelector<HTMLDivElement>('#hint')!
if (touchControls) hint.textContent = 'Drag left to move · drag right to look around'

function resize() {
  retro.resize(window.innerWidth, window.innerHeight)
  followCamera.resize(retro.canvas.width, retro.canvas.height)
  jumpscare.resize(retro.canvas.width, retro.canvas.height)
  title.resize(retro.canvas)
  greeting.resize(retro.canvas)
}
window.addEventListener('resize', resize)
// iOS Safari resizes the visual viewport, not the window, when its toolbar hides or shows.
window.visualViewport?.addEventListener('resize', resize)
resize()

let previousTime: number | undefined
retro.start([{ scene: world.scene, camera: followCamera.camera }, jumpscare], (time) => {
  const dt = Math.min((time - (previousTime ?? time)) / 1000, MAX_STEP)
  previousTime = time

  followCamera.look(input.consumeLook())
  if (input.consumeSkip()) {
    if (title.active) startOpening()
    else if (chatterTeeth.taunting) {
      chatterTeethBubble.next()
      chatterTeeth.taunt(chatterTeethBubble.secondsLeft)
    }
  }
  input.movementLocked = chatterTeeth.taunting || jumpscare.active
  player.update(dt, input, followCamera.yaw)
  world.update()
  chatterTeeth.update(dt, player.position)
  chatterSound.update(chatterTeeth.chattering && !title.active, chatterTeeth.jawTime)
  followCamera.update(dt, player.position)
  marker.update(dt, followCamera.camera)
  playerBubble.update(dt, followCamera.camera, retro.canvas)
  chatterTeethBubble.update(dt, followCamera.camera, retro.canvas)
  jumpscare.update(dt)
  greeting.element.hidden = !jumpscare.showsGreeting
  const engaged = touchControls ? touchControls.hasEngaged : document.pointerLockElement !== null
  hint.hidden = engaged || jumpscare.active || title.active
  if (jumpscare.active) retro.render(jumpscare.scene, jumpscare.camera)
  else retro.render(world.scene, followCamera.camera)
})
