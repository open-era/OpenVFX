import { bump, clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { screamSpiral, screamSwirl } from '../../shapes/energy-scream-spiral-wave.ts';

type Params = 'reach' | 'wind' | 'arms' | 'waveWidth' | 'turn' | 'breath' | 'sparks' | 'motes';

const DURATION = 1.0;

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const reach = fx.p.reach;
  const wind = fx.p.wind;
  const armCount = Math.max(2, Math.min(5, Math.round(fx.p.arms)));
  const waveW = fx.p.waveWidth;
  const turn = fx.p.turn * (calm ? 0.55 : 1);
  const breath = fx.p.breath;
  const sparksN = fx.p.sparks;
  const motesN = fx.p.motes;

  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // One seeded start angle turns the whole spiral (floor wave, air arcs and breath swirl) together.
  const phase = fx.rand.angle();
  const mouthY = 0.82 * k;
  const quadHalf = reach * 1.06 * k;
  const D = DURATION;

  // ---- 1. Winding spiral sonic wavefront spreading across the floor (main signature, laid on the ground)
  fx.shape(screamSpiral, {
    name: 'warp',
    space: 'ground',
    dur: 0.98 * D,
    size: quadHalf,
    pos: [0, 0],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.72 : 0.22,
    alpha: flat ? keys([0, 0.92], [0.04, 1], [0.86, 0]) : keys([0, 0.84], [0.06, 1], [0.66, 0.9], [0.96, 0]),
    p: {
      arms: armCount,
      wind,
      front: (u) => 0.14 + 0.80 * ease.outCubic(clamp01(u / 0.86)),
      width: waveW,
      spin: (u) => phase - turn * TAU * u,
    },
  });

  // ---- 2. Raised inner pressure pulse hugging the floor under the scream (3D torus mesh with a ground ring fallback)
  const crestR = (u: number): number => reach * k * (0.10 + 0.52 * ease.outCubic(clamp01(u / 0.8)));
  const shine = keys([0, 0], [0.03, 1], [0.34, 0.85], [0.56, 0]);
  fx.mesh({
    name: 'crest',
    geometry: 'ring3',
    dur: 0.6 * D,
    size: (u) => crestR(u),
    erode: (u) => 1 - shine(u),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    emissive: 0.38,
    rim: 0.5,
    fallback: {
      shape: ring,
      spec: {
        space: 'ground',
        dur: 0.6 * D,
        size: [(u) => crestR(u) / 0.86, (u) => crestR(u) / 0.86],
        color: 'accent',
        color2: 'core',
        glow: 0.58,
        alpha: shine,
        p: { radius: 0.86, width: 0.075, bloom: 0.45 },
      },
    },
  });

  // ---- 3. Rising swirl of scream breath above the floor (volumetric puff with an upright swirl fallback)
  const volBase = reach * 0.24 * (0.6 + 0.4 * breath) * k;
  fx.volume({
    name: 'helix',
    material: 'lightning',
    fallback: screamSwirl,
    at: 0.02,
    dur: 0.9 * D,
    pos: (u) => [0, 0.45 + (0.15 + 0.45 * ease.outCubic(clamp01(u))) * breath * k],
    size: [
      (u) => volBase * (0.45 + 0.72 * ease.outCubic(clamp01(u))),
      (u) => volBase * (0.72 + 0.85 * ease.outCubic(clamp01(u))),
    ],
    thickness: 0.85,
    density: 1.35,
    turbulence: 1.05,
    flow: 0.55,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? 0.35 : 0.08,
    alpha: keys([0, 0.82], [0.1, 1], [0.62, 0.84], [0.94, 0]),
    p: {
      arms: armCount,
      curl: 0.9 + 1.7 * wind,
      spin: (u) => phase * 1.7 - turn * TAU * 1.4 * u,
      rise: calm ? 0.4 : 1,
      width: 0.18 + 1.8 * waveW,
      spread: 1.02,
    },
  });

  // ---- 4. Air arcs: one ribbon per arm, winding outward above the floor wave and rising out of the centre
  const arcW = (0.11 + 0.6 * waveW) * (0.8 + 0.2 * k) * Math.sqrt(Math.max(0.3, chunk));
  const arcWidth = keys([0, 0.12], [0.14, 0.55], [0.5, 1], [0.74, 0.46], [0.88, 0]);
  // Flat themes close the band by width (alpha stays solid) so no thin outline lingers.
  const arcAlpha = flat ? 1 : keys([0, 0.3], [0.12, 1], [0.66, 0.92], [0.88, 0]);
  for (let i = 0; i < armCount; i += 1) {
    const baseAng = phase + (i / armCount) * TAU;
    fx.ribbon({
      name: 'arcs',
      at: 0.03 + 0.012 * i,
      dur: (0.9 - 0.012 * i) * D,
      segments: 30,
      path: (s, u) => {
        const r = (0.07 + 0.87 * s) * quadHalf;
        const rUv = r / quadHalf;
        const ang = baseAng + TAU * wind * rUv - turn * TAU * u;
        return [r * Math.cos(ang), r * Math.sin(ang)];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.48)),
      tail: (u) => ease.inCubic(clamp01((u - 0.16) / 0.66)),
      width: (u) => arcW * arcWidth(u),
      taper: (s) => Math.sin(Math.PI * clamp01(s)) ** 0.65,
      color: ['primary', 'secondary', 'accent', 'core'],
      alpha: arcAlpha,
      glow: soft ? 0.88 : 0.26,
    });
  }

  // ---- 5. Scream throat: sharp sound burst and soft flare where the voice erupts
  const throatDur = 0.58 * D;
  const throatS = (0.4 + 0.14 * breath) * k;
  if (soft) {
    fx.shape(glow, {
      name: 'throat',
      dur: throatDur,
      pos: [0, mouthY],
      size: throatS * 1.75,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.78 * keys([0, 0.5], [0.14, 1], [0.9, 0])(u),
      p: { power: 1.8 },
    });
  }
  fx.shape(burst, {
    name: 'throat',
    dur: throatDur,
    pos: [0, mouthY],
    size: throatS,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.9 : 0.22,
    alpha: keys([0, 0.84], [0.1, 1], [0.68, 0.82], [0.95, 0]),
    p: {
      radius: (u) => 0.52 + 0.4 * ease.outCubic(clamp01(u)),
      spikes: 7 + armCount,
      sharp: 1.5,
      inner: 0.2,
      jitter: 0.5,
    },
  });

  // ---- 6. Spiral sonic sparks flung in space from the throat, winding outward as they arc under gravity
  fx.field({
    name: 'sparks',
    sprite: 'spark',
    count: Math.max(1, Math.round(sparksN * n)),
    emit: 0.16,
    life: [0.32, 0.62],
    from3d: { shape: 'sphere', r: 0.12 * k, at: [0, mouthY, 0] },
    speed: [reach * 0.95 * k, reach * 2.0 * k],
    gravity: 1.8,
    drag: 1.7,
    orbit: [TAU * turn * 0.32, TAU * turn * 0.72],
    size: [0.05, 0.09],
    aspect: [2.2, 4.0],
    rot: 'velocity',
    sizeOver: pix ? keys([0, 0.55], [0.16, 1], [0.72, 0.56], [1, 0]) : fall(0.26),
    alphaOver: pix ? undefined : fade(0.08, 0.34),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- 7. Buoyant breath motes lifted and wound outward around the scream, rising with negative gravity
  fx.field({
    name: 'motes',
    sprite: 'mote',
    count: Math.max(1, Math.round(motesN * n)),
    emit: 0.16,
    life: [0.46, 0.8],
    from3d: { shape: 'sphere', r: reach * 0.36 * k, at: [0, 0.5 * k, 0] },
    speed: [reach * 0.28 * k, reach * 0.82 * k],
    gravity: -1.15,
    drag: 1.45,
    orbit: [TAU * turn * 0.22, TAU * turn * 0.56],
    size: [0.055, 0.105],
    sizeOver: pix ? keys([0, 0.42], [0.18, 1], [0.7, 0.58], [1, 0]) : keys([0, 0.2], [0.18, 1], [1, 0.24]),
    alphaOver: pix ? undefined : fade(0.14, 0.38),
    color: ['core', 'primary', 'secondary'],
    glow: 0.9,
  });

  // ---- 8. Throat illumination, camera feel and sound
  fx.light({
    name: 'throat',
    dur: throatDur,
    pos: [0, mouthY],
    color: 'primary',
    intensity: (u) => 1.2 * bump(0.26)(u),
    radius: reach * 1.5 + 1,
  });
  if (!calm) fx.feel({ at: 0.04, shake: 0.16, zoom: 0.03 });
  fx.sound('charge', { at: 0, volume: 0.5, pitch: 1.1 });
  fx.sound('sweep', { at: 0.04, volume: 0.8, pitch: 0.9 });
  fx.sound('whoosh', { at: 0.08, volume: 0.55, pitch: 1.05 });
}

export default defineEffect({
  id: 'energy.scream-spiral-wave',
  title: 'Scream Spiral Wave',
  category: 'energy',
  use: 'Play at a shouting or screaming character on the floor when its voice should roll outward as winding spiral sonic waves across the ground and air.',
  find: {
    en: [
      'scream spiral outward',
      'spiral scream wave',
      'spiral sonic wave',
      'scream wave',
      'shout spiral',
      'winding shockwave',
      'banshee shriek',
      'sonic spiral',
    ],
    zh: ['尖啸螺旋波', '螺旋音波', '咆哮螺旋', '螺旋音环', '尖啸音浪', '旋涡声波'],
  },
  events: ['spell.cast', 'charge.release', 'enemy.alert'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  center: [0, 0.35],
  extentMax: 3.7,
  kind: 'rings',
  objects: [],
  elemental: true,
  params: {
    reach: {
      default: 2.3,
      min: 1.5,
      max: 3.1,
      about: 'Outer radius of the spiral wavefront in units.',
    },
    wind: {
      default: 1.35,
      min: 0.7,
      max: 2.2,
      about: 'How many turns each spiral arm winds from the centre to the rim.',
    },
    arms: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of spiral arms in the floor wave and the air arcs.',
    },
    waveWidth: {
      default: 0.09,
      min: 0.05,
      max: 0.15,
      about: 'Thickness of the spiral wave bands and air arcs.',
    },
    turn: {
      default: 1.05,
      min: 0.4,
      max: 1.8,
      about: 'Turns the whole spiral twists through over the play.',
    },
    breath: {
      default: 1,
      min: 0.65,
      max: 1.5,
      about: 'Height and size of the rising swirl of scream breath.',
    },
    sparks: {
      default: 64,
      min: 24,
      max: 110,
      about: 'How many sonic sparks are flung through the air.',
    },
    motes: {
      default: 22,
      min: 8,
      max: 40,
      about: 'How many buoyant breath motes drift and rise around the scream.',
    },
  },
  variants: {
    bansheeShriek: {
      about: 'Piercing fast violet shriek: four tight spiral arms racing outward with a tall blazing breath swirl and a shower of sparks.',
      colors: ['#ff3ec8', '#3c1070', '#c8a6ff', '#ffffff'],
      params: { wind: 1.85, arms: 4, reach: 2.7, turn: 1.55, waveWidth: 0.07, breath: 1.3, sparks: 96, motes: 30 },
      speed: 1.12,
    },
    deepBellow: {
      about: 'Slow broad amber bellow: two thick lazy spiral arms on the floor and a low dense swirl of breath.',
      colors: ['#ffbf36', '#692a0e', '#fff099', '#ffffff'],
      params: { wind: 0.85, arms: 2, reach: 2.05, turn: 0.55, waveWidth: 0.14, breath: 0.9, sparks: 40, motes: 26 },
      speed: 0.8,
    },
    focusedWhisper: {
      about: 'Compact muted indigo whisper: a small tight two-arm spiral without the raised pressure crest and only a few drifting motes.',
      colors: ['#7c6dff', '#201852', '#a8c0ff', '#e4ecff'],
      params: { wind: 1.1, arms: 2, reach: 1.65, turn: 0.75, waveWidth: 0.08, breath: 0.72, sparks: 28, motes: 10 },
      parts: { crest: { off: true } },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
