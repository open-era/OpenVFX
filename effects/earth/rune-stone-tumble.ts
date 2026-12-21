import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { runeSigilField, runeStairFlight, runeStone } from '../../shapes/rune-stone-stairs.ts';

type Controls = 'count' | 'run' | 'rise' | 'size' | 'girth' | 'hop' | 'stagger' | 'rune';

const duration = 2.8;
const STEPS = 4;
const BEAT = 0.46;
const DEPTH = 1.12;
const START_AT = 0.13;
const SIGIL_LIFE = 0.46;

function run(fx: Fx<Controls>, calm: boolean) {
  const { count, run: runStep, rise, size, girth, hop, stagger, rune } = fx.p as Record<Controls, number>;
  const n = Math.min(STEPS, Math.max(1, Math.round(count * Math.sqrt(fx.intensity))));
  const startX = -1.5 * runStep;
  const fallRate = Math.sqrt(Math.max(0, fx.look.gravity));
  const finish = keys([0, 1], [0.82, 1], [0.90, 0.80], [0.97, 0]);
  const seed = fx.rand.next();
  const calmSpan = 0.60 * duration;
  const startOf = (i: number): number => calm ? 0.16 + 0.08 * i : START_AT + (n > 1 ? stagger * i / (n - 1) : 0);
  const stepGap = calm ? 0.08 : (n > 1 ? stagger / (n - 1) : 0);
  const rate = calm ? 3 / calmSpan : fallRate / BEAT;
  const laneOf = (i: number): number => n > 1 ? (n - 1 - 2 * i) / (n - 1) : 0;
  const zAt = (i: number): number => laneOf(i) * 0.36 + 0.03 * Math.sin(i * 3.7 + seed * 6.283);
  const biasAt = (i: number): number => 0.05 * Math.cos(i * 2.1 + seed * 4.7);
  const glyphAt = (i: number): number => (i + Math.floor(seed * 4)) % 4;
  const rndAt = (i: number): number => {
    const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };

  // ---- 1. Stair flight: four stone slabs stepping down to the right (object part).
  const stepSpan = Math.max(2 * runStep + 0.29 * DEPTH, 2 * rise + 0.28 * DEPTH) / 0.88 + 0.02;
  fx.shape(runeStairFlight, {
    name: 'steps',
    pos: [0, rise],
    size: (u) => stepSpan * finish(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { span: stepSpan, run: runStep, rise, depth: DEPTH },
  });

  // ---- 2. Ground rune sigils: one field shape draws the active sigil of each landing.
  const sigilSpan = Math.max(1.5 * runStep + 0.28 + 2.74 * size, rise + 2.74 * size) * 1.03;
  fx.shape(runeSigilField, {
    name: 'sigils', space: 'ground', dur: duration,
    pos: [0, rise],
    size: (u) => sigilSpan * finish(u),
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.45,
    p: {
      span: sigilSpan, posx: 0, posy: rise, run: runStep, rise, size, count: n,
      start: calm ? 0.16 : START_AT, step: stepGap, rate: rate > 0 ? rate : 0, seed,
    },
  });

  // ---- 3. Rune stones tumbling step by step, each landing throwing chips, motes and sound.
  const stoneDepth = size * 0.78;
  const stoneSpan = (Math.hypot(size, girth) + 0.81 * stoneDepth) / 0.86 + 0.005;
  for (let i = 0; i < n; i++) {
    const z = zAt(i);
    const bias = biasAt(i);
    const bounce = hop * (1 + 0.07 * Math.sin(i * 1.7 + seed * 5.1));
    const glyph = glyphAt(i);
    const runeSeed = rndAt(i);
    const start = startOf(i);
    const phaseAt = (u: number): number => clamp01((u * duration - start) * rate) * 3;
    const landAt = (j: number): number => start + j / Math.max(1e-4, rate);
    const turnAt = (u: number): number => {
      const ph = phaseAt(u);
      const j = Math.min(3, Math.floor(ph));
      const f = ph - j;
      if (calm) return 0.09 * Math.sin(ph * 1.7 + i * 1.3);
      return Math.PI * (j + f + 0.04 * Math.sin(f * Math.PI * 2));
    };
    const posAt = (u: number): [number, number] => {
      const ph = phaseAt(u);
      const j = Math.min(3, Math.floor(ph));
      const f = ph - j;
      const turn = turnAt(u);
      const support = calm ? girth : Math.abs(Math.sin(turn)) * size + Math.abs(Math.cos(turn)) * girth;
      const arc = 4 * f * (1 - f);
      const x = startX + ph * runStep + bias + 0.58 * z;
      const y = (3 - ph) * rise + support + arc * bounce * (calm ? 0.08 : 1);
      return [x, y];
    };
    const glowAt = (u: number): number => {
      if (calm) return 0.86;
      const ph = phaseAt(u);
      const f = ph - Math.min(3, Math.floor(ph));
      return 0.60 + 0.40 * (1 - f) * (1 - f);
    };

    fx.shape(runeStone, {
      name: 'stones',
      dur: duration,
      pos: posAt,
      size: (u) => stoneSpan * finish(u),
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.4,
      p: {
        hx: size / stoneSpan,
        hy: girth / stoneSpan,
        hz: stoneDepth / stoneSpan,
        turn: turnAt,
        glyph,
        rune,
        glow: glowAt,
        rnd: runeSeed,
      },
    });

    const marks = rate > 0.01
      ? [1, 2, 3].filter((j) => landAt(j) <= duration - SIGIL_LIFE - 0.06)
      : [];
    for (const j of marks) {
      const at = landAt(j);
      const x = startX + j * runStep + bias + 0.58 * z;
      const y = (3 - j) * rise;
      const last = j === 3;

      // Stone chips kicked out from the tread in three dimensions.
      fx.field({
        name: 'chips', at, count: Math.max(2, Math.round((last ? 9 : 6) * fx.intensity * Math.sqrt(n))),
        sprite: 'shard',
        from3d: { shape: 'box', at: [x, y + 0.03, z], w: size * 1.7, h: 0.05, d: stoneDepth * 1.5 },
        life: [0.16, 0.30], dir: Math.PI / 2, spread: 2.7, tilt: 0.55,
        speed: calm ? [0.35, 0.85] : [1.1, 2.3], gravity: 12, drag: 0.5,
        size: [0.032, 0.062], sizeOver: (u) => 1 - u * u, spin: [-6, 6],
        color: ['core', 'accent', 'secondary'], glow: 0.35,
      });

      // Rune motes lifting off the glowing carve as the block turns over.
      fx.field({
        name: 'motes', at, count: Math.max(2, Math.round((last ? 7 : 4) * fx.intensity)),
        sprite: 'mote',
        from3d: { shape: 'sphere', at: [x, y + size * 0.45, z], r: size * 0.72 },
        life: [0.26, 0.42], speed: calm ? [0.08, 0.32] : [0.25, 0.95], gravity: -0.55, drag: 1.1,
        size: [0.030, 0.062], sizeOver: (u) => 1 - u * u, alphaOver: (u) => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.85,
      });

      fx.sound('hit', { at, pitch: 1.48 - 0.10 * j + bias * 0.6, volume: (last ? 0.24 : 0.15) / Math.sqrt(n) });
      fx.sound('chime', { at: at + 0.01, pitch: 1.05 + 0.08 * glyph + 0.06 * j, volume: 0.07 });
    }
  }
}

export default defineEffect({
  id: 'earth.rune-stone-tumble',
  title: 'Tumbling rune stones down stairs',
  category: 'earth',
  use: 'Place at the top of a stone stair flight to send glowing rune-carved blocks tumbling from step to step.',
  find: {
    en: ['tumbling stone runes stairs', 'rune blocks falling down steps', 'carved stones bouncing downstairs', 'glowing rune stones on staircase'],
    zh: ['符文石滚落台阶', '刻符石阶滚石', '发光符文石头下楼梯'],
  },
  events: ['hit.light', 'break.stone'],
  timing: 'once',
  duration,
  center: [0, 1.1],
  extent: 2.75,
  extentMax: 3.5,
  kind: 'debris',
  objects: ['steps'],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of rune stones tumbling down the flight.' },
    run: { default: 1.12, min: 1.0, max: 1.34, about: 'Width of each step tread.' },
    rise: { default: 0.66, min: 0.5, max: 0.84, about: 'Drop between consecutive steps.' },
    size: { default: 0.34, min: 0.24, max: 0.42, about: 'Half length of each stone block.' },
    girth: { default: 0.19, min: 0.13, max: 0.27, about: 'Half height of each stone block.' },
    hop: { default: 0.36, min: 0.2, max: 0.62, about: 'Extra clearance of each tumble over the step corner.' },
    stagger: { default: 0.5, min: 0.24, max: 0.67, about: 'Seconds between the first and last stone leaving.' },
    rune: { default: 1, min: 0.65, max: 1.35, about: 'Size of the carved rune on each stone face.' },
  },
  variants: {
    warders: {
      about: 'One massive stone with a huge blazing rune takes slow heavy tumbles down the flight.',
      colors: ['#8a7a68', '#3c3340', '#ffcf5a', '#fff6d8'],
      params: { count: 1, size: 0.42, girth: 0.27, hop: 0.58, rune: 1.35, stagger: 0.34 },
      speed: 0.9,
    },
    shale: {
      about: 'Four thin little rune stones skitter quickly down steep narrow steps.',
      colors: ['#6f86a6', '#232a3e', '#7fd8ff'],
      params: { count: 4, size: 0.25, girth: 0.14, hop: 0.22, run: 1.0, rise: 0.82, stagger: 0.28, rune: 0.7 },
      speed: 1.22,
    },
    seal: {
      about: 'Two broad stones glide slowly down shallow steps and flare big bright sigils on landing.',
      colors: ['#5fa08a', '#1e3a3c', '#a75cff', '#f2e9ff'],
      params: { count: 2, run: 1.32, rise: 0.52, hop: 0.28, stagger: 0.64, size: 0.36, rune: 1.2 },
      speed: 0.78,
      parts: { sigils: { brightness: 1.25 }, stones: { rotation: 0.12 } },
    },
    quickCascade: {
      about: 'A fast warm cascade of three medium rune stones clattering down in a tight train.',
      colors: ['#c98a45', '#4a2c33', '#ff6a3d', '#fff0c9'],
      params: { count: 3, run: 1.04, rise: 0.72, size: 0.3, girth: 0.16, hop: 0.5, stagger: 0.24, rune: 0.9 },
      speed: 1.18,
    },
  },
  build(fx) { run(fx, false); },
  reduced(fx) { run(fx, true); },
});
