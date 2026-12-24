/** Tunable gameplay values. Distances are in metres, times in seconds, angles in radians. */
export const config = {
  player: {
    /** How close the player's centre can get to an edge. */
    radius: 0.4,
    /** The avatar scales to this height. */
    height: 1.8,

    moveSpeed: 6,
    /** How quickly the player reaches moveSpeed. */
    acceleration: 45,
    /** How quickly the player stops when no key is held. */
    deceleration: 55,
    /** Fraction of acceleration and deceleration available while airborne (0 to 1). */
    airControl: 0.35,
    /** Higher turns to face the movement direction faster. */
    turnSharpness: 14,

    /** Peak height of a jump. */
    jumpHeight: 1.6,
    /** Higher makes jumps snappier without changing how high they go. */
    gravity: 25,
  },

  camera: {
    fov: 60,
    /** Distance from the point the camera looks at. */
    distance: 5.5,
    /** Height above the player's feet that the camera looks at. */
    lookHeight: 1.2,
    /** Higher follows more tightly; lower lags further behind. */
    followSharpness: 8,

    /** Radians turned per pixel of touchpad or mouse movement. */
    lookSensitivity: 0.004,
    /** Set to true to swap up and down when looking around. */
    invertY: false,
    /** Vertical angle: 0 is level with the player, higher looks down from above. */
    startPitch: 0.3,
    minPitch: -0.15,
    maxPitch: 1.3,
    /** The camera never drops below this height above the ground. */
    minHeight: 0.3,
  },

  /** Clack, the wind-up teeth. */
  chatterTeeth: {
    /** Strolling speed, when the player isn't near. */
    moveSpeed: 2.2,
    turnSharpness: 4,
    /** Running speed. Keep it a little below the player's moveSpeed so Clack can be caught. */
    fleeSpeed: 3.1,
    fleeTurnSharpness: 10,
    /** Clack runs when the player is closer than this... */
    fleeDistance: 8,
    /** ...and calms down once this far away. */
    safeDistance: 11,
    /** How long each of Clack's opening lines shows. Nobody moves until the last one ends. */
    openingLineTime: 3,
    /** How far from the middle of the map Clack wanders. */
    wanderRadius: 18,
    chompsPerSecond: 11,
    /** How far the mouth opens. */
    mouthOpening: 0.4,
    /** How close the player must get to catch Clack. */
    catchDistance: 1,
    /** How long Clack stays put after being caught. */
    caughtTime: 5.5,
    /** Head start after being caught, before Clack can be caught again. */
    headStart: 1.5,
    /** Loudness of the chattering, from 0 (silent) to 1. */
    volume: 0.8,
    /** Within this distance the chattering is at full volume; beyond it, it fades. */
    soundDistance: 4,
  },

  /** The cyan diamond that shows where Clack is. */
  marker: {
    /** Appears once Clack is further from the player than this. */
    distance: 14,
  },

  /** The giant teeth that fill the screen when Clack is caught. */
  jumpscare: {
    /** Loudness of the breaking glass, from 0 (silent) to 1. */
    volume: 0.8,
    /** Pitch in hertz of the ringing that comes with the glass. It fades out over the duration. */
    tonePitch: 7000,
    /** High tones are harsh on the ears, so raise this gently. Goes from 0 (silent) to 1. */
    toneVolume: 0.2,
    /** Keep this below chatterTeeth.caughtTime, so Clack hasn't run off when it ends. */
    duration: 5,
    /** Seconds before "Merry Christmas Sam" appears over the teeth, the first time only. */
    greetingAfter: 3,
    /** Fast full-screen flicker can trigger seizures, so keep this under 3. */
    bitesPerSecond: 2.5,
    /** How far the mouth opens. */
    mouthOpening: 0.75,
    /** How hard the screen shakes. 0 turns it off. */
    shake: 0,
  },

  dialog: {
    /** Characters per line before a word bubble wraps. */
    maxLineLength: 22,
  },

  graphics: {
    /**
     * Roughly how many lines the game is drawn at. Lower is chunkier. The exact number varies with
     * the window, so that every game pixel covers a whole number of screen pixels.
     */
    verticalResolution: 360,
    /** Shades each of red, green and blue can have. Lower makes the dither pattern stronger. */
    colorLevels: 9,
  },

  world: {
    /** Side length of the square area the player is kept inside. */
    groundSize: 80,
    /** Radius of the moon. Lower curves the ground away more sharply. */
    moonRadius: 45,
  },
}
