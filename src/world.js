// ============================================================
// 鹈鹕骑行 · Pelican Pedal — procedural world
// Sky, day/night cycle, road, scenery, clouds, stars...
// Everything scrolls toward +z while the rider stays near z=0.
// ============================================================

import * as THREE from 'three';
import { CONFIG, PALETTE } from './config.js';

const W = CONFIG.world;

const rand = (a, b) => a + Math.random() * (b - a);
const smoothstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

// Time-of-day color keyframes. t: 0 = sunrise, 0.25 = noon,
// 0.5 = sunset, 0.75 = midnight, wrapping around.
const SKY_KEYS = [
  [0.0, 0xf2a06a],
  [0.055, 0xa9d4ec],
  [0.25, 0x94c9ec],
  [0.42, 0x9ccbe8],
  [0.48, 0xf3b072],
  [0.515, 0xef9455],
  [0.55, 0x8a5f73],
  [0.6, 0x322b4d],
  [0.68, 0x0a1428],
  [0.92, 0x0a1428],
  [0.962, 0x3c3556],
  [0.988, 0xc07a63],
  [1.0, 0xf2a06a],
];

const FOG_KEYS = [
  [0.0, 0xe4ae86],
  [0.055, 0xbddcee],
  [0.25, 0xb7d9ee],
  [0.42, 0xbdd9ea],
  [0.48, 0xeec094],
  [0.515, 0xe9ad86],
  [0.55, 0x7c6078],
  [0.6, 0x2c3150],
  [0.68, 0x0f1b31],
  [0.92, 0x0f1b31],
  [0.962, 0x3a3550],
  [0.988, 0xb98a72],
  [1.0, 0xe4ae86],
];

function buildKeyframes(keys) {
  return keys.map(([t, hex]) => [t, new THREE.Color(hex)]);
}

