import * as THREE from 'three'

/** Anything quieter than this at the start of a recording counts as silence. */
const SILENCE = 0.02

/** A sound played at the same volume wherever the player is. */
export class SoundEffect {
  private audio: THREE.Audio

  constructor(listener: THREE.AudioListener, source: string | AudioBuffer, volume: number) {
    this.audio = new THREE.Audio(listener)
    this.audio.setVolume(volume)
    if (typeof source === 'string') new THREE.AudioLoader().load(source, (buffer) => this.setBuffer(buffer))
    else this.setBuffer(source)
  }

  private setBuffer(buffer: AudioBuffer) {
    this.audio.setBuffer(buffer)
    // Skips any silent lead-in, so the sound lands the moment it's played.
    this.audio.offset = soundStart(buffer)
  }

  /** Plays from the start. Does nothing if the file hasn't loaded yet. */
  play() {
    if (!this.audio.buffer) return
    if (this.audio.isPlaying) this.audio.stop()
    this.audio.play()
  }
}

/** Seconds until the first audible sample. */
function soundStart(buffer: AudioBuffer): number {
  const first = buffer.getChannelData(0).findIndex((sample) => Math.abs(sample) > SILENCE)
  return Math.max(0, first) / buffer.sampleRate
}

/** A pure tone that starts at full strength and fades to nothing. */
export function createTone(context: BaseAudioContext, pitch: number, seconds: number): AudioBuffer {
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.round(seconds * rate), rate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) {
    const fade = (1 - i / samples.length) ** 2
    samples[i] = Math.sin((2 * Math.PI * pitch * i) / rate) * fade
  }
  return buffer
}
