import { defineEffect, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Pen, Role, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { bookBlock } from '../../shapes/ambient-book.ts';

type Params = 'pages' | 'speed' | 'lift' | 'thickness' | 'bend' | 'width' | 'glint' | 'breeze' | 'settle';

const DURATION = 1.7;
/** Seconds after the start that the first leaf lets go. */
const START = 0.12;
/** Where a leaf is in its lift when it catches the lamp: 0 to 1 over its flight, on the way down. */
const CATCH = 0.55;
/** Seconds a leaf stays bright round the moment it catches the lamp. */
const FLASH = 0.05;
/** Marks one leaf is drawn with, so its curve is smooth. */
const SEGMENTS = 10;
/** Half the thickness of a leaf, in units, before the theme's chunkiness. */
const LEAF = 0.03;

/** A leaf's lift over its own flight p (0 to 1): up fast, down slower, then a small bounce as it lands. */
function leafAngle(p: number, settle: number): number {
  if (p <= 0) return 0;
  if (p <= 1) return Math.sin(Math.PI * Math.pow(p, 0.65));
  const a = p - 1;
  return 0.1 * settle * Math.exp(-14 * a) * Math.sin(34 * a);
}

/** Both versions share this builder; `calm` is the reduced-motion one: fewer, lower leaves and no air. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;

  const N = Math.max(4, Math.round(fx.p.pages * (calm ? 0.6 : 1)));
  const W = fx.p.width;
  const T = fx.p.thickness;
  const lift = ((calm ? 0.55 : 1) * fx.p.lift * Math.PI) / 180;
  const bend = fx.p.bend;
  const settle = calm ? 0 : fx.p.settle;
  const sweep = 0.5 / fx.p.speed;
  const flight = 0.4 / fx.p.speed;
  const L = W * 0.985;
  const half = W / 2;

  // Leaf i starts i / N of the way through the wave. The wave runs from the top of the stack down, so a leaf
  // always rises beside leaves that have already fallen flat on top of it.
  const startOf = (i: number): number => START + (sweep * i) / (N - 1);
  const hingeY = (i: number): number => T - (T * i) / N;

  // The book's own size: a square quad that holds the whole width.
  const Q = half * 1.12;
  const fadeOut = keys([0, 1], [0.86, 1], [0.97, 0]);
  const live = (t: number): number => fadeOut(t / DURATION);
  const flat = fx.look.solid > 0;
  // 3D book: a solid block centred in depth with the painted fore-edge face standing upright on its front. The block
  // outline is inset just inside the painted block, so 2D hosts that draw it as a silhouette keep it hidden under the
  // opaque face; in flat themes it is left out as the face carries the look. It shrinks away just before the face
  // starts to fade, so it never shows through the fading face in 2D.
  const D = T * 0.8;
  const inset = 0.02 * half;
  const solidOutline: Vec2[] = [
    [-half + inset, -T / 2 + inset], [half - inset, -T / 2 + inset],
    [half - inset, T / 2 - inset], [-half + inset, T / 2 - inset],
  ];
  // The cover board under the pages and the spine down the left edge sit a touch proud of the page block in depth,
  // with the same footprint band the painted face draws, so 2D silhouettes stay under the opaque face.
  const coverDepth = D + 0.06;
  const cardZ = coverDepth / 2 + 0.012;
  const boardOutline: Vec2[] = [
    [-half + 0.01, -0.05], [half - 0.01, -0.05], [half - 0.01, 0.05], [-half + 0.01, 0.05],
  ];
  const spineOutline: Vec2[] = [
    [-half + 0.01, -T / 2 + inset], [-half + 0.12, -T / 2 + inset],
    [-half + 0.12, T / 2 - inset], [-half + 0.01, T / 2 - inset],
  ];

  const book = {
    w: half / Q, h: T / 2 / Q, cover: 0.1 / (2 * Q), lines: Math.max(6, Math.round(N / 2)), ribbon: 1,
  };

  if (soft) {
    fx.shape(glow, {
      name: 'lamp', pos: [-0.75, 1.75, 0.22], size: 0.95, color: 'accent', color2: 'core', glow: 1,
      alpha: keys([0, 0.12], [0.3, 0.3], [0.8, 0.2], [0.97, 0]), p: { power: 1.6 },
    });
  }
  fx.light({ name: 'lamp', pos: [-half, T + 1.5], color: 'accent', intensity: keys([0, 0.4], [0.3, 1], [0.8, 0.6], [1, 0]), radius: 4 });

  fx.mesh({
    name: 'cover',
    geometry: { kind: 'extrude', outline: solidOutline, depth: D, bevel: 0.01 * half },
    pos: [0, 0, T / 2],
    size: (u: number) => (flat ? 1 : Math.min(1, Math.max(0, (0.86 - u) / 0.06))),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.7, emissive: 0.3, variation: 0,
    alpha: (u: number) => (flat || u >= 0.86 ? 0 : 1),
    fallback: 'none',
  });
  fx.mesh({
    name: 'cover',
    geometry: { kind: 'extrude', outline: boardOutline, depth: coverDepth, bevel: 0.008 },
    pos: [0, 0, 0.05],
    size: (u: number) => (flat ? 1 : Math.min(1, Math.max(0, (0.86 - u) / 0.06))),
    color: 'accent', color2: 'secondary', color3: 'primary',
    rim: 0.6, emissive: 0.25, variation: 0,
    alpha: (u: number) => (flat || u >= 0.86 ? 0 : 1),
    fallback: 'none',
  });
  fx.mesh({
    name: 'cover',
    geometry: { kind: 'extrude', outline: spineOutline, depth: coverDepth, bevel: 0.008 },
    pos: [0, 0, T / 2],
    size: (u: number) => (flat ? 1 : Math.min(1, Math.max(0, (0.86 - u) / 0.06))),
    color: 'accent', color2: 'secondary', color3: 'primary',
    rim: 0.6, emissive: 0.25, variation: 0,
    alpha: (u: number) => (flat || u >= 0.86 ? 0 : 1),
    fallback: 'none',
  });

  // The original painted fore-edge face: the ruled page block, cover band, spine and hanging bookmark ribbon.
  // It stands upright on the front of the solid in 3D and draws exactly as before in flat hosts.
  fx.shape(bookBlock, {
    name: 'cover', pos: [0, T / 2, cardZ], facing: [0, 0, 1] as const,
    size: Q, color: 'secondary', color2: 'primary', color3: 'accent', alpha: fadeOut, p: book,
  });

  // How far along a leaf's flight a time is, and where it is on screen.
  const leafAt = (i: number, t: number): { p: number; theta: number } => {
    const p = (t - startOf(i)) / flight;
    return { p, theta: lift * leafAngle(p, settle) };
  };
  const hot = (i: number, t: number): number => {
    const caught = startOf(i) + CATCH * flight;
    return Math.max(0, 1 - Math.abs(t - caught) / FLASH);
  };

  // The leaves: each a bent line of marks hinged at the spine, in turn the paper's tones. Anything under the
  // top of the stack is hidden by the pages that lie on it.
  const TONES: readonly Role[] = ['primary', 'secondary', 'accent', 'accent'];
  fx.sim<object>({
    name: 'leaves',
    init: () => ({}),
    step: () => {},
    draw: (_state, pen: Pen, t) => {
      const k = live(t);
      const w = LEAF * k;
      for (let i = 0; i < N && k > 0; i++) {
        const { p, theta } = leafAt(i, t);
        if (p > 0 && p <= 1.4 && Math.abs(theta) >= 0.015) {
          const flash = hot(i, t);
          const dl = L / SEGMENTS;
          let x = -half;
          let y = hingeY(i);
          for (let s = 0; s < SEGMENTS; s++) {
            const f = (s + 0.5) / SEGMENTS;
            const phi = theta * (1 - 0.6 * bend + 0.9 * bend * f);
            const cx = x + 0.5 * dl * Math.cos(phi);
            const cy = y + 0.5 * dl * Math.sin(phi);
            x += dl * Math.cos(phi);
            y += dl * Math.sin(phi);
            if (cy >= T - 0.015) {
              pen.mark({
                x: cx, y: cy, size: w, sprite: 'square', color: flash > 0.3 ? 'core' : TONES[i % 4] ?? 'primary', rot: phi,
                aspect: (0.5 * dl * (soft ? 2.3 : 1.5)) / (w * chunk), glow: flash > 0.3 ? 0.9 : 0.15,
              });
            }
          }
        }
      }
    },
  });

  // The lamp catching a leaf: one bright star on it, for a moment.
  if (fx.p.glint > 0) {
    const g = fx.p.glint;
    fx.sim<object>({
      name: 'glints',
      init: () => ({}),
      step: () => {},
      draw: (_state, pen: Pen, t) => {
        const k = live(t);
        for (let i = 0; i < N && k > 0; i++) {
          const flash = hot(i, t);
          const { theta } = leafAt(i, t);
          const f = 0.62;
          const phi = theta * (1 - 0.6 * bend + 0.9 * bend * f);
          const x = -half + L * f * Math.cos(phi * 0.85);
          const y = hingeY(i) + L * f * Math.sin(phi * 0.85);
          if (flash > 0 && Math.abs(theta) >= 0.05 && y >= T) {
            pen.mark({ x, y, size: 0.16 * g * flash * k, sprite: 'flare', color: 'core', glow: 1, rot: 0.3 * i });
          }
        }
      },
    });
  }

  // Air pushed out of the stack by the wave, streaming off the fore-edge.
  const gust = Math.round(fx.p.breeze * n * (calm ? 0 : 1));
  if (gust > 0) {
    fx.sprites({
      name: 'breeze', sprite: 'spark', at: START, count: gust, emit: sweep, life: [0.28, 0.55],
      from: { shape: 'line', from: [half + 0.05, T], to: [half + 0.05, T + 0.9] }, dir: 0.12, spread: 0.5,
      speed: [1.4 * fx.p.speed, 2.8 * fx.p.speed], drag: 2.6, size: [0.03, 0.05], aspect: [4, 8],
      depthOffset: (p) => D * (0.45 - 0.9 * p.r[3]),
      sizeOver: fall(0.3), alphaOver: soft ? fade(0.1, 0.5) : undefined, color: ['core', 'primary'], alpha: 0.9, glow: 0.5,
    });
  }

  fx.sound('sweep', { at: START, volume: 0.5, pitch: 1.4 });
}

export default defineEffect({
  id: 'ambient.books',
  title: 'Thumb breeze',
  category: 'ambient',
  use: 'A thick book is riffled with the thumb: its leaves ripple past in one fast wave, each catching the lamp for a flash. Play it on a book, a library shelf, a spell tome or a menu that flips its pages.',
  find: {
    en: ['riffle pages', 'flip pages', 'page flip', 'book pages', 'thumb through book', 'paperback', 'library', 'page turn', 'spellbook', 'story book'],
    zh: ['翻书', '书页', '翻页', '拇指翻书', '平装书', '图书馆', '魔法书'],
  },
  events: ['ui.select', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  center: [0, 1],
  // At lift 85 degrees, a width of 2.8 and a thickness of 1.1 the leaves stand over 3 units above the stack.
  extentMax: 2.7,
  params: {
    pages: { default: 24, min: 10, max: 44, about: 'How many leaves the wave carries; a thicker stack makes a longer, denser ripple. Rounded to a whole number.' },
    speed: { default: 1, min: 0.75, max: 1.8, about: 'How fast the wave runs down the stack; each leaf also flips faster.' },
    lift: { default: 50, min: 25, max: 85, about: 'How high each leaf stands at the top of its flip, in degrees from flat.' },
    thickness: { default: 0.7, min: 0.4, max: 1.1, about: 'Thickness of the stack of pages, in units.' },
    bend: { default: 1, min: 0, max: 1.6, about: 'How much each leaf curls, its tip leaning further than its root; 0 for stiff flat boards.' },
    width: { default: 2, min: 1.4, max: 2.8, about: 'Width of the book in units.' },
    glint: { default: 1, min: 0, max: 2, about: 'Size of the star the lamp leaves on each leaf as it catches the light; 0 for none.' },
    breeze: { default: 10, min: 0, max: 24, about: 'Streaks of air pushed out of the stack by the wave; 0 for none.' },
    settle: { default: 1, min: 0, max: 2, about: 'How much each leaf bounces as it lands; 0 lands dead flat.' },
  },
  variants: {
    grimoire: {
      about: 'A spell tome: dark violet leaves lifting high, a bright star on each, and a lot of loose magic air.',
      colors: ['#7a4dff', '#3b1a8f', '#ffb347', '#fff0c8'], params: { lift: 70, glint: 1.8, breeze: 20, bend: 1.4 },
    },
    paperback: {
      about: 'A cheap thin paperback riffled lazily: few leaves, a low lift and no bounce.',
      params: { pages: 12, lift: 32, thickness: 0.45, settle: 0, breeze: 4 }, speed: 0.9,
    },
    gust: {
      about: 'A violent riffle: a huge stack whipped through at speed with a hard blast of air.',
      params: { pages: 40, speed: 1.7, lift: 75, breeze: 24, settle: 1.6 },
    },
    hushed: {
      about: 'A quiet library page flick: no lamp stars and no air, only the leaves ruffling.',
      parts: { glints: { off: true }, breeze: { off: true } }, params: { lift: 38, bend: 0.5 }, volume: 0.6,
    },
  },
  source: 'books/thumb-breeze',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
