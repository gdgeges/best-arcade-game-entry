// world.js — the rules of EMBERKEEP. This module owns the whole game
// state (Warden, crystal, foes, bolts, pickups, score, lives, waves)
// and advances it in fixed steps. It never draws and never reads the
// DOM: main.js feeds it control intent, render.js reads it back.

import { FIELD, CRYSTAL, WARDEN, FOE_TYPES, WAVES, SCORING } from "./config.js";
import { createRng } from "./random.js";

export const REASON_WARDEN = "A FROST SHARD STRUCK THE WARDEN";
export const REASON_CRYSTAL = "A FROST SHARD BREACHED THE EMBER CRYSTAL";

function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.hypot(dx, dy);
}

export class World {
  constructor(seed, sound) {
    this.rng = createRng(seed);
    this.sound = sound || null;
    this.best = 0;
    this.screen = "title"; // "title" | "play" | "over"
    this.reason = "";
    this._resetRun();
  }

  _resetRun() {
    this.score = 0;
    this.wave = 0;
    this.lives = WARDEN.startLives;
    this.kills = 0;
    this.streak = 0;
    this.multiplier = 1;
    this.elapsed = 0;
    this.warden = {
      x: FIELD.centreX,
      y: FIELD.centreY + 160,
      aimX: FIELD.centreX,
      aimY: 0,
      cooldown: 0,
      grace: 0,
      surge: 0,
    };
    this.foes = [];
    this.bolts = [];
    this.pickups = [];
    this.popups = [];
    this.sparks = [];
    this.toSpawn = 0;
    this.spawnTimer = 0;
    this.waveBreak = 0;
  }

  startGame() {
    const best = this.best;
    this._resetRun();
    this.best = best;
    this.screen = "play";
    this.reason = "";
    this._beginWave(1);
    if (this.sound) this.sound.start();
  }

  _beginWave(n) {
    this.wave = n;
    this.toSpawn = WAVES.baseCount + WAVES.growth * (n - 1);
    this.spawnTimer = 0.35;
    this._popup(FIELD.centreX, FIELD.centreY - 120, "WAVE " + n, "#ffd76a", 30);
  }

  _popup(x, y, text, colour, size) {
    this.popups.push({ x, y, text, colour, size: size || 18, age: 0, life: 1.1 });
  }

