// shots.js — the autopilot and the staged screenshot scenes.
// The Pilot plays the game the way a careful human would: it guards
// the crystal, picks the foe closest to breaching, and fights at
// close range where kills pay double. It drives the ?auto=1 playtest
// and the staged scenes below.
//
// A staged scene (?shot=play|wave2|over) is pre-simulated at boot:
// the Pilot plays whole games in fast-forward inside this module and
// the busiest frame is kept, frozen, for the screenshot. The scenes
// are real states of the game's own rules — nothing is drawn or
// scored by hand — and a fixed ?seed makes them repeatable.

import { FIELD, CRYSTAL, SCORING } from "./config.js";

const STEP = 1 / 60;

export class Pilot {
  constructor() {
    this.enabled = true;
    this.firing = true; // staging can order the Pilot to hold fire
  }

  // Returns the same control shape main.js builds from real input.
  control(world) {
    const warden = world.warden;
    const target = this._biggestThreat(world);
    if (!target) {
      // No foes: drift back to a guard post below the crystal.
      return this._steer(world, FIELD.centreX, FIELD.centreY + 170, null, false);
    }
    // Stand between the crystal and the threat, close enough that a
    // kill lands inside the brave range, far enough to stay alive.
    const dx = target.x - FIELD.centreX;
    const dy = target.y - FIELD.centreY;
    const dc = Math.hypot(dx, dy) || 1;
    const standX = target.x - (dx / dc) * 108;
    const standY = target.y - (dy / dc) * 108;
    return this._steer(world, standX, standY, target, this.firing);
  }

  _biggestThreat(world) {
    let bestFoe = null;
    let bestDist = Infinity;
    for (const foe of world.foes) {
      const d = Math.hypot(foe.x - FIELD.centreX, foe.y - FIELD.centreY) - foe.radius;
      if (d < bestDist) { bestDist = d; bestFoe = foe; }
    }
    return bestFoe;
  }

  _steer(world, wantX, wantY, aimFoe, firing) {
    const warden = world.warden;
    const dx = wantX - warden.x;
    const dy = wantY - warden.y;
    const dead = 6;
    const moveX = dx > dead ? 1 : dx < -dead ? -1 : 0;
    const moveY = dy > dead ? 1 : dy < -dead ? -1 : 0;
    return {
      moveX,
      moveY,
      aimX: aimFoe ? aimFoe.x : null,
      aimY: aimFoe ? aimFoe.y : null,
      firing: !!firing && !!aimFoe,
    };
  }
}

function cloneWorld(world) {
  return structuredClone({
    screen: world.screen,
    reason: world.reason,
    score: world.score,
    wave: world.wave,
    lives: world.lives,
    kills: world.kills,
    streak: world.streak,
    multiplier: world.multiplier,
    elapsed: world.elapsed,
    best: world.best,
    warden: world.warden,
    foes: world.foes,
    bolts: world.bolts,
    pickups: world.pickups,
    popups: world.popups,
    sparks: world.sparks,
    toSpawn: world.toSpawn,
  });
}

function restoreWorld(world, snap) {
  const copy = structuredClone(snap);
  for (const key of Object.keys(copy)) world[key] = copy[key];
}

// Plays the world forward with the Pilot for up to `seconds` of game
// time, invoking onStep(world) after each step if given. Returns the
// number of steps run.
function fastForward(world, pilot, seconds, onStep) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    world.update(STEP, pilot.control(world));
    if (onStep) onStep(world);
    if (world.screen === "over") break;
  }
  return steps;
}

export class Staging {
  // kind: "title" | "play" | "wave2" | "over"
  constructor(kind) {
    this.kind = kind;
    this.ready = kind === "title";
    this.frozen = kind === "title";
  }

  // Runs the pre-simulation for the fight scenes. After this returns,
  // the world holds the frozen frame and main.js only renders it.
  prepare(world) {
    if (this.kind === "title") return;
    const pilot = new Pilot();
    world.startGame();
    if (this.kind === "over") {
      // Fight honestly for a few seconds, then down tools: the shards
      // finish the job and the game-over screen shows a real score.
      fastForward(world, pilot, 5.5);
      pilot.firing = false;
      fastForward(world, pilot, 150, (w) => {
        // Keep the Warden out of the way so the crystal takes the hits.
        w.warden.x = 60;
        w.warden.y = FIELD.height - 60;
      });
    } else {
      // play / wave2: hunt inside wave 4 for the frame with the most
      // foes on screen at once (bolts and popups break ties) — the
      // cover must read as a fight in full flight, not the deepest
      // snowball the Pilot can reach. Each scene has its own kill
      // window in the wave, so the two fight shots land on different
      // moments: the cover early, the second shot later and richer.
      const killWindow = this.kind === "wave2"
        ? (kills) => kills >= 47
        : (kills) => kills >= 39 && kills <= 46;
      let bestSnap = null;
      let bestKey = -1;
      fastForward(world, pilot, 220, (w) => {
        if (w.wave === 4 && killWindow(w.kills)) {
          // Foes deep in the field count extra: a frame with shards
          // closing on the crystal reads as a fight, not a parade of
          // spawns along the edges.
          let depth = 0;
          for (const foe of w.foes) {
            const dc = Math.hypot(foe.x - FIELD.centreX, foe.y - FIELD.centreY);
            depth += Math.max(0, 1 - dc / 900);
          }
          const key = w.foes.length * 3 + w.bolts.length + w.popups.length * 2 + w.sparks.length * 0.15 + depth * 2;
          if (key > bestKey) {
            bestKey = key;
            bestSnap = cloneWorld(w);
          }
        }
      });
      if (bestSnap) restoreWorld(world, bestSnap);
      if (world.screen === "over") world.screen = "play";
    }
    this.ready = true;
    this.frozen = true;
  }
}

export { CRYSTAL, SCORING };
