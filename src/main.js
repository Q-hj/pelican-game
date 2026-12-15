// ============================================================
// 鹈鹕骑行 · Pelican Pedal — bootstrap, state machine & camera
// ============================================================

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { World } from './world.js';
import { Rider } from './rider.js';
import { EntityManager } from './entities.js';
import { Particles } from './particles.js';
import { AudioManager } from './audio.js';
import { Input } from './input.js';
import { HUD } from './hud.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const MENU_SPEED = 6;

class Game {
  constructor() {
    this.canvas = document.getElementById('game');

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatioMax)
    );
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = CONFIG.render.exposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      CONFIG.render.fovBase,
      window.innerWidth / window.innerHeight,
      0.1,
      700
    );

    this.world = new World(this.scene, this.renderer);
    this.rider = new Rider(this.scene);
    this.entities = new EntityManager(this.scene, {
      onFish: (fish) => this._onFish(fish),
      onCrash: (obstacle) => this._onCrash(obstacle),
    });
    this.particles = new Particles(this.scene);
    this.audio = new AudioManager();
    this.input = new Input(this.canvas);
    this.hud = new HUD({
      onStart: () => this.startRun(),
      onRestart: () => this.startRun(),
      onResume: () => this.resume(),
      onQuit: () => this.quitToMenu(),
      onMute: () => this.toggleMute(),
      onPause: () => this.pause(),
    });

    this.touchCapable =
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0;
    this.hud.setTouchCapable(this.touchCapable);

    // ---- run state ----
    this.state = 'menu';
    this.worldTime = 0;
    this.menuTime = 0;
    this.runTime = 0;
    this.speed = 0;
    this.distance = 0;
    this.fishTotal = 0;
    this.fishScore = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.player = { x: 0, y: 0, vy: 0, airborne: false };
    this.crashTimer = 0;
    this.crashReason = 'cone';
    this.gameOverShown = false;
    this.cameraShake = 0;
    this.lastTime = performance.now();

    this._camTarget = new THREE.Vector3(0, 2.8, 8);
    this._lookTarget = new THREE.Vector3(0, 1.5, -0.2);
    this._tmpLook = new THREE.Vector3();
    this._tmpVec = new THREE.Vector3();
    this.camera.position.copy(this._camTarget);
    this.camera.lookAt(this._lookTarget);

    this.hud.showMenu();
    this.hud.updateBest(this.hud.best);

    window.addEventListener('resize', () => this._onResize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
    });
    window.addEventListener('keydown', (e) => this._onGlobalKey(e));

    this._loopBound = this._loop.bind(this);
    requestAnimationFrame(this._loopBound);
  }

  // ----------------------------------------------------------
  // Lifecycle
  // ----------------------------------------------------------
  startRun() {
    if (this.state === 'playing' || this.state === 'paused') return;

    this.audio.init();
    this.audio.start();

    this.state = 'playing';
    this.runTime = 0;
    this.speed = CONFIG.run.baseSpeed;
    this.distance = 0;
    this.fishTotal = 0;
    this.fishScore = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.player.x = 0;
    this.player.y = 0;
    this.player.vy = 0;
    this.player.airborne = false;
    this.crashTimer = 0;
    this.gameOverShown = false;
    this.cameraShake = 0;

    this.rider.reset();
    this.rider.group.position.x = 0;
    this.entities.reset();

    this.input.clearTransient();
    this.hud.showPlaying();
    this.hud.updateDistance(0);
    this.hud.updateFish(0);
    this.hud.updateBest(this.hud.best);
    this.hud.setTouchActive(this.touchCapable);
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.uiClick();
    this.hud.showPaused();
    this.hud.setTouchActive(false);
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.hud.hidePaused();
    this.hud.setTouchActive(this.touchCapable);
  }

  quitToMenu() {
    this.state = 'menu';
    this.menuTime = 0;
    this.speed = MENU_SPEED;
    this.entities.clear();
    this.rider.reset();
    this.rider.group.position.x = 0;
    this.player.x = 0;
    this.player.y = 0;
    this.player.vy = 0;
    this.player.airborne = false;
    this.input.clearTransient();
    this.hud.showMenu();
    this.hud.setTouchActive(false);
  }

  toggleMute() {
    const muted = this.audio.toggle();
    this.hud.setMuted(muted);
  }

  // ----------------------------------------------------------
  // Event handlers
  // ----------------------------------------------------------
  _onGlobalKey(e) {
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      if (this.state === 'menu' || this.state === 'gameover') {
        e.preventDefault();
        this.startRun();
      }
    }
    if (e.code === 'KeyR' && this.state === 'gameover') {
      this.startRun();
    }
  }

  _onFish(fish) {
    if (this.state !== 'playing') return;
    const gold = fish.gold;
    this.fishTotal += 1;
    this.fishScore += gold ? CONFIG.score.goldFish : CONFIG.score.fish;
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.comboTimer = 2;

    if (gold) this.audio.gold();
    else this.audio.fish(this.combo);

    this._tmpVec.set(fish.x, fish.group.position.y, fish.z);
    this.particles.fishBurst(this._tmpVec, gold);
    this.hud.updateFish(this.fishTotal);
  }

  _onCrash(obstacle) {
    if (this.state !== 'playing') return;

    this.state = 'crashed';
    this.crashTimer = 0;
    this.gameOverShown = false;
    this.crashReason = obstacle.type;
    this.rider.startCrash();
    this.audio.crash();
    this.cameraShake = 0.65;

    this._tmpVec.set(this.player.x, 1.3 + this.player.y, 0.1);
    this.particles.crash(this._tmpVec);
    this.hud.setTouchActive(false);
    this.hud.updateDistance(Math.floor(this.distance));
    this.hud.updateFish(this.fishTotal);
    this.input.clearTransient();
  }

  _showGameOver() {
    const distance = Math.floor(this.distance);
    const score = distance + this.fishScore;
    const previousBest = this.hud.best;
    const isNewBest = score > previousBest;
    if (isNewBest) this.hud.saveBest(score);

    this.hud.showGameOver({
      distance,
      fish: this.fishTotal,
      score,
      best: Math.max(previousBest, score),
      isNewBest,
      reason: this.crashReason,
    });
    this.audio.gameOver();
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, CONFIG.render.pixelRatioMax)
    );
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ----------------------------------------------------------
  // Main loop
  // ----------------------------------------------------------
  _loop(now) {
    const dt = clamp((now - this.lastTime) / 1000, 0.001, 0.05);
    this.lastTime = now;

    this._update(dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this._loopBound);
  }

  _update(dt) {
    this.input.update(dt);
    if (this.input.consumeMute()) this.toggleMute();

    let scrollSpeed = 0;
    switch (this.state) {
      case 'menu':
        scrollSpeed = this._updateMenu(dt);
        break;
      case 'playing':
        scrollSpeed = this._updatePlaying(dt);
        break;
      case 'paused':
        if (this.input.consumePause()) this.resume();
        break;
      case 'crashed':
      case 'gameover':
        scrollSpeed = this._updateCrashed(dt);
        break;
      default:
        break;
    }

    this.audio.updateWind(this.speed, this.state === 'playing');
    this.particles.update(dt, scrollSpeed);
  }

  _updateMenu(dt) {
    this.menuTime += dt;
    this.worldTime += dt;
    this.speed = MENU_SPEED;

    this.world.update(dt, MENU_SPEED, this.worldTime);
    this.rider.update(dt, { speed: MENU_SPEED, menu: true });
    this.rider.setHeadlight(this.world.nightFactor);
    this._updateMenuCamera(dt);
    return MENU_SPEED;
  }

  _updatePlaying(dt) {
    this.runTime += dt;
    this.worldTime += dt;
    this.speed = Math.min(
      CONFIG.run.maxSpeed,
      CONFIG.run.baseSpeed + this.runTime * CONFIG.run.accel
    );
    this.distance += this.speed * dt;

    const steer = this.input.steer;
    this.player.x = clamp(
      this.player.x + steer * CONFIG.run.steerSpeed * dt,
      -CONFIG.spawn.playerLimitX,
      CONFIG.spawn.playerLimitX
    );

    // Jump
    if (this.input.consumeJump() && !this.player.airborne) {
      this.player.vy = CONFIG.run.jumpVelocity;
      this.player.airborne = true;
      this.rider.triggerJump();
      this.audio.jump();
      this._tmpVec.set(this.player.x, 0.2, 0.2);
      this.particles.dust(this._tmpVec);
    }

    if (this.player.airborne) {
      this.player.vy -= CONFIG.run.gravity * dt;
      this.player.y += this.player.vy * dt;
      if (this.player.y <= 0) {
        this.player.y = 0;
        this.player.vy = 0;
        this.player.airborne = false;
        this.rider.triggerLand();
        this.audio.land();
        this._tmpVec.set(this.player.x, 0.2, 0.2);
        this.particles.dust(this._tmpVec);
      }
    }

    if (this.input.consumePause()) {
      this.pause();
      return 0;
    }

    this.entities.update(dt, this.speed, this.player, this.runTime);

    this.rider.group.position.x = this.player.x;
    this.rider.update(dt, {
      speed: this.speed,
      steer,
      jumpY: this.player.y,
      airborne: this.player.airborne,
      verticalVel: this.player.vy,
    });

    this.world.update(dt, this.speed, this.worldTime);
    this.rider.setHeadlight(this.world.nightFactor);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    this.hud.updateDistance(Math.floor(this.distance));
    this._updateChaseCamera(dt);

    return this.speed;
  }

  _updateCrashed(dt) {
    this.crashTimer += dt;
    this.worldTime += dt;

    this.speed *= Math.exp(-2.6 * dt);
    if (this.speed < 0.5) this.speed = 0;

    this.world.update(dt, this.speed, this.worldTime);
    this.rider.setHeadlight(this.world.nightFactor);
    this.rider.group.position.x = this.player.x;
    this.rider.update(dt, {});

    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.5);
    this._updateChaseCamera(dt);
    this.hud.updateDistance(Math.floor(this.distance));

    if (!this.gameOverShown && this.crashTimer > 1.15) {
      this.gameOverShown = true;
      this.state = 'gameover';
      this._showGameOver();
    }

    return this.speed;
  }

  // ----------------------------------------------------------
  // Camera
  // ----------------------------------------------------------
  _setFov(target, dt) {
    if (Math.abs(this.camera.fov - target) < 0.02) return;
    this.camera.fov += (target - this.camera.fov) * (1 - Math.exp(-dt * 4));
    this.camera.updateProjectionMatrix();
  }

  _updateMenuCamera(dt) {
    const a = this.menuTime * 0.22;
    this._camTarget.set(
      Math.sin(a) * 4.3,
      2.85 + Math.sin(this.menuTime * 0.5) * 0.12,
      4.6 + Math.cos(a) * 3.6
    );
    const k = 1 - Math.exp(-dt * 3.2);
    this.camera.position.lerp(this._camTarget, k);
    this._lookTarget.lerp(this._tmpLook.set(0, 1.55, -0.2), k);
    this.camera.lookAt(this._lookTarget);
    this._setFov(CONFIG.render.fovBase, dt);
  }

  _updateChaseCamera(dt) {
    const shake = this.cameraShake;
    const sx = (Math.random() - 0.5) * shake * 1.1;
    const sy = (Math.random() - 0.5) * shake * 0.8;
    const crashed = this.state === 'crashed' || this.state === 'gameover';
    const portrait = this.camera.aspect < 0.9;

    // In portrait the horizontal FOV is very narrow, so follow the rider
    // much more closely and pull the camera back a little.
    const followPos = portrait ? 0.8 : 0.38;
    const followLook = portrait ? 0.86 : 0.55;

    this._camTarget.set(
      this.player.x * followPos + sx,
      4.05 + this.player.y * 0.3 + sy + (portrait ? 0.45 : 0),
      7.8 + (portrait ? 1.9 : 0) + (crashed ? 0.9 : 0)
    );
    this.camera.position.lerp(this._camTarget, 1 - Math.exp(-dt * 5.2));

    this._lookTarget.lerp(
      this._tmpLook.set(
        this.player.x * followLook,
        1.45 + this.player.y * 0.55,
        -5.6
      ),
      1 - Math.exp(-dt * 7)
    );
    this.camera.lookAt(this._lookTarget);

    const speedT = clamp(
      (this.speed - CONFIG.run.baseSpeed) /
        (CONFIG.run.maxSpeed - CONFIG.run.baseSpeed),
      0,
      1
    );
    const fovBase = portrait ? 64 : CONFIG.render.fovBase;
    const fovMax = portrait ? 74 : CONFIG.render.fovMax;
    const targetFov =
      fovBase +
      speedT * (fovMax - fovBase) +
      (this.player.airborne ? 1.5 : 0);
    this._setFov(targetFov, dt);
  }
}

const game = new Game();
// handy for debugging in the console
window.__pelicanGame = game;
