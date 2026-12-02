// config.js — every tuning number and colour for EMBERKEEP lives here.
// The world, renderer and staging code read from this table and hold no
// magic numbers of their own, so the game's feel can be retuned in one
// place without touching the rules.

export const FIELD = {
  width: 1280,
  height: 720,
  centreX: 640,
  centreY: 360,
};

export const CRYSTAL = {
  radius: 34,          // solid core a shard must reach to breach
  ringRadius: 58,      // glowing guard ring drawn around the core
  dangerRange: 190,    // a foe this close lights the ring red
};

export const WARDEN = {
  radius: 13,
  speed: 262,          // px per second
  fireInterval: 0.18,  // seconds between bolts
  surgeInterval: 0.08, // fire interval while a Surge pickup is active
  boltSpeed: 540,
  boltLife: 1.15,      // seconds before a bolt fizzles out
  boltRadius: 4,
  graceAfterHit: 1.4,  // seconds of invulnerability after losing a life
  startLives: 3,
  maxLives: 5,
};

export const FOE_TYPES = {
  shard: {
    hp: 1, radius: 13, speed: 62, score: 10,
    colour: "#aee6ff", edge: "#e8f8ff",
  },
  splinter: {
    hp: 2, radius: 11, speed: 50, score: 25,
    colour: "#8fd0ff", edge: "#dff2ff",
  },
  weaver: {
    hp: 2, radius: 12, speed: 66, score: 35,
    colour: "#ff7ae0", edge: "#ffd3f6",
  },
  glacier: {
    hp: 5, radius: 26, speed: 27, score: 60,
    colour: "#cfeaff", edge: "#ffffff",
  },
};

// Wave n sends base + growth*(n-1) foes. The mix shifts toward the
// heavier kinds as waves climb; spawnGap shrinks so pressure builds.
export const WAVES = {
  baseCount: 7,
  growth: 5,
  spawnGap: 0.95,      // seconds between spawns in wave 1
  gapDecay: 0.06,      // the gap shrinks by this each wave
  minGap: 0.42,
  speedScale: 0.05,    // foes move this much faster per extra wave
  clearBonusPerWave: 50,
};

export const SCORING = {
  braveRange: 140,     // a kill this close to the Warden pays double
  streakPerStep: 20,   // kills without a hit per multiplier step
  maxMultiplier: 5,
  pickupChance: 0.12,  // chance a shattered foe drops a pickup
  emberShare: 0.4,     // share of drops that are Embers (rest are Surges)
  surgeSeconds: 8,
  pickupLife: 6,       // seconds before an unclaimed pickup fades
};

export const COLOURS = {
  space: "#0b1030",
  nebulaA: "rgba(64, 42, 140, 0.16)",
  nebulaB: "rgba(16, 84, 120, 0.13)",
  nebulaC: "rgba(120, 32, 92, 0.10)",
  crystal: "#ffb63d",
  crystalHot: "#ffe9b0",
  ringCalm: "rgba(255, 182, 61, 0.5)",
  ringDanger: "rgba(255, 70, 60, 0.9)",
  warden: "#3df2ff",
  wardenEdge: "#e6feff",
  bolt: "#ffd76a",
  text: "#f4f7ff",
  textDim: "#9fb2d8",
  heart: "#ff5d7a",
  panel: "rgba(10, 14, 38, 0.82)",
  panelEdge: "rgba(120, 160, 255, 0.55)",
};
