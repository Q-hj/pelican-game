// ============================================================
// 鹈鹕骑行 · Pelican Pedal — obstacles, fish pickups, spawner
// Everything is pooled and scrolls toward the camera.
// ============================================================

import * as THREE from 'three';
import { CONFIG, PALETTE } from './config.js';

const W = CONFIG.world;
const S = CONFIG.spawn;
const R = CONFIG.run;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Shared geometries / materials for collectibles
let fishAssets = null;
function getFishAssets() {
  if (fishAssets) return fishAssets;
  fishAssets = {
    body: new THREE.SphereGeometry(1, 10, 8),
    tail: new THREE.ConeGeometry(0.16, 0.32, 4),
    eyeGeo: new THREE.SphereGeometry(0.032, 6, 4),
    fin: new THREE.ConeGeometry(0.08, 0.2, 4),
    orange: new THREE.MeshStandardMaterial({
      color: 0xff8a55,
      roughness: 0.45,
      flatShading: true,
    }),
    orangeBelly: new THREE.MeshStandardMaterial({
      color: 0xffd2a8,
      roughness: 0.55,
      flatShading: true,
    }),
    orangeFin: new THREE.MeshStandardMaterial({
      color: 0xf06a3e,
      roughness: 0.55,
      flatShading: true,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xffc94d,
      emissive: 0x6b4400,
      emissiveIntensity: 0.7,
      roughness: 0.3,
      metalness: 0.55,
      flatShading: true,
    }),
    goldFin: new THREE.MeshStandardMaterial({
      color: 0xffa733,
      emissive: 0x4a2c00,
      emissiveIntensity: 0.5,
      roughness: 0.4,
      flatShading: true,
    }),
    eyeMat: new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.2 }),
  };
  return fishAssets;
}

function makeStripeTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffd146';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#2c3038';
  ctx.lineWidth = 14;
  for (let i = -size; i < size * 2; i += 28) {
    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export class EntityManager {
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.callbacks = callbacks;

    this.pools = { cone: [], rock: [], log: [], barrier: [] };
    this.activeObstacles = [];
    this.activeFish = [];
    this.fishPool = [];
    this.time = 0;
    this.distanceUntilSpawn = S.firstGap;
    this.spawnZ = W.spawnZ;

    this._buildAssets();
  }

  _buildAssets() {
    this.assets = {
      orange: new THREE.MeshStandardMaterial({
        color: 0xff7038,
        roughness: 0.6,
        flatShading: true,
      }),
      white: new THREE.MeshStandardMaterial({
        color: 0xfff6e8,
        roughness: 0.7,
        flatShading: true,
      }),
      stone: new THREE.MeshStandardMaterial({
        color: 0x8b96a6,
        roughness: 0.95,
        flatShading: true,
      }),
      stoneDark: new THREE.MeshStandardMaterial({
        color: 0x6f7a8a,
        roughness: 0.95,
        flatShading: true,
      }),
      moss: new THREE.MeshStandardMaterial({
        color: 0x6f9c58,
        roughness: 0.95,
        flatShading: true,
      }),
      wood: new THREE.MeshStandardMaterial({
        color: 0xa06a43,
        roughness: 0.9,
        flatShading: true,
      }),
      woodDark: new THREE.MeshStandardMaterial({
        color: 0x7c4f30,
        roughness: 0.95,
        flatShading: true,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: 0x555e68,
        roughness: 0.6,
        metalness: 0.3,
        flatShading: true,
      }),
      stripe: new THREE.MeshStandardMaterial({
        map: makeStripeTexture(),
        roughness: 0.7,
      }),
      lamp: new THREE.MeshBasicMaterial({ color: 0xff8a3c }),
    };
  }

  // ----------------------------------------------------------
  // Factories
  // ----------------------------------------------------------
  _makeObstacle(type) {
    const a = this.assets;
    const group = new THREE.Group();
    let halfWidth = 0.4;
    let halfDepth = 0.4;
    let height = 0.9;

    if (type === 'cone') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.62), a.orange);
      base.position.y = 0.035;
      group.add(base);

      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.8, 9), a.orange);
      cone.position.y = 0.46;
      group.add(cone);

      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.155, 0.16, 9, 1),
        a.white
      );
      band.position.y = 0.5;
      band.scale.setScalar(1.04);
      group.add(band);

      halfWidth = 0.36;
      halfDepth = 0.36;
      height = 0.86;
    } else if (type === 'rock') {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), a.stone);
      rock.scale.set(1.05, 0.82, 0.92);
      rock.position.y = 0.56;
      rock.rotation.set(rand(0, 2), rand(0, 3), rand(0, 1));
      group.add(rock);

      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 0), a.moss);
      moss.scale.set(1.3, 0.28, 1.1);
      moss.position.set(0.1, 0.95, -0.05);
      group.add(moss);

      const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), a.stoneDark);
      pebble.position.set(-0.55, 0.14, 0.2);
      group.add(pebble);

      halfWidth = 0.78;
      halfDepth = 0.66;
      height = 1.02;
    } else if (type === 'log') {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 2.3, 9), a.wood);
      log.rotation.z = Math.PI / 2;
      log.position.y = 0.32;
      group.add(log);

      for (const s of [-1, 1]) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.27, 0.035, 5, 12),
          a.woodDark
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(s * 1.13, 0.32, 0);
        group.add(ring);
      }

      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.34, 6), a.woodDark);
      stub.position.set(-0.35, 0.66, 0.05);
      stub.rotation.z = 0.5;
      group.add(stub);

      halfWidth = 1.2;
      halfDepth = 0.34;
      height = 0.64;
    } else {
      // barrier
      const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.52, 0.09), a.stripe);
      panel.position.y = 0.66;
      group.add(panel);

      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.09), a.metal);
        leg.position.set(s * 1.0, 0.45, 0);
        group.add(leg);

        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.5), a.metal);
        foot.position.set(s * 1.0, 0.03, 0);
        group.add(foot);
      }

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), a.lamp);
      lamp.position.set(0, 1.0, 0.02);
      group.add(lamp);

      halfWidth = 1.22;
      halfDepth = 0.28;
      height = 0.94;
    }

    group.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });

    const entry = {
      group,
      type,
      halfWidth,
      halfDepth,
      height,
      x: 0,
      z: 0,
      active: false,
    };
    group.userData.entry = entry;
    return entry;
  }

  _obtainObstacle(type) {
    const pool = this.pools[type];
    let entry = pool.pop();
    if (!entry) {
      entry = this._makeObstacle(type);
      this.scene.add(entry.group);
    }
    entry.active = true;
    entry.group.visible = true;
    this.activeObstacles.push(entry);
    return entry;
  }

  _releaseObstacle(entry) {
    entry.active = false;
    entry.group.visible = false;
    this.pools[entry.type].push(entry);
    const i = this.activeObstacles.indexOf(entry);
    if (i !== -1) this.activeObstacles.splice(i, 1);
  }

  // ----------------------------------------------------------
  // Fish
  // ----------------------------------------------------------
  _makeFish() {
    const assets = getFishAssets();
    const group = new THREE.Group();

    const body = new THREE.Mesh(assets.body, assets.orange);
    body.scale.set(0.13, 0.18, 0.3);
    group.add(body);

    const belly = new THREE.Mesh(assets.body, assets.orangeBelly);
    belly.scale.set(0.1, 0.1, 0.23);
    belly.position.set(0, -0.05, 0.01);
    group.add(belly);

    const tail = new THREE.Mesh(assets.tail, assets.orangeFin);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0, 0.36);
    tail.scale.set(1, 1, 1);
    group.add(tail);

    const fin = new THREE.Mesh(assets.fin, assets.orangeFin);
    fin.position.set(0, 0.15, -0.02);
    fin.rotation.x = 0.3;
    fin.scale.set(1, 1, 0.6);
    group.add(fin);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(assets.eyeGeo, assets.eyeMat);
      eye.position.set(s * 0.1, 0.045, -0.2);
      group.add(eye);
    }

    group.traverse((o) => {
      if (o.isMesh) o.castShadow = false;
    });

    return {
      group,
      body,
      belly,
      tail,
      fin,
      eyes: group.children.filter((c) => c.geometry === assets.eyeGeo),
      gold: false,
      x: 0,
      z: 0,
      baseY: 0.72,
      phase: 0,
      active: false,
      spin: 0,
    };
  }

  _obtainFish() {
    let fish = this.fishPool.pop();
    if (!fish) {
      fish = this._makeFish();
      this.scene.add(fish.group);
    }
    fish.active = true;
    fish.group.visible = true;
    this.activeFish.push(fish);
    return fish;
  }

  _releaseFish(fish) {
    fish.active = false;
    fish.group.visible = false;
    this.fishPool.push(fish);
    const i = this.activeFish.indexOf(fish);
    if (i !== -1) this.activeFish.splice(i, 1);
  }

  _setFishGold(fish, gold) {
    const assets = getFishAssets();
    fish.gold = gold;
    fish.body.material = gold ? assets.gold : assets.orange;
    fish.belly.visible = !gold;
    fish.tail.material = gold ? assets.goldFin : assets.orangeFin;
    fish.fin.material = gold ? assets.goldFin : assets.orangeFin;
    fish.group.scale.setScalar(gold ? 1.45 : 1);
  }

  // ----------------------------------------------------------
  // Spawning
  // ----------------------------------------------------------
  _spawnFishAt(x, y, z, gold) {
    const fish = this._obtainFish();
    fish.x = x;
    fish.baseY = y;
    fish.z = z;
    fish.phase = rand(0, Math.PI * 2);
    fish.spin = rand(0, Math.PI * 2);
    fish.group.position.set(x, y, z);
    fish.group.rotation.set(0, 0, 0);
    this._setFishGold(fish, gold);
  }

  _spawnFishLine(laneX, zBase, pattern, goldChance = 0.12) {
    const count = 5 + ((Math.random() * 3) | 0);
    const spacing = S.fishSpacing;
    const goldIndex = Math.random() < goldChance ? (count / 2) | 0 : -1;

    for (let i = 0; i < count; i++) {
      let x = laneX;
      let y = 0.72;
      const z = zBase - i * spacing;

      if (pattern === 'sine') {
        x += Math.sin(i * 0.85) * 1.5;
      } else if (pattern === 'arc') {
        const p = count > 1 ? i / (count - 1) : 0.5;
        y = 0.72 + Math.sin(p * Math.PI) * 1.25;
      }

      this._spawnFishAt(clamp(x, -5.1, 5.1), y, z, i === goldIndex);
    }
  }

  _obstacleAt(type, lane, z) {
    const entry = this._obtainObstacle(type);
    entry.x = S.laneX[lane] + rand(-0.25, 0.25);
    entry.z = z;
    entry.group.position.set(entry.x, 0, z);
    entry.group.rotation.y = rand(-0.12, 0.12);
    return entry;
  }

  _spawnPattern(zBase = this.spawnZ) {
    const difficulty = clamp(
      (this.currentSpeed - R.baseSpeed) / (R.maxSpeed - R.baseSpeed),
      0,
      1
    );

    // Occasionally a pure fish breather, otherwise obstacles
    const obstacleRoll = Math.random();
    let obstacleLane = -1;
    let primary = null;
    let usedLanes = [];

    if (obstacleRoll > 0.12) {
      const lane = (Math.random() * 3) | 0;
      obstacleLane = lane;
      usedLanes = [lane];
      const typeRoll = Math.random();
      let type = 'cone';
      if (typeRoll > 0.72) type = 'barrier';
      else if (typeRoll > 0.5) type = 'log';
      else if (typeRoll > 0.3) type = 'rock';

      primary = this._obstacleAt(type, lane, zBase);

      // Second obstacle at higher difficulty, always leaving a free lane
      if (difficulty > 0.25 && Math.random() < 0.14 + difficulty * 0.2) {
        const options = [0, 1, 2].filter((l) => l !== lane);
        const lane2 = pick(options);
        usedLanes.push(lane2);
        this._obstacleAt(pick(['cone', 'rock', 'barrier']), lane2, zBase + rand(-1.2, 1.2));
      }
    }

    // Fish
    if (Math.random() < 0.78) {
      const freeLanes = [0, 1, 2].filter((l) => !usedLanes.includes(l));
      const laneIdx = freeLanes.length ? pick(freeLanes) : obstacleLane;
      const laneX = S.laneX[clamp(laneIdx, 0, 2)];

      if (primary && Math.random() < 0.3) {
        // Arc of fish over the obstacle: rewards jumping
        this._spawnFishLine(primary.x, zBase + 3.4, 'arc', 0.18);
      } else if (Math.random() < 0.3) {
        this._spawnFishLine(laneX, zBase, 'sine');
      } else {
        this._spawnFishLine(laneX, zBase, 'line');
      }
    }
  }

  // ----------------------------------------------------------
  // Run lifecycle
  // ----------------------------------------------------------
  reset() {
    this.clear();
    this.time = 0;
    this.currentSpeed = R.baseSpeed;
    this.distanceUntilSpawn = S.firstGap;

    // Pre-populate the road ahead so the action starts right away
    const initialZ = [-30, -58, -88, -118, -146];
    for (const z of initialZ) {
      this._spawnPattern(z);
    }
  }

  clear() {
    for (let i = this.activeObstacles.length - 1; i >= 0; i--) {
      this._releaseObstacle(this.activeObstacles[i]);
    }
    for (let i = this.activeFish.length - 1; i >= 0; i--) {
      this._releaseFish(this.activeFish[i]);
    }
    this.distanceUntilSpawn = S.firstGap;
  }

  update(dt, speed, player, elapsed) {
    this.time += dt;
    this.currentSpeed = speed;

    this.distanceUntilSpawn -= speed * dt;
    if (this.distanceUntilSpawn <= 0) {
      this._spawnPattern();
      const difficulty = clamp(
        (speed - R.baseSpeed) / (R.maxSpeed - R.baseSpeed),
        0,
        1
      );
      const gap = R.baseSpeed === R.maxSpeed
        ? S.maxGap
        : (S.maxGap - (S.maxGap - S.minGap) * difficulty);
      this.distanceUntilSpawn = gap + rand(-3, 3);
    }

    // Obstacles
    for (let i = this.activeObstacles.length - 1; i >= 0; i--) {
      const o = this.activeObstacles[i];
      o.z += speed * dt;
      o.group.position.z = o.z;

      // Collision with the rider (player stays at z≈0)
      if (Math.abs(o.z) < o.halfDepth + R.playerHalfDepth) {
        const overlapX = Math.abs(o.x - player.x);
        if (overlapX < o.halfWidth + R.playerHalfWidth - 0.08) {
          const jumpHeight = player.y;
          if (jumpHeight < o.height - 0.14) {
            if (this.callbacks.onCrash) this.callbacks.onCrash(o);
          }
        }
      }

      if (o.z > W.despawnZ) this._releaseObstacle(o);
    }

    // Fish
    const collectY = player.y + R.bodyCenterY;
    for (let i = this.activeFish.length - 1; i >= 0; i--) {
      const fish = this.activeFish[i];
      fish.z += speed * dt;
      fish.phase += dt * 3.4;
      fish.spin += dt * 2.4;

      const bob = Math.sin(this.time * 3.6 + fish.phase) * 0.08;
      fish.group.position.set(
        fish.x,
        fish.baseY + bob,
        fish.z
      );
      fish.group.rotation.y = Math.sin(this.time * 4 + fish.phase) * 0.25;
      fish.group.rotation.z = Math.sin(this.time * 5 + fish.phase) * 0.1;
      fish.tail.rotation.y = Math.sin(this.time * 10 + fish.phase) * 0.55;

      const dx = fish.x - player.x;
      const dy = fish.baseY + bob - collectY;
      const dz = fish.z;
      if (
        Math.abs(dz) < 1.15 &&
        Math.abs(dx) < 0.95 &&
        Math.abs(dy) < 1.15
      ) {
        if (this.callbacks.onFish) this.callbacks.onFish(fish);
        this._releaseFish(fish);
        continue;
      }

      if (fish.z > W.despawnZ) this._releaseFish(fish);
    }
  }
}