function sampleKeyframes(keys, t, target) {
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, c0] = keys[i];
    const [t1, c1] = keys[i + 1];
    if (t <= t1) {
      const u = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
      target.copy(c0).lerp(c1, Math.min(1, Math.max(0, u)));
      return target;
    }
  }
  target.copy(keys[keys.length - 1][1]);
  return target;
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function createRadialTexture(inner, middle) {
  const size = 128;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, middle);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class World {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.timeOfDay = W.startTimeOfDay;
    this.dayLength = W.dayLength;

    this._sky = new THREE.Color();
    this._fog = new THREE.Color();
    this._tmpA = new THREE.Color();
    this._tmpB = new THREE.Color();
    this._sunDir = new THREE.Vector3();
    this._moonDir = new THREE.Vector3();
    this._lightDir = new THREE.Vector3();

    this.skyKeys = buildKeyframes(SKY_KEYS);
    this.fogKeys = buildKeyframes(FOG_KEYS);
    this.scenery = [];
    this.lamps = [];
    this.clouds = [];
    this.hills = [];

    this._buildAtmosphere();
    this._buildLights();
    this._buildGround();
    this._buildRoad();
    this._buildScenery();
    this._buildLamps();
    this._buildClouds();
    this._buildStars();
    this._buildCelestialSprites();
    this._buildHills();
    this.applyTimeOfDay(0);
    this.updateScrolling(0, 0);
  }

  // ----------------------------------------------------------
  // Sky & lighting
  // ----------------------------------------------------------
  _buildAtmosphere() {
    this.scene.background = new THREE.Color(0x94c9ec);
    this.scene.fog = new THREE.Fog(0xb7d9ee, W.fogNear, W.fogFar);
  }

  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0xd9ecff, 0x7c9460, 1);
    this.scene.add(this.hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff2dc, 2.4);
    this.sunLight.position.set(-24, 40, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const cam = this.sunLight.shadow.camera;
    cam.left = -38;
    cam.right = 38;
    cam.top = 34;
    cam.bottom = -42;
    cam.near = 1;
    cam.far = 180;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0xbcd7ff, 0.35);
    this.fillLight.position.set(30, 18, 30);
    this.scene.add(this.fillLight);
  }

  // ----------------------------------------------------------
  // Ground + road
  // ----------------------------------------------------------
  _buildGround() {
    // Grass texture
    const c = makeCanvas(128, 128);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#7fae62';
    ctx.fillRect(0, 0, 128, 128);
    const speckles = ['#6b9c51', '#8cc06f', '#5b8a47', '#95c67a'];
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = speckles[(Math.random() * speckles.length) | 0];
      ctx.globalAlpha = rand(0.12, 0.4);
      const s = rand(1, 3.4);
      ctx.fillRect(rand(0, 128), rand(0, 128), s, s * 1.6);
    }
    ctx.globalAlpha = 1;
    const grassTex = new THREE.CanvasTexture(c);
    grassTex.colorSpace = THREE.SRGBColorSpace;
    grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
    grassTex.repeat.set(60, 60);
    grassTex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    const groundGeo = new THREE.PlaneGeometry(900, 900);
    const groundMat = new THREE.MeshLambertMaterial({ map: grassTex });
    this.ground = new THREE.Mesh(groundGeo, groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.set(0, -0.02, -180);
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    // Dirt shoulders just outside the asphalt
    const shoulderMat = new THREE.MeshLambertMaterial({ color: 0xb09e74 });
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, W.roadLength),
        shoulderMat
      );
      shoulder.rotation.x = -Math.PI / 2;
      shoulder.position.set(side * (W.roadHalfWidth + 1.1), 0.005, W.roadCenterZ);
      shoulder.receiveShadow = true;
      this.scene.add(shoulder);
    }
  }

  _buildRoad() {
    // Procedural asphalt tile: one tile = W.roadLength / 40 world units long
    const tw = 128;
    const th = 256;
    const c = makeCanvas(tw, th);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3d434e';
    ctx.fillRect(0, 0, tw, th);

    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      const s = rand(0.6, 2.4);
      ctx.fillRect(rand(0, tw), rand(0, th), s, s);
    }

    // solid edge lines
    ctx.fillStyle = 'rgba(238,236,226,0.92)';
    ctx.fillRect(4, 0, 4, th);
    ctx.fillRect(tw - 8, 0, 4, th);

    // dashed lane dividers at x = ±2.1 (road half width 7)
    const dashX = [tw * 0.35 - 2, tw * 0.65 - 2];
    for (const x of dashX) {
      ctx.fillRect(x, 0, 4, th * 0.44);
    }

    const roadTex = new THREE.CanvasTexture(c);
    roadTex.colorSpace = THREE.SRGBColorSpace;
    roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;
    roadTex.repeat.set(1, 40);
    roadTex.anisotropy = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    this.roadTexture = roadTex;
    this.roadTileLength = W.roadLength / 40;

    const roadGeo = new THREE.PlaneGeometry(W.roadHalfWidth * 2, W.roadLength);
    const roadMat = new THREE.MeshLambertMaterial({ map: roadTex });
    this.road = new THREE.Mesh(roadGeo, roadMat);
    this.road.rotation.x = -Math.PI / 2;
    this.road.position.set(0, 0.012, W.roadCenterZ);
    this.road.receiveShadow = true;
    this.scene.add(this.road);

    // Curbs
    const curbMat = new THREE.MeshLambertMaterial({ color: 0xd6dbd4 });
    const curbGeo = new THREE.BoxGeometry(0.55, 0.16, W.roadLength);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * (W.roadHalfWidth + 0.22), 0.06, W.roadCenterZ);
      curb.receiveShadow = true;
      curb.castShadow = false;
      this.scene.add(curb);
    }
  }

  // ----------------------------------------------------------
  // Scenery (trees, bushes, rocks) — recycled around the player
  // ----------------------------------------------------------
  _buildScenery() {
    const geo = {
      trunk: new THREE.CylinderGeometry(0.14, 0.22, 1.3, 6),
      cone: new THREE.ConeGeometry(1, 1, 7),
      blob: new THREE.IcosahedronGeometry(1, 0),
      rock: new THREE.DodecahedronGeometry(1, 0),
    };
    const mat = {
      trunk: new THREE.MeshLambertMaterial({ color: PALETTE.trunk, flatShading: true }),
      pine: new THREE.MeshLambertMaterial({ color: PALETTE.pine, flatShading: true }),
      pineDark: new THREE.MeshLambertMaterial({ color: PALETTE.pineDark, flatShading: true }),
      leaf: new THREE.MeshLambertMaterial({ color: PALETTE.leaf, flatShading: true }),
      leafLight: new THREE.MeshLambertMaterial({ color: 0x7bb56e, flatShading: true }),
      bush: new THREE.MeshLambertMaterial({ color: 0x4f8c4c, flatShading: true }),
      stone: new THREE.MeshLambertMaterial({ color: PALETTE.stone, flatShading: true }),
    };
    this.sceneryGeo = geo;
    this.sceneryMat = mat;

    const makers = {
      pine: () => {
        const g = new THREE.Group();
        const trunk = new THREE.Mesh(geo.trunk, mat.trunk);
        trunk.position.y = 0.65;
        trunk.castShadow = true;
        g.add(trunk);
        const layers = [
          [1.05, 1.65, 1.05, 1.55],
          [0.82, 1.35, 0.82, 2.4],
          [0.56, 1.05, 0.56, 3.15],
        ];
        for (const [sx, sy, sz, y] of layers) {
          const m = new THREE.Mesh(geo.cone, (y > 1.6) ? mat.pineDark : mat.pine);
          m.scale.set(sx, sy, sz);
          m.position.y = y;
          m.rotation.y = rand(0, Math.PI);
          m.castShadow = true;
          g.add(m);
        }
        return g;
      },
      round: () => {
        const g = new THREE.Group();
        const trunk = new THREE.Mesh(geo.trunk, mat.trunk);
        trunk.scale.y = 1.35;
        trunk.position.y = 0.85;
        trunk.castShadow = true;
        g.add(trunk);
        const a = new THREE.Mesh(geo.blob, mat.leaf);
        a.scale.set(1.35, 1.1, 1.35);
        a.position.y = 2.35;
        a.rotation.set(rand(0, 3), rand(0, 3), 0);
        a.castShadow = true;
        g.add(a);
        const b = new THREE.Mesh(geo.blob, mat.leafLight);
        b.scale.set(0.85, 0.75, 0.85);
        b.position.set(rand(-0.6, 0.6), 2.95, rand(-0.4, 0.4));
        b.rotation.set(rand(0, 3), rand(0, 3), 0);
        b.castShadow = true;
        g.add(b);
        return g;
      },
      bush: () => {
        const g = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const m = new THREE.Mesh(geo.blob, i % 2 ? mat.leafLight : mat.bush);
          const s = rand(0.45, 0.75);
          m.scale.set(s, s * 0.8, s);
          m.position.set(rand(-0.55, 0.55), rand(0.3, 0.55), rand(-0.4, 0.4));
          m.rotation.set(rand(0, 3), rand(0, 3), 0);
          m.castShadow = true;
          g.add(m);
        }
        return g;
      },
      rock: () => {
        const g = new THREE.Group();
        const m = new THREE.Mesh(geo.rock, mat.stone);
        m.scale.set(rand(0.6, 1.1), rand(0.45, 0.8), rand(0.6, 1.1));
        m.position.y = 0.3;
        m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
        m.castShadow = true;
        g.add(m);
        return g;
      },
    };

    const plan = [
      ['pine', 10],
      ['round', 9],
      ['bush', 9],
      ['rock', 7],
    ];

    for (const [kind, count] of plan) {
      for (let i = 0; i < count; i++) {
        const obj = makers[kind]();
        obj.userData.kind = kind;
        this._placeScenery(obj, true);
        this.scene.add(obj);
        this.scenery.push(obj);
      }
    }
  }

  _placeScenery(obj, initial) {
    const side = Math.random() > 0.5 ? 1 : -1;
    obj.position.x = side * rand(9.6, 24);
    obj.position.z = initial ? rand(W.spawnZ, 8) : -rand(145, 178);
    obj.rotation.y = rand(0, Math.PI * 2);
    const s = rand(0.8, 1.35);
    obj.scale.setScalar(s);
  }

  _buildLamps() {
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x3e4650 });
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xd9d2c2 });
    this.glowTex = createRadialTexture('rgba(255,235,180,1)', 'rgba(255,190,90,0.55)');
    this.glowMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: 0xffcf7a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });

    const count = 9;
    const spacing = 40;
    const span = count * spacing;

    for (let i = 0; i < count; i++) {
      const sign = i % 2 === 0 ? -1 : 1;
      const g = new THREE.Group();

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 4.6, 6), poleMat);
      pole.position.y = 2.3;
      pole.castShadow = true;
      g.add(pole);

      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.35, 6), poleMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(sign * 0.62, 4.5, 0);
      arm.castShadow = true;
      g.add(arm);

      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.3, 7), poleMat);
      shade.position.set(sign * 1.28, 4.52, 0);
      g.add(shade);

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), this.bulbMat);
      bulb.position.set(sign * 1.28, 4.33, 0);
      g.add(bulb);

      const glow = new THREE.Sprite(this.glowMat);
      glow.scale.setScalar(4.2);
      glow.position.set(sign * 1.28, 4.33, 0);
      g.add(glow);

      g.position.set(sign * 9.7, 0, 12 - i * spacing);
      g.userData.span = span;
      this.scene.add(g);
      this.lamps.push(g);
    }
  }

  // ----------------------------------------------------------
  // Clouds, stars, sun & moon, distant hills
  // ----------------------------------------------------------
  _buildClouds() {
    const geo = new THREE.SphereGeometry(1, 7, 5);
    this.cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      flatShading: true,
      transparent: true,
      opacity: 0.94,
    });
    this.cloudGeo = geo;

    for (let i = 0; i < 10; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + ((Math.random() * 3) | 0);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(geo, this.cloudMat);
        m.position.set(rand(-1.6, 1.6), rand(-0.25, 0.35), rand(-0.7, 0.7));
        m.scale.set(rand(0.9, 1.9), rand(0.55, 0.95), rand(0.85, 1.4));
        cloud.add(m);
      }
      cloud.position.set(
        (Math.random() > 0.5 ? 1 : -1) * rand(14, 90),
        rand(24, 48),
        -rand(30, 250)
      );
      cloud.scale.setScalar(rand(2.2, 4.6));
      cloud.userData.drift = rand(0.5, 1.4);
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }
  }

  _buildStars() {
    const count = 700;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = rand(0, Math.PI * 2);
      const phi = Math.acos(rand(0.02, 1));
      const r = 250;
      positions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      positions[i * 3 + 1] = Math.cos(phi) * r * 0.9 + 6;
      positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const m = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.7,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.stars = new THREE.Points(g, m);
    this.scene.add(this.stars);
  }

  _buildCelestialSprites() {
    const sunTex = createRadialTexture('rgba(255,255,245,1)', 'rgba(255,205,90,0.55)');
    const moonTex = createRadialTexture('rgba(235,245,255,1)', 'rgba(160,195,255,0.4)');

    this.sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunTex,
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sunSprite.scale.setScalar(34);
    this.scene.add(this.sunSprite);

    this.moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: moonTex,
        transparent: true,
        depthWrite: false,
        fog: false,
        blending: THREE.AdditiveBlending,
        opacity: 0,
      })
    );
    this.moonSprite.scale.setScalar(18);
    this.scene.add(this.moonSprite);
  }

  _buildHills() {
    const mat = new THREE.MeshLambertMaterial({ color: 0x7d9a76, flatShading: true });
    const geoA = new THREE.IcosahedronGeometry(1, 0);
    const geoB = new THREE.ConeGeometry(1, 1, 5);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(Math.random() > 0.5 ? geoA : geoB, mat);
      const side = i % 2 === 0 ? 1 : -1;
      m.position.set(side * rand(55, 190), rand(-12, -2), -rand(120, 520));
      m.scale.set(rand(30, 70), rand(16, 42), rand(30, 70));
      m.rotation.y = rand(0, Math.PI * 2);
      this.scene.add(m);
      this.hills.push(m);
    }
  }

  // ----------------------------------------------------------
  // Per-frame updates
  // ----------------------------------------------------------
  updateScrolling(dt, speed) {
    // Road texture scroll
    this.roadTexture.offset.y =
      (this.roadTexture.offset.y + (speed * dt) / this.roadTileLength) % 1;

    // Scenery recycling
    for (const obj of this.scenery) {
      obj.position.z += speed * dt;
      if (obj.position.z > W.despawnZ + 4) {
        this._placeScenery(obj, false);
      }
    }

    // Lamps recycle deterministically
    for (const lamp of this.lamps) {
      lamp.position.z += speed * dt;
      if (lamp.position.z > W.despawnZ + 4) {
        lamp.position.z -= lamp.userData.span;
      }
    }

    // Clouds drift slowly
    for (const cloud of this.clouds) {
      cloud.position.z += (speed * 0.05 + 0.35) * dt;
      cloud.position.x += Math.sin(performance.now() * 0.00005 + cloud.position.y) * 0.15 * dt;
      if (cloud.position.z > 42) {
        cloud.position.z -= 280;
        cloud.position.x = (Math.random() > 0.5 ? 1 : -1) * rand(14, 90);
        cloud.position.y = rand(24, 48);
      }
    }

    // Distant hills parallax
    for (const hill of this.hills) {
      hill.position.z += speed * 0.16 * dt;
      if (hill.position.z > 90) {
        hill.position.z -= 560;
      }
    }

    if (this.stars) {
      this.stars.rotation.y += dt * 0.004;
    }
  }

  update(dt, speed, time) {
    this.updateScrolling(dt, speed);
    this.applyTimeOfDay(time);
  }

  applyTimeOfDay(time) {
    const t = (time / this.dayLength + this.timeOfDay) % 1;
    const theta = t * Math.PI * 2;
    const sunH = Math.sin(theta);

    const day = smoothstep(-0.05, 0.28, sunH);
    const night = 1 - smoothstep(-0.15, 0.08, sunH);
    // Warm glow peaks at the horizon, independent of full daylight
    const gold = Math.exp(-Math.pow(sunH / 0.22, 2));
    this.nightFactor = night;

    sampleKeyframes(this.skyKeys, t, this._sky);
    this.scene.background = this._sky;

    sampleKeyframes(this.fogKeys, t, this._fog);
    this.scene.fog.color.copy(this._fog);

    this._sunDir.set(Math.cos(theta) * 0.9, sunH, 0.42).normalize();
    this._moonDir.set(-Math.cos(theta) * 0.9, -sunH + 0.15, 0.5).normalize();

    const sunUp = sunH > -0.04;
    const dir = sunUp ? this._sunDir : this._moonDir;
    this._lightDir.copy(dir).multiplyScalar(75);
    this.sunLight.position.copy(this._lightDir);
    this.sunLight.target.position.set(0, 0, -12);

    if (sunUp) {
      this._tmpA.set(0xff9a52); // low sun
      this._tmpB.set(0xfff3df); // noon
      this.sunLight.color.copy(this._tmpA).lerp(this._tmpB, day);
      this.sunLight.intensity = 0.55 + day * 2.1 + gold * 0.5;
    } else {
      this.sunLight.color.set(0x9dc2ff);
      this.sunLight.intensity = 0.78;
    }

    this.hemi.color.copy(new THREE.Color(0x24325c)).lerp(new THREE.Color(0xcfe8ff), day);
    this.hemi.groundColor.copy(new THREE.Color(0x0d1620)).lerp(new THREE.Color(0x7a9160), day);
    this.hemi.intensity = 0.4 + day * 0.66 + gold * 0.3;

    this.fillLight.intensity = 0.12 + day * 0.25;

    // Sun / moon sprites
    this.sunSprite.position.copy(this._sunDir).multiplyScalar(260);
    this.sunSprite.material.opacity = smoothstep(-0.03, 0.06, sunH) * (0.55 + 0.45 * day);
    this.sunSprite.visible = sunH > -0.03;

    this.moonSprite.position.copy(this._moonDir).multiplyScalar(260);
    this.moonSprite.material.opacity = smoothstep(-0.03, 0.06, -sunH) * (0.5 + 0.5 * night);
    this.moonSprite.visible = -sunH > -0.03;

    // Stars — only once the sky has turned to twilight/night
    const starWindow =
      smoothstep(0.545, 0.615, t) * (1 - smoothstep(0.945, 0.985, t));
    this.stars.material.opacity = Math.pow(night, 1.4) * 0.95 * starWindow;

    // Night effects
    this.bulbMat.color.copy(this._tmpA.set(0xd9d2c2)).lerp(this._tmpB.set(0xffd27a), night);
    this.glowMat.opacity = night * 0.85;
    this.cloudMat.color
      .copy(this._tmpA.set(0xffffff))
      .lerp(this._tmpB.set(0x55648a), night * 0.75);
  }
}
