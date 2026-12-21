import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { redCrabCharge, sandShore, surfBreaker, surfMist, surfWash } from '../../shapes/red-crab-surf-rush.ts';

type Params = 'count' | 'rush' | 'height' | 'width' | 'drops' | 'foam' | 'claw' | 'mist';
const tau = 2 * Math.PI;
const D = 2.1;
/** Feet of a crab sit this far up its box (uv.y of the toes is about -0.83). */
const FOOT = 0.83;

function build(fx: Fx<Params>, calm = false) {
  const { count, rush, height, width, drops, foam, claw, mist } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pace = rush * (calm ? 0.34 : 1);
  const phase = fx.rand.range(0, 10);
  const phaseB = fx.rand.range(0, 10);
  const startShift = fx.rand.range(0, 1);
  const frontCount = Math.max(3, Math.round(count));
  const backCount = Math.min(10, Math.round(count) + 1);
  const waveWater = flat ? 'accent' : 'primary';
  const waveShade = flat ? 'primary' : 'accent';
  const sandShade = flat ? 'primary' : 'accent';
  const crabBody = flat ? 'primary' : 'accent';
  const crabShade = 'secondary';
  const crabTip = flat ? 'accent' : 'primary';

  // Timed events: the swell lifts and curls, the wash runs in and drains, the crabs charge all the way through.
  const grow = keys([0, 0], [0.06, 0.62], [0.18, 1], [0.62, 1], [0.84, 0.84], [1, 0]);
  const curl = keys([0, 0.05], [0.20, 0.35], [0.46, 1], [0.72, 0.97], [1, 0.70]);
  const foamReady = keys([0, 0.35], [0.24, 1], [0.62, 1], [0.88, 0.65], [1, 0]);
  const washK = keys([0, 0], [0.04, 0.3], [0.16, 1], [0.64, 1], [0.90, 0], [1, 0]);
  const sandK = keys([0, 0.85], [0.10, 1], [0.88, 1], [1, 0]);
  const crabIn = keys([0, 0], [0.05, 1], [0.78, 1], [0.97, 0]);
  const backIn = keys([0, 0], [0.08, 1], [0.78, 1], [0.96, 0]);
  const mistK = keys([0, 0], [0.12, 0.7], [0.34, 1], [0.68, 0.86], [0.94, 0.16], [1, 0]);
  const surge = (u: number) => ease.outCubic(clamp01((u - 0.04) / 0.34));
  const back = (u: number) => ease.smooth(clamp01((u - 0.56) / 0.36));
  const sprayK = (calm ? 0.45 : 1) * fx.intensity;

  // Wet shore sand the wash runs across; laid flat on the ground plane at the effect's feet.
  fx.shape(sandShore, {
    name: 'sand', space: 'ground', dur: D, glow: 0,
    pos: [0, 0],
    size: [u => 2.25 * width * k * sandK(u), u => 0.60 * k * sandK(u)],
    color: 'secondary', color2: sandShade, color3: 'core',
    p: { sheen: 0.82 + 0.36 * foam, phase: phaseB },
  });

  // The breaking surf wall stands on the ground: its foot stays at the floor while the crest lifts and curls.
  fx.shape(surfBreaker, {
    name: 'wave', dur: D, glow: 0,
    pos: u => [0.05 * width * (1 - 2 * back(u)), 0.64 * height * k * grow(u)],
    size: [u => 2.15 * width * k * grow(u), u => 0.82 * height * k * grow(u)],
    color: waveWater, color2: waveShade, color3: 'core',
    p: { curl: u => curl(u), foam: u => foamReady(u) * foam, chop: 0.55 + 0.45 * foam, phase, aspect: (2.15 * width) / (0.82 * height) },
  });

  // Spindrift lifting off the crest: a true box of mist in three.js, its drawn billow everywhere else.
  fx.volume({
    name: 'mist', material: 'steam', fallback: surfMist, dur: D,
    pos: u => [0.03 * width * (1 - 2 * back(u)), 1.34 * height * k * grow(u) + 0.03 * Math.sin(u * tau * 2)],
    size: [u => 1.5 * width * k * mistK(u), u => 0.26 * height * k * mistK(u)],
    thickness: 0.50, density: 0.92 * mist, turbulence: 0.62 + 0.28 * mist, flow: 0.45,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: u => (calm ? 0.20 : 0.38) * clamp01(mistK(u)),
    p: { density: 0.55 + 0.35 * mist, phase: phaseB, drift: u => 0.5 * (1 - 2 * back(u)) },
  });

  // Far row of smaller crabs at the wave's foot, partly in the foam.
  const backH = (1.55 * width * k) / backCount;
  fx.shape(redCrabCharge, {
    name: 'crabs', dur: D, glow: 0.05,
    pos: u => [-0.02 + 0.14 * surge(u), FOOT * backH + 0.012 + 0.018 * Math.sin(u * tau * 3.4 * pace + 1.2)],
    size: [1.55 * width * k, backH],
    color: crabBody, color2: crabShade, color3: crabTip,
    p: {
      count: backCount, aspect: backCount,
      shift: u => startShift + 0.55 + 1.55 * pace * u,
      beat: u => 4.1 * pace * u,
      snap: u => 0.5 - 0.5 * Math.sin(tau * 3.0 * pace * u + 1.1),
      claw, rise: 0, scale: u => Math.max(0.001, backIn(u)),
    },
  });

  // The lacy swash sheet sliding up the sand ahead of the wave, wrapping the far row.
  fx.shape(surfWash, {
    name: 'wash', space: 'ground', dur: D, glow: 0,
    pos: u => [0.06 * width * (1 - 2 * back(u)), -0.10 - 0.28 * surge(u) + 0.06 * back(u)],
    size: [u => 2.1 * width * k * washK(u), u => 0.46 * foam * k * washK(u)],
    color: 'core', color2: 'accent', color3: 'primary',
    p: { chop: 0.6 + 0.4 * foam, solid: keys([0, 0.35], [0.24, 1], [0.70, 1], [1, 0.5]), phase: phaseB },
  });

  // Near row of big crabs charging in front of the foam, feet on the sand.
  const frontH = (1.95 * width * k) / frontCount;
  fx.shape(redCrabCharge, {
    name: 'crabs', dur: D, glow: 0.08,
    pos: u => [-0.08 + 0.18 * surge(u), FOOT * frontH + 0.020 * Math.sin(u * tau * 3.0 * pace)],
    size: [1.95 * width * k, frontH],
    color: crabBody, color2: crabShade, color3: crabTip,
    p: {
      count: frontCount, aspect: frontCount,
      shift: u => startShift + 1.9 * pace * u,
      beat: u => 4.6 * pace * u,
      snap: u => 0.5 + 0.5 * Math.sin(tau * 3.4 * pace * u + 0.4),
      claw, rise: 0, scale: u => Math.max(0.001, crabIn(u)),
    },
  });

  // Foam lines rolling in front of their feet across the ground plane.
  for (let i = 0; i < 2; i++) {
    const bow = i === 0 ? -1 : 1;
    const at = 0.06 + i * 0.07;
    const dur = 1.68;
    fx.ribbon({
      name: 'wash', space: 'ground', at, dur,
      path: (s, u) => {
        const run = ease.outCubic(clamp01(u * 1.35));
        const rec = ease.smooth(clamp01((u - 0.62) / 0.38));
        const wob = Math.sin(Math.PI * s);
        return [
          (2 * s - 1) * 2.0 * width * k * (0.94 + 0.06 * Math.sin(i + 1.3)),
          -0.08 - 0.42 * run + 0.18 * rec + bow * 0.06 + 0.03 * Math.sin(s * 13 + i * 2 + phase) * wob,
        ];
      },
      width: u => 0.07 * foam * k * Math.sin(Math.PI * clamp01(u)) * (0.75 + 0.25 * Math.sin(u * tau * 2 + i)),
      taper: s => Math.pow(Math.sin(Math.PI * s), 0.55),
      color: i === 0 ? ['core', 'accent', 'primary'] : ['core', 'primary', 'accent'], glow: 0.08,
    });
  }

  // Loose drops thrown off the crest into the scene.
  fx.field({
    name: 'spray', at: 0.17 * D, emit: 0.32, sprite: 'mote', count: drops * sprayK,
    from3d: { shape: 'box', at: [-0.10 * width, 1.15 * height, 0], w: 2.2 * width * k, h: 0.18, d: 0.8 },
    dir: Math.PI / 2, spread: 0.58 + 0.12 * foam, speed: [2.7 * k, 4.9 * k], gravity: 14.6, drag: 0.85,
    tilt: 0.16, life: [0.34, 0.68],
    size: [0.026 * k, 0.062 * k], sizeOver: keys([0, 0.55], [0.18, 1], [0.62, 0.82], [1, 0]),
    flow: { strength: 0.12, z: 0.32, scale: 0.5 },
    color: ['core', 'accent', 'primary'], glow: 0.2,
  });

  // Flecks of foam and wet grit kicked up by the charging line of crabs.
  fx.field({
    name: 'spray', at: 0.10, emit: 1.28, sprite: 'disc', count: 0.62 * drops * sprayK,
    from3d: { shape: 'box', at: [0, 0.32, 0], w: 2.8 * width * k, h: 0.2, d: 1.0 },
    dir: Math.PI / 2, spread: 1.0, speed: [1.8 * k, 3.6 * k], gravity: 11.5, drag: 1.15,
    tilt: 0.20, life: [0.24, 0.46],
    size: [0.02 * k, 0.046 * k], sizeOver: keys([0, 0.6], [0.2, 1], [0.65, 0.78], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: 0.12,
  });

  fx.feel({ at: 0.20 * D, shake: 0.055 * height });
  fx.sound('splash', { at: 0.20 * D, volume: 0.72, pitch: 0.94 });
  fx.sound('whoosh', { at: 0.07 * D, volume: 0.32, pitch: 1.12 });
}

export default defineEffect({
  id: 'nature.red-crab-surf-rush',
  title: 'Red crabs rushing through surf',
  category: 'nature',
  use: 'Play at a shore break as a wave curls over a band of red crabs charging through the foam and swash.',
  find: {
    en: ['red crabs rushing through surf', 'crab migration through breaking waves', 'crabs charging into the foam', 'red crab swarm on the beach', 'shore break washing over crabs'],
    zh: ['红蟹冲过海浪', '螃蟹群冲进浪花', '海滩红蟹迁徙', '螃蟹冲破浪头', '蟹群冲过碎浪'],
  },
  events: ['water.splash'],
  timing: 'once', duration: D, center: [0, 0.52], extent: 2.35, extentMax: 3.0,
  kind: 'flock', objects: ['crabs'], elemental: true,
  params: {
    count: { default: 6, min: 4, max: 9, about: 'Crabs racing in the front row of the charge; the far row keeps one more.' },
    rush: { default: 1, min: 0.55, max: 1.5, about: 'Speed and stubbornness of the charge through the foam.' },
    height: { default: 1, min: 0.65, max: 1.35, about: 'How tall the breaker swells above the waterline.' },
    width: { default: 1, min: 0.8, max: 1.2, about: 'Span of the breaking wave and the wash across the shore.' },
    drops: { default: 54, min: 18, max: 104, about: 'Loose droplets thrown off the crest and wet flecks kicked up by the crabs.' },
    foam: { default: 1, min: 0.5, max: 1.5, about: 'Thickness of the whitewater lip and the lacy swash sheet.' },
    claw: { default: 1, min: 0.7, max: 1.35, about: 'Reach and size of the crabs raised snapping pincers.' },
    mist: { default: 1, min: 0.45, max: 1.55, about: 'Density of the airborne spindrift hanging over the crest.' },
  },
  variants: {
    redTide: {
      about: 'A dense crimson tide of big-clawed crabs pours through a tall curling breaker.',
      colors: ['#ff4a2e', '#8a1c26', '#ffb36b', '#fff1e0'],
      params: { count: 8, claw: 1.3, drops: 88, height: 1.12, rush: 1.25 },
    },
    stormSurge: {
      about: 'A towering grey-green breaker smothers a small swarm in heavy spindrift and churned foam.',
      colors: ['#2fb7a6', '#113f58', '#a9ead9', '#f2fffb'], speed: 1.15,
      params: { height: 1.34, width: 1.18, foam: 1.45, mist: 1.4, drops: 102, count: 4 },
    },
    lowWash: {
      about: 'A low lazy shore wash with a handful of crabs scuttling through thin foam.',
      colors: ['#ffc16b', '#b0562c', '#fff0b8', '#fffaf0'], speed: 0.82,
      params: { count: 4, height: 0.68, drops: 20, foam: 0.6, rush: 0.72, mist: 0.55 },
    },
    nightShoal: {
      about: 'A rapid violet shoal of glowing crabs skitters through a low foamy break.',
      colors: ['#7c6bff', '#221a5c', '#b9adff', '#f4f1ff'], glow: 0.8,
      params: { count: 9, height: 0.9, rush: 1.4, foam: 0.85, mist: 1.3, drops: 70 },
    },
  },
  build,
  reduced(fx) { build(fx, true); },
});
