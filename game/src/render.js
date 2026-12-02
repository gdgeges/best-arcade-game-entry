// render.js — everything EMBERKEEP draws. Reads the world, never
// changes it. Sprites are canvas vector shapes drawn at runtime (no
// image assets): a cyan dart for the Warden, an amber gem for the
// crystal, ice polygons for the foes, each kind with its own silhouette
// so a threat can be named at a glance across the field.

import { FIELD, CRYSTAL, WARDEN, COLOURS } from "./config.js";
import { createRng } from "./random.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    // Decoration has its own generator: twinkling stars must never
    // draw from the gameplay generator and change a run's outcome.
    const deco = createRng(20261202);
    this.stars = [];
    for (let i = 0; i < 150; i++) {
      this.stars.push({
        x: deco.range(0, FIELD.width),
        y: deco.range(0, FIELD.height),
        r: deco.range(0.6, 1.9),
        tw: deco.range(0, Math.PI * 2),
      });
    }
    this.nebulae = [];
    for (let i = 0; i < 7; i++) {
      this.nebulae.push({
        x: deco.range(0, FIELD.width),
        y: deco.range(0, FIELD.height),
        rx: deco.range(150, 330),
        ry: deco.range(90, 200),
        colour: [COLOURS.nebulaA, COLOURS.nebulaB, COLOURS.nebulaC][i % 3],
      });
    }
  }

  draw(world, time, opts) {
    const ctx = this.ctx;
    ctx.fillStyle = COLOURS.space;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    this._nebulae(ctx);
    this._stars(ctx, time);
    this._crystal(ctx, world, time);
    for (const pickup of world.pickups) this._pickup(ctx, pickup, time);
    for (const foe of world.foes) this._foe(ctx, foe, time);
    for (const bolt of world.bolts) this._bolt(ctx, bolt);
    if (world.screen !== "over") this._warden(ctx, world, time);
    this._sparks(ctx, world);
    this._popups(ctx, world);
    if (world.screen === "play" || world.screen === "over") this._hud(ctx, world);
    if (world.screen === "title") this._titleScreen(ctx, time);
    if (world.screen === "over") this._overScreen(ctx, world);
    if (opts && opts.paused && world.screen === "play") this._pauseScreen(ctx);
  }

  _nebulae(ctx) {
    for (const n of this.nebulae) {
      ctx.save();
      ctx.fillStyle = n.colour;
      ctx.beginPath();
      ctx.ellipse(n.x, n.y, n.rx, n.ry, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _stars(ctx, time) {
    ctx.save();
    for (const s of this.stars) {
      const alpha = 0.35 + 0.3 * Math.sin(time * 1.7 + s.tw);
      ctx.globalAlpha = Math.max(0.08, alpha);
      ctx.fillStyle = "#dfe9ff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _crystal(ctx, world, time) {
    const cx = FIELD.centreX;
    const cy = FIELD.centreY;
    // Danger: the nearest foe inside dangerRange lights the ring red.
    let danger = false;
    for (const foe of world.foes) {
      if (Math.hypot(foe.x - cx, foe.y - cy) < CRYSTAL.dangerRange) { danger = true; break; }
    }
    const pulse = 1 + 0.05 * Math.sin(time * 2.4);
    ctx.save();
    // Guard ring.
    ctx.strokeStyle = danger ? COLOURS.ringDanger : COLOURS.ringCalm;
    ctx.lineWidth = danger ? 4 : 2.5;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -time * 22;
    ctx.beginPath();
    ctx.arc(cx, cy, CRYSTAL.ringRadius * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Glow.
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, CRYSTAL.radius * 2.6);
    glow.addColorStop(0, "rgba(255, 182, 61, 0.5)");
    glow.addColorStop(1, "rgba(255, 182, 61, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, CRYSTAL.radius * 2.6, 0, Math.PI * 2);
    ctx.fill();
    // Gem body: two nested rotated squares read as a cut crystal.
    this._gem(ctx, cx, cy, CRYSTAL.radius * pulse, time * 0.35, COLOURS.crystal);
    this._gem(ctx, cx, cy, CRYSTAL.radius * 0.58 * pulse, -time * 0.5, COLOURS.crystalHot);
    ctx.restore();
  }

  _gem(ctx, x, y, r, rot, colour) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  _warden(ctx, world, time) {
    const w = world.warden;
    if (w.grace > 0 && Math.floor(time * 14) % 2 === 0) return; // blink while safe
    const angle = Math.atan2(w.aimY - w.y, w.aimX - w.x);
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(angle);
    // Engine glow behind the ship.
    ctx.fillStyle = "rgba(61, 242, 255, 0.25)";
    ctx.beginPath();
    ctx.arc(-WARDEN.radius * 0.7, 0, WARDEN.radius * 0.95, 0, Math.PI * 2);
    ctx.fill();
    // Dart hull.
    ctx.fillStyle = COLOURS.warden;
    ctx.strokeStyle = COLOURS.wardenEdge;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(WARDEN.radius + 5, 0);
    ctx.lineTo(-WARDEN.radius, -WARDEN.radius * 0.78);
    ctx.lineTo(-WARDEN.radius * 0.45, 0);
    ctx.lineTo(-WARDEN.radius, WARDEN.radius * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(2, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (w.surge > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 215, 106, 0.8)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, WARDEN.radius + 7 + Math.sin(time * 9) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _foe(ctx, foe, time) {
    ctx.save();
    ctx.translate(foe.x, foe.y);
    const flash = foe.flash > 0;
    const fill = flash ? "#ffffff" : foe.kind === "weaver" ? "#ff7ae0" : foe.kind === "glacier" ? "#cfeaff" : foe.kind === "splinter" ? "#8fd0ff" : "#aee6ff";
    const edge = flash ? "#ffffff" : "#eaf7ff";
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.6;
    const r = foe.radius;
    ctx.beginPath();
    if (foe.kind === "shard") {
      ctx.rotate(time * 1.4 + foe.phase);
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.72, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.72, 0);
      ctx.closePath();
    } else if (foe.kind === "splinter") {
      const a = Math.atan2(FIELD.centreY - foe.y, FIELD.centreX - foe.x);
      ctx.rotate(a);
      ctx.moveTo(r + 3, 0);
      ctx.lineTo(-r, -r * 0.5);
      ctx.lineTo(-r * 0.4, 0);
      ctx.lineTo(-r, r * 0.5);
      ctx.closePath();
    } else if (foe.kind === "weaver") {
      ctx.rotate(Math.sin(time * 3 + foe.phase) * 0.5);
      ctx.moveTo(0, -r);
      ctx.lineTo(r, r * 0.6);
      ctx.lineTo(0, r * 0.3);
      ctx.lineTo(-r, r * 0.6);
      ctx.closePath();
    } else { // glacier: a heavy hexagon
      ctx.rotate(time * 0.25 + foe.phase);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    // Facet lines, and cracks on a glacier as its hp falls.
    ctx.strokeStyle = "rgba(20, 40, 80, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.4);
    ctx.lineTo(r * 0.3, r * 0.45);
    if (foe.kind === "glacier" && foe.hp < foe.maxHp) {
      ctx.moveTo(-r * 0.7, r * 0.2);
      ctx.lineTo(0, -r * 0.1);
      ctx.lineTo(r * 0.55, -r * 0.55);
    }
    ctx.stroke();
    ctx.restore();
    // A hurt multi-hp foe shows a thin hp arc.
    if (foe.maxHp > 1 && foe.hp < foe.maxHp) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(foe.x, foe.y, foe.radius + 5, -Math.PI / 2, -Math.PI / 2 + (foe.hp / foe.maxHp) * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _bolt(ctx, bolt) {
    ctx.save();
    ctx.strokeStyle = COLOURS.bolt;
    ctx.fillStyle = "#fff3c4";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bolt.x - bolt.vx * 0.022, bolt.y - bolt.vy * 0.022);
    ctx.lineTo(bolt.x, bolt.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _pickup(ctx, pickup, time) {
    const bob = Math.sin(time * 4 + pickup.x) * 3;
    const fading = pickup.age > 4.5 && Math.floor(time * 8) % 2 === 0;
    ctx.save();
    ctx.translate(pickup.x, pickup.y + bob);
    ctx.globalAlpha = fading ? 0.35 : 1;
    if (pickup.kind === "ember") {
      ctx.fillStyle = "#ff5d7a";
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd0da";
      ctx.beginPath();
      ctx.arc(0, -1, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#ffd76a";
      ctx.beginPath();
      ctx.moveTo(2, -12);
      ctx.lineTo(-6, 2);
      ctx.lineTo(0, 2);
      ctx.lineTo(-2, 12);
      ctx.lineTo(7, -2);
      ctx.lineTo(1, -2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _sparks(ctx, world) {
    ctx.save();
    for (const s of world.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
      ctx.fillStyle = s.colour;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _popups(ctx, world) {
    ctx.save();
    ctx.textAlign = "center";
    for (const p of world.popups) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.font = "bold " + p.size + "px 'Segoe UI', Arial, sans-serif";
      ctx.fillStyle = p.colour;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
  }

  _hud(ctx, world) {
    ctx.save();
    ctx.fillStyle = COLOURS.text;
    ctx.font = "bold 30px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("WAVE " + Math.max(1, world.wave), 26, 44);
    ctx.textAlign = "center";
    let scoreText = "SCORE " + world.score;
    if (world.multiplier > 1) scoreText += "   x" + world.multiplier;
    ctx.fillText(scoreText, FIELD.width / 2, 44);
    // Hearts, top-right.
    for (let i = 0; i < world.lives; i++) {
      this._heart(ctx, FIELD.width - 34 - i * 34, 32, 13);
    }
    ctx.restore();
  }

  _heart(ctx, x, y, r) {
    ctx.save();
    ctx.fillStyle = COLOURS.heart;
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.5, y - r * 0.2, x - r * 0.7, y - r * 1.25, x, y - r * 0.35);
    ctx.bezierCurveTo(x + r * 0.7, y - r * 1.25, x + r * 1.5, y - r * 0.2, x, y + r * 0.9);
    ctx.fill();
    ctx.restore();
  }

  _panel(ctx, w, h) {
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.save();
    ctx.fillStyle = COLOURS.panel;
    ctx.strokeStyle = COLOURS.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return { x, y };
  }

  _titleScreen(ctx, time) {
    const { x, y } = this._panel(ctx, 640, 430);
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = COLOURS.crystalHot;
    ctx.font = "bold 74px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("EMBERKEEP", FIELD.width / 2, y + 96);
    ctx.fillStyle = COLOURS.text;
    ctx.font = "22px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("Guard the Ember Crystal. Shatter the Frost Shards.", FIELD.width / 2, y + 142);
    ctx.fillStyle = COLOURS.textDim;
    ctx.font = "20px 'Segoe UI', Arial, sans-serif";
    const lines = [
      "WASD / ARROWS — move        MOUSE — aim",
      "SPACE / HOLD MOUSE — fire        P — pause",
      "Close-range kills pay double. Streaks raise your multiplier.",
      "Embers mend a life. Surges double your fire rate.",
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, y + 196 + i * 32));
    ctx.fillStyle = Math.floor(time * 1.6) % 2 === 0 ? COLOURS.crystal : COLOURS.text;
    ctx.font = "bold 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PRESS ENTER TO PLAY", FIELD.width / 2, y + 372);
    ctx.restore();
    void x;
  }

  _overScreen(ctx, world) {
    const { y } = this._panel(ctx, 620, 420);
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ff6d7e";
    ctx.font = "bold 62px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("GAME OVER", FIELD.width / 2, y + 88);
    ctx.fillStyle = COLOURS.text;
    ctx.font = "bold 21px 'Segoe UI', Arial, sans-serif";
    ctx.fillText(world.reason, FIELD.width / 2, y + 132);
    ctx.font = "26px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("FINAL SCORE  " + world.score, FIELD.width / 2, y + 196);
    ctx.fillStyle = COLOURS.textDim;
    ctx.font = "22px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("WAVE REACHED  " + world.wave, FIELD.width / 2, y + 240);
    ctx.fillText("SHARDS SHATTERED  " + world.kills, FIELD.width / 2, y + 278);
    ctx.fillText("BEST SCORE  " + world.best, FIELD.width / 2, y + 316);
    ctx.fillStyle = COLOURS.crystal;
    ctx.font = "bold 24px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("PRESS ENTER OR R TO PLAY AGAIN", FIELD.width / 2, y + 372);
    ctx.restore();
  }

  _pauseScreen(ctx) {
    ctx.save();
    ctx.fillStyle = "rgba(6, 8, 24, 0.55)";
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = COLOURS.text;
    ctx.font = "bold 54px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", FIELD.width / 2, FIELD.height / 2);
    ctx.restore();
  }
}
