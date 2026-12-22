import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import { gasCloud, cinchFloor, cinchKnot } from '../../shapes/gas-net-cinch.ts';

type Param = 'radius' | 'cords' | 'grip' | 'cinch' | 'twist' | 'cord' | 'gas' | 'puffs' | 'sparks';

const clamp01 = (x: number): number => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'energy.gas-net-cinch',
  title: 'Glowing net cinching around gas',
  category: 'energy',
  use: 'Cast on a cloud of gas: a glowing woven net blooms around it, twists tight and cinches the vapour into a bright knotted core.',
  find: {
    en: ['glowing net cinching around gas', 'energy net tightening on a gas cloud', 'net closing around vapour', 'magic net trapping gas', 'light net squeezing a cloud', 'snare a gas cloud'],
    zh: ['发光网收紧罩住气体', '能量网困住气团', '光网收紧烟气', '法网收拢毒气', '网住气体'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 2.2,
  center: [0, 1.05],
  extent: 1.9,
  extentMax: 2.9,
  kind: 'vapour',
  objects: ['net'],
  params: {
    radius: { default: 1.15, min: 0.85, max: 1.5, about: 'Half-size of the open glowing net and the gas cloud it wraps.' },
    cords: { default: 4, min: 3, max: 6, about: 'Wrapping cords woven each way round the cloud, rounded to a whole count.' },
    grip: { default: 0.42, min: 0.3, max: 0.56, about: 'Size the cinched net draws down to, as a share of its open span.' },
    cinch: { default: 0.62, min: 0.46, max: 0.76, about: 'Fraction of the play when the net is drawn completely tight.' },
    twist: { default: 3, min: 1.6, max: 4.4, about: 'How far each cord winds round the cloud from pole to pole, in radians.' },
    cord: { default: 0.095, min: 0.06, max: 0.13, about: 'Thickness of the glowing cords relative to the open net radius.' },
    gas: { default: 1, min: 0.55, max: 1.45, about: 'Thickness and brightness of the gas cloud inside the net.' },
    puffs: { default: 46, min: 18, max: 90, about: 'Gas puffs squeezed out through the mesh as the net tightens.' },
    sparks: { default: 36, min: 14, max: 70, about: 'Glow sparks thrown off when the net snaps shut.' },
  },
  variants: {
    poisonTrap: {
      about: 'A heavy sickly-green snare with a dense cloud and thick slow cords for trapping toxic gas.',
      colors: ['#7dff4a', '#1f6b3a', '#c8ff6a', '#f2ffe0'],
      speed: 0.92,
      params: { radius: 1.3, cords: 5, grip: 0.34, twist: 3.6, gas: 1.3, puffs: 70, cord: 0.11 },
    },
    quickSnare: {
      about: 'A small bright amber snare that snaps shut early with a fast spray of sparks.',
      colors: ['#ffd257', '#8a4a15', '#fff2a8', '#ffffff'],
      speed: 1.22,
      params: { radius: 0.92, cords: 3, cinch: 0.48, grip: 0.38, sparks: 60, puffs: 26, twist: 2.2 },
    },
    heavyBind: {
      about: 'A wide violet binding with thick cords that draws slowly tight over a big cloud.',
      colors: ['#b06cff', '#3d1c7a', '#ff8ae2', '#f6e9ff'],
      speed: 0.82,
      params: { radius: 1.42, cords: 6, cord: 0.12, cinch: 0.72, twist: 4, gas: 1.15, puffs: 78, sparks: 44 },
    },
  },
  build(fx) {
    const { radius, cords, grip, cinch, twist, cord, gas, puffs, sparks } = fx.p as Record<Param, number>;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const cy = 0.95 * R;
    const soft = fx.look.edge > 0.2;
    const calm = fx.reduced ? 0.35 : 1;
    const seed = fx.rand.angle();
    const t1 = 0.26 * D;
    const tc = cinch * D;
    const tEnd = 0.9 * D;
    const fadeEnd = 0.97 * D;

    // Horizontal span of the net over play time: blooms open, draws tight at tc, collapses to nothing.
    const openAt = (t: number): number => {
      if (t <= t1) return R * (0.42 + 0.86 * ease.outCubic(clamp01(t / t1)));
      if (t <= tc) return R * (1.28 + (grip - 1.28) * ease.inOut(clamp01((t - t1) / Math.max(1e-4, tc - t1))));
      return R * grip * (1 - ease.inCubic(clamp01((t - tc) / Math.max(1e-4, tEnd - tc))));
    };
    const cinchP = (t: number): number => {
      if (t <= t1) return 0;
      if (t <= tc) return ease.inOut(clamp01((t - t1) / Math.max(1e-4, tc - t1)));
      return 1;
    };
    const spinAt = (t: number): number => seed + TAU * 0.5 * calm * (t / D);
    const gasR = (t: number): number => Math.min(R, openAt(t) * 0.9) * (0.82 + 0.18 * gas);

    // ---- 1. Contact pool and ring on the floor under the cloud (drawn first, on the ground).
    const poolSize = (u: number): number => {
      const t = u * D;
      const collapse = 1 - ease.inCubic(clamp01((t - 0.86 * D) / Math.max(1e-4, fadeEnd - 0.86 * D)));
      return Math.max(0.001, (openAt(t) * 0.76 + 0.05 * R * clamp01(t / t1)) * collapse);
    };
    fx.shape(cinchFloor, {
      name: 'pool', space: 'ground',
      size: poolSize,
      color: 'accent', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.4 : 0.1,
      p: {
        ring: 0.8, ringW: 0.15, pool: 0.85,
        swirl: (u) => -TAU * 1.6 * calm * u + seed,
        grip: (u) => cinchP(u * D),
      },
    });

    // ---- 2. The gas cloud: a ray-marched volume above the floor, squeezed as the net closes.
    fx.volume({
      name: 'gas', material: 'steam', fallback: gasCloud,
      color: 'primary', color2: 'accent', color3: 'core',
      pos: [0, cy],
      size: [(u) => Math.max(0.001, gasR(u * D)), (u) => Math.max(0.001, gasR(u * D) * 0.88)],
      thickness: 0.95,
      density: (u) => (0.9 + 0.12 * gas) * (1 + 0.85 * cinchP(u * D)),
      turbulence: (u) => (0.78 + 0.52 * cinchP(u * D)) * (0.8 + 0.2 * gas),
      flow: 0.55,
      glow: soft ? 0.2 : 0.08,
      p: {
        squeeze: (u) => cinchP(u * D),
        phase: (u) => seed + TAU * 0.36 * calm * u,
        age: keys([0, 0], [0.8, 0], [0.98, 1], [1, 1]),
        light: (u) => (0.7 + 0.4 * gas) * (1 + 0.5 * cinchP(u * D)),
      },
    });

    // ---- 3. Gas puffs squeezed out through the mesh, buoyant and curling as they escape.
    fx.field({
      name: 'gas', sprite: 'puff',
      count: Math.max(6, Math.round(puffs * fx.intensity)),
      at: 0.2 * D, emit: Math.max(0.08, 0.72 * D - 0.2 * D),
      from3d: { shape: 'sphere', at: [0, cy, 0], r: 0.72 * R },
      life: [0.34, 0.56],
      speed: [0.7 * R, 1.8 * R],
      gravity: -0.5 * R, drag: 1,
      size: [0.13 * R, 0.28 * R],
      sizeOver: ramp(0.65, 1.45),
      alphaOver: fade(0.08, 0.38),
      color: ['accent', 'core', 'primary'],
      flow: { strength: 0.22 * R, scale: 0.72, z: 0.18 * R },
      glow: soft ? 0.55 : 0.08,
    });

    // ---- 4. The glowing net: two families of cords woven over an ellipsoid in space.
    const nCords = Math.max(2, Math.round(cords));
    const arcCount = 2 * nCords;
    const perArc = 10;
    const netPath = (s: number, u: number): [number, number, number] => {
      const t = u * D;
      const fs = s * arcCount;
      const m = Math.min(arcCount - 1, Math.floor(fs));
      const sl = fs - m;
      const up = m % 2 === 0;
      const sLocal = up ? sl : 1 - sl;
      const base = seed + (m * Math.PI) / nCords;
      const rh = openAt(t);
      const rv = Math.min(rh * 0.92, cy - 0.015);
      const phi = -Math.PI / 2 + Math.PI * sLocal;
      const theta = base + (up ? 1 : -1) * twist * (sLocal - 0.5) + spinAt(t);
      const cp = Math.cos(phi);
      return [rh * cp * Math.cos(theta), cy + rv * Math.sin(phi), rh * cp * Math.sin(theta)];
    };
    const netTaper = (s: number): number => {
      const fs = s * arcCount;
      const fr = fs - Math.floor(fs);
      return 0.55 + 0.45 * Math.sin(Math.PI * fr);
    };
    const netW = (u: number): number => {
      const t = u * D;
      const grow = 0.55 + 0.45 * ease.out(clamp01(t / t1));
      const pinch = 1 - ease.inCubic(clamp01((t - 0.86 * D) / Math.max(1e-4, fadeEnd - 0.86 * D)));
      return cord * R * grow * pinch;
    };
    const netAlpha = keys([0, 0], [0.035, 1], [0.9, 1], [0.975, 0], [1, 0]);
    fx.ribbon({
      name: 'net', segments: arcCount * perArc, path: netPath, taper: netTaper,
      width: (u) => netW(u) * 2.1, alpha: netAlpha,
      color: 'secondary', glow: soft ? 0.5 : 0.2,
    });
    fx.ribbon({
      name: 'net', segments: arcCount * perArc, path: netPath, taper: netTaper,
      width: netW, alpha: netAlpha,
      color: ['primary', 'accent', 'core'], glow: 0.9,
    });

    // ---- 5. Two gathered hoops: a wavy cinch rope round the girth and a tilted cross hoop.
    const ropePath = (s: number, u: number): [number, number, number] => {
      const t = u * D;
      const rh = openAt(t) * 1.03;
      const rv = Math.min(rh * 0.92, cy - 0.01);
      const a = s * TAU + spinAt(t) * 1.25 + seed;
      const phi = 0.11 * Math.sin(3 * a + seed * 1.3);
      const cp = Math.cos(phi);
      return [rh * cp * Math.cos(a), cy + rv * Math.sin(phi), rh * cp * Math.sin(a)];
    };
    fx.ribbon({
      name: 'net', segments: 36, path: ropePath, taper: () => 1,
      width: (u) => netW(u) * 1.5, alpha: netAlpha, color: 'accent', glow: 0.8,
    });
    const hoopPath = (s: number, u: number): [number, number, number] => {
      const t = u * D;
      const rh = openAt(t) * 1.02;
      const rv = Math.min(rh * 0.92, cy - 0.01);
      const a = s * TAU - spinAt(t) * 0.8 - seed * 0.5;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const tilt = 0.62;
      return [rh * ca, cy + rv * sa * Math.sin(tilt), rh * sa * Math.cos(tilt)];
    };
    fx.ribbon({
      name: 'net', segments: 40, path: hoopPath, taper: () => 1,
      width: (u) => netW(u) * 1.25, alpha: netAlpha, color: 'primary', glow: 0.7,
    });

    // ---- 6. Bright gathered knot where the cords pull shut.
    const knotRise = (u: number): number => ease.outCubic(clamp01((u * D - (tc - 0.1 * D)) / (0.16 * D)));
    const knotSize = (u: number): number => {
      const t = u * D;
      const rise = knotRise(u);
      const e = clamp01((t - tc) / Math.max(1e-4, tEnd - tc));
      const fall = 1 - ease.inCubic(e);
      const swell = 1 + 0.4 * Math.sin(Math.PI * e);
      return Math.max(0.001, R * (0.22 + 0.42 * grip) * rise * fall * swell);
    };
    const knotFlare = keys(
      [0, 0], [Math.max(0.02, cinch - 0.08), 0], [Math.min(0.94, cinch + 0.015), 1],
      [Math.min(0.95, cinch + 0.16), 0.22], [0.96, 0], [1, 0],
    );
    fx.shape(cinchKnot, {
      name: 'net', pos: [0, cy],
      size: knotSize,
      color: 'core', color2: 'accent', color3: 'secondary',
      glow: 0.5,
      p: {
        tight: (u) => cinchP(u * D),
        flare: knotFlare,
        phase: (u) => seed + TAU * 0.6 * calm * u,
      },
    });

    // ---- 7. Glow sparks thrown off when the net snaps shut.
    fx.sprites({
      name: 'sparks', sprite: 'spark',
      count: Math.max(4, Math.round(sparks * fx.intensity)),
      at: Math.max(0, tc - 0.02), emit: 0.06,
      from: { shape: 'disc', r: 0.22 * R, at: [0, cy] },
      flight: { from3d: { shape: 'sphere', at: [0, cy, 0], r: 0.22 * R }, tilt: 0.3, dragZ: 1.1, flowZ: 0.15 * R },
      speed: [1.1 * R, 3 * R], gravity: 3.6 * R, drag: 1.5,
      life: [0.2, 0.42],
      size: [0.055 * R, 0.115 * R], aspect: [1.8, 3.6], rot: 'velocity', velocityStretch: 0.35,
      sizeOver: ramp(1, 0.22), alphaOver: fade(0.04, 0.5),
      color: ['core', 'accent', 'secondary'], glow: soft ? 0.85 : 0.5,
    });

    fx.light({
      name: 'net', at: tc, dur: 0.55, color: 'accent', radius: 2.2 * R, pos: [0, cy],
      intensity: keys([0, 0], [0.1, 1], [1, 0]),
    });

    fx.signal('cinched', tc);
    fx.feel({ at: tc, shake: 0.12, zoom: 0.025 });
    fx.sound('sweep', { at: 0.03, volume: 0.42, pitch: 1.15 });
    fx.sound('charge', { at: t1, volume: 0.38, pitch: 1.25 });
    fx.sound('pop', { at: tc, volume: 0.55, pitch: 1.1 });
    fx.sound('hiss', { at: tc + 0.02, volume: 0.3, pitch: 0.9 });
  },
});
