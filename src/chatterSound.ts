import * as THREE from 'three'
import { config } from './config.ts'

const CLACKS_PER_LOOP = 24

/** Clack's chattering: a loop of plastic clacks that gets louder and pans as you get near. */
export class ChatterSound {
  /** Add this to the object the sound should come from. */
  readonly audio: THREE.PositionalAudio

  constructor(listener: THREE.AudioListener) {
    this.audio = new THREE.PositionalAudio(listener)
    this.audio.setBuffer(createClackLoop(listener.context))
    this.audio.setLoop(true)
    this.audio.setRefDistance(config.chatterTeeth.soundDistance)
    this.audio.setVolume(config.chatterTeeth.volume)
  }

  /** `time` is the jaw's animation clock, so each clack lands as the teeth meet. */
  update(chattering: boolean, time: number) {
    if (this.audio.context.state !== 'running') return
    if (chattering && !this.audio.isPlaying) {
      this.audio.offset = time % this.audio.buffer!.duration
      this.audio.play()
    } else if (!chattering && this.audio.isPlaying) {
      this.audio.stop()
    }
  }
}

function createClackLoop(context: BaseAudioContext): AudioBuffer {
  const { chompsPerSecond } = config.chatterTeeth
  const rate = context.sampleRate
  const length = Math.round((CLACKS_PER_LOOP / chompsPerSecond) * rate)
  const buffer = context.createBuffer(1, length, rate)
  const samples = buffer.getChannelData(0)

  const addHit = (at: number, loudness: number, pitch: number) => {
    const start = Math.round(at * rate)
    const count = Math.round(0.045 * rate)
    for (let i = 0; i < count; i++) {
      const t = i / rate
      const body =
        Math.sin(2 * Math.PI * 1150 * pitch * t) * Math.exp(-t * 130) +
        Math.sin(2 * Math.PI * 2370 * pitch * t) * Math.exp(-t * 190) * 0.7 +
        Math.sin(2 * Math.PI * 3910 * pitch * t) * Math.exp(-t * 280) * 0.4
      const snap = (Math.random() * 2 - 1) * Math.exp(-t * 900)
      // Wraps round the end, so the loop has no seam.
      samples[(start + i) % length] += (body + snap) * loudness
    }
  }

  for (let i = 0; i < CLACKS_PER_LOOP; i++) {
    const at = i / chompsPerSecond
    const pitch = 0.92 + Math.random() * 0.16
    addHit(at, 0.3 + Math.random() * 0.1, pitch)
    // A quieter rattle just after, as the jaws bounce.
    addHit(at + 0.016 + Math.random() * 0.008, 0.1, pitch * 1.2)
  }
  return buffer
}
