// ============================================================
// 鹈鹕骑行 · Pelican Pedal — the star of the show
// A pelican and a bicycle, entirely handcrafted from primitives.
// Includes pedalling IK, lean, squash & stretch and crash tumble.
// ============================================================

import * as THREE from 'three';
import { PALETTE } from './config.js';

const WHEEL_R = 0.45;
const TIRE_R = 0.4;
const CRANK_R = 0.17;
const BB = new THREE.Vector3(0, 0.52, 0.12);
const HIP = { y: 1.06, z: 0.3, x: 0.17 };
const LEG_UP = 0.37;
const LEG_LO = 0.38;

const UP = new THREE.Vector3(0, 1, 0);

function tubeBetween(a, b, radius, material, radialSegments = 6) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, len, radialSegments),
    material
  );
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

function box(w, h, d, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.castShadow = true;
  return m;
}

export class Rider {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.position.set(0, 0, 0);
    scene.add(this.group);

    // Crash tumble happens around the rider's body, not the ground origin
    this.pivot = new THREE.Group();
    this.pivot.position.y = 1.0;
    this.visual = new THREE.Group();
    this.visual.position.y = -1.0;
    this.pivot.add(this.visual);
    this.group.add(this.pivot);

    this.time = 0;
    this.pedalAngle = 0;
    this.wheelAngle = 0;
    this.crashActive = false;
    this.crashed = false;
    this.landSquash = 0;

