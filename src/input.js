// ============================================================
// 鹈鹕骑行 · Pelican Pedal — unified keyboard / touch input
// ============================================================

import { CONFIG } from './config.js';

const STEER_KEYS_LEFT = ['ArrowLeft', 'KeyA'];
const STEER_KEYS_RIGHT = ['ArrowRight', 'KeyD'];
const JUMP_KEYS = ['Space', 'ArrowUp', 'KeyW'];
const PAUSE_KEYS = ['KeyP', 'Escape'];
const PREVENT_KEYS = [
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
  'KeyA',
  'KeyD',
  'KeyW',
  'KeyS',
];

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.left = false;
    this.right = false;
    this.touchLeft = false;
    this.touchRight = false;
    this.jumpQueued = false;
    this.pauseQueued = false;
    this.muteQueued = false;
    this.swipeDir = 0;
    this.swipeTimer = 0;

    this._bindKeyboard();
    this._bindTouchButtons();
    this._bindGestures();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (PREVENT_KEYS.includes(e.code)) e.preventDefault();
      if (e.repeat) return;

      if (STEER_KEYS_LEFT.includes(e.code)) this.left = true;
      if (STEER_KEYS_RIGHT.includes(e.code)) this.right = true;
      if (JUMP_KEYS.includes(e.code)) this.jumpQueued = true;
      if (PAUSE_KEYS.includes(e.code)) this.pauseQueued = true;
      if (e.code === 'KeyM') this.muteQueued = true;
    });

    window.addEventListener('keyup', (e) => {
      if (STEER_KEYS_LEFT.includes(e.code)) this.left = false;
      if (STEER_KEYS_RIGHT.includes(e.code)) this.right = false;
    });

    window.addEventListener('blur', () => {
      this.left = false;
      this.right = false;
      this.touchLeft = false;
      this.touchRight = false;
    });
  }

  _bindTouchButtons() {
    const hold = (id, setter) => {
      const el = document.getElementById(id);
      if (!el) return;
      const press = (e) => {
        e.preventDefault();
        el.classList.add('active');
        setter(true);
        try {
          el.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      };
      const release = () => {
        el.classList.remove('active');
        setter(false);
      };
      el.addEventListener('pointerdown', press);
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
    };

    hold('touch-left', (v) => (this.touchLeft = v));
    hold('touch-right', (v) => (this.touchRight = v));

    const jumpBtn = document.getElementById('touch-jump');
    if (jumpBtn) {
      jumpBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        jumpBtn.classList.add('active');
        this.jumpQueued = true;
      });
      const release = () => jumpBtn.classList.remove('active');
      jumpBtn.addEventListener('pointerup', release);
      jumpBtn.addEventListener('pointercancel', release);
      jumpBtn.addEventListener('lostpointercapture', release);
    }
  }

  _bindGestures() {
    let start = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    const end = (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      const dt = performance.now() - start.t;
      start = null;

      if (dy < -34 && Math.abs(dx) < 55) {
        // swipe up
        this.jumpQueued = true;
      } else if (Math.abs(dx) > 42 && Math.abs(dy) < 55) {
        // swipe sideways: brief steer nudge
        this.swipeDir = dx > 0 ? 1 : -1;
        this.swipeTimer = 0.22;
      } else if (Math.hypot(dx, dy) < 12 && dt < 260) {
        // quick tap
        this.jumpQueued = true;
      }
    };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', () => (start = null));
  }

  update(dt) {
    if (this.swipeTimer > 0) {
      this.swipeTimer -= dt;
      if (this.swipeTimer <= 0) this.swipeDir = 0;
    }
  }

  get steer() {
    let s = 0;
    if (this.left || this.touchLeft) s -= 1;
    if (this.right || this.touchRight) s += 1;
    if (this.swipeTimer > 0) s = this.swipeDir;
    return Math.max(-1, Math.min(1, s));
  }

  get steerLimit() {
    return CONFIG.spawn.playerLimitX;
  }

  consumeJump() {
    if (!this.jumpQueued) return false;
    this.jumpQueued = false;
    return true;
  }

  consumePause() {
    if (!this.pauseQueued) return false;
    this.pauseQueued = false;
    return true;
  }

  consumeMute() {
    if (!this.muteQueued) return false;
    this.muteQueued = false;
    return true;
  }

  clearTransient() {
    this.jumpQueued = false;
    this.pauseQueued = false;
    this.muteQueued = false;
    this.swipeTimer = 0;
    this.swipeDir = 0;
  }
}
