import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { emberBed, peanutPod } from '../../shapes/ambient-contracting-peanut-shells.ts';

type Params =
  | 'podSize'
  | 'contract'
  | 'pulses'
  | 'wrinkle'
  | 'roast'
  | 'pods'
  | 'spread'
  | 'heat'
  | 'wisps'
  | 'flecks';

const DURATION = 1.9;
/** Seconds after the start when the pods begin to draw tight. */
const CONTRACT_START = 0.08;
/** Seconds the tightening takes, in `pulses` jerks. */
const CONTRACT_TIME = 1.1;
/** Seconds the shell takes to toast from pale to dark. */
const ROAST_TIME = 1.38;
/** Seconds at which the whole roast settles and shrinks away, leaving nothing before the play ends. */
const END_START = DURATION - 0.5;
const END_TIME = DURATION - 0.06;

/** How far the shells have drawn tight at play time t: 0 plump, 1 fully contracted, jerking once per pulse. */
function tightenAt(t: number, pulseCount: number, calm: boolean): number {
  const p = clamp01((t - CONTRACT_START) / CONTRACT_TIME);
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const seg = p * pulseCount;
  const i = Math.min(pulseCount - 1, Math.floor(seg));
  const f = seg - i;
  const rise = (calm ? ease.inOut : ease.outCubic)(clamp01((f - 0.42) / 0.58));
  return (i + rise) / pulseCount;
}

/** How toasted the shells are at play time t, 0 pale to 1 dark. */
function roastAt(t: number): number {
  return ease.smooth(clamp01((t - 0.04) / ROAST_TIME));
}

