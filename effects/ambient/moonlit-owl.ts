import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { moonDisc, moonOwl } from '../../shapes/moonlit-owl.ts';

type Params =
  | 'wingSpan' | 'wingSweep' | 'beats' | 'reach' | 'arch'
  | 'trailLength' | 'trailWidth' | 'rimWidth' | 'moteCount' | 'featherCount' | 'moonSize';

const D = 2.4;
const MOON_X = 0.08;
const MOON_Y = 0.50;

/** One shared builder for the full and reduced-motion plays. */
function make(fx: Fx<Params>): void {
  const p = fx.p;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;

  const reach = p.reach;
  const arch = p.arch * (calm ? 0.55 : 1);
  const wingSpan = p.wingSpan;
  const beats = p.beats;

  const phase = fx.rand.range(0, TAU);
  const seedSweep = fx.rand.range(-0.05, 0.05);
  const seedTilt = fx.rand.range(-0.035, 0.035);
  const seedMoon = fx.rand.range(-0.06, 0.06);
  const glintShift = fx.rand.range(-0.08, 0.08);
  const sweep = clamp01(p.wingSweep + seedSweep);

  const travel = (age: number): number => {
    const u = clamp01(age / D);
    return calm ? ease.smooth(u) : u * (0.66 + 0.34 * u);
  };
  const pathAt = (age: number): Vec2 => {
    const t = travel(age);
    const y = lerp(0.10, 0.48, t) + arch * Math.sin(Math.PI * t);
    return [lerp(-reach, reach, t), y];
  };
  fx.motion(pathAt);

  const headingAt = (u: number): number => {
    const age = u * D;
    const a = pathAt(age - 0.03);
    const b = pathAt(age + 0.03);
    return Math.atan2(b[1] - a[1], b[0] - a[0]) + seedTilt;
  };
  const flapAt = (u: number): number => {
    if (beats <= 0) return 0;
    return (calm ? 0.28 : 1) * Math.sin(u * TAU * beats + phase);
  };
  const bobAt = (u: number): number => {
    if (beats <= 0 || calm) return 0;
    return 0.045 * Math.sin(u * TAU * beats + phase + Math.PI / 2);
  };
  const glintAt = (u: number): number => {
    const t = clamp01((u - 0.10) / 0.72);
    return -0.12 + 1.36 * ease.inOut(t) + glintShift;
  };

  // ---- 1. Moon in the night sky: stays in place far behind the owl while the effect travels across the frame.
  const moonRad = 0.88 * k * p.moonSize;
  fx.shape(moonDisc, {
    name: 'moon',
    facing: 'camera',
    dur: D,
    pos: (u) => {
      const m = pathAt(u * D);
      return [MOON_X - m[0], MOON_Y + seedMoon - m[1], -0.95 * k];
    },
    size: (u) => moonRad * (0.72 + 0.28 * ease.outCubic(clamp01(u / 0.12)))
      * (1 - 0.28 * ease.in(clamp01((u - 0.80) / 0.14))),
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: keys([0, 0], [0.10, 1], [0.80, 1], [0.94, 0]),
    glow: 0.40,
    p: { radius: 0.68, glow: 0.85 + 0.1 * p.moonSize },
  });

  // ---- 2. Moonlit wake: a broad shimmering veil and a brighter core filament behind the owl.
  const hold = (u: number): number => clamp01(u / 0.10) * (1 - ease.in(clamp01((u - 0.74) / 0.22)));
  const wakeW = p.trailWidth * k;
  fx.trail({
    name: 'moonWake', length: p.trailLength,
    width: (u) => wakeW * hold(u) * (0.82 + 0.18 * Math.sin(Math.PI * clamp01(u / 0.85))),
    color: ['primary', 'accent', 'core'],
    alpha: flat ? hold : (u) => 0.78 * hold(u),
    glow: 0.75, segments: 24,
  });
  fx.trail({
    name: 'moonWake', length: p.trailLength * 0.92,
    width: (u) => wakeW * 0.34 * hold(u),
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? hold : (u) => 0.98 * hold(u),
    glow: 1.0, segments: 24,
  });

  // ---- 3. Glowing down feathers shed in the owl's wake, drifting down under gravity.
  fx.sprites({
    name: 'feathers', sprite: 'shard', world: true, dur: D - 1.45,
    rate: p.featherCount * fx.intensity,
    life: [0.7, 1.35], from: { shape: 'disc', r: 0.16 * k * wingSpan },
    depthOffset: (pt) => (pt.r[0] - 0.5) * 0.84 * k,
    speed: [0.15, 0.5], drag: 1.5, gravity: 0.28, rot: [0, TAU], spin: [-3.2, 3.2],
    size: [0.045 * k, 0.085 * k], aspect: [1.7, 2.5],
    sizeOver: keys([0, 0.25], [0.2, 1], [0.72, 0.8], [1, 0]),
    alphaOver: fade(0.12, 0.38), color: ['core', 'accent', 'primary', 'secondary'], glow: 0.55,
  });

  // ---- 4. Moonlight glints trailing behind the owl, softly buoyant.
  fx.sprites({
    name: 'motes', sprite: 'mote', world: true, dur: D - 1.15,
    rate: p.moteCount * fx.intensity,
    life: [0.5, 1.05], from: { shape: 'disc', r: 0.20 * k * wingSpan },
    depthOffset: (pt) => (pt.r[0] - 0.5) * 0.92 * k,
    speed: [0.2, 0.7], drag: 1.4, gravity: 0.22,
    size: [0.055 * k, 0.12 * k],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.75, 0.8], [1, 0]),
    alphaOver: fade(0.10, 0.40), color: ['core', 'accent', 'primary'], glow: 0.95,
  });

  // ---- 5. The owl itself, gliding across the moon with moonlight tracing its wing edges.
  fx.shape(moonOwl, {
    name: 'owl',
    facing: 'upright',
    dur: D,
    pos: (u) => [0, bobAt(u), 0],
    rot: headingAt,
    size: 1.48 * k * wingSpan,
    color: 'secondary', color2: 'accent', color3: 'core',
    alpha: keys([0, 0], [0.07, 1], [0.86, 1], [0.95, 0]),
    glow: 0.42,
    p: { sweep, flap: flapAt, stroke: p.rimWidth, glint: glintAt, halo: 1 },
  });

  fx.sound('whoosh', { volume: 0.5, pitch: 0.85 });
  fx.sound('shimmer', { at: 0.16, volume: 0.4, pitch: 1.1 });
}

