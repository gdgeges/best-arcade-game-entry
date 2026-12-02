// main.js — boot and the one game loop. Wires the page together:
// canvas, input, sound, world, renderer, and (for tests and staged
// screenshots) the autopilot. The world advances in fixed 1/60 steps
// from a real-time accumulator, so play speed is the same on any
// display. Test hooks: ?seed=N fixes the spawn pattern, ?auto=1 lets
// the autopilot play, ?shot=title|play|wave2|over stages a scene, and
// window.__EMBER exposes the state for headless checks.

import { FIELD } from "./config.js";
import { World } from "./world.js";
import { Renderer } from "./render.js";
import { Input } from "./input.js";
import { SoundBank } from "./audio.js";
import { Pilot, Staging } from "./shots.js";

const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const seedParam = params.get("seed");
const seed = seedParam !== null ? Number(seedParam) >>> 0 : (Date.now() % 2147483647) >>> 0;
const shotKind = params.get("shot");
const autopilot = params.get("auto") === "1" || shotKind !== null;

const canvas = document.getElementById("game");
canvas.width = FIELD.width;
canvas.height = FIELD.height;

const sound = new SoundBank();
const world = new World(seed, sound);
const renderer = new Renderer(canvas);
const input = new Input(canvas);
input.attach();

const pilot = new Pilot();
const staging = shotKind ? new Staging(shotKind) : null;
if (staging) staging.prepare(world);

let paused = false;
let last = performance.now();
let accumulator = 0;

function controlFromInput() {
  const axis = input.axis();
  return {
    moveX: axis.x,
    moveY: axis.y,
    aimX: input.mouseSeen ? input.mouseX : null,
    aimY: input.mouseSeen ? input.mouseY : null,
    firing: input.firing,
  };
}

function handleActions() {
  if (input.take("mute")) sound.toggleMute();
  if (input.take("pause") && world.screen === "play") paused = !paused;
  if (input.take("restart") && world.screen !== "title") {
    world.startGame();
    paused = false;
  }
  if (input.take("start")) {
    if (world.screen === "title" || world.screen === "over") {
      world.startGame();
      paused = false;
    }
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  handleActions();
  const frozen = staging && staging.frozen;
  if (!paused && !frozen) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const ctrl = autopilot && world.screen === "play" ? pilot.control(world) : controlFromInput();
      world.update(STEP, ctrl);
    }
  }
  renderer.draw(world, now / 1000, { paused });
  const state = world.snapshot();
  state.seed = seed;
  state.paused = paused;
  state.shotReady = staging ? staging.ready : true;
  window.__EMBER = state;
}

window.__EMBER = world.snapshot();
requestAnimationFrame(frame);