/** Scale of the whole roast near the end: 1 while it roasts, then down to 0 so nothing ghosts or pops. */
function endAt(t: number): number {
  return 1 - ease.inCubic(clamp01((t - END_START) / (END_TIME - END_START)));
}

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { podSize, contract, pulses, wrinkle, roast, pods, spread, heat, wisps, flecks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const podCount = Math.max(1, Math.round(pods));
  const pulseCount = Math.max(1, Math.round(pulses));
  const wispCount = Math.max(1, Math.round(wisps));
  const flat = fx.look.solid > 0;
  const sizeK = 0.82 + 0.18 * k;

  // A loose pile of pods: one plump pod alone, or several around an oval with their own size, tilt and timing.
  const angle0 = fx.rand.range(0, TAU);
  const spots: { x: number; y: number; size: number; rot: number; delay: number }[] = [];
  for (let i = 0; i < podCount; i += 1) {
    const a = angle0 + (i * TAU) / podCount + fx.rand.range(-0.22, 0.22);
    const rad = podCount === 1 ? 0 : spread * fx.rand.range(0.55, 1);
    const x = podCount === 1 ? fx.rand.range(-0.08, 0.08) : Math.cos(a) * rad;
    const y = podCount === 1 ? fx.rand.range(-0.04, 0.04) : Math.sin(a) * rad * 0.5;
    const size = podSize * fx.rand.range(0.74, 1.02);
    const rot = (podCount === 1 ? 0 : Math.sin(a) * 0.7) + fx.rand.range(-0.3, 0.3);
    const delay = 0.05 * i + fx.rand.range(0, 0.03);
    spots.push({ x, y, size, rot, delay });
  }

  // The oval coal bed sized to hold the whole pile, and the pile's own reach for the rising heat.
  let clusterX = 0.4;
  let clusterY = 0.3;
  for (const s of spots) {
    clusterX = Math.max(clusterX, Math.abs(s.x) + 0.86 * s.size * sizeK);
    clusterY = Math.max(clusterY, Math.abs(s.y) + 0.51 * s.size * sizeK);
  }
  const bedSize = Math.max(clusterX / 0.72, clusterY / 0.44) * 0.94;
  const bedRot = fx.rand.range(-0.1, 0.1);

  // ---- 1. The bed of coals under the pods: mottled embers that warm and breathe as the roast deepens.
  fx.shape(emberBed, {
    name: 'emberBed',
    pos: [0, 0.02],
    rot: bedRot,
    size: (u) => bedSize * endAt(u * DURATION),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.42,
    alpha: (u) => clamp01(0.35 + 0.65 * ease.out(clamp01((u * DURATION) / 0.16))),
    p: {
      heat: (u) => {
        const t = u * DURATION;
        const flick = calm ? 1 : 0.92 + 0.08 * Math.sin(t * 9.0 + bedRot * 4.0);
        return heat * (0.45 + 0.55 * roastAt(t)) * flick;
      },
      flicker: calm ? 0.25 : 1,
      bloom: 1,
    },
  });
  fx.light({
    name: 'emberBed',
    pos: [0, 0.05],
    color: 'primary',
    intensity: (u) => {
      const t = u * DURATION;
      const flick = calm ? 1 : 0.85 + 0.15 * Math.sin(t * 8.0 + 1.3);
      return heat * (0.35 + 0.75 * roastAt(t)) * flick * endAt(t);
    },
    radius: bedSize * 0.85,
  });

  // ---- 2. The closed peanut pods themselves: each draws tight in jerks, wrinkles and toasts over the coals.
  spots.forEach((spot, i) => {
    const delay = spot.delay;
    const dur = DURATION - delay;
    const tOf = (u: number): number => delay + u * dur;
    const baseSize = spot.size * sizeK;
    const dir = i % 2 === 0 ? 1 : -1;
    const shiverAt = (t: number): number => {
      if (calm) return 0;
      const q = tightenAt(t, pulseCount, calm);
      if (q <= 0 || q >= 1) return 0;
      const fr = q * pulseCount - Math.floor(q * pulseCount);
      return Math.sin(fr * Math.PI);
    };
    fx.shape(peanutPod, {
      name: 'pods',
      at: delay,
      dur,
      pos: [spot.x, spot.y],
      size: (u) => {
        const t = tOf(u);
        const tight = 1 - contract * tightenAt(t, pulseCount, calm);
        const shiver = 1 + 0.018 * shiverAt(t) * Math.sin(t * 46 + i * 1.9);
        return baseSize * Math.max(0, tight * endAt(t) * shiver);
      },
      rot: (u) => {
        const t = tOf(u);
        return spot.rot + 0.014 * dir * shiverAt(t) * Math.sin(t * 38 + i * 2.3);
      },
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.05,
      p: {
        tighten: (u) => tightenAt(tOf(u), pulseCount, calm),
        roast: (u) => clamp01(roast * roastAt(tOf(u))),
        wrinkle,
        seam: (u) => {
          const t = tOf(u);
          return clamp01((0.18 + 0.82 * roastAt(t)) * (0.65 + 0.35 * Math.min(1.2, heat)));
        },
        bloom: 1,
      },
    });
  });

  // ---- 3. Wavy heat lines that lift off the coals and waver above the pods, growing and then thinning away.
  for (let i = 0; i < wispCount; i += 1) {
    const lane = wispCount === 1 ? 0 : i / (wispCount - 1) - 0.5;
    const x0 = lane * clusterX * 1.65 + fx.rand.range(-0.12, 0.12) * podSize;
    const baseY = fx.rand.range(0.05, 0.18) * podSize;
    const h = podSize * fx.rand.range(0.72, 1.08);
    const amp = podSize * fx.rand.range(0.10, 0.18) * (calm ? 0.45 : 1);
    const phase = fx.rand.range(0, TAU);
    const speed = fx.rand.range(0.8, 1.25);
    const w = 0.09 * podSize * (0.7 + 0.3 * Math.min(1.4, heat)) * (flat ? 1.3 : 1) * (0.85 + 0.15 * k);
    fx.ribbon({
      name: 'heatLines',
      dur: DURATION,
      path: (s, u) => {
        const t = u * DURATION;
        const wave = Math.sin(s * 3.4 + phase - t * (calm ? 2.6 : 5.6) * speed);
        const x = x0 + amp * (0.15 + 0.85 * s) * wave + 0.06 * podSize * s * Math.sin(t * 1.6 + phase);
        const y = baseY + h * s;
        return [x, y];
      },
      width: (u) => (u >= 0.94 ? 0 : w * Math.sin(Math.PI * (u / 0.94)) ** 0.8),
      alpha: (u) => (u >= 0.94 ? 0 : 1),
      color: ['core', 'primary', 'secondary'],
      glow: 0.75,
      segments: 10,
    });
  }

  // ---- 4. Tiny toasted shell flecks and embers that pop off at each tightening jerk and fall back.
  const fleckSize = 0.036 * (0.85 + 0.15 * k);
  const spawnR = Math.max(0.28, clusterX * 0.36);
  for (let i = 0; i < pulseCount; i += 1) {
    const snapAt = CONTRACT_START + CONTRACT_TIME * ((i + 1) / pulseCount) - 0.02;
    const count = Math.max(1, Math.round((flecks * fx.intensity) / pulseCount));
    fx.sprites({
      name: 'flecks',
      sprite: 'shard',
      at: snapAt,
      count,
      emit: 0.05,
      from: { shape: 'disc', r: spawnR, at: [0, 0.06] },
      dir: Math.PI / 2,
      spread: 2.0,
      speed: [0.9, 2.4],
      gravity: 4.2,
      drag: 1.15,
      life: [0.3, 0.5],
      size: [fleckSize, fleckSize * 1.7],
      aspect: [1.3, 2.2],
      rot: 'velocity',
      spin: [-7, 7],
      sizeOver: (u) => (u < 0.12 ? 0.62 + 0.38 * (u / 0.12) : u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3),
      alphaOver: (u) => (u < 0.55 ? 1 : u < 0.82 ? 1 - 0.5 * ((u - 0.55) / 0.27) : 0.5 * (1 - (u - 0.82) / 0.18)),
      color: ['core', 'primary', 'secondary'],
      glow: 0.6,
    });
  }

  fx.sound('hiss', { at: 0.05, volume: 0.55 });
  fx.sound('fire', { at: 0.12, volume: 0.45 });
}

