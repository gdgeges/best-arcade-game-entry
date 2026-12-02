// input.js — keyboard and mouse state for the Warden.
// Held state (keys down, mouse position, fire held) is read every step;
// one-shot actions (start, pause, restart, mute) are queued as flags
// that the game loop consumes exactly once, so a single key press can
// never trigger twice across two rendered frames.

const MOVE_KEYS = {
  KeyW: "up", ArrowUp: "up",
  KeyS: "down", ArrowDown: "down",
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
};

const ACTION_KEYS = {
  Enter: "start",
  KeyP: "pause",
  KeyR: "restart",
  KeyM: "mute",
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.move = { up: false, down: false, left: false, right: false };
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseSeen = false;
    this.firing = false;
    this.actions = new Set();
    this._onKeyDown = (ev) => this._key(ev, true);
    this._onKeyUp = (ev) => this._key(ev, false);
    this._onMouseMove = (ev) => this._mouse(ev);
    this._onMouseDown = (ev) => { this._mouse(ev); this.firing = true; };
    this._onMouseUp = () => { this.firing = false; };
    this._onBlur = () => this._reset();
  }

  attach() {
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", this._onBlur);
    this.canvas.addEventListener("mousemove", this._onMouseMove);
    this.canvas.addEventListener("mousedown", this._onMouseDown);
    window.addEventListener("mouseup", this._onMouseUp);
  }

  _key(ev, down) {
    const dir = MOVE_KEYS[ev.code];
    if (dir) {
      this.move[dir] = down;
      ev.preventDefault();
      return;
    }
    if (ev.code === "Space") {
      this.firing = down;
      ev.preventDefault();
      return;
    }
    if (down && !ev.repeat && ACTION_KEYS[ev.code]) {
      this.actions.add(ACTION_KEYS[ev.code]);
    }
  }

  _mouse(ev) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    this.mouseX = (ev.clientX - rect.left) * scaleX;
    this.mouseY = (ev.clientY - rect.top) * scaleY;
    this.mouseSeen = true;
  }

  _reset() {
    this.move.up = this.move.down = this.move.left = this.move.right = false;
    this.firing = false;
  }

  // Returns true once per physical press of the named action.
  take(action) {
    if (!this.actions.has(action)) return false;
    this.actions.delete(action);
    return true;
  }

  // Movement direction as a unit vector (diagonals normalised).
  axis() {
    let x = (this.move.right ? 1 : 0) - (this.move.left ? 1 : 0);
    let y = (this.move.down ? 1 : 0) - (this.move.up ? 1 : 0);
    if (x !== 0 && y !== 0) {
      const inv = Math.SQRT1_2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }
}
