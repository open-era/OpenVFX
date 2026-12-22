import { defineEffect, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Params = 'railAngle' | 'length' | 'sparks' | 'spread' | 'throw' | 'drop' | 'lift' | 'sparkSize' | 'scrape' | 'embers';

/** Seconds the board takes to slide along the rail; the sparks are thrown while it does. */
const SLIDE = 0.42;
/** The whole play: the slide, then the last sparks falling. */
const TOTAL = 1.2;
/** The slide is cut into this many pieces; each throws its share of the sparks from where the truck is then. */
const PIECES = 6;
/** The rail runs this far past each end of the slide. */
const OVERRUN = 0.35;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const th = fx.p.railAngle;
  const dir: Vec2 = [Math.cos(th), Math.sin(th)];
  const half = fx.p.length / 2;
  /** A point along the rail, `t` units from its middle. */
  const at = (t: number): Vec2 => [dir[0] * t, dir[1] * t];
  /** Where the truck is, as a share of the slide. */
  const truck = (s: number): Vec2 => at(lerp(-half, half, s));
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const prog = (u: number): number => Math.min(1, (u * TOTAL) / SLIDE);
  const slideEnd = SLIDE / TOTAL;

  // ---- The rail: a steel bar the board rides on, from just before the slide to just after, thinning away at the end.
  const railHalf = half + OVERRUN;
  fx.ribbon({
    name: 'rail', dur: TOTAL, path: (s) => at(lerp(-railHalf, railHalf, s)), segments: 6,
    width: keys([0, 0.1 * chunk], [0.6, 0.1 * chunk], [0.78, 0]), color: ['accent', 'core', 'accent'], alpha: keys([0, 1], [0.6, 1], [0.78, 0]), glow: 0.5,
  });

  // ---- The scrape: where the truck has been the steel is hot, and it cools behind it from white to orange.
  const hotLength = fx.p.scrape;
  fx.ribbon({
    name: 'scrape', dur: TOTAL, path: (s) => at(lerp(-half, half, s)), segments: 24,
    head: (u) => prog(u), tail: (u) => Math.min(1, Math.max(0, prog(u) - hotLength) + Math.max(0, u - slideEnd) * 5),
    width: keys([0, 0.17 * chunk], [slideEnd, 0.17 * chunk], [slideEnd + 0.3, 0]),
    taper: (s) => 0.25 + 0.75 * s, color: ['secondary', 'primary', 'core'], alpha: keys([0, 1], [slideEnd + 0.1, 1], [slideEnd + 0.3, 0]), glow: 1,
  });

  // ---- The glint: a hard star of light on the truck's edge as it grinds, and a soft pool round it.
  const glintSize = keys([0, 0.5], [slideEnd, 0.6], [slideEnd + 0.12, 0]);
  fx.shape(burst, {
    name: 'glint', dur: TOTAL, pos: (u) => truck(prog(u)), size: (u) => glintSize(u) * Math.max(0.6, k) * (0.9 + 0.1 * Math.sin(u * 140)),
    rot: (u) => u * 14, color: 'gold', color2: 'core', glow: 0.9,
    p: { spikes: 6, sharp: 2, inner: 0.22, jitter: 0.4 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'glint', dur: TOTAL, pos: (u) => truck(prog(u)), size: (u) => glintSize(u) * 1.2, color: 'secondary', color2: 'primary', glow: 1,
      alpha: keys([0, 0.55], [slideEnd, 0.55], [slideEnd + 0.12, 0]), p: { power: 1.6 },
    });
  }

  // ---- The fan: sparks thrown backward from the truck. Each piece of the slide throws its share from the stretch of
  // rail the truck covers then, so the fan trails the board. They leave white-hot, cool through orange, and the real
  // gravity (the game's, scaled) drops them to the ground.
  const back = Math.PI + th - fx.p.lift;
  const share = (total: number, i: number): number => Math.round((total * (i + 1)) / PIECES) - Math.round((total * i) / PIECES);
  const sparks = fx.p.sparks;
  const embers = fx.p.embers;
  const size = fx.p.sparkSize;
  for (let i = 0; i < PIECES; i += 1) {
    const s0 = i / PIECES;
    const s1 = (i + 1) / PIECES;
    const start = SLIDE * s0;
    const from = { shape: 'line' as const, from: truck(s0), to: truck(s1) };
    // Two batches: most cool from white through the main colour to the second; the rest end in the contrast colour.
    const batches: [number, Role[]][] = [[0.65, soft ? ['core', 'gold', 'secondary'] : ['primary', 'secondary', 'secondary']], [0.35, ['core', 'accent', 'accent']]];
    for (const [batch, ramp] of batches) {
      const n = share(sparks * batch, i);
      if (n > 0) fx.sprites({
        name: 'sparks', sprite: 'spark', count: n * fx.intensity, at: start, emit: SLIDE / PIECES, life: [0.4, 0.75], from,
        dir: back, spread: fx.p.spread, speed: [fx.p.throw * 0.45, fx.p.throw], drag: 2.2, gravity: fx.p.drop,
        size: pixel ? [0.06 * size, 0.09 * size] : soft ? [0.06 * size, 0.1 * size] : [0.07 * size, 0.11 * size],
        aspect: soft ? [3, 6.5] : [1.6, 3], sizeOver: fall(0.25), color: ramp, glow: 1,
      });
    }
    const e = share(embers, i);
    if (e > 0) {
      fx.sprites({
        name: 'embers', sprite: 'mote', count: e * fx.intensity, at: start, emit: SLIDE / PIECES, life: [0.35, 0.6], from,
        dir: back, spread: fx.p.spread * 1.3, speed: [fx.p.throw * 0.15, fx.p.throw * 0.4], drag: 1.6, gravity: fx.p.drop * 0.6,
        size: [0.04 * size, 0.07 * size], sizeOver: keys([0, 1], [0.6, 0.9], [1, 0]), color: ['secondary', 'accent'], glow: 1,
      });
    }
  }

  fx.sound('slash', { volume: 0.55, pitch: 1.2 });
  fx.sound('sparkle', { at: 0.12, volume: 0.35 });
  if (!calm) fx.feel({ shake: 0.04 });
}

