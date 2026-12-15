// ============================================================
// 鹈鹕骑行 · Pelican Pedal — DOM HUD & overlay management
// ============================================================

import { CONFIG } from './config.js';

const $ = (id) => document.getElementById(id);

const CRASH_REASONS = {
  cone: '你撞上了交通锥，小鱼都飞走了',
  rock: '你和石头来了个亲密接触',
  log: '圆木：这条路今天归我管',
  barrier: '施工路障表示：此路暂不通',
};

export class HUD {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.best = this._loadBest();
    this.lastDistance = null;
    this.lastFish = null;
    this.touchCapable = false;

    this.el = {
      hud: $('hud'),
      distance: $('hud-distance'),
      fish: $('hud-fish'),
      best: $('hud-best'),
      muteBtn: $('mute-btn'),
      pauseBtn: $('pause-btn'),
      overlayStart: $('overlay-start'),
      overlayPause: $('overlay-pause'),
      overlayOver: $('overlay-over'),
      resultDistance: $('result-distance'),
      resultFish: $('result-fish'),
      resultScore: $('result-score'),
      resultBest: $('result-best'),
      newBest: $('new-best'),
      crashReason: $('over-crash-reason'),
      touch: $('touch-controls'),
    };

    this.updateBest(this.best);

    $('start-btn').addEventListener('click', () => this.callbacks.onStart?.());
    $('restart-btn').addEventListener('click', () => this.callbacks.onRestart?.());
    $('resume-btn').addEventListener('click', () => this.callbacks.onResume?.());
    $('quit-btn').addEventListener('click', () => this.callbacks.onQuit?.());
    this.el.pauseBtn.addEventListener('click', () => this.callbacks.onPause?.());
    this.el.muteBtn.addEventListener('click', () => this.callbacks.onMute?.());
  }

  _loadBest() {
    try {
      const v = parseInt(localStorage.getItem(CONFIG.storageKey) || '0', 10);
      return Number.isFinite(v) ? v : 0;
    } catch {
      return 0;
    }
  }

  saveBest(score) {
    this.best = score;
    try {
      localStorage.setItem(CONFIG.storageKey, String(score));
    } catch {
      /* storage may be unavailable */
    }
    this.updateBest(score);
  }

  updateBest(value) {
    this.el.best.textContent = String(value);
  }

  updateDistance(value) {
    if (value === this.lastDistance) return;
    this.lastDistance = value;
    this.el.distance.textContent = String(value);
  }

  updateFish(value) {
    if (value === this.lastFish) return;
    this.lastFish = value;
    this.el.fish.textContent = String(value);
  }

  setMuted(muted) {
    this.el.muteBtn.textContent = muted ? '🔇' : '🔊';
    this.el.muteBtn.title = muted ? '取消静音 (M)' : '静音 (M)';
  }

  setTouchCapable(capable) {
    this.touchCapable = capable;
  }

  setTouchActive(active) {
    const show = active && this.touchCapable;
    this.el.touch.classList.toggle('hidden', !show);
  }

  showMenu() {
    this.el.hud.classList.add('hidden');
    this.el.overlayStart.classList.remove('hidden');
    this.el.overlayPause.classList.add('hidden');
    this.el.overlayOver.classList.add('hidden');
    this.setTouchActive(false);
  }

  showPlaying() {
    this.el.hud.classList.remove('hidden');
    this.el.overlayStart.classList.add('hidden');
    this.el.overlayPause.classList.add('hidden');
    this.el.overlayOver.classList.add('hidden');
  }

  showPaused() {
    this.el.overlayPause.classList.remove('hidden');
    this.setTouchActive(false);
  }

  hidePaused() {
    this.el.overlayPause.classList.add('hidden');
  }

  showGameOver({ distance, fish, score, best, isNewBest, reason }) {
    this.el.resultDistance.textContent = String(distance);
    this.el.resultFish.textContent = String(fish);
    this.el.resultScore.textContent = String(score);
    this.el.resultBest.textContent = String(best);
    this.el.newBest.classList.toggle('hidden', !isNewBest);
    this.el.crashReason.textContent = CRASH_REASONS[reason] || '小心前方的障碍物';
    this.el.overlayOver.classList.remove('hidden');
    this.setTouchActive(false);
  }
}
