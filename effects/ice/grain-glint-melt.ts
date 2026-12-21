import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';

type Param = 'spread' | 'grains' | 'grainSize' | 'glints' | 'flashSize' | 'melt' | 'puddle' | 'mist';

const DURATION = 2.1;

function build(fx: Fx) {
  const { spread, grains, grainSize, glints, flashSize, melt, puddle, mist } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const sp = spread * k;
  const dp = sp * 0.64;
  const gs = grainSize * k;
  const fs = flashSize * k;
  const sway = fx.rand.range(-0.05, 0.05);
  const n = (v: number) => Math.max(1, Math.round(v));

  // 1. Wet sheen on the ground: a thin melt front that spreads under the patch and dries out.
  const sheenDur = Math.min(1.85, 0.55 + melt * 0.75);
  const wet = sp * 0.5 * puddle;
  const wetD = wet * 0.62;
  const wetCurve = (u: number) => (0.28 + 0.72 * ease.outCubic(clamp01(u / 0.45)))
    * (1 - ease.smooth(clamp01((u - 0.55) / 0.45)));
  fx.shape(ring, {
    name: 'sheen', space: 'ground', at: 0.1, dur: sheenDur,
    size: [u => wet * wetCurve(u), u => wetD * wetCurve(u)],
    color: 'secondary', color2: 'accent',
    alpha: keys([0, 0], [0.14, 0.62], [0.55, 0.48], [1, 0]),
    glow: 0.04,
    p: { radius: ramp(0.16, 0.86, ease.outCubic), width: keys([0, 0.18], [0.4, 0.12], [1, 0.08]), bloom: 0.6 },
  });

  // 2. The ice grains themselves: tiny faceted chips resting on the floor in three concentric rings
  //    of 3D shard batches. The inner ring melts first, the outer ring last, so the melt wave moves out.
  const ringR = [0.3, 0.62, 0.94] as const;
  const ringShare = [0.34, 0.34, 0.32] as const;
  const ringDur = [0.74, 0.88, 1] as const;
  const grainShrink = keys([0, 1], [0.38, 1], [0.72, 0.72], [1, 0]);
  for (let j = 0; j < 3; j++) {
    const r = sp * ringR[j]!;
    const dur = melt * ringDur[j]!;
    fx.mesh({
      name: 'grains', geometry: 'shards', dur,
      count: n(grains * ringShare[j]! * fx.intensity),
      pos: [0, 0, 0.05], radius: r,
      size: u => gs * 1.5 * grainShrink(u),
      speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0.42,
      erode: u => clamp01((u - 0.55) / 0.45),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.9, emissive: 0.22,
      fallback: {
        shape: ring,
        spec: {
          space: 'ground', dur, size: r * 1.32, color: 'primary', color2: 'core',
          alpha: keys([0, 1], [0.7, 1], [1, 0]), p: { radius: 0.78, width: 0.3, bloom: 0.5 },
        },
      },
    });
  }

  // 3. The flashes: star glints scattered over the same 3D patch in two waves, each a star that swells and dies.
  const glintCount = glints * fx.intensity;
  const flash = (at: number, emit: number, share: number) => fx.field({
    name: 'glints', at, emit, sprite: 'flare',
    count: n(glintCount * share),
    life: [0.18, 0.3],
    space: 'ground',
    from: { shape: 'box', w: sp * 1.9, h: dp * 1.9, at: [0, 0] },
    depth: 0.32,
    dir: 0, spread: 0, speed: 0,
    size: [fs * 0.7, fs * 1.32],
    rot: [0, Math.PI],
    sizeOver: keys([0, 0.3], [0.32, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.22, 1], [0.6, 0.85], [1, 0]),
    material: 'ice', color: ['core', 'accent', 'primary'], glow: 1,
  });
  flash(0, Math.min(0.78, melt * 0.5), 0.56);
  flash(Math.min(0.86, melt * 0.62), Math.min(0.6, melt * 0.36), 0.44);

  // 4. Meltwater beads: droplets bead up off the grains, hop and settle back as they dry.
  fx.field({
    name: 'beads', space: 'ground', at: 0.18, emit: melt * 0.6, sprite: 'mote',
    count: n(grains * 0.72 * fx.intensity),
    life: [0.34, 0.56],
    from: { shape: 'box', w: sp * 1.8, h: dp * 1.8, at: [0, 0] },
    depth: 0.12,
    dir: Math.PI / 2, spread: 0.24, tilt: Math.PI / 2,
    speed: [0.55 * k, 1.25 * k],
    gravity: 3.0, gravityZ: -3.0, drag: 0.7,
    size: [gs * 0.4, gs * 0.82],
    sizeOver: keys([0, 0.26], [0.2, 1], [0.55, 0.95], [1, 0]),
    alphaOver: keys([0, 0.1], [0.15, 1], [0.6, 0.9], [1, 0]),
    material: 'ice', color: ['core', 'primary', 'secondary'], glow: 0.42,
  });

  // 5. Cold mist: a soft volumetric bank rising off the melting patch, with a billow fallback.
  const mistDur = Math.min(1.78, 0.45 + melt * 0.78);
  const mistK = 0.55 + 0.45 * mist;
  const mistW = sp * 0.5 * mistK;
  const mistH = sp * 0.22 * mistK;
  const mistRise = sp * 0.7 * mistK;
  const mistA = mist > 0 ? 0.3 + 0.55 * mist : 0;
  fx.volume({
    name: 'mist', material: 'ice', fallback: billow, at: 0.22, dur: mistDur,
    pos: u => [sway * sp, mistRise * (0.1 + 0.85 * ease.out(u))],
    size: [u => mistW * (0.6 + 0.5 * ease.out(u)), u => mistH * (0.55 + 0.55 * ease.out(u))],
    thickness: 0.4, turbulence: 0.65, flow: 0.3,
    density: () => (mist > 0 ? 1 : 0),
    alpha: keys([0, 0], [0.18, mistA], [0.55, mistA * 0.8], [1, 0]),
    color: 'core', color2: 'accent', color3: 'secondary', glow: 0.22,
    p: { age: u => 0.15 + 0.82 * u, light: 2.0, relief: 0.85 },
  });

  fx.sound('sparkle', { at: 0.06, volume: 0.3, pitch: 1.34 });
  fx.sound('drip', { at: melt * 0.42, volume: 0.22, pitch: 1.3 });
  fx.sound('sparkle', { at: melt * 0.72, volume: 0.16, pitch: 0.95 });
}

