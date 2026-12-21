import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { floodBeams, floodHaze, floodWash } from '../../shapes/flood-wash.ts';

type Params = 'spread' | 'fan' | 'beams' | 'rows' | 'haze' | 'motes' | 'glare' | 'pace';

const DUR = 2.8;
/** Height of the stage lip above the audience centre, where the flood light enters the house. */
const LIP = 0.72;
/** Far half-width of the fan as a share of its forward reach. */
const FAN = 0.62;
const RISE_START = 0.02;
const HOLD_UNTIL = 0.72;
const EBB_END = 0.985;

/** Light-front progress 0..1: out to the far rows over `pace`, holds, then ebbs back toward the stage. */
function frontAt(u: number, pace: number): number {
  const rise = Math.max(0.12, pace);
  if (u <= RISE_START) return 0;
  if (u < rise) return ease.outCubic((u - RISE_START) / (rise - RISE_START));
  if (u <= HOLD_UNTIL) return 1;
  if (u >= EBB_END) return 0;
  return 1 - ease.inOut((u - HOLD_UNTIL) / (EBB_END - HOLD_UNTIL));
}

/** Warm light envelope: quick bloom, steady hold, then dies away as the front ebbs. */
function lightEnv(u: number): number {
  if (u <= 0 || u >= EBB_END) return 0;
  if (u < 0.07) return ease.out(u / 0.07);
  if (u < 0.70) return 1;
  return 1 - ease.inOut((u - 0.70) / (EBB_END - 0.70));
}

/**
 * Layer alpha gate: full weight through the whole play and gone at the last moment. Flat themes shrink things whose
 * layer alpha drops, so the wash and haze fade themselves by geometry and keep this gate at 1 until the end.
 */
function layerGate(u: number): number {
  if (u < 0.02) return u / 0.02;
  return u < 0.98 ? 1 : 0;
}

