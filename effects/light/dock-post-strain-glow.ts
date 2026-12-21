import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { dockPost, strainGlow, strainPool } from '../../shapes/light-dock-post-strain-glow.ts';

/** Whole play length in seconds: the strain builds, snaps, and the post cools and fades. */
const DURATION = 2.4;
/** Turns of mooring line wound around the post. */
const ROPE_TURNS = 3;
/** Board seams across the pool of light on the deck. */
const DECK_SEAMS = 5;

type Params = 'height' | 'wrap' | 'lean' | 'build' | 'bands' | 'glowSize' | 'sparks' | 'motes';

/** One builder for the full-motion and reduced-motion plays, so the two can never drift apart. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { height, wrap, lean, build, bands, glowSize, sparks, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const H = height * k;
  const W = 0.22 * H;
  const halfW = W * 1.22;
  const wrapY = 2 * wrap - 1;
  const snapT = Math.min(build, DURATION - 0.5);
  const tail = DURATION - snapT;
  const leanAmt = lean * k * (calm ? 0.18 : 1);
  const ph = fx.rand.range(0, TAU);
  const grain = fx.rand.next();
  const seamSeed = fx.rand.next();
  const splitSeed = fx.rand.next();

  const pAt = (u: number) => clamp01((u * DURATION) / snapT);
  const aAt = (u: number) => (u * DURATION <= snapT ? 0 : clamp01((u * DURATION - snapT) / tail));
  // Tension heat: builds as the line tightens, then cools away after it snaps.
  const heatAt = (u: number) => {
    const t = u * DURATION;
    return t <= snapT ? Math.pow(pAt(u), 1.55) : Math.pow(1 - aAt(u), 2.1);
  };
  // The brief flare as the strain lets go.
  const flashAt = (u: number) => {
    const t = u * DURATION;
    return t >= snapT ? Math.exp(-(t - snapT) / 0.13) * Math.pow(1 - aAt(u), 0.5) : 0;
  };
  const heat = (u: number) => Math.min(1.3, heatAt(u) * (1 + 0.75 * flashAt(u)));
  const riseAt = (u: number) => Math.min(1, pAt(u) / 0.94);
  // Lean toward the line as it pulls, tremble, then spring back past upright as it lets go.
  const leanAt = (u: number) => {
    const t = u * DURATION;
    if (t <= snapT) {
      const p = pAt(u);
      return Math.pow(p, 1.35) * (1 + 0.18 * Math.sin(t * 24 + ph) * p * (1 - p));
    }
    const a = aAt(u);
    return Math.exp(-4.6 * a) * Math.cos(a * 9.4) * Math.pow(1 - a, 1.3);
  };
  const angleAt = (u: number) => leanAt(u) * leanAmt;
  const throbAt = (u: number) => ph + u * DURATION * TAU * 1.55;
  const pulseAt = (u: number) => 0.12 * Math.min(1, heatAt(u) * 2.6) * (calm ? 0.45 : 1);
  const endFade = keys([0, 1], [0.86, 1], [0.975, 0], [1, 0]);
  const softHalo = fx.look.edge > 0.2;
  // Layer alpha for the glowing shapes: fades out at the end in soft themes, cuts cleanly in flat ones.
  const glowFade = softHalo ? keys([0, 1], [0.9, 1], [0.985, 0], [1, 0]) : (u: number) => (u < 0.94 ? 1 : 0);
  const leanPos = (u: number): [number, number] => {
    const a = angleAt(u);
    return [Math.sin(a) * H * 0.5, Math.cos(a) * H * 0.5];
  };
  const foot = (u: number): [number, number] => {
    const a = angleAt(u);
    return [Math.sin(a) * H * wrap, Math.cos(a) * H * wrap];
  };
  const haloR = glowSize * k;
  const poolR = 1.0 * glowSize * k;
  const haloAlpha = (u: number) => clamp01(heatAt(u) * 1.25 * (1 + 0.45 * flashAt(u)));
  // The halo ring closes in on the post as tension rises, then bursts outward when the line snaps.
  const ringSize = (u: number) => {
    if (u * DURATION <= snapT) return W * (1.85 - 0.65 * Math.pow(pAt(u), 1.4)) / 0.78;
    const a = aAt(u);
    return W * (1.2 + 1.25 * Math.pow(a, 0.55)) * Math.pow(1 - a, 1.3) / 0.78;
  };
  const growAt = (u: number) => Math.min(1, 0.18 + 0.82 * clamp01(heatAt(u) * 1.15));
  const snapA = leanAmt;
  const xb = Math.sin(snapA) * H * wrap;
  const yb = Math.cos(snapA) * H * wrap;

  // 1. Pool of light on the dock boards around the post foot.
  fx.shape(strainPool, {
    name: 'floorPool', space: 'ground', dur: DURATION, pos: [0, 0], size: [poolR, poolR],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.35,
    alpha: glowFade,
    p: { heat, seams: DECK_SEAMS, grow: growAt, seed: seamSeed },
  });

  // 2. Halo around the binding: a soft wash in soft themes, and a crisp ring that closes in as tension builds.
  if (softHalo) {
    fx.shape(glow, {
      name: 'halo', dur: DURATION, pos: foot,
      size: u => haloR * (0.82 + 0.5 * clamp01(heatAt(u) * 1.2)),
      color: 'primary', color2: 'accent', glow: 0.85, alpha: haloAlpha,
      p: { radius: 1, power: 2.1 },
    });
  }
  fx.shape(ring, {
    name: 'halo', dur: DURATION, pos: foot, size: ringSize,
    color: 'accent', color2: 'core', glow: 0.65,
    alpha: softHalo ? (u => clamp01(heatAt(u) * 1.1)) : glowFade,
    p: { radius: 0.78, width: 0.12, bloom: 0.35 },
  });

  // 3. The timber post itself, leaning under the pull of the line.
  fx.shape(dockPost, {
    name: 'post', dur: DURATION, pos: leanPos, rot: u => -angleAt(u), size: [halfW, H * 0.5],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.04, alpha: endFade,
    p: { wrap: wrapY, turns: ROPE_TURNS, grain },
  });

  // 4. Stress bands and glowing grain splits climbing the post from the binding.
  fx.shape(strainGlow, {
    name: 'strainGlow', dur: DURATION, pos: leanPos, rot: u => -angleAt(u), size: [halfW, H * 0.5],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.85,
    alpha: glowFade,
    p: {
      heat, rise: riseAt, wrap: wrapY, bands: Math.round(bands), turns: ROPE_TURNS,
      throb: throbAt, pulse: pulseAt, seed: splitSeed,
    },
  });

  // 5. Embers flung off when the strain snaps loose, in a volume around the binding.
  fx.field({
    name: 'sparks', sprite: 'spark', at: snapT, emit: 0.07,
    count: Math.max(1, Math.round(sparks * fx.intensity)),
    life: [0.28, 0.5],
    from3d: { shape: 'sphere', at: [xb, yb, 0], r: W * 0.9 },
    speed: [1.8 * k, 4.2 * k], drag: 1.3, gravity: 5.8,
    size: [0.045 * k, 0.095 * k], sizeOver: keys([0, 1], [0.4, 0.85], [1, 0.1]),
    alphaOver: keys([0, 1], [0.6, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'], glow: 1,
  });

  // 6. Glowing motes lifting off the heated grain while the strain builds, in a volume around the post.
  const midX = Math.sin(leanAmt * 0.55) * H * wrap * 0.6;
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.12, dur: Math.max(0.35, snapT - 0.45),
    rate: motes * fx.intensity,
    life: [0.45, 0.75],
    from3d: { shape: 'sphere', at: [midX, H * wrap, 0], r: W * 1.15 },
    speed: [0.05 * k, 0.32 * k], drag: 0.7, gravity: -0.9 * k,
    size: [0.04 * k, 0.082 * k], sizeOver: keys([0, 0.2], [0.55, 1], [1, 0.4]),
    alphaOver: keys([0, 0], [0.14, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // 7. A point light at the binding so 3D hosts light the post and the deck around it.
  fx.light({ name: 'halo', color: 'accent', intensity: u => 1.3 * heat(u), radius: 2.4 * haloR, pos: [0, H * wrap] });

  if (!calm) fx.feel({ at: snapT, shake: 0.14, zoom: 0.015 });
  fx.sound('charge', { at: 0.06, volume: 0.34, pitch: 0.76 });
  fx.sound('hit', { at: snapT, volume: 0.44, pitch: 0.84 });
  fx.sound('sparkle', { at: snapT + 0.05, volume: 0.22, pitch: 1.18 });
}

export default defineEffect({
  id: 'light.dock-post-strain-glow',
  title: 'Dock post glow under strain',
  category: 'light',
  use: 'Play on a timber mooring post when a line pulls it tight: its grain heats and glows as tension builds, then flares and springs back as the strain releases.',
  find: {
    en: [
      'dock post glowing under strain',
      'mooring post lights up as rope tightens',
      'bollard glow under tension',
      'strained timber post heats up and glows',
      'dock piling glows as line pulls taut',
    ],
    zh: ['缆绳拉紧时码头桩发光', '系船柱受力发亮', '紧绷的缆桩发出光芒', '码头木桩受力过热发光'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: DURATION,
  center: [0.05, 0.78],
  extent: 1.55,
  extentMax: 2.62,
  kind: 'glow',
  objects: ['post'],
  params: {
    height: { default: 1.75, min: 1.4, max: 2.15, about: 'Height of the timber dock post above the deck.' },
    wrap: { default: 0.56, min: 0.42, max: 0.74, about: 'Where the mooring line bites the post, as a share of its height.' },
    lean: { default: 0.085, min: 0.03, max: 0.17, about: 'How far the post leans at full strain, in radians.' },
    build: { default: 1.5, min: 1.1, max: 1.8, about: 'Seconds the tension takes to build before it snaps loose.' },
    bands: { default: 4, min: 2, max: 6, about: 'Number of glowing strain bands that climb away from the binding.' },
    glowSize: { default: 0.95, min: 0.68, max: 1.35, about: 'Radius of the glow halo and the pool of light on the deck.' },
    sparks: { default: 20, min: 8, max: 32, about: 'Embers flung off when the strain snaps loose.' },
    motes: { default: 16, min: 6, max: 26, about: 'Glowing motes lifting off the heated grain as the strain builds.' },
  },
  variants: {
    quickSnap: {
      about: 'The line bites low and lets go fast: a short build, two climbing bands, a small halo and a burst of embers.',
      speed: 1.25,
      params: { build: 1.1, bands: 2, glowSize: 0.72, sparks: 30, wrap: 0.46 },
    },
    deepStrain: {
      about: 'A tall post hauls hard and long before the strain gives way, with a wide halo and six glowing bands.',
      speed: 0.86,
      params: { height: 2.12, wrap: 0.72, lean: 0.16, build: 1.8, bands: 6, glowSize: 1.32, sparks: 26, motes: 22 },
    },
    coldCreak: {
      about: 'Ice-cold timber glows pale blue and throws only a few slow embers.',
      colors: ['#1f7fe0', '#4fc8ff', '#d2f6ff'],
      params: { bands: 3, sparks: 8, glowSize: 0.8, lean: 0.05 },
    },
    quietDock: {
      about: 'A short calm post glows and cools with no flying embers or motes.',
      params: { height: 1.45, lean: 0.03, glowSize: 0.75, bands: 3, motes: 6 },
      parts: { sparks: { off: true }, motes: { off: true } },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