    this._buildMaterials();
    this._buildBike();
    this._buildPelican();
    this.group.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
  }

  _buildMaterials() {
    this.mat = {
      frame: new THREE.MeshStandardMaterial({
        color: PALETTE.coral,
        roughness: 0.42,
        metalness: 0.18,
        flatShading: true,
      }),
      frameDark: new THREE.MeshStandardMaterial({
        color: PALETTE.coralDark,
        roughness: 0.5,
        metalness: 0.15,
        flatShading: true,
      }),
      dark: new THREE.MeshStandardMaterial({
        color: 0x2c333a,
        roughness: 0.72,
        metalness: 0.35,
        flatShading: true,
      }),
      tire: new THREE.MeshStandardMaterial({
        color: 0x24272c,
        roughness: 0.95,
        flatShading: true,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: 0xb9c0c7,
        roughness: 0.35,
        metalness: 0.65,
        flatShading: true,
      }),
      feather: new THREE.MeshStandardMaterial({
        color: 0xfff7ea,
        roughness: 0.9,
        flatShading: true,
      }),
      featherShade: new THREE.MeshStandardMaterial({
        color: 0xf2e3cb,
        roughness: 0.92,
        flatShading: true,
      }),
      wingTip: new THREE.MeshStandardMaterial({
        color: 0x394048,
        roughness: 0.85,
        flatShading: true,
      }),
      beak: new THREE.MeshStandardMaterial({
        color: PALETTE.beak,
        roughness: 0.55,
        flatShading: true,
      }),
      pouch: new THREE.MeshStandardMaterial({
        color: PALETTE.pouch,
        roughness: 0.75,
        flatShading: true,
      }),
      eye: new THREE.MeshStandardMaterial({
        color: 0x171c21,
        roughness: 0.25,
      }),
      eyeWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      legs: new THREE.MeshStandardMaterial({
        color: 0xef9c3f,
        roughness: 0.8,
        flatShading: true,
      }),
      feet: new THREE.MeshStandardMaterial({
        color: 0xd9822f,
        roughness: 0.85,
        flatShading: true,
      }),
      bell: new THREE.MeshStandardMaterial({
        color: 0xffc94d,
        roughness: 0.3,
        metalness: 0.6,
        flatShading: true,
      }),
    };
  }

  // ----------------------------------------------------------
  // Bicycle
  // ----------------------------------------------------------
  _makeWheel() {
    const wheel = new THREE.Group();

    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(TIRE_R, 0.05, 7, 22),
      this.mat.tire
    );
    tire.rotation.y = Math.PI / 2;
    wheel.add(tire);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(TIRE_R - 0.045, 0.012, 5, 20),
      this.mat.metal
    );
    rim.rotation.y = Math.PI / 2;
    wheel.add(rim);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.15, 8),
      this.mat.metal
    );
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);

    for (let i = 0; i < 8; i++) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, (TIRE_R - 0.04) * 2, 0.012),
        this.mat.metal
      );
      spoke.rotation.x = (i / 8) * Math.PI * 2;
      wheel.add(spoke);
    }
    return wheel;
  }

  _buildBike() {
    const g = new THREE.Group();
    const m = this.mat;

    const rearAxle = new THREE.Vector3(0, WHEEL_R, 0.62);
    const frontAxle = new THREE.Vector3(0, WHEEL_R, -0.68);
    const seatTop = new THREE.Vector3(0, 1.06, 0.34);
    const headBottom = new THREE.Vector3(0, 0.78, -0.5);
    const headTop = new THREE.Vector3(0, 1.02, -0.55);
    const barCenter = new THREE.Vector3(0, 1.17, -0.6);

    this.rearWheel = this._makeWheel();
    this.rearWheel.position.copy(rearAxle);
    g.add(this.rearWheel);

    this.frontWheel = this._makeWheel();
    this.frontWheel.position.copy(frontAxle);
    g.add(this.frontWheel);

    // Stays and forks (paired for a proper bicycle look)
    for (const s of [-1, 1]) {
      const off = new THREE.Vector3(s * 0.055, 0, 0);
      g.add(
        tubeBetween(
          rearAxle.clone().add(off),
          seatTop.clone().add(off),
          0.026,
          m.frame
        )
      );
      g.add(
        tubeBetween(
          rearAxle.clone().add(off),
          BB.clone().add(off),
          0.028,
          m.frame
        )
      );
      g.add(
        tubeBetween(
          headBottom.clone().add(off),
          frontAxle.clone().add(off),
          0.026,
          m.frame
        )
      );
    }

    // Main triangle
    g.add(tubeBetween(BB, seatTop, 0.042, m.frame));
    g.add(tubeBetween(seatTop, headTop, 0.04, m.frame));
    g.add(tubeBetween(BB, headBottom, 0.046, m.frame));
    g.add(tubeBetween(headBottom, headTop, 0.05, m.frameDark));

    // Seat post + saddle
    g.add(tubeBetween(seatTop, new THREE.Vector3(0, 1.09, 0.36), 0.026, m.metal));
    const saddle = box(0.26, 0.065, 0.42, m.dark);
    saddle.position.set(0, 1.12, 0.34);
    saddle.rotation.x = -0.05;
    g.add(saddle);

    // Stem + handlebar
    g.add(tubeBetween(headTop, barCenter, 0.028, m.metal));
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.62, 8),
      m.dark
    );
    bar.rotation.z = Math.PI / 2;
    bar.position.copy(barCenter);
    bar.castShadow = true;
    g.add(bar);

    for (const s of [-1, 1]) {
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.042, 0.15, 8),
        m.featherShade
      );
      grip.rotation.z = Math.PI / 2;
      grip.position.set(s * 0.26, 1.17, -0.6);
      grip.castShadow = true;
      g.add(grip);
    }

    // Little golden bell
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), m.bell);
    bell.position.set(-0.09, 1.2, -0.6);
    bell.castShadow = true;
    g.add(bell);

    // Headlight + rear light (lit after dusk)
    const lampHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.1, 8),
      m.dark
    );
    lampHousing.rotation.x = Math.PI / 2;
    lampHousing.position.set(0, 1.1, -0.65);
    lampHousing.castShadow = true;
    g.add(lampHousing);

    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfff4d0,
      emissive: 0xffe9a8,
      emissiveIntensity: 0.05,
      roughness: 0.25,
    });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.headlightMat);
    lens.scale.set(1, 0.8, 0.6);
    lens.position.set(0, 1.1, -0.71);
    g.add(lens);

    this.headlight = new THREE.SpotLight(0xfff0c4, 0, 34, 0.46, 0.65, 1.15);
    this.headlight.position.set(0, 1.12, -0.7);
    this.headlight.castShadow = false;
    g.add(this.headlight);
    const lightTarget = new THREE.Object3D();
    lightTarget.position.set(0, 0.02, -14);
    g.add(lightTarget);
    this.headlight.target = lightTarget;

    this.rearLightMat = new THREE.MeshStandardMaterial({
      color: 0x5c1a14,
      emissive: 0xff3322,
      emissiveIntensity: 0.05,
      roughness: 0.4,
    });
    const rearLight = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.05, 0.03),
      this.rearLightMat
    );
    rearLight.position.set(0, 0.84, 0.79);
    g.add(rearLight);

    // Chainring + crank + pedals
    const chainring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.018, 12),
      m.metal
    );
    chainring.rotation.z = Math.PI / 2;
    chainring.position.copy(BB).add(new THREE.Vector3(0.07, 0, 0));
    chainring.castShadow = true;
    g.add(chainring);

    this.crank = new THREE.Group();
    this.crank.position.copy(BB);
    this.pedals = [];
    for (const s of [-1, 1]) {
      const arm = box(0.032, CRANK_R, 0.05, m.metal);
      arm.position.set(s * 0.085, (s * CRANK_R) / 2, 0);
      this.crank.add(arm);

      const pedal = box(0.1, 0.032, 0.14, m.dark);
      pedal.position.set(s * 0.15, s * CRANK_R, 0);
      this.crank.add(pedal);
      this.pedals.push({ mesh: pedal, side: s });
    }
    g.add(this.crank);

    // Chain hint: thin dark loop under the chainstay
    const chain = box(0.02, 0.055, 0.5, m.dark);
    chain.position.set(0.085, WHEEL_R + 0.05, 0.37);
    g.add(chain);

    // Rear rack
    for (const s of [-1, 1]) {
      g.add(
        tubeBetween(
          new THREE.Vector3(s * 0.15, 0.46, 0.62),
          new THREE.Vector3(s * 0.15, 0.78, 0.36),
          0.014,
          m.metal
        )
      );
    }
    const rack = box(0.36, 0.035, 0.46, m.dark);
    rack.position.set(0, 0.79, 0.55);
    g.add(rack);

    // Little safety flag on the back
    const flagBase = new THREE.Vector3(0.14, 0.8, 0.66);
    const flagTop = new THREE.Vector3(0.2, 1.72, 0.72);
    g.add(tubeBetween(flagBase, flagTop, 0.012, m.metal, 5));

    this.flagPivot = new THREE.Group();
    this.flagPivot.position.copy(flagTop);
    const flagGeo = new THREE.BufferGeometry();
    flagGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0, 0, -0.2, 0, 0.34, -0.07, 0.12],
        3
      )
    );
    flagGeo.computeVertexNormals();
    const flagMat = new THREE.MeshStandardMaterial({
      color: 0xff6b4a,
      roughness: 0.7,
      side: THREE.DoubleSide,
      flatShading: true,
    });
    this.flag = new THREE.Mesh(flagGeo, flagMat);
    this.flag.castShadow = true;
    this.flagPivot.add(this.flag);
    g.add(this.flagPivot);

    this.bikeGroup = g;
    this.visual.add(g);
  }

  // ----------------------------------------------------------
  // Pelican
  // ----------------------------------------------------------
  _buildPelican() {
    const m = this.mat;
    const p = new THREE.Group();

    // Torso, leaning over the handlebar
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), m.feather);
    body.scale.set(0.31, 0.35, 0.47);
    body.position.set(0, 1.43, 0.24);
    body.rotation.x = -0.36;
    p.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m.featherShade);
    belly.scale.set(0.24, 0.22, 0.36);
    belly.position.set(0, 1.28, 0.18);
    belly.rotation.x = -0.2;
    p.add(belly);

    // Tail feathers
    for (let i = 0; i < 3; i++) {
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 5), m.featherShade);
      tail.position.set((i - 1) * 0.07, 1.4 + i * 0.015, 0.74);
      tail.rotation.x = Math.PI / 2 - 0.32;
      tail.rotation.z = (i - 1) * 0.16;
      p.add(tail);
    }

    // Neck (two slightly angled segments)
    const neckA = tubeBetween(
      new THREE.Vector3(0, 1.6, 0.02),
      new THREE.Vector3(0, 1.73, -0.15),
      0.092,
      m.feather,
      8
    );
    p.add(neckA);
    const neckB = tubeBetween(
      new THREE.Vector3(0, 1.73, -0.15),
      new THREE.Vector3(0, 1.83, -0.3),
      0.078,
      m.feather,
      8
    );
    p.add(neckB);

    // Coral neckerchief + fluttering tails
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xff6b4a,
      roughness: 0.75,
      flatShading: true,
    });
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.035, 6, 12), scarfMat);
    scarf.rotation.x = Math.PI / 2 - 0.25;
    scarf.position.set(0, 1.63, -0.01);
    scarf.castShadow = true;
    p.add(scarf);

    this.scarfTails = new THREE.Group();
    this.scarfTails.position.set(0, 1.67, 0.34);
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xe8512f,
      roughness: 0.8,
      side: THREE.DoubleSide,
      flatShading: true,
    });
    this.scarfTailMeshes = [];
    for (let i = 0; i < 2; i++) {
      const tail = box(0.12, 0.018, 0.34, tailMat);
      tail.position.set((i ? 0.05 : -0.035), 0, 0.16);
      tail.rotation.x = 0.18;
      tail.rotation.y = (i ? -1 : 1) * 0.12;
      tail.castShadow = true;
      this.scarfTailMeshes.push(tail);
      this.scarfTails.add(tail);
    }
    p.add(this.scarfTails);

    // Head group (animated)
    this.head = new THREE.Group();
    this.head.position.set(0, 1.87, -0.36);
    p.add(this.head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 9), m.feather);
    skull.scale.set(1, 1.03, 1.12);
    this.head.add(skull);

    // Crest feathers
    for (let i = 0; i < 2; i++) {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 5), m.featherShade);
      crest.position.set((i ? 0.05 : -0.04), 0.13, 0.06);
      crest.rotation.x = -0.9;
      crest.rotation.z = (i ? -0.25 : 0.18);
      this.head.add(crest);
    }

    // Iconic beak: flat upper mandible + big orange pouch
    const upper = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.54, 8), m.beak);
    upper.scale.set(1.5, 1, 0.62);
    upper.rotation.x = -Math.PI / 2 - 0.06;
    upper.position.set(0, -0.01, -0.31);
    this.head.add(upper);

    const beakTip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.09, 6), m.beak);
    beakTip.rotation.x = -Math.PI / 2 - 0.3;
    beakTip.position.set(0, -0.045, -0.56);
    this.head.add(beakTip);

    this.pouch = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), m.pouch);
    this.pouch.scale.set(0.115, 0.085, 0.27);
    this.pouch.position.set(0, -0.095, -0.22);
    this.pouch.rotation.x = -0.08;
    this.head.add(this.pouch);

    // Eyes + highlights
    this.eyes = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), m.eye);
      eye.position.set(s * 0.125, 0.035, -0.06);
      this.head.add(eye);
      this.eyes.push(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), m.eyeWhite);
      glint.position.set(s * 0.135, 0.05, -0.083);
      this.head.add(glint);
    }

    // Wings, reaching for the handlebar grips
    this.wings = [];
    for (const s of [-1, 1]) {
      const wing = new THREE.Group();
      wing.position.set(s * 0.27, 1.56, 0.08);

      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), m.feather);
      shoulder.scale.set(1, 0.85, 1.1);
      wing.add(shoulder);

      wing.add(
        tubeBetween(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(s * 0.05, -0.21, -0.32),
          0.062,
          m.feather,
          7
        )
      );
      wing.add(
        tubeBetween(
          new THREE.Vector3(s * 0.05, -0.21, -0.32),
          new THREE.Vector3(s * 0.01, -0.39, -0.64),
          0.045,
          m.featherShade,
          7
        )
      );

      // Wingtip "hand" gripping the bar
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 5), m.wingTip);
      hand.position.set(s * 0.01, -0.395, -0.65);
      hand.scale.set(1, 0.8, 1.3);
      wing.add(hand);

      // A few trailing feathers
      for (let i = 0; i < 3; i++) {
        const feather = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.2, 4), m.featherShade);
        feather.position.set(s * 0.09, -0.16 - i * 0.02, -0.28 - i * 0.07);
        feather.rotation.x = -1.1;
        feather.rotation.z = s * 0.3;
        wing.add(feather);
      }

      this.wings.push(wing);
      p.add(wing);
    }

    // Legs — two-bone IK to the pedals
    this.legs = [];
    for (const s of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(s * HIP.x, HIP.y, HIP.z);

      const thighPivot = new THREE.Group();
      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.052, LEG_UP, 6),
        m.legs
      );
      thigh.position.y = -LEG_UP / 2;
      thigh.castShadow = true;
      thighPivot.add(thigh);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 5), m.legs);
      knee.position.y = -LEG_UP;
      thighPivot.add(knee);

      const shinPivot = new THREE.Group();
      shinPivot.position.y = -LEG_UP;
      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.038, LEG_LO, 6),
        m.legs
      );
      shin.position.y = -LEG_LO / 2;
      shin.castShadow = true;
      shinPivot.add(shin);

      const foot = box(0.1, 0.045, 0.19, m.feet);
      foot.position.set(0, -LEG_LO + 0.01, -0.045);
      shinPivot.add(foot);

      thighPivot.add(shinPivot);
      leg.add(thighPivot);
      p.add(leg);

      this.legs.push({
        side: s,
        root: leg,
        thigh: thighPivot,
        shin: shinPivot,
        foot,
      });
    }

    this.pelican = p;
    this.visual.add(p);
  }

  // ----------------------------------------------------------
  // Animation
  // ----------------------------------------------------------
  reset() {
    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
    this.group.scale.set(1, 1, 1);
    this.pivot.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.pelican.rotation.set(0, 0, 0);
    this.crashActive = false;
    this.crashed = false;
    this.crashVelY = 0;
    this.crashTargetX = 0;
    this.crashTargetY = 0;
    this.crashTargetZ = 0;
    this.crashT = 0;
    this.landSquash = 0;
  }

  triggerJump() {
    this.landSquash = 0;
  }

  setHeadlight(nightFactor) {
    if (!this.headlight) return;
    const n = Math.min(1, Math.max(0, nightFactor));
    this.headlight.intensity = n * 36;
    this.headlightMat.emissiveIntensity = 0.05 + n * 2.6;
    this.rearLightMat.emissiveIntensity = 0.05 + n * 2.4;
  }

  triggerLand() {
    this.landSquash = 0.22;
  }

  startCrash() {
    if (this.crashActive) return;
    this.crashActive = true;
    this.crashed = true;
    this.crashT = 0;
    this.crashVelY = 4.2;
    this.crashTargetX = -0.55;
    this.crashTargetY = (Math.random() > 0.5 ? 1 : -1) * 0.35;
    this.crashTargetZ = (Math.random() > 0.5 ? 1 : -1) * 1.3;
  }

  _updateCrash(dt) {
    this.crashT += dt;
    this.crashVelY -= 22 * dt;
    let y = this.group.position.y + this.crashVelY * dt;
    if (y < 0) {
      y = 0;
      if (Math.abs(this.crashVelY) > 2.2) {
        this.crashVelY = -this.crashVelY * 0.28;
      } else {
        this.crashVelY = 0;
      }
    }
    this.group.position.y = y;

    // Controlled tumble towards a lying-on-its-side pose
    const ease = 1 - Math.exp(-dt * 7.5);
    const wobble = Math.sin(this.crashT * 13) * 0.04;
    this.pivot.rotation.x +=
      (this.crashTargetX - this.pivot.rotation.x) * ease;
    this.pivot.rotation.y +=
      (this.crashTargetY - this.pivot.rotation.y) * ease;
    this.pivot.rotation.z +=
      (this.crashTargetZ - this.pivot.rotation.z) * ease + wobble * dt;

    this.head.rotation.z = Math.sin(this.crashT * 9) * 0.15;
    this.pouch.scale.y = 0.085 * (1 + Math.sin(this.crashT * 12) * 0.2);
  }

  update(dt, opts = {}) {
    const {
      speed = 8,
      steer = 0,
      jumpY = 0,
      airborne = false,
      verticalVel = 0,
      menu = false,
    } = opts;

    this.time += dt;

    if (this.crashed) {
      this._updateCrash(dt);
      return;
    }

    const t = this.time;

    // Wheels and cranks
    this.wheelAngle -= (speed / WHEEL_R) * dt;
    this.rearWheel.rotation.x = this.wheelAngle;
    this.frontWheel.rotation.x = this.wheelAngle;

    const cadence = menu ? 4.2 : 2.0 + speed * 0.2;
    this.pedalAngle -= cadence * dt;
    this.crank.rotation.x = this.pedalAngle;
    for (const p of this.pedals) p.mesh.rotation.x = -this.pedalAngle;

    // Pedal positions (rotation around X of BB, arms opposite)
    const pedalPos = (s) => {
      const a = this.pedalAngle + (s > 0 ? 0 : Math.PI);
      return {
        y: BB.y + Math.cos(a) * CRANK_R,
        z: BB.z + Math.sin(a) * CRANK_R,
      };
    };

    // Two-bone IK for each leg
    for (const leg of this.legs) {
      const target = pedalPos(leg.side);
      const vy = target.y - HIP.y;
      const vz = target.z - HIP.z;
      let d = Math.sqrt(vy * vy + vz * vz);
      d = Math.min(Math.max(d, Math.abs(LEG_UP - LEG_LO) + 0.01), LEG_UP + LEG_LO - 0.01);

      const baseAngle = Math.atan2(-vz, -vy);
      const cosA = (LEG_UP * LEG_UP + d * d - LEG_LO * LEG_LO) / (2 * LEG_UP * d);
      const alpha = Math.acos(Math.max(-1, Math.min(1, cosA)));
      const thighAngle = baseAngle + alpha;

      const kneeY = HIP.y - Math.cos(thighAngle) * LEG_UP;
      const kneeZ = HIP.z - Math.sin(thighAngle) * LEG_UP;
      const v2y = target.y - kneeY;
      const v2z = target.z - kneeZ;
      const shinAngle = Math.atan2(-v2z, -v2y);

      leg.thigh.rotation.x = thighAngle;
      leg.shin.rotation.x = shinAngle - thighAngle;
      leg.foot.rotation.x = -shinAngle + 0.15;
    }

    // Idle bob / riding bob
    const bobAmp = menu ? 0.018 : 0.012 + Math.min(speed * 0.0007, 0.02);
    const bob = airborne ? 0 : Math.sin(t * (menu ? 3 : 6.5 + speed * 0.18)) * bobAmp;

    // Landing squash & jump stretch
    let sy = 1;
    if (this.landSquash > 0) {
      this.landSquash = Math.max(0, this.landSquash - dt);
      sy = 1 - (this.landSquash / 0.22) * 0.13;
    } else if (airborne) {
      const stretch = Math.max(-1, Math.min(1, verticalVel * 0.1));
      sy = 1 + stretch * 0.06;
    }
    const sxz = 1 / Math.sqrt(sy);
    this.group.scale.set(sxz, sy, sxz);

    this.group.position.y = jumpY + bob;

    // Lean into turns
    const targetRoll = -steer * 0.24;
    this.group.rotation.z += (targetRoll - this.group.rotation.z) * Math.min(1, dt * 9);
    const targetYaw = menu ? Math.sin(t * 0.6) * 0.05 : -steer * 0.1;
    this.group.rotation.y += (targetYaw - this.group.rotation.y) * Math.min(1, dt * 8);

    // Head & wings animation
    this.head.rotation.x = Math.sin(t * 5.2) * 0.025;
    this.head.rotation.y += ((menu ? Math.sin(t * 0.9) * 0.12 : -steer * 0.22) - this.head.rotation.y) * Math.min(1, dt * 6);
    this.pouch.scale.y = 0.085 * (1 + Math.sin(t * 7) * 0.06);

    // Blink every few seconds
    const blinkPhase = t % 3.4;
    const blinking = blinkPhase > 3.28;
    for (const eye of this.eyes) {
      eye.scale.y = blinking ? 0.15 : 1;
    }

    for (let i = 0; i < this.wings.length; i++) {
      const wing = this.wings[i];
      const s = i === 0 ? -1 : 1;
      wing.rotation.x = Math.sin(t * 6.2 + i * 0.7) * (menu ? 0.035 : 0.018);
      wing.rotation.z = s * (menu ? Math.sin(t * 2.4) * 0.02 : steer * 0.05);
    }

    // Tail wag
    this.pelican.rotation.z = Math.sin(t * 3.1) * 0.012;

    // Scarf tails and safety flag flutter
    for (let i = 0; i < this.scarfTailMeshes.length; i++) {
      const tail = this.scarfTailMeshes[i];
      tail.rotation.x = 0.18 + Math.sin(t * 8 + i * 1.3) * 0.14 + Math.min(speed * 0.006, 0.18);
      tail.rotation.y = (i ? -1 : 1) * (0.12 + Math.sin(t * 6 + i) * 0.06);
    }
    this.flagPivot.rotation.y = Math.sin(t * 7.5) * 0.22;
    this.flagPivot.rotation.x = Math.sin(t * 5.2) * 0.08;
  }
}