export default defineEffect({
  id: 'ambient.contracting-peanut-shells',
  title: 'Roasted peanut shells contracting',
  category: 'ambient',
  use: 'Play when a pile of closed peanut pods drops onto a bed of embers and their husks tighten, wrinkle and toast during a roast.',
  find: {
    en: [
      'roasted peanut shells contracting',
      'peanut husks tightening as they roast',
      'peanut shells shrinking in heat',
      'roasting peanuts over embers',
      'closed peanut pods tightening',
    ],
    zh: ['烤花生壳收缩', '花生壳烤紧', '烤花生收缩', '炙烤花生壳收紧'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  extentMax: 2.95,
  kind: 'deform',
  objects: ['pods'],
  params: {
    podSize: { default: 1, min: 0.75, max: 1.35, about: 'Overall size of the peanut pods and their coals.' },
    contract: { default: 0.28, min: 0.14, max: 0.44, about: 'How much of its size each pod draws in as it tightens.' },
    pulses: { default: 2, min: 1, max: 4, about: 'Number of tightening jerks the shells give as they roast.' },
    wrinkle: { default: 0.9, min: 0.3, max: 1.4, about: 'Depth of the netted wrinkles across the shell skin.' },
    roast: { default: 0.7, min: 0.2, max: 1, about: 'How dark the shells toast; 1 is fully charred.' },
    pods: { default: 3, min: 1, max: 5, about: 'Number of closed peanut pods in the pile.' },
    spread: { default: 0.85, min: 0.5, max: 1.2, about: 'How widely the pods scatter across the coal bed.' },
    heat: { default: 1, min: 0.4, max: 1.6, about: 'Warmth of the coal bed, its light and the heat lines.' },
    wisps: { default: 6, min: 3, max: 16, about: 'Number of wavy heat lines lifting off the coals.' },
    flecks: { default: 14, min: 4, max: 28, about: 'Number of toasted shell flecks and embers popping off.' },
  },
  variants: {
    charred: {
      about: 'Over-roasted pods go dark and charred over hotter, redder coals.',
      colors: ['#8a5a3a', '#2a1810', '#ff7a24'],
      params: { roast: 1, wrinkle: 1.25, contract: 0.3, heat: 0.85, flecks: 22, pulses: 3 },
    },
    gentle: {
      about: 'A pale, slow dry-roast with one easy tightening and little ember heat.',
      colors: ['#e8c99a', '#b98a58', '#ffd9a0'],
      speed: 0.78,
      params: { contract: 0.14, pulses: 1, roast: 0.38, heat: 0.62, wrinkle: 0.6, wisps: 5, flecks: 5 },
    },
    crisp: {
      about: 'A quick, high-heat crackle in which the shells jerk tight four times and throw many flecks.',
      colors: ['#e0a060', '#6a3318', '#ffe08a'],
      speed: 1.35,
      params: { pulses: 4, contract: 0.36, roast: 0.9, heat: 1.45, wrinkle: 1.2, wisps: 13, flecks: 28 },
    },
    solo: {
      about: 'One large golden pod tightens alone on a small bed of coals.',
      colors: ['#d8a86e', '#7a4526', '#ffb34d'],
      params: { pods: 1, podSize: 1.28, spread: 0.5, wisps: 5, flecks: 10, pulses: 2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