export default defineEffect({
  id: 'tech.street-sports',
  title: 'Rail spark fan',
  category: 'tech',
  kind: 'spray',
  objects: ['rail'],
  source: 'street-sports/rail-spark-fan',
  use: 'A skateboard or bike grinds a rail or ledge. Play it on the rail where the truck grinds; the board travels along +x, tipped by the rail angle.',
  find: {
    en: ['rail grind', 'skate grind', 'sparks', 'metal scrape', 'skateboard', 'bmx grind', 'trick', 'slide sparks', 'scrape'],
    zh: ['滑板', '护栏摩擦', '火花', '金属摩擦', '磨轨', '特技'],
  },
  events: ['dash', 'land'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.5,
  extentMax: 5.4,
  params: {
    railAngle: { default: 0, min: -0.7, max: 0.7, about: 'Tilt of the rail in radians: positive climbs to the right, negative runs downhill; the sparks follow it.' },
    length: { default: 2.2, min: 1.2, max: 3.2, about: 'Length of the grind along the rail in units.' },
    sparks: { default: 36, min: 10, max: 70, about: 'Sparks thrown over the whole grind.' },
    spread: { default: 1.1, min: 0.3, max: 2.4, about: 'Width of the fan in radians: 0.3 a tight jet, 2.4 a wide spray.' },
    throw: { default: 7, min: 4, max: 11, about: 'Top speed of the sparks in units per second; faster sparks fly further back.' },
    drop: { default: 14, min: 4, max: 22, about: 'How hard the sparks fall: 2 floats on, 16 drops them quickly. The game\'s gravity scales it.' },
    lift: { default: 0.6, min: 0, max: 1.1, about: 'How far the fan tips upward from straight back along the rail, in radians; 0 throws it level.' },
    sparkSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of each spark: 0.6 fine grit, 1.8 big chips.' },
    scrape: { default: 0.4, min: 0.15, max: 0.8, about: 'Length of the glowing scrape behind the truck, as a share of the grind.' },
    embers: { default: 14, min: 0, max: 30, about: 'Slow glowing bits that drift and fall behind the sparks; 0 for none.' },
  },
  variants: {
    welder: {
      about: 'A blue-white spray of fine grit, tight and fast, like a torch on steel.',
      colors: ['#7fb8ff', '#3a6bff', '#d6ecff', '#ffffff'], params: { sparks: 50, spread: 0.5, throw: 9, sparkSize: 0.7, embers: 4 },
    },
    heavy: {
      about: 'A big, slow, wide shower of heavy chips and embers, for a long grind on a thick rail.',
      scale: 1.2, speed: 0.8, params: { sparks: 44, spread: 1.8, drop: 12, sparkSize: 1.5, embers: 24 }, shake: 2,
    },
    ghost: {
      about: 'A cold violet trace with no scrape or embers, for a spirit board or an echo of a past run.',
      colors: ['#c8a8ff', '#6a3dff', '#ffffff'], opacity: 0.9, parts: { scrape: { off: true }, embers: { off: true } }, params: { drop: 5 },
    },
    trainWheel: {
      about: 'A braking train wheel throws a low stream of hot orange sparks back along the rail.',
      colors: ['#ffaa31', '#ff4d10', '#ff751c', '#ffdd91'], speed: 1.15,
      parts: { glint: { size: 0.48 }, rail: { colors: ['#566879', '#8095a7', '#62788b', '#afc0cb'] } },
      params: { length: 2.9, sparks: 66, spread: 0.58, throw: 9.1, lift: 0.24, drop: 9, sparkSize: 0.69, scrape: 0.19, embers: 16 },
    },
    warmRailGlint: {
      about: 'A single golden glint slides along a steel rail without throwing sparks.',
      colors: ['#ffad37', '#ff791f', '#ffc868', '#fff1bc'], speed: 0.7, shake: 0,
      parts: {
        sparks: { off: true }, embers: { off: true }, scrape: { off: true },
        rail: { colors: ['#707987', '#414854', '#434e61', '#929dab'], size: 1.5 },
        glint: { size: 1.15 },
      },
      params: { length: 3, railAngle: 0.08 },
    },
    downhill: {
      about: 'A fast run down a steep stair rail with a long, hot scrape and a low fan.',
      speed: 1.2, params: { railAngle: -0.55, length: 3, lift: 0.1, scrape: 0.7, throw: 8 },
    },
    fineScratch: {
      about: 'A slow, cool grind that draws thin silver scratch lines down the rail with a sparse wake of fine grit.',
      speed: 0.45, colors: ['#4f7399', '#8fb6dd', '#35516e', '#e6f2ff'],
      parts: {
        rail: { colors: ['#5d7288', '#8da5bc', '#3f5062', '#c3d5e8'], size: 1.1 },
        scrape: { colors: ['#4f7399', '#8fb6dd', '#e6f2ff'], size: 0.72, glow: 0.7 },
        glint: { size: 0.8 },
        sparks: { colors: ['#e6f2ff', '#8fb6dd', '#4f7399'] },
        embers: { colors: ['#8fb6dd', '#35516e'], density: 0.8 },
      },
      params: { length: 3.2, sparks: 60, spread: 0.4, throw: 4.2, drop: 12, lift: 0.25, sparkSize: 0.68, scrape: 0.8, embers: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