export default defineEffect({
  id: 'ambient.moonlit-owl',
  title: 'Moonlit owl wings',
  category: 'ambient',
  use: 'Play when a night scene opens or a spirit owl appears, gliding across the moon with its wings traced in moonlight and a light wake behind it.',
  find: {
    en: ['silver moonlight outlining owl wings', 'moonlit owl glide', 'owl flying across the moon', 'silver owl light trail', 'moonlight wing outline'],
    zh: ['银色月光勾勒猫头鹰翅膀', '月光猫头鹰滑翔', '猫头鹰掠过月亮', '银色猫头鹰光尾', '月光描边羽翼'],
  },
  events: ['spawn', 'scene.change'],
  timing: 'once',
  duration: D,
  extent: 3.15,
  extentMax: 4.0,
  kind: 'rim',
  objects: ['owl'],
  params: {
    wingSpan: { default: 1, min: 0.72, max: 1.3, about: 'Size of the owl and the spread of its wings.' },
    wingSweep: { default: 0.35, min: 0, max: 1, about: 'How far the wing tips sweep back behind the body; 0 holds them wide open.' },
    beats: { default: 2, min: 0, max: 3, about: 'Wingbeats made across the glide; 0 keeps the wings spread and still.' },
    reach: { default: 1.95, min: 1.4, max: 2.35, about: 'Half the distance the owl glides across the frame.' },
    arch: { default: 0.35, min: 0, max: 0.8, about: 'How high the swooping glide rises in the middle; 0 for a straight glide.' },
    trailLength: { default: 1.5, min: 0.6, max: 2.2, about: 'Seconds of moonlit wake kept behind the owl.' },
    trailWidth: { default: 0.6, min: 0.28, max: 0.8, about: 'Width of the moonlit wake ribbon in units.' },
    rimWidth: { default: 0.055, min: 0.026, max: 0.08, about: 'Thickness of the moonlight line tracing the wing edges.' },
    moteCount: { default: 18, min: 4, max: 34, about: 'Moonlight glints shed behind the owl each second.' },
    featherCount: { default: 5, min: 2, max: 14, about: 'Glowing down feathers shed behind the owl each second.' },
    moonSize: { default: 0.9, min: 0.55, max: 1.2, about: 'Size of the moon the owl glides across.' },
  },
  variants: {
    fullMoon: {
      about: 'A huge glowing moon fills the sky behind a broad-winged owl gliding slowly past.',
      params: { moonSize: 1.2, wingSpan: 1.2, trailWidth: 0.72, trailLength: 1.85 },
      speed: 0.8,
    },
    swift: {
      about: 'A small fast owl beats its wings quickly past with a short, tight bright wake.',
      params: { wingSpan: 0.8, beats: 3, trailLength: 0.62, trailWidth: 0.28, featherCount: 2, moteCount: 8 },
      speed: 1.25,
    },
    spirit: {
      about: 'A pale ghost-blue owl glides with no moon, trailing a long luminous silver wake.',
      colors: ['#cfd8ff', '#7a5cff', '#fff1b8'],
      parts: { moon: { off: true } },
      params: { trailLength: 2.1, trailWidth: 0.74, moteCount: 30, featherCount: 12 },
    },
    amber: {
      about: 'A warm amber harvest moon hangs behind an owl with wide, still wings and drifting down.',
      colors: ['#ffcc66', '#b24a24', '#fff2b8'],
      params: { moonSize: 1.05, wingSpan: 1.22, beats: 0, trailWidth: 0.62, featherCount: 12 },
    },
  },
  build(fx) { make(fx); },
});
