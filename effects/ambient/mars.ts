import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'height' | 'spin' | 'lean' | 'width' | 'twist' | 'dust' | 'grit' | 'haze';

/** Length of the play in seconds. */
const LENGTH = 2.4;
/** How long the column takes to stand up, as a share of the play, and when it starts to thin away. */
const RISE = 0.28;
const FADE = 0.72;

/**
 * The column's centre line at place s (0 at the ground, 1 at the top) and play time u: it stands up from the ground,
 * leans over more as its top rises, and sways a little.
 */
function centre(fx: Fx<Params>, s: number, u: number): [number, number] {
  const h = fx.p.height * ease.outCubic(clamp01(u / RISE));
  const top = clamp01(s);
  const lean = fx.p.lean * (0.4 + 0.6 * ease.smooth(clamp01((u - 0.1) / 0.6)));
  return [lean * top ** 1.7 * h * 0.5 + 0.12 * Math.sin(u * 5 + top * 2.2) * top, -fx.p.height * 0.45 + top * h];
}

/** The column's half-width at place s: narrow at the foot, widening up, thin again at the very top. */
function girth(fx: Fx<Params>, s: number): number {
  return fx.p.width * (0.35 + 0.65 * Math.sin(Math.PI * clamp01(s * 0.85 + 0.08)) ** 0.7 + 0.5 * s * s);
}

function column(fx: Fx<Params>, calm: boolean): void {
  const { height, width, spin, twist, dust, grit, haze } = fx.p;
  const base = -height * 0.45;
  const turn = (u: number): number => spin * TAU * u * LENGTH * (calm ? 0.3 : 1);
  const gone = keys([0, 1], [FADE, 1], [0.92, 0], [1, 0]);
  const grown = (u: number): number => ease.smooth(clamp01(u / 0.12)) * gone(u);
  // The body of the column: a wide soft band up the centre line, thick at the foot of its widest turn.
  fx.ribbon({
    name: 'column', path: (s, u) => centre(fx, s, u), head: 1, tail: 0,
    width: (u) => 2 * width * 1.1 * grown(u), taper: (s) => 0.3 + 0.7 * Math.sin(Math.PI * clamp01(0.15 + s * 0.85)) ** 0.7 * (1 - ease.in(clamp01((s - 0.7) / 0.3))),
    color: ['secondary', 'primary', 'accent'], alpha: keys([0, 0.7], [FADE, 0.7], [0.92, 0], [1, 0]), glow: 0.2, segments: 30,
  });
  // The turning: two strands that wind round the column, so the base can be seen to spin faster than the top.
  for (const [i, off] of [[0, 0], [1, Math.PI]] as const) {
    fx.ribbon({
      name: 'spiral', path: (s, u) => {
        const c = centre(fx, s, u);
        const phase = turn(u) * (1 - 0.45 * s) + off + s * twist * TAU * 0.5;
        const r = girth(fx, s) * 0.9;
        return [c[0] + Math.sin(phase) * r, c[1] + Math.cos(phase) * r * 0.12];
      },
      head: (u) => ease.outCubic(clamp01(u / RISE)), tail: (u) => (u > FADE ? ease.in((u - FADE) / (1 - FADE)) : 0),
      width: (u) => 0.16 * width * 2 * grown(u) * (i === 0 ? 1 : 0.8), taper: (s) => 0.4 + 0.6 * Math.sin(Math.PI * clamp01(s)),
      color: i === 0 ? ['primary', 'core', 'accent'] : ['accent', 'primary', 'core'], alpha: keys([0, 1], [FADE, 1], [0.92, 0], [1, 0]), glow: 0.5, segments: 30,
    });
  }
  // The patch of ground the base scours.
  fx.shape(disc, {
    name: 'base', space: 'ground', pos: [0, base], size: [(u) => width * 2.2 * ease.smooth(clamp01(u / 0.2)) * gone(u) + 0.05, (u) => (width * 2.2 * ease.smooth(clamp01(u / 0.2)) * gone(u) + 0.05) * 0.4],
    color: 'secondary', color2: 'accent', alpha: 0.5, glow: 0, p: { radius: 0.85, hole: -1, bloom: 0.4 },
  });
  if (dust > 0) {
    // Dust lifted from the plain, circling the foot and thrown out as it spins.
    fx.sprites({
      name: 'dust', sprite: 'puff', rate: dust * (calm ? 0.5 : 1), life: [0.5, 0.7], dur: LENGTH * 0.6,
      from: { shape: 'box', w: width * 3, h: 0.1, at: [0, base] }, dir: Math.PI / 2, spread: 1.0, speed: [0.5, 1.6], drag: 1.2,
      gravity: -0.6, orbit: [spin * 1.2, spin * 2], size: [0.14, 0.26], sizeOver: ramp(0.7, 1.6), color: ['secondary', 'primary', 'accent'],
      alpha: 0.5, alphaOver: keys([0, 0], [0.2, 1], [1, 0]), glow: 0.1, close: {},
    });
  }
  if (grit > 0 && !calm) {
    // Grit and pebbles flung out of the spin.
    fx.sprites({
      name: 'grit', sprite: 'shard', rate: grit, life: [0.3, 0.5], dur: LENGTH * 0.6, at: 0.2,
      from: { shape: 'box', w: width * 1.4, h: height * 0.5, at: [0, base + height * 0.25] }, spread: 1, speed: [1.5, 3.5], drag: 1, gravity: 3,
      size: [0.03, 0.06], aspect: [1, 2], color: ['accent', 'core', 'primary'], alpha: 1, alphaOver: keys([0, 0], [0.1, 1], [0.7, 1], [1, 0]), glow: 0.2,
      each: (p: Particle): void => { p.alpha *= 0.9; },
    });
  }
  if (haze > 0) {
    // The faint haze the top thins into above the ridge.
    fx.sprites({
      name: 'haze', sprite: 'puff', count: haze * (calm ? 0.6 : 1), at: LENGTH * 0.45, emit: LENGTH * 0.2, life: [0.7, 0.95],
      from: { shape: 'box', w: width * 2, h: 0.5, at: [fx.p.lean * height * 0.5 * 0.9, base + height * 0.95] }, dir: 0.3 + (fx.p.lean > 0 ? 0 : 1.2), spread: 0.8, speed: [0.3, 0.9], drag: 1,
      gravity: -0.3, size: [0.15, 0.28], sizeOver: ramp(0.6, 1.8), color: ['accent', 'secondary'], alpha: 0.28, alphaOver: keys([0, 0], [0.3, 1], [1, 0]), glow: 0,
    });
  }
  fx.sound('whoosh', { at: 0.1, volume: 0.35 });
}