const choreography = (calm: boolean) => (fx: Fx<Params>): void => {
  const { spread, fan, beams, rows, haze, motes, glare, pace } = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const energy = Math.sqrt(fx.intensity);
  const W = spread * FAN * fan;
  const H = spread * 0.5;
  const cy = LIP - H;
  const phase = fx.rand.next();
  const front = (u: number): number => frontAt(u, pace);
  const power = lightEnv;
  const calmFlag = calm ? 1 : 0;

  // 1. Warm wash spreading across the audience floor, from the stage lip over one row after another.
  fx.shape(floodWash, {
    name: 'wash', space: 'ground', dur: DUR, pos: [0, cy], size: [W, H], alpha: layerGate,
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: soft ? 0.38 : 0,
    p: { front, rows: Math.round(rows), phase, power, calm: calmFlag },
  });

  // 2. Warm shafts thrown out across the house, projected flat on the floor plane like a lightcast gobo.
  fx.shape(floodBeams, {
    name: 'beams', space: 'ground', dur: DUR, pos: [0, cy], size: [W, H], alpha: layerGate,
    color: 'accent', color2: 'core', color3: 'secondary',
    glow: soft ? 0.58 : 0,
    p: { front, beams: Math.round(beams), phase, power, calm: calmFlag },
  });

  // 3. Rolling warm haze over the audience: a ray-marched volume where supported, a billowing shape elsewhere.
  fx.volume({
    name: 'haze', dur: DUR, material: 'holy', fallback: floodHaze, alpha: layerGate,
    pos: [0, 0.32], size: [W * 0.78, H * 0.34],
    thickness: 0.85,
    density: (u) => haze * lightEnv(u) * (0.85 + 0.15 * energy),
    turbulence: () => 0.45 + 0.35 * haze,
    flow: calm ? 0.2 : 0.36,
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.28 : 0,
    p: { front, heavy: haze, phase, power, calm: calmFlag },
  });

  // 4. Warm dust motes lifted in the light, filling the 3D air above the audience.
  fx.field({
    name: 'motes', sprite: 'mote', dur: DUR,
    count: Math.max(1, Math.round(motes * fx.intensity)),
    emit: calm ? 1.1 : 0.95,
    life: [0.85, 1.65],
    from3d: { shape: 'box', w: W * 1.65, h: 0.85, d: 1.1, at: [0, 0.48, 0] },
    dir: Math.PI / 2, spread: calm ? 0.55 : 0.95,
    speed: calm ? [0.03, 0.09] : [0.06, 0.22],
    gravity: -0.12, drag: 0.35,
    size: [0.032, 0.07],
    sizeOver: keys([0, 0.5], [0.2, 0.9], [0.7, 1], [1, 0.3]),
    alphaOver: keys([0, 0], [0.15, 1], [0.65, 0.9], [1, 0]),
    flow: { strength: calm ? 0.03 : 0.08, scale: 0.6, scroll: 0.5, z: 0.04 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.85 : 0,
  });

  // 5. A row of warm flood lamps along the stage lip where the light enters the house.
  const flare = glare * (0.72 + 0.28 * energy);
  const lampGrow = (u: number): number => Math.min(1, lightEnv(u) * 1.5);
  const lampX = [-0.42, 0, 0.42];
  lampX.forEach((lx, i) => {
    const r = flare * (i === 1 ? 0.52 : 0.42);
    if (soft) {
      fx.shape(glow, {
        name: 'source', dur: DUR, pos: [lx, LIP], size: [(u) => r * 2.3 * lampGrow(u), (u) => r * 1.6 * lampGrow(u)],
        color: 'primary', color2: 'core', glow: 0.95,
        p: { radius: 0.96, power: 2 }, alpha: lightEnv,
      });
      fx.shape(disc, {
        name: 'source', dur: DUR, pos: [lx, LIP], size: [(u) => r * 0.8 * lampGrow(u), (u) => r * 0.62 * lampGrow(u)],
        color: 'primary', color2: 'core', glow: 0.85,
        p: { hole: -0.1, radius: 0.66, bloom: 0 }, alpha: lightEnv,
      });
    } else {
      fx.shape(disc, {
        name: 'source', dur: DUR, pos: [lx, LIP], size: [(u) => r * 1.05 * lampGrow(u), (u) => r * 0.86 * lampGrow(u)],
        color: 'primary', color2: 'core', glow: 0,
        p: { hole: -0.1, radius: 0.74, bloom: 0 },
      });
    }
  });
  fx.light({
    name: 'source', pos: [0, LIP], color: 'core',
    intensity: (u) => 1.3 * lightEnv(u) * (0.8 + 0.2 * energy),
    radius: spread * 1.25,
  });

  fx.sound('sweep', { volume: 0.4, pitch: 0.62 });
  fx.sound('shimmer', { at: 0.16, volume: 0.26, pitch: 0.85 });
};

export default defineEffect({
  id: 'light.warm-stage-flood',
  title: 'Warm stage flood',
  category: 'light', kind: 'lightcast', objects: [],
  use: 'Play over the audience floor in front of a stage when warm stage light sweeps out across the crowd and lights it row after row.',
  find: {
    en: ['warm stage light floods audience', 'warm wash over the audience', 'stage light spills over the crowd', 'warm house wash across seats', 'stage floodlights sweep the audience'],
    zh: ['舞台暖光漫过观众席', '暖色舞台灯光照亮观众', '舞台灯光洒向人群', '观众席暖光', '舞台泛光铺向观众'],
  },
  events: ['victory', 'level.start'],
  timing: 'once', duration: DUR,
  center: [0, -0.25], extent: 1.85, extentMax: 2.8,
  params: {
    spread: { default: 2.7, min: 2, max: 3.4, about: 'How far the wash reaches across the audience from the stage lip, in units.' },
    fan: { default: 0.92, min: 0.6, max: 1.15, about: 'How wide the wash opens across the house, as a share of its forward reach.' },
    beams: { default: 5, min: 3, max: 8, about: 'Number of warm shafts fanning out from the stage flood.' },
    rows: { default: 7, min: 4, max: 10, about: 'Number of audience rows lit in turn by the wash.' },
    haze: { default: 1, min: 0.35, max: 1.6, about: 'Thickness and brightness of the warm haze rolling over the crowd.' },
    motes: { default: 90, min: 24, max: 160, about: 'Warm dust motes lifted in the light across the house.' },
    glare: { default: 0.5, min: 0.28, max: 0.8, about: 'Size of the warm lamp flare at the stage lip.' },
    pace: { default: 0.34, min: 0.2, max: 0.5, about: 'Share of the play the wash takes to sweep out to the far rows.' },
  },
  variants: {
    festival: {
      about: 'A huge fast golden blast of stage light with many shafts, thick haze and a dense drift of motes.',
      colors: ['#ffd36b', '#ff9a2e', '#fff2c4', '#fffbe8'],
      params: { spread: 3.3, fan: 1.12, beams: 8, rows: 8, haze: 1.35, motes: 150, glare: 0.72, pace: 0.24 },
      speed: 1.2,
    },
    houseLights: {
      about: 'A gentle slow rose wash dims over the house with only a few soft shafts and thin haze.',
      colors: ['#ffb3c1', '#d06078', '#ffe1e6', '#fff5f7'],
      params: { spread: 2.4, fan: 0.8, beams: 3, rows: 5, haze: 0.55, motes: 40, glare: 0.36, pace: 0.44 },
      speed: 0.72,
    },
    encore: {
      about: 'A tight searing amber sweep with a strong flare, many rows and almost no haze.',
      colors: ['#ffb347', '#ff6a1a', '#ffe0a3', '#fff8e6'],
      params: { spread: 2.9, fan: 0.68, beams: 7, rows: 10, haze: 0.4, motes: 60, glare: 0.78, pace: 0.26 },
      speed: 1.1,
    },
    matinee: {
      about: 'A small pale-gold wash for a quiet theatre with a few shafts, few rows and plenty of drifting dust.',
      colors: ['#ffe6a8', '#d9a441', '#fff6d6', '#fffdf2'],
      params: { spread: 2, fan: 0.6, beams: 4, rows: 4, haze: 0.9, motes: 120, glare: 0.3, pace: 0.5 },
      speed: 0.85,
    },
  },
  build(fx) { choreography(false)(fx); },
  reduced(fx) { choreography(true)(fx); },
});