  _burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const v = this.rng.range(speed * 0.3, speed);
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        colour,
        age: 0,
        life: this.rng.range(0.25, 0.6),
        size: this.rng.range(1.5, 3.5),
      });
    }
  }

  _spawnKind() {
    const w = this.wave;
    const roll = this.rng.next();
    const glacierShare = w >= 4 ? 0.1 : 0;
    const weaverShare = w >= 3 ? 0.18 : 0;
    const splinterShare = w >= 2 ? 0.26 : 0;
    if (roll < glacierShare) return "glacier";
    if (roll < glacierShare + weaverShare) return "weaver";
    if (roll < glacierShare + weaverShare + splinterShare) return "splinter";
    return "shard";
  }

  _spawnFoe(kind, atX, atY) {
    const spec = FOE_TYPES[kind];
    let x = atX;
    let y = atY;
    if (x === undefined) {
      const side = this.rng.int(0, 3);
      if (side === 0) { x = this.rng.range(0, FIELD.width); y = -30; }
      else if (side === 1) { x = FIELD.width + 30; y = this.rng.range(0, FIELD.height); }
      else if (side === 2) { x = this.rng.range(0, FIELD.width); y = FIELD.height + 30; }
      else { x = -30; y = this.rng.range(0, FIELD.height); }
    }
    const speed = spec.speed * (1 + (this.wave - 1) * WAVES.speedScale) * this.rng.range(0.9, 1.1);
    this.foes.push({
      kind, x, y,
      hp: spec.hp,
      maxHp: spec.hp,
      radius: spec.radius,
      speed,
      phase: this.rng.range(0, Math.PI * 2),
      wobble: this.rng.range(2.2, 3.4),
      flash: 0,
    });
    this.toSpawn -= atX === undefined ? 1 : 0;
  }

  // ctrl: { moveX, moveY, aimX, aimY, firing } — aim may be null, in
  // which case the Warden auto-aims at the nearest foe.
  update(dt, ctrl) {
    this._updateFx(dt);
    if (this.screen !== "play") return;
    this.elapsed += dt;
    const warden = this.warden;
    if (warden.grace > 0) warden.grace -= dt;
    if (warden.surge > 0) warden.surge -= dt;

    this._updateSpawning(dt);
    this._updateWarden(dt, ctrl || {});
    this._updateBolts(dt);
    this._updateFoes(dt);
    this._updatePickups(dt);
    this._checkWaveClear(dt);
  }

  _updateFx(dt) {
    for (const p of this.popups) { p.age += dt; p.y -= 34 * dt; }
    this.popups = this.popups.filter((p) => p.age < p.life);
    for (const s of this.sparks) {
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.92;
      s.vy *= 0.92;
    }
    this.sparks = this.sparks.filter((s) => s.age < s.life);
  }

  _updateSpawning(dt) {
    if (this.toSpawn <= 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    const gap = Math.max(WAVES.minGap, WAVES.spawnGap - (this.wave - 1) * WAVES.gapDecay);
    this.spawnTimer = gap;
    this._spawnFoe(this._spawnKind());
  }

  _updateWarden(dt, ctrl) {
    const warden = this.warden;
    const mx = ctrl.moveX || 0;
    const my = ctrl.moveY || 0;
    warden.x += mx * WARDEN.speed * dt;
    warden.y += my * WARDEN.speed * dt;
    // Stay inside the field and out of the crystal's solid core.
    warden.x = Math.min(FIELD.width - WARDEN.radius, Math.max(WARDEN.radius, warden.x));
    warden.y = Math.min(FIELD.height - WARDEN.radius, Math.max(WARDEN.radius, warden.y));
    const dc = distance(warden.x, warden.y, FIELD.centreX, FIELD.centreY);
    const minDc = CRYSTAL.radius + WARDEN.radius + 4;
    if (dc < minDc && dc > 0.001) {
      warden.x = FIELD.centreX + ((warden.x - FIELD.centreX) / dc) * minDc;
      warden.y = FIELD.centreY + ((warden.y - FIELD.centreY) / dc) * minDc;
    }
    // Aim: explicit point wins; otherwise track the nearest foe.
    if (ctrl.aimX !== null && ctrl.aimX !== undefined) {
      warden.aimX = ctrl.aimX;
      warden.aimY = ctrl.aimY;
    } else {
      const foe = this._nearestFoe(warden.x, warden.y);
      if (foe) { warden.aimX = foe.x; warden.aimY = foe.y; }
    }
    // Fire.
    warden.cooldown -= dt;
    if (ctrl.firing && warden.cooldown <= 0) {
      const interval = warden.surge > 0 ? WARDEN.surgeInterval : WARDEN.fireInterval;
      warden.cooldown = interval;
      const angle = Math.atan2(warden.aimY - warden.y, warden.aimX - warden.x);
      this.bolts.push({
        x: warden.x + Math.cos(angle) * (WARDEN.radius + 4),
        y: warden.y + Math.sin(angle) * (WARDEN.radius + 4),
        vx: Math.cos(angle) * WARDEN.boltSpeed,
        vy: Math.sin(angle) * WARDEN.boltSpeed,
        life: WARDEN.boltLife,
      });
      if (this.sound) this.sound.shoot();
    }
  }

  _nearestFoe(x, y) {
    let bestFoe = null;
    let bestDist = Infinity;
    for (const foe of this.foes) {
      const d = distance(x, y, foe.x, foe.y);
      if (d < bestDist) { bestDist = d; bestFoe = foe; }
    }
    return bestFoe;
  }

  _updateBolts(dt) {
    const kept = [];
    for (const bolt of this.bolts) {
      bolt.x += bolt.vx * dt;
      bolt.y += bolt.vy * dt;
      bolt.life -= dt;
      if (bolt.life <= 0) continue;
      if (bolt.x < -20 || bolt.x > FIELD.width + 20 || bolt.y < -20 || bolt.y > FIELD.height + 20) continue;
      let consumed = false;
      for (const foe of this.foes) {
        if (foe.hp <= 0) continue;
        if (distance(bolt.x, bolt.y, foe.x, foe.y) < foe.radius + WARDEN.boltRadius) {
          foe.hp -= 1;
          foe.flash = 0.09;
          consumed = true;
          if (foe.hp <= 0) this._shatter(foe);
          else if (this.sound) this.sound.hit();
          break;
        }
      }
      if (!consumed) kept.push(bolt);
    }
    this.bolts = kept;
    this.foes = this.foes.filter((f) => f.hp > 0);
  }

  _shatter(foe) {
    const spec = FOE_TYPES[foe.kind];
    this.kills += 1;
    this.streak += 1;
    this.multiplier = Math.min(
      SCORING.maxMultiplier,
      1 + Math.floor(this.streak / SCORING.streakPerStep)
    );
    const brave = distance(foe.x, foe.y, this.warden.x, this.warden.y) < SCORING.braveRange;
    const gained = spec.score * this.multiplier * (brave ? 2 : 1);
    this.score += gained;
    this._popup(foe.x, foe.y - 14, "+" + gained, brave ? "#ffd76a" : "#cfe8ff", brave ? 21 : 16);
    if (brave) this._popup(foe.x, foe.y + 8, "BRAVE!", "#ff9d5c", 15);
    this._burst(foe.x, foe.y, spec.colour, foe.kind === "glacier" ? 22 : 11, 190);
    if (this.sound) this.sound.shatter();
    if (foe.kind === "glacier") {
      this._spawnFoe("shard", foe.x - 16, foe.y);
      this._spawnFoe("shard", foe.x + 16, foe.y);
    }
    if (this.rng.chance(SCORING.pickupChance)) {
      const kind = this.rng.chance(SCORING.emberShare) ? "ember" : "surge";
      this.pickups.push({ kind, x: foe.x, y: foe.y, age: 0 });
    }
  }

  _updateFoes(dt) {
    const warden = this.warden;
    const survivors = [];
    for (const foe of this.foes) {
      if (foe.hp <= 0) continue;
      if (foe.flash > 0) foe.flash -= dt;
      const dx = FIELD.centreX - foe.x;
      const dy = FIELD.centreY - foe.y;
      const dc = Math.hypot(dx, dy) || 1;
      let vx = (dx / dc) * foe.speed;
      let vy = (dy / dc) * foe.speed;
      if (foe.kind === "weaver") {
        foe.phase += dt * foe.wobble;
        const sway = Math.sin(foe.phase) * 46;
        vx += (-dy / dc) * sway;
        vy += (dx / dc) * sway;
      }
      foe.x += vx * dt;
      foe.y += vy * dt;
      // A foe that reaches the crystal breaches it.
      if (dc < CRYSTAL.radius + foe.radius * 0.5) {
        this._burst(foe.x, foe.y, "#ffb63d", 16, 220);
        this._loseLife(REASON_CRYSTAL);
        continue;
      }
      // A foe that touches the Warden strikes it.
      if (warden.grace <= 0 &&
          distance(foe.x, foe.y, warden.x, warden.y) < foe.radius + WARDEN.radius) {
        this._burst(foe.x, foe.y, "#3df2ff", 16, 220);
        this._loseLife(REASON_WARDEN);
        continue;
      }
      survivors.push(foe);
    }
    this.foes = survivors;
  }

  _updatePickups(dt) {
    const warden = this.warden;
    const kept = [];
    for (const pickup of this.pickups) {
      pickup.age += dt;
      if (pickup.age > SCORING.pickupLife) continue;
      if (distance(pickup.x, pickup.y, warden.x, warden.y) < WARDEN.radius + 13) {
        if (pickup.kind === "ember") {
          this.lives = Math.min(WARDEN.maxLives, this.lives + 1);
          this._popup(warden.x, warden.y - 26, "+1 LIFE", "#ff8fa5", 18);
        } else {
          warden.surge = SCORING.surgeSeconds;
          this._popup(warden.x, warden.y - 26, "SURGE!", "#ffd76a", 18);
        }
        if (this.sound) this.sound.pickup();
        continue;
      }
      kept.push(pickup);
    }
    this.pickups = kept;
  }

  _checkWaveClear(dt) {
    if (this.toSpawn > 0 || this.foes.length > 0 || this.screen !== "play") {
      this.waveBreak = 0;
      return;
    }
    this.waveBreak += dt;
    if (this.waveBreak < 0.9) return;
    this.waveBreak = 0;
    const bonus = WAVES.clearBonusPerWave * this.wave;
    this.score += bonus;
    this._popup(FIELD.centreX, FIELD.centreY - 160, "WAVE CLEAR  +" + bonus, "#8dffb0", 22);
    if (this.sound) this.sound.waveClear();
    this._beginWave(this.wave + 1);
  }

  _loseLife(reason) {
    if (this.screen !== "play") return;
    this.lives -= 1;
    this.streak = 0;
    this.multiplier = 1;
    this.warden.grace = WARDEN.graceAfterHit;
    if (this.sound) this.sound.hurt();
    if (this.lives <= 0) {
      this.lives = 0;
      this.screen = "over";
      this.reason = reason;
      this.best = Math.max(this.best, this.score);
      if (this.sound) this.sound.gameOver();
    }
  }

  // How busy the field looks right now — staging uses this to pick the
  // frame that best shows the game in full flight.
  actionMetric() {
    return this.foes.length * 2 + this.bolts.length + this.popups.length * 1.5 + this.sparks.length * 0.2;
  }

  snapshot() {
    return {
      screen: this.screen,
      score: this.score,
      wave: this.wave,
      lives: this.lives,
      kills: this.kills,
      best: this.best,
      reason: this.reason,
      multiplier: this.multiplier,
      foes: this.foes.length,
      elapsed: Math.round(this.elapsed * 10) / 10,
    };
  }
}
