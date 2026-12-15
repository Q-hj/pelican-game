// ============================================================
// 鹈鹕骑行 · Pelican Pedal — pooled particle effects
// Sparkles when eating fish, dust on jump/land, feathers on crash.
// ============================================================

import * as THREE from 'three';

const MAX_ACTIVE = 240;

export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.active = [];
    this.free = { spark: [], feather: [], dust: [] };
    this.geo = {
      spark: new THREE.OctahedronGeometry(0.075, 0),
      feather: new THREE.PlaneGeometry(0.14, 0.24),
      dust: new THREE.SphereGeometry(0.075, 5, 4),
    };
  }

  _emit(kind, position, opts) {
    if (this.active.length >= MAX_ACTIVE) return;

    let mesh = this.free[kind].pop();
    if (!mesh) {
      const material = new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        side: kind === 'feather' ? THREE.DoubleSide : THREE.FrontSide,
      });
      mesh = new THREE.Mesh(this.geo[kind], material);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
    mesh.visible = true;
    mesh.position.copy(position);
    mesh.position.x += (Math.random() - 0.5) * (opts.spread ?? 0.2);
    mesh.position.y += (Math.random() - 0.5) * (opts.spread ?? 0.2);
    mesh.position.z += (Math.random() - 0.5) * (opts.spread ?? 0.2);
    mesh.rotation.set(
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2,
      Math.random() * Math.PI * 2
    );
    mesh.scale.setScalar(opts.scale ?? 1);
    mesh.material.color.set(opts.color ?? 0xffffff);
    mesh.material.opacity = 1;

    const speed = opts.speed ?? 3;
    const dir = new THREE.Vector3(
      Math.random() * 2 - 1,
      Math.random() * 2 - 1,
      Math.random() * 2 - 1
    );
    if (dir.lengthSq() < 0.001) dir.set(0, 1, 0);
    dir.normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));

    const life = (opts.life ?? 0.7) * (0.7 + Math.random() * 0.6);
    this.active.push({
      mesh,
      kind,
      vel: dir.add(new THREE.Vector3(0, opts.lift ?? 0, 0)),
      spin: new THREE.Vector3(
        (Math.random() - 0.5) * (opts.spin ?? 8),
        (Math.random() - 0.5) * (opts.spin ?? 8),
        (Math.random() - 0.5) * (opts.spin ?? 8)
      ),
      life,
      maxLife: life,
      gravity: opts.gravity ?? 5,
      drag: opts.drag ?? 0.6,
      flutter: kind === 'feather' ? 1 : 0,
      phase: Math.random() * Math.PI * 2,
      baseOpacity: opts.opacity ?? 1,
    });
  }

  fishBurst(position, gold) {
    const colors = gold
      ? [0xffd24d, 0xffe89a, 0xffb020]
      : [0xff9a5c, 0xffd2a8, 0xfff3df];
    const count = gold ? 20 : 12;
    for (let i = 0; i < count; i++) {
      this._emit('spark', position, {
        color: colors[(Math.random() * colors.length) | 0],
        speed: gold ? 4.6 : 3.2,
        life: gold ? 0.85 : 0.55,
        gravity: 4.5,
        drag: 0.8,
        lift: 0.6,
        scale: gold ? 1.5 : 1,
        spread: 0.3,
      });
    }
  }

  dust(position) {
    for (let i = 0; i < 8; i++) {
      this._emit('dust', position, {
        color: 0xc9b48f,
        speed: 1.6,
        life: 0.45,
        gravity: 2,
        drag: 2.2,
        lift: 0.4,
        scale: 0.9,
        spread: 0.5,
        opacity: 0.7,
      });
    }
  }

  crash(position) {
    for (let i = 0; i < 18; i++) {
      this._emit('feather', position, {
        color: Math.random() > 0.4 ? 0xfff7ea : 0xf2e3cb,
        speed: 3.4,
        life: 1.5,
        gravity: 3.2,
        drag: 1.2,
        lift: 2.2,
        scale: 1.1,
        spread: 0.5,
        spin: 9,
        opacity: 0.95,
      });
    }
    for (let i = 0; i < 12; i++) {
      this._emit('dust', position, {
        color: 0xbfa887,
        speed: 2.6,
        life: 0.7,
        gravity: 2.4,
        drag: 1.8,
        lift: 0.8,
        scale: 1.2,
        spread: 0.6,
        opacity: 0.65,
      });
    }
    for (let i = 0; i < 8; i++) {
      this._emit('spark', position, {
        color: 0xffc94d,
        speed: 2.8,
        life: 0.5,
        gravity: 6,
        drag: 0.9,
        lift: 1.2,
        scale: 0.9,
        spread: 0.4,
      });
    }
  }

  update(dt, scrollSpeed = 0) {
    this.time += dt;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        this.free[p.kind].push(p.mesh);
        this.active.splice(i, 1);
        continue;
      }

      p.vel.y -= p.gravity * dt;
      const dragFactor = Math.max(0, 1 - p.drag * dt);
      p.vel.multiplyScalar(dragFactor);

      const mesh = p.mesh;
      mesh.position.addScaledVector(p.vel, dt);
      mesh.position.z += scrollSpeed * dt;

      if (p.flutter) {
        mesh.position.x += Math.sin(this.time * 5 + p.phase) * 0.6 * dt;
        mesh.position.z += Math.cos(this.time * 4 + p.phase) * 0.4 * dt;
        mesh.rotation.x += p.spin.x * dt * 0.4;
        mesh.rotation.y += p.spin.y * dt * 0.4;
        mesh.rotation.z += p.spin.z * dt;
      } else {
        mesh.rotation.x += p.spin.x * dt;
        mesh.rotation.y += p.spin.y * dt;
        mesh.rotation.z += p.spin.z * dt;
      }

      if (mesh.position.y < 0.03) {
        mesh.position.y = 0.03;
        if (p.kind !== 'feather') p.vel.y *= -0.35;
        else p.vel.y = 0;
      }

      const t = p.life / p.maxLife;
      mesh.material.opacity = p.baseOpacity * Math.min(1, t * 2.2);
      if (p.kind === 'spark') {
        mesh.scale.setScalar(Math.max(0.12, t));
      }
    }
  }
}
