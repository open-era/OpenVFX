import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Params = 'reach' | 'width' | 'thrustTime' | 'speedLines' | 'lineSpread' | 'airRing' | 'flareSize' | 'sparks';

// Total clip length: the spear streak shoots to full reach in 0.06 s and folds back into the tip by 0.23 s (< 0.25 s);
// 0.26 s leaves a clean empty ending step in every theme (including 15 fps toon and 12 fps pixel).
const DURATION = 0.26;
const STREAK_DUR = 0.23;

/** Pointed spearhead taper along the visible streak (0 rear .. 1 tip): razor-pointed at 1, thickest just behind tip at 0.8. */
const spearTaper = (q: number): number => {
  if (q >= 0.8) return Math.pow(Math.max(0, (1 - q) / 0.2), 0.72);
  return Math.pow(Math.max(0, q / 0.8), 0.62);
};

/** Inner hot core taper: sharper diamond needle riding down the centre of the spearhead. */
const coreTaper = (q: number): number => {
  if (q >= 0.82) return Math.pow(Math.max(0, (1 - q) / 0.18), 0.75);
  return Math.pow(Math.max(0, q / 0.82), 0.85);
};

/** Both versions share one builder; `calm` is the reduced-motion one: smoother extension, fewer speed lines, no shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const reach = fx.p.reach;
  const w = fx.p.width;
  const thrustT = fx.p.thrustTime;
  const lineCount = calm ? Math.min(2, Math.round(fx.p.speedLines)) : Math.round(fx.p.speedLines);
  const lineSpread = fx.p.lineSpread;
  const airR = fx.p.airRing;
  const flareR = fx.p.flareSize;
  const sparkCount = fx.p.sparks;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const px = fx.look.theme.pixel > 0;

  // Exact normalised thrust extension time inside STREAK_DUR (0.06 / 0.23 ≈ 0.26 at defaults).
  const uPeak = Math.min(0.56, Math.max(0.13, thrustT / STREAK_DUR));
  const uFoldStart = Math.min(0.62, uPeak + 0.05);

  // ---- 1. Main spear thrust streak: shoots along +x to full reach in thrustTime, holds briefly, then snaps back into the tip.
  const head = (u: number): number => {
    if (u >= uPeak) return 1;
    const t = u / uPeak;
    return 0.18 + 0.82 * (calm ? ease.out(t) : ease.outCubic(t));
  };
  const tail = (u: number): number => {
    if (u <= uFoldStart) return 0;
    const t = Math.min(1, (u - uFoldStart) / (0.97 - uFoldStart));
    return calm ? ease.in(t) : ease.inCubic(t);
  };
  const bodyW = w * (1 + 0.14 * (chunk - 1)) * Math.min(1.3, k);
  const bodyWidth = keys([0, bodyW * 0.74], [uPeak, bodyW], [0.76, bodyW * 0.84], [0.97, 0]);
  const coreWidth = keys([0, bodyW * 0.36], [uPeak, bodyW * 0.48], [0.74, bodyW * 0.38], [0.95, 0]);
  const streakAlpha = flat ? 1 : fall(0.78, ease.out);

  fx.ribbon({
    name: 'streak', dur: STREAK_DUR,
    path: (s) => [s * reach, 0],
    head, tail, width: bodyWidth, taper: spearTaper,
    color: ['secondary', 'primary', 'core'], alpha: streakAlpha, glow: 0.8, segments: 28,
  });
  fx.ribbon({
    name: 'streak', dur: STREAK_DUR * 0.96,
    path: (s) => [s * reach * 1.01, 0],
    head, tail, width: coreWidth, taper: coreTaper,
    color: ['primary', 'core', 'core'], alpha: flat ? 1 : fall(0.74, ease.out), glow: 1, segments: 24,
  });

  // ---- 2. Thin horizontal speed lines slicing parallel beside the spear shaft.
  for (let i = 0; i < lineCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const tier = Math.floor(i / 2) + 1;
    const maxTier = Math.max(1, Math.ceil(lineCount / 2));
    const yOff = side * (w * 0.44 + lineSpread * (tier / maxTier) * fx.rand.range(0.78, 1.08));
    const xStart = reach * fx.rand.range(0.02, 0.2);
    const xEnd = reach * fx.rand.range(0.76, 1.04);
    const delay = fx.rand.range(0.004, 0.024);
    const lineDur = Math.max(0.12, STREAK_DUR - delay - fx.rand.range(0.02, 0.045));
    const baseLw = px ? Math.max(0.09, w * 0.2) : Math.max(0.042, w * 0.12);
    const lw = baseLw * (1 + 0.26 * (chunk - 1)) * fx.rand.range(0.86, 1.16);
    const lPeak = Math.min(0.46, Math.max(0.18, thrustT / lineDur));

    const zOff = (i % 3 - 1) * lineSpread * 0.65;
    fx.ribbon({
      name: 'speedLines', at: delay, dur: lineDur,
      path: (s): [number, number, number] => [xStart + s * (xEnd - xStart), yOff, zOff],
      head: (u) => (u >= lPeak ? 1 : ease.outCubic(u / lPeak)),
      tail: (u) => (u <= lPeak * 0.65 ? 0 : ease.in(Math.min(1, (u - lPeak * 0.65) / (0.94 - lPeak * 0.65)))),
      width: keys([0, lw * 0.7], [lPeak, lw], [0.94, 0]),
      taper: px ? (q) => 0.45 + 0.55 * Math.sin(q * Math.PI) : (q) => Math.sin(q * Math.PI) ** 0.35,
      color: ['secondary', 'primary', 'core'],
      alpha: flat ? 1 : fall(0.72, ease.out),
      glow: 0.78, segments: 12,
    });
  }

  // ---- 3. Foreshortened ring of displaced air wrapping vertically around the spear just behind the tip.
  // Built as a closed ribbon ellipse so thickness and ink stay crisp in neon, toon and pixel, closing cleanly before retract ends.
  const ringAt = Math.max(0.012, thrustT * 0.58);
  const ringDur = Math.min(0.128, STREAK_DUR - ringAt - 0.055);
  const ringBase = px ? Math.max(0.105, airR * 0.2) : Math.max(0.072, airR * 0.16);
  const ringW = ringBase * (1 + 0.3 * (chunk - 1)) * Math.min(1.25, k);
  fx.ribbon({
    name: 'airRing', at: ringAt, dur: ringDur,
    path: (s, u): [number, number, number] => {
      const grow = 0.28 + 0.72 * ease.outCubic(u);
      const cx = reach * (0.62 + 0.16 * ease.outCubic(u));
      const ry = airR * grow * k;
      const rx = ry * 0.34;
      const a = s * TAU;
      return [cx + Math.cos(a) * rx, Math.sin(a) * ry, Math.cos(a) * ry * 0.92];
    },
    width: keys([0, ringW * 0.88], [0.24, ringW], [0.7, ringW * 0.72], [0.94, 0]),
    taper: () => 1,
    color: ['accent', 'core', 'accent'],
    alpha: flat ? (u) => (u < 0.94 ? 1 : 0) : fall(0.38, ease.out),
    glow: 0.85,
    segments: 28,
  });

  // ---- 4. Crisp 4-point piercing glint/flare snapping at the tip as the thrust hits full reach.
  const flareAt = Math.max(0.016, thrustT * 0.7);
  const flareDur = Math.min(0.13, STREAK_DUR - flareAt - 0.04);
  if (soft) {
    fx.shape(glow, {
      name: 'tipFlare', at: flareAt, dur: flareDur, pos: [reach, 0], size: flareR * 1.3 * k,
      color: 'accent', color2: 'core', glow: 1, alpha: keys([0, 0.9], [0.25, 0.72], [1, 0]), p: { power: 1.8 },
    });
  }
  const burstScale = flat ? 1.06 : 0.94;
  fx.shape(burst, {
    name: 'tipFlare', at: flareAt, dur: flareDur * 0.9, pos: [reach, 0],
    size: keys([0, flareR * 0.38 * k], [0.22, flareR * burstScale * k], [0.64, flareR * 0.62 * k], [1, 0]),
    rot: fx.rand.range(-0.14, 0.14),
    color: 'accent', color2: 'core', glow: 0.95, alpha: flat ? 1 : fall(0.35, ease.out),
    p: { spikes: 4, sharp: flat ? 2.6 : 3.2, inner: ramp(flat ? 0.3 : 0.24, flat ? 0.12 : 0.06), jitter: 0.12 },
  });

  // ---- 5. Piercing sparks flicking off the tip and shaft, arcing subtly under real gravity.
  // All particles finish before ~0.215 s (< STREAK_DUR = 0.23 s) so stepped themes show zero lingering end pixels.
  if (sparkCount > 0) {
    const spAt = Math.max(0.014, thrustT * 0.6);
    const spLifeMax = Math.min(0.135, Math.max(0.095, STREAK_DUR - spAt - 0.065));
    fx.sprites({
      name: 'sparks', at: spAt, sprite: 'spark', count: sparkCount * fx.intensity, emit: 0.022,
      life: [spLifeMax * 0.55, spLifeMax],
      from: { shape: 'line', from: [reach * 0.45, 0], to: [reach, 0] },
      dir: 0, spread: 1.0, speed: calm ? [1.2, 2.5] : [2.6, 5.2], drag: 4.2, gravity: 6.5,
      size: [0.045, 0.072], aspect: [2.5, 4.4], sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
      alphaOver: flat ? fade(0.04, 0) : fade(0.04, 0.35),
      color: ['core', 'accent', 'primary'], glow: 0.95,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * ease.out(p.u),
    });
    fx.sprites({
      name: 'sparks', at: flareAt, sprite: 'mote', count: Math.max(2, Math.round(sparkCount * 0.4)) * fx.intensity,
      emit: 0.018, life: [spLifeMax * 0.5, spLifeMax * 0.88],
      from: { shape: 'disc', r: 0.16, at: [reach * 0.92, 0] },
      dir: 0, spread: 1.45, speed: [0.6, 1.8], drag: 3.5, gravity: 4.5,
      size: [0.045, 0.068], sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      alphaOver: flat ? fade(0.05, 0) : fade(0.06, 0.35),
      color: ['core', 'primary'], glow: 0.85,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * ease.out(p.u),
    });
  }

  // ---- 6. Brief piercing light, sound and subtle forward camera nudge.
  fx.light({
    name: 'light', at: 0, dur: STREAK_DUR, pos: [reach * 0.8, 0], color: 'primary',
    intensity: keys([0, 0.5 * k], [uPeak, 1.6 * k], [1, 0]), radius: reach * 0.9 + 1.5,
  });

  fx.sound('whoosh', { pitch: 1.28, volume: 0.75 });
  fx.sound('slash', { at: thrustT * 0.55, pitch: 1.38, volume: 0.55 });
  if (!calm) {
    fx.feel({ at: thrustT, shake: 0.05, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'slash.thrust',
  title: 'Spear thrust',
  category: 'slash',
  kind: 'trail',
  objects: [],
  use: 'A spear, rapier or lance stabs straight ahead: place it on the attacker pointing along +x (or rotated to their facing).',
  find: {
    en: ['spear thrust', 'thrust', 'stab', 'pierce', 'lunge', 'lance', 'rapier', 'poke', 'jab', 'impale'],
    zh: ['突刺', '直刺', '长枪突刺', '刺击', '穿刺', '枪刺'],
  },
  events: ['attack.melee'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [1.7, 0],
  // At reach 5.5, flareSize 0.95 and sparks 28, the tip flare and sparks reach x ~ 6.5 (4.8 from center x = 1.7).
  extentMax: 5.0,
  elemental: true,
  source: 'weapon-impacts/spear-thrust-streak',
  params: {
    reach: { default: 3.2, min: 1.8, max: 5.5, about: 'How far forward along +x the thrust reaches, in units.' },
    width: { default: 0.44, min: 0.22, max: 0.9, about: 'Peak thickness of the pointed spearhead streak just behind the tip, in units.' },
    thrustTime: { default: 0.06, min: 0.03, max: 0.11, about: 'Seconds the streak takes to shoot from the origin to full reach.' },
    speedLines: { default: 4, min: 0, max: 8, about: 'Thin horizontal speed lines running beside the thrust; rounded to a whole number, 0 for none.' },
    lineSpread: { default: 0.48, min: 0.22, max: 0.95, about: 'How far above and below the spear shaft the speed lines spread, in units.' },
    airRing: { default: 0.68, min: 0.28, max: 1.2, about: 'Radius of the foreshortened ring of displaced air around the shaft, in units.' },
    flareSize: { default: 0.55, min: 0.22, max: 0.95, about: 'Size of the bright flare snapping at the tip, in units.' },
    sparks: { default: 12, min: 0, max: 28, about: 'Sparks flicking off the piercing tip and shaft; 0 for none.' },
  },
  variants: {
    rapier: {
      about: 'A lightning-fast fencer\'s lunge: a needle-thin white-blue stab with tight speed lines and a sharp tip glint.',
      colors: ['#7be8ff', '#2c6be0', '#ffffff'],
      params: { reach: 2.8, width: 0.24, thrustTime: 0.04, speedLines: 6, lineSpread: 0.26, airRing: 0.38, flareSize: 0.48, sparks: 8 },
      speed: 1.2, pitch: 1.35,
    },
    lance: {
      about: 'A heavy jousting lance charge: a long, massive golden thrust punching through a wide air collar with heavy sparks.',
      colors: ['#ffc93c', '#c75b00', '#fff7d6'],
      params: { reach: 5.0, width: 0.82, thrustTime: 0.08, airRing: 1.15, flareSize: 0.88, sparks: 24, lineSpread: 0.85 },
      pitch: 0.75, shake: 1.8,
    },
    crimson: {
      about: 'A piercing crimson spear jab: vivid red blade streak with wide speed lines, bold tip flare and no air collar.',
      colors: ['#ff334b', '#7a0a1e', '#ffcfd6'],
      params: { reach: 3.6, width: 0.52, speedLines: 5, flareSize: 0.82, sparks: 18 },
      parts: { airRing: { off: true } },
      pitch: 0.9,
    },
    phantom: {
      about: 'A ghostly spectral thrust: violet-cyan ethereal spearhead gliding smoothly with wide air rings and no sparks.',
      colors: ['#a86bff', '#3b1680', '#e6d4ff'],
      params: { reach: 3.8, width: 0.48, thrustTime: 0.095, airRing: 0.9, sparks: 0 },
      parts: { sparks: { off: true } },
      opacity: 0.85, pitch: 1.15,
    },
    quickJab: {
      about: 'A short, snappy close-quarters jab: compact reach, minimal speed lines and a tight clean pop.',
      params: { reach: 1.9, width: 0.32, thrustTime: 0.04, speedLines: 2, lineSpread: 0.28, airRing: 0.4, flareSize: 0.38, sparks: 6 },
      speed: 1.15, volume: 0.75, shake: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
