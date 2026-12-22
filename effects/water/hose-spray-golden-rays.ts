import { defineEffect, keys, TAU } from '../../core/index.ts';
import { sprayPool } from '../../shapes/hose-spray-golden-rays.ts';

/** Two seconds: an exact multiple of both 15 fps (30 frames) and 12 fps (24 frames), so stepped loops never stutter. */
const PERIOD = 2;
const RELEASE = 0.85;
const ATTACK = 0.22;
/** Nozzle anchor above the floor and the length of its brass body along its axis. */
const NX = -1.66;
const NH = 0.43;
const LEN = 0.955;
/** Gravity and air drag shared by the water field and the ground target it lands on. */
const G = 10.2;
const DRAG = 0.45;

const NOZZLE_BODY: readonly (readonly [number, number])[] = [
  [0.096, 0.07], [0.112, 0.1], [0.112, 0.16], [0.132, 0.22], [0.132, 0.46],
  [0.1, 0.52], [0.1, 0.71], [0.13, 0.76], [0.13, 0.82], [0.108, 0.86],
  [0.108, 0.92], [0.075, 0.945], [0, LEN],
];
const NOZZLE_COLLAR: readonly (readonly [number, number])[] = [
  [0.106, 0], [0.126, 0.02], [0.126, 0.085], [0.112, 0.105],
];

/** Distance traveled under exponential drag after `t` seconds. */
function travel(t: number, k: number): number {
  return (1 - Math.exp(-k * t)) / k;
}

/** Height of a drop launched from `y0` at `vy` under drag `k` and gravity `g`. */
function heightAt(t: number, y0: number, vy: number, g: number, k: number): number {
  const d = travel(t, k);
  return y0 + vy * d - (g * (t - d)) / k;
}

