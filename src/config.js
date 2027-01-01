// All balance values in one place. Change a number, save, and reload the page.
// Distances are in metres, times in seconds, and air is a number from 0 to 100.

export const CONFIG = {
  air: {
    start: 60, // air at the beginning of a game
    max: 100, // the bubble can never hold more than this
    leakPerSecond: 0.5, // lost all the time
    boostPerSecond: 1.6, // lost on top of the leak while boosting
    low: 25, // at or below this the meter and the face look worried
  },

  bubble: {
    minRadius: 0.7, // size with no air
    maxRadius: 2.2, // size with full air
    turnSpeed: 2.9, // how fast it turns, in radians per second (3.14 = half a circle)
    buoyancy: 1.5, // upward push, always on
    glide: 1.1, // gentle push in the direction it faces, free of charge
    boost: 4.6, // push in the direction it faces while boosting
    drag: 1.15, // water resistance: higher is slower and less slippery
    rockBounce: 0.35, // 0 = no bounce, 1 = bounces back at full speed
  },

  pickups: {
    smallAir: 8,
    largeAir: 20,
    smallRadius: 0.55,
    largeRadius: 1.05,
    reach: 0.35, // extra distance at which a bubble is collected, to be forgiving
  },

  hazards: {
    seahorseDamage: 15,
    urchinDamage: 20,
    fishDamage: 15,
    safeSeconds: 1.5, // time without damage after a hit
    knockback: 4, // speed away from the hazard after a hit
    seahorseRadius: 1.3,
    urchinRadius: 0.9,
    fishRadius: 1.0,
  },

  seahorseBubbles: {
    every: 7, // seconds between each pair of bubbles
    life: 6, // seconds before an uncollected bubble pops
    riseSpeed: 0.9,
    wakeDistance: 45, // a seahorse only blows bubbles when the player is this close
    maxGifts: 4, // bubbles one seahorse can give away, so waiting forever does not pay
  },

  score: {
    parSeconds: 300, // finishing faster than this gives time points
    perSecondSaved: 10,
    perAirLeft: 20,
  },
};
