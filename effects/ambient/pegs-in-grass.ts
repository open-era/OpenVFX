import { clamp01, defineEffect, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { meadowGrass, woodenPeg } from '../../shapes/pegs-in-grass.ts';

type Params =
  | 'pegs' | 'pegHeight' | 'pegWidth' | 'grassHeight' | 'spread' | 'sway' | 'hop' | 'tilt'
  | 'blades' | 'clippings' | 'motes' | 'hopTime';

const DURATION = 3;
const frac = (x: number) => x - Math.floor(x);

/** One meadow, shared by the full and reduced-motion builds. */
function meadow(fx: Fx<Params>, calm: boolean): void {
  const { pegs, pegHeight, pegWidth, grassHeight, spread, sway, hop, tilt, blades, clippings, motes, hopTime } =
    fx.p as Record<Params, number>;
  const n = Math.max(1, Math.round(pegs));
  const hopFrac = Math.min(0.38, Math.max(0.16, hopTime));
  const lift = hop * (calm ? 0.32 : 1);
  const lean = tilt * (calm ? 0.3 : 1);
  const bend = sway * (calm ? 0.45 : 1);
  const close = { size: (u: number) => Math.max(0, 1 - u), alpha: (u: number) => Math.max(0, 1 - u * 2.2) };
  const closeFast = { size: (u: number) => Math.max(0, 1 - u * 2.2) };
  const backSeed = fx.rand.next();
  const backPhase = fx.rand.next();
  const frontPhase = frac(backPhase + 0.28);

  // The tall back bank of grass; the pegs stand in front of it.
  fx.shape(meadowGrass, {
    name: 'grass', pos: [0, 0.05 + grassHeight * 0.5], size: [spread / 0.82, grassHeight / 1.6],
    color: 'good', color2: 'secondary', color3: 'accent', glow: 0,
    p: { blades: Math.max(7, Math.round(blades * 0.9)), bend, seed: backSeed, depth: backPhase, shade: 0.84, thick: 1.2 },
    close,
  });

  // Wooden pegs in a row, each hopping once per loop in a ripple from left to right.
  const offsetMax = Math.max(0.1, 0.78 - hopFrac);
  const offsets: number[] = [];
  for (let i = 0; i < n; i++) {
    const fxr = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    const jitterX = (fx.rand.next() - 0.5) * 0.12;
    const jitterY = (fx.rand.next() - 0.5) * 0.06;
    const baseX = (fxr * 0.8 + jitterX) * spread;
    const hf = 0.86 + fx.rand.next() * 0.22;
    const wf = 0.9 + fx.rand.next() * 0.2;
    const grain = fx.rand.next();
    const leanBase = (fx.rand.next() - 0.5) * 0.28;
    const driftPhase = fx.rand.next();
    const jitterT = (fx.rand.next() - 0.5) * 0.04;
    const offset = 0.02 + ((i + 0.5) / n) * offsetMax + jitterT;
    offsets.push(offset);
    const h = pegHeight * hf;
    const w = pegWidth * wf;
    const yBase = 0.04 + jitterY;
    const drift = 0.085 * (0.7 + 0.5 * wf);
    const qAt = (u: number) => clamp01(frac(u - offset) / hopFrac);
    const arc = (u: number) => Math.sin(Math.PI * qAt(u));
    const xAt = (u: number) => baseX + drift * Math.sin(TAU * (u + driftPhase));
    const rotAt = (u: number) => {
      const q = qAt(u);
      const wiggle = Math.sin(TAU * q) * Math.sin(Math.PI * q);
      return -(leanBase + lean * wiggle);
    };
    fx.shape(woodenPeg, {
      name: 'pegs',
      pos: (u) => [xAt(u) - Math.sin(rotAt(u)) * h * 0.5, yBase + h * 0.5 + lift * arc(u)],
      size: [w * 0.56, h * 0.5],
      rot: rotAt,
      color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.12,
      p: {
        seed: grain, taper: 0.1 + 0.08 * wf, band: 0.29 + 0.05 * grain,
        glint: (u) => Math.pow(Math.sin(Math.PI * qAt(u)), 8) * (calm ? 0.55 : 1) * (0.75 + 0.25 * wf),
      },
      close,
    });
  }

  // Shorter, thicker blades in front of the pegs, covering where they meet the ground.
  const frontHeight = grassHeight * 0.5;
  fx.shape(meadowGrass, {
    name: 'blades', pos: [0, 0.05 + frontHeight * 0.5], size: [spread * 0.97 / 0.82, frontHeight / 1.6],
    color: 'good', color2: 'secondary', color3: 'accent', glow: 0,
    p: { blades: Math.max(8, Math.round(blades) + 2), bend, seed: fx.rand.next(), depth: frontPhase, shade: 1, thick: 1.7 },
    close,
  });

  // Grass bits and dust kicked up as the pegs land, in one sweep across the patch.
  const landMin = Math.min(...offsets) + hopFrac;
  const landMax = Math.max(...offsets) + hopFrac;
  const atLand = landMin * DURATION;
  const emitLand = Math.max(0.05, (landMax - landMin) * DURATION);
  const boxW = spread * 1.44;
  fx.sprites({
    name: 'clippings', sprite: 'shard', at: atLand, emit: emitLand,
    count: Math.max(1, Math.round(clippings * n * fx.intensity)),
    from: { shape: 'box', w: boxW, h: 0.1, at: [0, 0.08] },
    dir: Math.PI / 2, spread: 1.6, speed: [1.2, 2.2], gravity: 8.5, drag: 0.8,
    life: [0.24, 0.4], size: [0.045, 0.085], aspect: [1.1, 1.9], rot: 'velocity',
    color: ['accent', 'good', 'secondary'], glow: 0.25, close: closeFast,
  });
  fx.sprites({
    name: 'clippings', sprite: 'puff', at: atLand, emit: emitLand,
    count: Math.max(1, Math.round(clippings * n * 0.45 * fx.intensity)),
    from: { shape: 'box', w: boxW, h: 0.08, at: [0, 0.12] },
    dir: Math.PI / 2, spread: 1.7, speed: [0.3, 0.75], gravity: 0.8, drag: 1.8,
    life: [0.28, 0.42], size: [0.07, 0.125], sizeOver: (u) => 0.85 + 0.5 * u, alphaOver: fade(0.18, 0.5),
    color: ['secondary', 'good', 'accent'], glow: 0.08, close: closeFast,
  });

  // A few pale motes drifting up out of the grass.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: Math.max(0.5, motes * 0.9 * fx.intensity * (calm ? 0.6 : 1)),
    life: [1, 1.5], from: { shape: 'box', w: spread * 1.8, h: grassHeight * 0.85, at: [0, grassHeight * 0.55] },
    dir: Math.PI / 2, spread: 2.6, speed: [0.05, 0.2], gravity: -0.22, drag: 0.12,
    size: [0.028, 0.05], alphaOver: fade(0.25, 0.35), color: ['core', 'accent', 'good'], glow: 0.45, close: closeFast,
  });

  // A breeze across the meadow, and a soft wooden tick each time a peg comes down.
  fx.sound('wind', { loop: true, volume: 0.22, pitch: 0.9 });
  for (let i = 0; i < n; i++) {
    const off = offsets[i] ?? 0;
    fx.sound('tick', { at: (off + hopFrac) * DURATION, pitch: 0.84 + 0.04 * i, volume: 0.13 });
  }
}