export default defineEffect({
  id: 'ambient.mars',
  title: 'Red dust devil',
  category: 'ambient',
  kind: 'vortex',
  objects: [],
  use: 'A dust devil on a dry plain, a desert or another world: place it on the ground where the column stands; it rises, spins, leans over and thins into haze.',
  find: {
    en: ['dust devil', 'dust column', 'whirlwind', 'mars', 'red dust', 'desert wind', 'twister', 'sand spout', 'dust pillar'],
    zh: ['尘卷风', '沙尘', '火星', '旋风', '尘柱', '沙漠'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: LENGTH,
  extent: 2.4,
  extentMax: 4.4,
  elemental: true,
  params: {
    height: { default: 3.4, min: 1.8, max: 5.5, about: 'Height of the column in units, from the ground to where it thins into haze.' },
    spin: { default: 1.6, min: 0.5, max: 3.5, about: 'Turns a second at the base: the top turns slower.' },
    lean: { default: 0.7, min: -1, max: 1.1, about: 'How far the top leans over, as a share of its height: 0 stands straight, negative leans to the left.' },
    width: { default: 0.45, min: 0.2, max: 0.9, about: 'Half-width of the column at its widest, in units.' },
    twist: { default: 1, min: 0, max: 2.5, about: 'How tightly the strands wind round the column: 0 leaves them straight.' },
    dust: { default: 16, min: 0, max: 40, about: 'Dust lifted off the ground at the foot, per second: 0 for none.' },
    grit: { default: 14, min: 0, max: 36, about: 'Grit and pebbles flung out of the spin, per second: 0 for none.' },
    haze: { default: 8, min: 0, max: 20, about: 'Puffs of haze the top thins into: 0 for none.' },
  },
  variants: {
    mars: { about: 'A rusty red column on a Martian plain, tall and leaning.', colors: ['#d4552a', '#7a2a14', '#f0a070'], params: { lean: 0.9, height: 4.2 } },
    sandstorm: { about: 'A fat, fast, gritty whirl for a desert storm, thick with dust.', params: { width: 0.8, spin: 3, dust: 34, grit: 30 }, colors: ['#e0b060', '#8a5a20', '#fff0c0'] },
    wisp: { about: 'A thin, quiet wisp of dust standing straight with no grit.', speed: 0.8, params: { width: 0.22, lean: 0, dust: 6, grit: 0, haze: 4 } },
    toxic: { about: 'A sickly green whirl rising off a poisoned plain.', colors: ['#7cff6b', '#2f7a2a', '#d8ff9a'], glow: 1.3, params: { twist: 2, haze: 16 } },
    giant: { about: 'A towering column that leans hard and spins slowly.', params: { height: 5.5, width: 0.7, spin: 0.7, lean: 1 }, speed: 0.8 },
    sawdust: { about: 'A spinning column of pale wood dust flinging sawdust shavings.', colors: ['#d8a466', '#8a5828', '#f2d8a8'], glow: 0.2, density: 1.4, params: { height: 3.1, width: 0.52, spin: 2.4, lean: 0.35, twist: 1.7, dust: 38, grit: 34, haze: 12 }, parts: { spiral: { size: 0.75, brightness: 0.78, colors: ['#c89354', '#e8c48c', '#9c652c'] }, dust: { size: 1.35 }, grit: { size: 1.75, colors: ['#e8c080', '#f7dfb0', '#a66b32'] } } },
    seedWhirl: { about: 'A spinning sandy dust pillar scattering golden-green seeds outward.', colors: ['#c4a474', '#6e5638', '#e6d3b3'], glow: 0.25, density: 1.6, params: { height: 4.0, width: 0.36, spin: 2.5, lean: 0.55, twist: 1.4, dust: 22, grit: 36, haze: 6 }, parts: { spiral: { size: 0.8, brightness: 0.75 }, grit: { size: 2.5, brightness: 1.2, colors: ['#b8d948', '#f5ec88', '#689c28'] } } },
    pollenFizz: { about: 'A compact swirling cloud of bright yellow dust fizzing with glowing specks.', colors: ['#ffea2b', '#c49610', '#fff9a8'], glow: 1.4, density: 1.6, speed: 1.25, params: { height: 2.2, width: 0.68, spin: 3.3, lean: 0.4, twist: 2.2, dust: 40, grit: 36, haze: 20 }, parts: { base: { off: true }, column: { size: 0.85, brightness: 0.75 }, spiral: { size: 0.55, brightness: 0.85 }, dust: { size: 1.45, brightness: 1.15, colors: ['#ffe838', '#f5c211', '#fff7a0'] }, grit: { size: 1.9, brightness: 1.3, colors: ['#ffff66', '#ffffff', '#ffdd22'] } } },
    snowVortex: { about: 'A spinning column of swirling snow and ice crystals tapering into frosty mist.', colors: ['#d8f0ff', '#5fa0d8', '#ffffff'], glow: 0.35, density: 1.65, speed: 1.05, params: { height: 3.3, width: 0.56, spin: 2.8, lean: 0.3, twist: 2.2, dust: 40, grit: 36, haze: 20 }, parts: { column: { size: 1.05, brightness: 0.95 }, spiral: { size: 0.9, brightness: 0.9, colors: ['#eaf6ff', '#8cc6f0', '#ffffff'] }, dust: { size: 1.45, brightness: 1.15, colors: ['#eef8ff', '#8ac2ea', '#ffffff'] }, grit: { size: 2.1, brightness: 1.25, colors: ['#ffffff', '#e6f6ff', '#a0d6ff'] }, haze: { size: 1.35, brightness: 1.15, colors: ['#eef8ff', '#8bc2ea', '#ffffff'] } } },
    stompSpiral: {
      about: 'A stomp kicks up a low spiral of dust and scatters grit around the foot.',
      colors: ['#c3966b', '#886247', '#efd3aa'], scale: 0.72, speed: 3.2, glow: 0.12, density: 2,
      params: { height: 1.8, width: 0.87, lean: 0.12, spin: 0.63, twist: 2.5, dust: 40, grit: 24, haze: 16 },
      parts: { column: { size: 0.88, brightness: 0.8 }, spiral: { size: 0.78, brightness: 0.75 }, dust: { size: 3.2, brightness: 1.25 }, grit: { size: 1.5 }, haze: { size: 2.2 } },
    },
  },
  source: 'mars/spinning-red-pillar',
  build(fx) {
    column(fx, false);
  },
  reduced(fx) {
    column(fx, true);
  },
});
