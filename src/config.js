// ============================================================
// 鹈鹕骑行 · Pelican Pedal — central tuning constants
// ============================================================

export const CONFIG = {
  render: {
    fovBase: 55,
    fovMax: 66,
    pixelRatioMax: 2,
    exposure: 1.08,
  },

  world: {
    /** half-width of the asphalt (road spans x = -7 .. 7) */
    roadHalfWidth: 7,
    roadLength: 480,
    roadCenterZ: -200,
    /** scenery spawn/despawn limits along z; player stays at z≈0 */
    spawnZ: -152,
    despawnZ: 16,
    fogNear: 52,
    fogFar: 170,
    dayLength: 150,
    /** 0=dawn, 0.25=noon, 0.5=dusk, 0.75=midnight */
    startTimeOfDay: 0.16,
  },

  run: {
    baseSpeed: 14,
    maxSpeed: 32,
    /** units/s added per second */
    accel: 0.2,
    steerSpeed: 10,
    jumpVelocity: 7.6,
    gravity: 25,
    playerHalfWidth: 0.5,
    playerHalfDepth: 0.95,
    /** rider "chest" height above ground, used for fish pickup */
    bodyCenterY: 1.2,
  },

  spawn: {
    laneX: [-4.2, 0, 4.2],
    playerLimitX: 5.15,
    firstGap: 36,
    minGap: 17,
    maxGap: 30,
    fishSpacing: 2.3,
  },

  score: {
    fish: 10,
    goldFish: 50,
  },

  storageKey: 'pelican-pedal:best',
};

export const PALETTE = {
  coral: 0xff6b4a,
  coralDark: 0xd94a2b,
  cream: 0xfff8ec,
  sun: 0xffb703,
  beak: 0xf7a629,
  pouch: 0xee8a3c,
  ink: 0x22303a,
  asphalt: 0x3d434e,
  grass: 0x7fae62,
  grassDark: 0x639452,
  trunk: 0x8a5a3b,
  pine: 0x3e7d4f,
  pineDark: 0x2f6b40,
  leaf: 0x64a35c,
  stone: 0x8d99ae,
  lamp: 0xffd27a,
};