export default defineEffect({
  id: 'ambient.pegs-in-grass',
  title: 'Moving wooden pegs in grass',
  category: 'ambient',
  use: 'Place the patch on a meadow floor or as a scene marker where a row of carved wooden pegs bounce and shift among swaying grass.',
  find: {
    en: [
      'moving wooden pegs in grass', 'wooden pegs hopping in grass', 'pegs bouncing in a meadow',
      'swaying grass with pegs', 'wooden stakes shifting in grass', 'grassy peg patch idle',
    ],
    zh: ['草丛中移动的木桩', '草地上跳动的木桩', '摇摆草丛里的木桩', '草地木钉'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: 0.55,
  extent: 2.2,
  extentMax: 2.8,
  center: [0, 0.95],
  kind: 'wave',
  objects: ['grass', 'blades'],
  params: {
    pegs: { default: 5, min: 3, max: 7, about: 'How many wooden pegs stand in the grass.' },
    pegHeight: { default: 1.6, min: 1.35, max: 1.75, about: 'Height of a wooden peg in units.' },
    pegWidth: { default: 0.36, min: 0.25, max: 0.46, about: 'Width of a wooden peg in units.' },
    grassHeight: { default: 1.15, min: 0.75, max: 1.25, about: 'Height of the tall back grass the pegs stand in.' },
    spread: { default: 1.8, min: 1.3, max: 2.2, about: 'Half-width of the whole patch in units.' },
    sway: { default: 0.22, min: 0.06, max: 0.34, about: 'How far the grass blades bend in the breeze, as a share of their height.' },
    hop: { default: 0.34, min: 0.14, max: 0.5, about: 'How high each peg rises off the ground when it hops.' },
    tilt: { default: 0.26, min: 0.08, max: 0.42, about: 'How far a peg leans forward and back while hopping, in radians.' },
    hopTime: { default: 0.26, min: 0.16, max: 0.38, about: 'Share of the loop one peg spends hopping, setting how long each bounce lasts.' },
    blades: { default: 14, min: 9, max: 18, about: 'How many grass clumps span the patch.' },
    clippings: { default: 5, min: 1, max: 8, about: 'Grass bits and dust puffs thrown up per peg landing.' },
    motes: { default: 8, min: 1, max: 14, about: 'Pale motes drifting up through the grass.' },
  },
  variants: {
    woodland: {
      about: 'Warm brown pegs in a sunlit green meadow for a natural forest clearing.',
      colors: { gold: '#c28a52', good: '#67b84c', secondary: '#4a6e2e', accent: '#a4de70', core: '#fff0c9' },
      params: { pegs: 6, grassHeight: 1.2 },
    },
    tallWild: {
      about: 'Tall windblown grass with long pegs that bounce high and lean far.',
      params: { grassHeight: 1.24, hop: 0.48, tilt: 0.4, sway: 0.32, pegHeight: 1.68, pegs: 5 }, speed: 0.88,
    },
    mini: {
      about: 'A compact, quick patch with four short pegs hopping briskly for tight spots.',
      scale: 0.82, speed: 1.4,
      params: { pegs: 4, spread: 1.5, pegHeight: 1.42, grassHeight: 0.95, hop: 0.22, tilt: 0.22, clippings: 3, motes: 5 },
    },
    quiet: {
      about: 'Still wood and slow grass: the pegs barely lift and no clippings fly.',
      parts: { clippings: { off: true }, motes: { off: true } }, speed: 0.7,
      params: { hop: 0.14, tilt: 0.08, sway: 0.08, pegs: 4 },
    },
  },
  build(fx) { meadow(fx, false); },
  reduced(fx) { meadow(fx, true); },
});
