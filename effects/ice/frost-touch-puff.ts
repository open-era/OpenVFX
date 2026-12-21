import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { coldPuff, frostBloom, glassPane } from '../../shapes/frost-glass-touch.ts';

type Param = 'radius' | 'puffSize' | 'puffs' | 'glints' | 'drift' | 'chill' | 'spread' | 'pane' | 'billow';

const DURATION = 1.3;
const smooth01 = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

/** Shared builder: the plain play and the calmer reduced-motion version cannot drift apart. */
function make(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { radius, puffSize, puffs, glints, drift, chill, spread, pane, billow } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const scale = radius * k;
    const calmK = calm ? 0.55 : 1;
    const phase = fx.rand.next();
    const turnSeed = fx.rand.next();
    const spinSeed = fx.rand.next() - 0.5;
    const driftRise = 0.46 * drift * scale;
    // 3D launch: a cone opening upward and out of the glass toward the viewer, its axis tilted out of the pane.
    const coneH = 0.2 * scale;
    const coneR = coneH * Math.tan(Math.min(1.22, spread));

    // ---- 1. glass: the intact pane the touch lands on. It shows through the whole play and clears by
    //         its own bevel/reflection strength, so no flat theme leaves a ghost behind.
    fx.shape(glassPane, {
      name: 'glass', dur: 1.22,
      pos: [0, 0.05 * k],
      size: (pane * k) / 0.93,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: {
        strength: (u) => (0.9 + 0.1 * Math.min(1.6, chill)) * smooth01(u / 0.07) * smooth01((1 - u) / 0.14),
        tint: 0.8 + 0.35 * chill,
      },
    });

    // ---- 2. frost: a feathery frost bloom spreading over the glass from the contact point, on the pane plane.
    const frostSize = 1.12 * scale;
    fx.shape(frostBloom, {
      name: 'frost', at: 0, dur: 1.2,
      pos: [0, 0.02 * k],
      size: frostSize,
      color: 'core', color2: 'accent', color3: 'secondary',
      glow: soft ? 0.3 : 0,
      alpha: keys([0, 1], [0.72, 1], [0.96, 0], [1, 0]),
      p: {
        reach: (u) => ease.outCubic(clamp01((u * 1.2) / (calm ? 0.44 : 0.32))) * (0.94 + 0.06 * phase),
        arms: Math.max(4, Math.round(6 + 1.6 * phase)),
        thick: 1.0 + 0.3 * chill,
        frost: chill,
        turn: (0.05 + 0.1 * turnSeed) * (calm ? 0.3 : 1),
      },
    });

    // ---- 3. puff: a short cold vapour cloud blooming out of the touch in three dimensions. The 3D host
    //         ray-marches the box; every other host draws the billowing coldPuff fallback.
    const puffBase = 0.84 * scale * puffSize;
    const grow = (u: number): number => ease.outCubic(clamp01(u * 1.12));
    fx.volume({
      name: 'puff', material: 'ice', fallback: coldPuff,
      at: 0.02, dur: 1.08,
      pos: (u) => [0, 0.06 * k + driftRise * ease.outCubic(u)],
      size: [(u) => puffBase * (0.36 + 0.66 * grow(u)), (u) => puffBase * (0.32 + 0.58 * grow(u))],
      thickness: 0.85,
      density: 0.95,
      turbulence: 0.55 + 0.45 * billow,
      flow: 0.35 + 0.25 * billow,
      alpha: keys([0, 0], [0.16, 1], [0.52, 0.88], [1, 0]),
      color: 'core', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.12 : 0,
      p: {
        age: (u) => clamp01(u * 1.04),
        billows: billow * (0.85 + 0.22 * chill),
        fill: 0.72 + 0.2 * chill,
        wisp: 0.75 + 0.35 * billow,
        seed: phase,
      },
    });

    // ---- 4. wisps: three-dimensional puffs of cold mist flung out of the contact in a cone, drifting up
    //         and toward the viewer, curling once and thinning to nothing.
    const speedK = drift * scale * calmK;
    fx.field({
      name: 'wisps', sprite: 'puff', material: 'ice',
      count: Math.max(1, Math.round(puffs * fx.intensity * (calm ? 0.65 : 1))),
      emit: 0.14, at: 0.02,
      life: [0.42, 0.8],
      from3d: { shape: 'cone', r: coneR, h: coneH, at: [0, 0.03 * k, 0.06] },
      from: { shape: 'disc', r: 0.16 * scale, at: [0, 0.03 * k] },
      dir: Math.PI / 2, tilt: 0.42,
      speed: [0.4 * speedK, 1.15 * speedK],
      gravity: -0.22, gravityZ: 0.14, drag: 1.9, dragZ: 1.6,
      size: [0.14 * scale * puffSize, 0.28 * scale * puffSize],
      sizeOver: keys([0, 0.16], [0.18, 0.62], [0.55, 1], [0.84, 0.86], [1, 0]),
      alpha: soft ? 0.7 : 1,
      alphaOver: keys([0, 0], [0.12, 1], [0.66, 0.88], [0.9, 0.15], [1, 0]),
      flow: { strength: 0.3 * billow * calmK, scale: 0.55, scroll: 0.9, z: 0.14 },
      color: ['core', 'accent'],
      glow: soft ? 0.22 : 0,
    });

    // ---- 5. glints: small crystalline ice motes blown out of the touch in the same cone, spinning and
    //         settling a little faster than the vapour.
    fx.field({
      name: 'glints', sprite: 'spark', material: 'ice',
      count: Math.max(1, Math.round(glints * fx.intensity * (calm ? 0.65 : 1))),
      emit: 0.09, at: 0.01,
      life: [0.3, 0.7],
      from3d: { shape: 'cone', r: coneR * 0.86 + 0.015 * k, h: coneH, at: [0, 0.03 * k, 0.06] },
      from: { shape: 'disc', r: 0.14 * scale, at: [0, 0.03 * k] },
      dir: Math.PI / 2, tilt: 0.42,
      speed: [0.55 * speedK, 1.5 * speedK],
      gravity: 0.3, gravityZ: 0.08, drag: 2.3, dragZ: 2.0,
      size: [0.045 * scale, 0.095 * scale],
      aspect: [1.1, 1.7],
      spin: [-2.5 + spinSeed, 2.5 + spinSeed],
      sizeOver: keys([0, 0.22], [0.18, 1], [0.68, 0.85], [1, 0]),
      alpha: soft ? 0.95 : 1,
      alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.95], [0.9, 0.25], [1, 0]),
      flow: { strength: 0.15 * billow * calmK, scale: 0.5, scroll: 1.1, z: 0.1 },
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.85 : 0,
    });

    // ---- 6. flash: a brief cold star at the touch itself, the release moment of the puff.
    fx.shape(burst, {
      name: 'flash', at: 0, dur: 0.24,
      pos: [0, 0.01 * k],
      size: 0.62 * scale * (calm ? 0.8 : 1),
      color: 'core', color2: 'primary',
      glow: soft ? 0.85 : 0.3,
      alpha: keys([0, 0.9], [0.24, 1], [0.62, 0.5], [1, 0]),
      p: {
        radius: keys([0, 0.35], [0.42, 0.95], [1, 0.7]),
        spikes: 7 + Math.round(1.5 * phase),
        sharp: 1.85, inner: 0.16, jitter: 0.34,
      },
    });

    fx.sound('click', { at: 0, volume: 0.3, pitch: 1.25 });
    fx.sound('hiss', { at: 0.02, volume: 0.2, pitch: 1.2 });
  };
}