/** Time for a drop launched from `y0` at `vy` to reach the floor at y = 0. */
function landingTime(y0: number, vy: number, g: number, k: number): number {
  if (g <= 0.001) return 1;
  let lo = 0;
  let hi = 3;
  for (let i = 0; i < 26; i += 1) {
    const mid = (lo + hi) / 2;
    if (heightAt(mid, y0, vy, g, k) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export default defineEffect({
  id: 'water.hose-spray-golden-rays',
  title: 'Golden rays through hose spray',
  category: 'water',
  use: 'Place on the ground where a garden hose nozzle sprays its jet so low golden sunlight cuts shafts through the water spray.',
  find: {
    en: [
      'golden rays through hose spray',
      'sunlit garden hose spray',
      'golden light shafts through water spray',
      'backlit hose jet',
      'sunbeams in hose mist',
      'garden hose with god rays',
    ],
    zh: ['金色阳光穿过水管喷雾', '水管喷水光束', '花园水管逆光水雾', '阳光穿透喷水'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  center: [0.05, 1.2],
  extent: 2.85,
  extentMax: 3.2,
  kind: 'lightcast',
  objects: ['nozzle', 'hose'],
  elemental: true,
  params: {
    sprayRate: { default: 220, min: 100, max: 320, about: 'Water droplets leaving the nozzle each second.' },
    speed: { default: 4.6, min: 3.8, max: 4.8, about: 'Speed of the jet in units per second.' },
    loft: { default: 0.7, min: 0.52, max: 0.88, about: 'How steeply the nozzle points above level, in radians.' },
    dropSize: { default: 0.085, min: 0.05, max: 0.11, about: 'Radius of the largest water drops.' },
    mistRate: { default: 56, min: 20, max: 120, about: 'Fine mist puffs drifting off the spray each second.' },
    beams: { default: 5, min: 3, max: 7, about: 'Number of golden light shafts slanting through the spray.' },
    beamWidth: { default: 0.22, min: 0.12, max: 0.42, about: 'Width of each golden shaft in units.' },
    fan: { default: 0.86, min: 0.4, max: 1.15, about: 'How widely the shafts and their ground pools fan out.' },
  },
  variants: {
    sunsetGarden: {
      about: 'Low amber sunset rays fan wide through a gentler arc of hose spray.',
      colors: ['#ff9d3c', '#c2511f', '#ffe7a3', '#fff6d8'],
      params: { beams: 6, loft: 0.62, speed: 4.2, beamWidth: 0.3, fan: 1.05, sprayRate: 260, mistRate: 84 },
    },
    fineMist: {
      about: 'A soft cool shower where tiny drops and thick mist catch pale golden shafts.',
      colors: ['#8fd3ff', '#3a6fb0', '#ffe38f', '#fffbe8'],
      params: { sprayRate: 310, dropSize: 0.05, mistRate: 118, speed: 4.3, beams: 4, beamWidth: 0.2 },
    },
    heavyJet: {
      about: 'A thick fast garden jet of heavy drops under strong golden shafts.',
      params: { sprayRate: 120, dropSize: 0.11, speed: 4.75, loft: 0.66, mistRate: 28, beamWidth: 0.38, beams: 6, fan: 0.72 },
    },
    bareRays: {
      about: 'The golden shafts, droplets, mist and wet pool alone, to layer over your own hose and nozzle prop.',
      parts: { nozzle: { off: true }, hose: { off: true } },
      params: { beams: 6, fan: 1.02, beamWidth: 0.3 },
    },
    narrowTrickle: {
      about: 'A small slow trickle with a narrow fan of shafts and a little puddle.',
      scale: 0.72,
      params: { sprayRate: 110, dropSize: 0.06, speed: 3.95, loft: 0.86, mistRate: 28, beams: 3, beamWidth: 0.14, fan: 0.45 },
    },
  },
  build(fx) {
    const { sprayRate, speed, loft, dropSize, mistRate, beams, beamWidth, fan } = fx.p as Record<
      'sprayRate' | 'speed' | 'loft' | 'dropSize' | 'mistRate' | 'beams' | 'beamWidth' | 'fan', number>;
    const k = Math.sqrt(fx.intensity);
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const g = G * fx.look.gravity;
    const count = Math.max(1, Math.round(beams));
    const phase = fx.rand.range(0, TAU);
    const phase2 = fx.rand.range(0, TAU);
    const fanX = Math.min(1.15, 0.55 + 0.52 * fan);

    // Nozzle mouth and the ballistic target of the jet, so the wet pool and the shafts meet the falling drops.
    const mouthX = NX + LEN * k * Math.cos(loft);
    const mouthY = NH + LEN * k * Math.sin(loft);
    const vx = speed * Math.cos(loft);
    const vy = speed * Math.sin(loft);
    const tLand = landingTime(mouthY, vy, g, DRAG);
    const landX = mouthX + vx * travel(tLand, DRAG);

    // 1. Wet puddle and golden pools on the receiving floor (contact marks only on the ground).
    const poolW = (1 + 0.16 * fan) * k;
    fx.shape(sprayPool, {
      name: 'puddle',
      space: 'ground',
      pos: [landX - 0.1 * k, 0],
      size: [poolW, 0.72 * k],
      color: 'primary',
      color2: 'secondary',
      color3: 'gold',
      glow: flat ? 0 : 0.18,
      alpha: 1,
      p: { lanes: count, spread: fan, ripple: 1, calm: calm ? 1 : 0 },
      close: { size: keys([0, 1], [0.28, 1], [0.72, 0]) },
    });

    // 2. Golden sun shafts in space: paired outer sheath and bright core per ray, fanning from the sun through the spray.
    const rayClose = { size: keys([0, 1], [0.3, 1], [0.62, 0]), alpha: keys([0, 1], [0.56, 1], [0.62, 0]) };
    const rayTaper = (s: number): number => Math.pow(Math.sin(Math.PI * (0.02 + 0.96 * s)), 0.5) * (1 - 0.3 * s);
    const sunX = mouthX - 1.12;
    for (let i = 0; i < count; i += 1) {
      const f = count > 1 ? i / (count - 1) : 0.5;
      const tx = sunX + 0.28 * f + 0.05 * Math.sin(i * 1.9 + phase);
      const ty = 2.76 + 0.1 * Math.sin(i * 1.7 + phase);
      const tz = (-0.28 + 0.56 * f) * fanX;
      const bx = landX + (-1.08 + 1.86 * f) * fanX;
      const bz = (-1.15 + 2.3 * f) * fanX;
      const path = (s: number, u: number): [number, number, number] => {
        const bow = (calm ? 0 : 0.024) * Math.sin(TAU * (u + i * 0.19) + phase) * Math.sin(Math.PI * s);
        return [tx + (bx - tx) * s + bow, ty + (0.02 - ty) * s, tz + (bz - tz) * s];
      };
      const breathe = (u: number): number => 1 + (calm ? 0 : 0.08 * Math.sin(TAU * (u + i * 0.17) + phase2));
      fx.ribbon({
        name: 'rays',
        path,
        segments: 12,
        width: (u) => beamWidth * k * 1.35 * breathe(u),
        taper: rayTaper,
        color: ['gold', 'gold', 'accent', 'primary'],
        alpha: flat ? 1 : 0.26,
        glow: flat ? 0.1 : 0.42,
        close: rayClose,
      });
      fx.ribbon({
        name: 'rays',
        path,
        segments: 12,
        width: (u) => beamWidth * k * 0.46 * breathe(u),
        taper: rayTaper,
        color: ['core', 'gold', 'accent'],
        alpha: flat ? 1 : 0.68,
        glow: flat ? 0.2 : 0.58,
        close: rayClose,
      });
    }

    // 3. The garden hose trailing in from the left and rising to the nozzle coupling (a cord in space).
    fx.ribbon({
      name: 'hose',
      segments: 16,
      path: (s, u) => {
        const wob = (calm ? 0.006 : 0.02) * Math.sin(TAU * (u + 0.2) + s * 5);
        const x = -2.5 + (NX + 0.12 + 2.5) * s + 0.07 * Math.sin(Math.PI * s);
        const y = 0.06 + (NH - 0.06) * Math.pow(s, 2.2) + wob;
        const z = 0.44 * (1 - s) * (1 - s) + 0.04 * s;
        return [x, y, z];
      },
      width: 0.2 * k,
      taper: (s) => 0.75 + 0.25 * Math.sin(Math.PI * s),
      color: ['secondary', 'primary', 'secondary'],
      glow: 0.16,
      close: { size: keys([0, 1], [0.3, 1], [0.62, 0]), alpha: keys([0, 1], [0.56, 1], [0.62, 0]) },
    });

    // 4. The water jet's dense core arcing from the nozzle to the ground in space (follows the same ballistics).
    const jetPath = (s: number): [number, number, number] => {
      const t = s * tLand;
      const d = travel(t, DRAG);
      const x = mouthX + vx * d;
      const y = mouthY + vy * d - (g * (t - d)) / DRAG;
      return [x, y, 0.03 * Math.sin(Math.PI * s)];
    };
    fx.ribbon({
      name: 'spray',
      path: (s) => jetPath(s),
      segments: 18,
      width: 0.095 * k,
      taper: (s) => 1 - 0.62 * s,
      color: ['core', 'accent', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.72,
      glow: flat ? 0.25 : 0.62,
      close: { size: keys([0, 1], [0.24, 1], [0.56, 0]), alpha: keys([0, 1], [0.5, 1], [0.56, 0]) },
    });

    // 5. Solid garden-hose nozzle prop: a turned brass body and its rear hose coupling (two lathe solids).
    const nozzlePos: [number, number, number] = [NX, 0, NH];
    const nozzleTilt = Math.PI / 2 - loft;
    const nozzleClose = { size: keys([0, 1], [0.22, 1], [0.66, 0]) };
    fx.mesh({
      name: 'nozzle',
      geometry: { kind: 'lathe', profile: NOZZLE_BODY, segments: 14 },
      pos: nozzlePos,
      tilt: nozzleTilt,
      size: k,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.5,
      emissive: 0.1,
      close: nozzleClose,
      fallback: 'none',
    });
    fx.mesh({
      name: 'nozzle',
      geometry: { kind: 'lathe', profile: NOZZLE_COLLAR, segments: 14 },
      pos: nozzlePos,
      tilt: nozzleTilt,
      size: k,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      rim: 0.55,
      emissive: 0.12,
      close: nozzleClose,
      fallback: 'none',
    });

    // 6. Fine mist shed from the jet, drifting in space and catching the golden light.
    fx.field({
      name: 'mist',
      sprite: 'puff',
      rate: mistRate * n,
      life: [0.6, 1],
      from3d: { shape: 'cone', at: [mouthX, mouthY, 0], r: 0.09 * k, h: 0.18 * k },
      dir: loft,
      speed: [speed * 0.5, speed * 0.85],
      gravity: 1.6,
      drag: 2.3,
      dragZ: 2.0,
      flow: { strength: 0.1, scale: 0.6, scroll: 1.4, z: 0.14 },
      size: [0.06 * k, 0.135 * k],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.68, 1.3], [1, 0.55]),
      alpha: flat ? 0.38 : 0.25,
      alphaOver: keys([0, 0], [0.16, 1], [0.58, 0.82], [1, 0]),
      color: ['primary', 'secondary', 'accent'],
      glow: flat ? 0.05 : 0.22,
      close: { size: keys([0, 1], [0.25, 1], [0.62, 0]) },
    });

    // 7. The water spray: droplets launched in space from the nozzle mouth under real gravity, backlit gold.
    fx.sprites({
      name: 'spray',
      sprite: 'spark',
      rate: sprayRate * n,
      life: [0.97, 1],
      from: { shape: 'disc', r: 0.06 * k, at: [mouthX, mouthY] },
      dir: loft,
      spread: 0.2,
      speed: [speed * 0.94, speed * 1.04],
      gravity: G,
      drag: DRAG,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * k * p.u,
      size: [dropSize * 0.55 * k, dropSize * k],
      sizeOver: keys([0, 0.5], [0.05, 1], [0.88, 0.86], [1, 0.3]),
      aspect: [1.2, 2.2],
      rot: 'velocity',
      alphaOver: keys([0, 0.2], [0.07, 1], [0.86, 0.95], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: flat ? 0.25 : 0.6,
      close: { size: keys([0, 1], [0.18, 1], [0.56, 0]) },
      each(p) {
        // Touch down at the floor: no drop keeps living below the ground whatever the element's lift adds.
        p.alpha *= Math.max(0, Math.min(1, p.y / 0.08));
      },
    });

    // 8. Sparkling droplets and motes caught in the shafts where the light cuts through the spray.
    fx.field({
      name: 'glints',
      sprite: 'mote',
      rate: 38 * n,
      life: [0.5, 1],
      from3d: {
        shape: 'box',
        at: [mouthX + (landX - mouthX) * 0.5, 1.05 * k, 0],
        w: 2.4 * k,
        h: 1.5 * k,
        d: 1.5 * k,
      },
      speed: [0.03, 0.12],
      gravity: -0.08,
      drag: 0.5,
      flow: { strength: 0.07, scale: 0.55, scroll: 1.1, z: 0.08 },
      size: [0.03 * k, 0.07 * k],
      sizeOver: keys([0, 0], [0.2, 1], [0.65, 0.7], [1, 0]),
      alphaOver: keys([0, 0.3], [0.2, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'gold', 'accent'],
      glow: flat ? 0.35 : 0.9,
      close: { size: keys([0, 1], [0.3, 1], [0.66, 0]) },
    });

    // Warm golden wash on the floor where the shafts land.
    fx.light({
      name: 'rays',
      pos: [landX - 0.35, 1.0, 0.1],
      color: 'gold',
      intensity: (u) => (0.62 + 0.16 * Math.sin(TAU * (u + 0.15))) * Math.min(1.4, k),
      radius: 2.4 * k,
      close: { alpha: keys([0, 1], [0.5, 0]) },
    });

    fx.sound('rain', { loop: true, pitch: 1.3, volume: 0.36 });
    fx.sound('sparkle', { at: 0.05, pitch: 0.9, volume: 0.16 });
  },
});