export default defineEffect({
  id: 'ice.grain-glint-melt',
  title: 'Tiny ice grains flash and melt',
  category: 'ice',
  use: 'Place on a cold surface where a scatter of tiny ice grains catches the light, flashes and melts away into beads, a wet sheen and a thin cold mist.',
  find: {
    en: ['tiny ice grains flashing and melting', 'ice grains glint and melt', 'frost grains sparkle then melt away', 'tiny ice crystals twinkle and thaw', 'melting ice grain glints'],
    zh: ['微小冰粒闪烁融化', '冰晶闪烁消融', '细碎冰粒闪光化成水', '小冰粒闪亮后融化', '霜粒闪烁融化'],
  },
  events: ['hit.light', 'spell.cast'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.4,
  center: [0, 0.25],
  kind: 'glints',
  objects: [],
  params: {
    spread: { default: 2.1, min: 1.4, max: 2.8, about: 'Half-width of the patch of ice grains.' },
    grains: { default: 54, min: 22, max: 82, about: 'Number of tiny ice grains in the patch.' },
    grainSize: { default: 0.09, min: 0.062, max: 0.125, about: 'Half-width of a grain before it melts.' },
    glints: { default: 42, min: 16, max: 70, about: 'Number of flashes as the grains catch the light.' },
    flashSize: { default: 0.24, min: 0.15, max: 0.32, about: 'Half-width of a flash.' },
    melt: { default: 1.55, min: 1.0, max: 1.95, about: 'Seconds the last grain takes to melt away.' },
    puddle: { default: 0.9, min: 0, max: 1.3, about: 'Size of the wet melt sheen on the ground; 0 for none.' },
    mist: { default: 0.65, min: 0, max: 1, about: 'Thickness of the cold mist rising off the melt; 0 for none.' },
  },
  variants: {
    glitterStorm: {
      about: 'A wide, busy bed of grains fires rapid bright flashes before a quick melt.',
      params: { spread: 2.6, grains: 64, glints: 68, flashSize: 0.31, melt: 1.05 },
    },
    slowThaw: {
      about: 'Big grains melt slowly on a small patch into a broad wet sheen and thick cold mist, with only a few soft glints.',
      params: { spread: 1.7, grains: 36, grainSize: 0.125, glints: 18, flashSize: 0.16, melt: 1.9, puddle: 1.25, mist: 1 },
      speed: 0.92,
    },
    dryDust: {
      about: 'A wide scatter of very fine grains glitters briefly and vanishes without any puddle or mist.',
      colors: ['#0a6cff', '#0b4a7a', '#8fe8ff', '#ffffff'],
      params: { spread: 1.8, grains: 82, grainSize: 0.125, glints: 70, flashSize: 0.3, melt: 1.3, puddle: 0, mist: 0 },
    },
  },
  build,
  reduced: build,
});