export default defineEffect({
  id: 'ice.frost-touch-puff',
  title: 'Frost touch puff',
  category: 'ice',
  use: 'Center on a pane of intact glass where a finger or small object touches it: a short cold puff of frosty vapour and a feathery frost bloom burst out of the contact point.',
  find: {
    en: ['touch releases frosty glass vapor', 'cold puff on glass touch', 'frosty breath on glass touch', 'cold mist from touching a pane', 'frost bloom touch puff'],
    zh: ['触碰玻璃冒出冷气', '摸冰玻璃起霜', '玻璃触点喷冷雾', '碰一下玻璃结霜冒白气'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.6,
  center: [0, 0.05],
  kind: 'vapour',
  objects: ['glass'],
  elemental: true,
  params: {
    radius: { default: 1, min: 0.65, max: 1.5, about: 'Overall spread of the frost bloom, puff and glints in units.' },
    puffSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of the cold vapour cloud and its drifting puffs.' },
    puffs: { default: 12, min: 5, max: 24, about: 'How many cold vapour puffs drift out of the touch.' },
    glints: { default: 12, min: 5, max: 24, about: 'How many sparkling ice glints fly out of the touch.' },
    drift: { default: 0.8, min: 0.3, max: 1.4, about: 'How fast and how far the puff and glints spread away from the glass.' },
    chill: { default: 1, min: 0.4, max: 1.6, about: 'How frosty the bloom and thick the vapour are: higher gives thicker fern crystals and a denser puff.' },
    spread: { default: 0.85, min: 0.35, max: 1.25, about: 'Width of the cone the puff and glints burst out of the glass in, in radians.' },
    pane: { default: 1.5, min: 1.05, max: 1.95, about: 'Half-width of the glass pane the touch lands on, in units.' },
    billow: { default: 1, min: 0.4, max: 1.5, about: 'How billowy and turbulent the vapour cloud and wisps are.' },
  },
  variants: {
    coldSnap: {
      about: 'A tight, fast cold snap: thick frost, a narrow quick burst and many sharp ice glints.',
      colors: ['#bfe9ff', '#5fb4ff', '#ffffff'],
      speed: 1.25,
      params: { radius: 0.9, puffSize: 0.95, puffs: 8, glints: 18, drift: 0.6, chill: 1.4, spread: 0.5, billow: 0.9 },
    },
    thickMist: {
      about: 'A big lazy cloud of thick pale mist rolls out of the glass with many drifting puffs.',
      colors: ['#e2eef7', '#9db4c8', '#ffffff'],
      speed: 0.82,
      params: { radius: 1.2, puffSize: 1.4, puffs: 24, glints: 6, drift: 0.75, chill: 0.8, spread: 1.05, billow: 1.4 },
    },
    barePane: {
      about: 'A light touch leaves only a small frost mark and a few glints on the bare pane, with no vapour cloud.',
      params: { radius: 0.75, puffSize: 0.7, puffs: 5, glints: 16, chill: 0.9 },
      parts: { puff: { off: true }, wisps: { off: true } },
    },
    deepWinter: {
      about: 'Deep winter: a wide heavy frost bloom and a slow dense puff full of twinkling ice glints.',
      colors: ['#d4f4ff', '#3f73c9', '#ffffff'],
      speed: 0.9,
      params: { radius: 1.3, puffSize: 1.15, puffs: 16, glints: 24, drift: 1.2, chill: 1.55, spread: 1.15, billow: 1.15, pane: 1.8 },
    },
  },
  build: make(false),
  reduced: make(true),
});
