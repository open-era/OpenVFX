import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { flame } from '../../shapes/light-jewish-traditions.ts';

/** Whole play, in seconds. 1.8 is a whole number of drawings at both 12 fps (pixel) and 15 fps (toon). */
const DUR = 1.8;
/** The last stretch in which every flame draws itself in, solid, so the play ends on nothing. */
const OUT = 0.3;
/** When the shamash starts to tip and the bead leaves its tip. */
const LEAVE = 0.28;
/** Seconds the second bead takes to carry the light on to the next candle, and the beat it waits after the catch. */
const ONWARD = 0.34;
const WAIT = 0.1;

/** A point on a quadratic curve through a, b, c. */
function bezier(a: Vec2, b: Vec2, c: Vec2, t: number): Vec2 {
  const k = 1 - t;
  return [k * k * a[0] + 2 * k * t * b[0] + t * t * c[0], k * k * a[1] + 2 * k * t * b[1] + t * t * c[1]];
}

/** The stretch a flame makes as it catches: shoots up past its height, then settles back (1 is its resting height). */
const catchUp = keys([0, 0], [0.08, 0.5], [0.18, 1.18], [0.28, 1.3], [0.4, 1.1], [0.55, 0.97], [0.75, 1], [1, 1]);

export default defineEffect({
  id: 'light.jewish-traditions',
  title: 'Passing the flame',
  category: 'light',
  kind: 'flame',
  objects: [],
  use: 'One flame lights the next: a tall helper flame tips toward a new wick, a bright bead slides across and the new candle catches. Play it on a candle row, a menorah, a torch relay or any "light the next one" step.',
  find: {
    en: ['passing the flame', 'light the candle', 'candle lighting', 'menorah', 'shamash', 'hanukkah', 'light a torch', 'flame relay', 'light the next', 'candle catches'],
    zh: ['传递火焰', '点燃蜡烛', '点蜡烛', '烛台', '光明节', '火炬传递', '点亮下一个'],
  },
  events: ['checkpoint', 'level.start'],
  timing: 'once',
  duration: DUR,
  extent: 2,
  center: [0, 1],
  // At the widest gap, the tallest flames and the widest pools of light the pool round the helper flame reaches nearly
  // four units from the middle.
  extentMax: 3.9,
  source: 'jewish-traditions/shamash-passes-the-flame',
  params: {
    flight: { default: 0.45, min: 0.25, max: 0.7, about: 'Seconds the bright bead takes to slide to the new candle; 0.25 is a quick flick, 0.7 a slow carry.' },
    flameHeight: { default: 0.8, min: 0.4, max: 1.6, about: 'Height of the flames, in units: the helper flame, the new flame (a little shorter) and the bud on the next one.' },
    beadSize: { default: 1, min: 0.5, max: 2, about: 'Size of the bright bead and the thread of light behind it; 2 is twice as big.' },
    gap: { default: 1.1, min: 0.7, max: 1.8, about: 'Distance between the candles, in units.' },
    arc: { default: 0.45, min: 0, max: 1.2, about: 'How far the bead\'s path bows above the straight line between the candles, in units; 0 slides it straight.' },
    lean: { default: 0.7, min: 0, max: 1.5, about: 'How far the helper flame tips toward the new candle; 0 keeps it upright.' },
    sparks: { default: 12, min: 0, max: 30, about: 'How many sparks the helper flame and the catch throw off; 0 for none.' },
    flicker: { default: 1, min: 0, max: 2, about: 'How much the flames waver; 0 holds them still.' },
    halo: { default: 1, min: 0.5, max: 1.6, about: 'Size of the soft pool of light round each flame.' },
    thread: { default: 0.4, min: 0.15, max: 0.9, about: 'Length of the glowing thread behind the bead, as a share of its path.' },
  },
  variants: {
    silver: {
      about: 'A cold white-blue flame, for moonlight, ice or a spirit light.',
      colors: ['#a8d8ff', '#5a8fff', '#e8f6ff', '#ffffff'], params: { flameHeight: 0.9, flicker: 0.5, halo: 1.3 },
    },
    ember: {
      about: 'A hot red-orange flame that throws many sparks, for a forge or a torch.',
      colors: ['#ff6a1a', '#c21a0a', '#ffc84a', '#fff2c0'], params: { sparks: 26, flicker: 1.6, flameHeight: 1.1, arc: 0.2 },
    },
    slow: {
      about: 'A slow, solemn carry across a wide gap, with a long thread and few sparks.',
      speed: 0.7, params: { flight: 0.7, gap: 1.6, thread: 0.8, sparks: 5, flicker: 0.5 },
    },
    grand: {
      about: 'A tall, wide ceremony: big flames, a big bead and a great high arc.',
      params: { flameHeight: 1.5, beadSize: 1.7, gap: 1.6, arc: 1, halo: 1.4, sparks: 22 },
    },
    quick: {
      about: 'A fast pass along a tight row of candles, with a short thread and no sparks.',
      params: { gap: 0.75, flight: 0.25, sparks: 0, arc: 0.15, thread: 0.2, flameHeight: 0.9 }, speed: 1.2,
    },
    gasPulse: {
      about: 'Three blue gas flames jump up in quick succession and flicker out together.',
      colors: ['#1254ff', '#271cc9', '#00cfff', '#adffff'], speed: 2, glow: 0.65,
      params: { gap: 0.7, flight: 0.25, lean: 0, sparks: 0, flameHeight: 1.45, flicker: 2, halo: 0.55 },
      parts: { bead: { off: true }, thread: { off: true } },
    },
    candleRow: {
      about: 'A warm golden row of candle flames flaring up one after another on the beat, with no wick transfer.',
      colors: ['#ffc62e', '#f27a00', '#ffe58f', '#fffdf2'], speed: 0.88, glow: 1.15, brightness: 1,
      params: { gap: 0.95, flight: 0.25, lean: 0, sparks: 0, flameHeight: 1.6, flicker: 1.1, halo: 1.3, thread: 0.4 },
      parts: { bead: { off: true }, thread: { off: true } },
    },
  },
  build(fx) {
    const g = fx.p.gap;
    const fh = fx.p.flameHeight;
    const bs = fx.p.beadSize;
    const flick = fx.p.flicker;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // Small marks are drawn bigger in the flat themes, as particles are; a bead or a flame under about a tenth of a
    // unit is a speck of ink there.
    const chunky = (r: number): number => r * (1 + (chunk - 1) * clamp01((0.8 - r) / 0.5));

    const tc = LEAVE + fx.p.flight;
    const tNext = tc + WAIT + ONWARD;
    const lean = 0.45 * fx.p.lean;

    // The candles: the helper flame stands higher than the new one, and the next is level with it.
    const shamashBase: Vec2 = [-g, 0.85];
    const newBase: Vec2 = [0, 0.35];
    const nextBase: Vec2 = [g, 0.35];
    const shamashLen = fh;
    const newLen = 0.85 * fh;
    const nextLen = 0.35 * fh;
    // Flames are a little fatter as they are taller.
    const baseWidth = (len: number): number => chunky(0.06 + 0.05 * (len / 0.8)) * (flat ? 1.15 : 1);

    // The beads' paths. The first leaves the tip of the tipped helper flame, bows over and comes down on the new wick;
    // the second leaves that wick and goes on to the next one.
    const tip: Vec2 = [shamashBase[0] + lean, shamashBase[1] + shamashLen * 0.92];
    const wick1: Vec2 = [newBase[0], newBase[1] + 0.04];
    const bow1: Vec2 = [(tip[0] + wick1[0]) / 2 + 0.05, Math.max(tip[1], wick1[1]) + fx.p.arc];
    const wick2: Vec2 = [nextBase[0], nextBase[1] + 0.04];
    const bow2: Vec2 = [(wick1[0] + wick2[0]) / 2, wick1[1] + 0.25 + fx.p.arc * 0.5];
    const leg1 = (t: number): Vec2 => bezier(tip, bow1, wick1, t);
    const leg2 = (t: number): Vec2 => bezier(wick1, bow2, wick2, t);

    // How a flame stands over the whole play, in seconds from the start of the play: 1 at its resting height. It
    // draws itself in solid over the last OUT seconds (a fade would be a ghost in toon and a checker in pixel), and is
    // gone once it is too small to read, in every theme.
    const out = (t: number): number => {
      const k = clamp01((t - (DUR - OUT)) / OUT);
      const s = 1 - ease.smooth(k);
      return s < 0.2 ? 0 : s;
    };
    const standing = (len: number, start: number, rise: (age: number) => number) => (u: number): number => {
      const t = start + u * (DUR - start);
      return Math.max(0, len * rise(t - start) * out(t));
    };

    // ---- the flames: an outer flame in the main colour and a hotter core inside it.
    const flameParts = (
      base: Vec2, len: number, start: number, rise: (age: number) => number, leanTo: (age: number) => number, maxLean: number,
    ): void => {
      const height = standing(len, start, rise);
      const w = baseWidth(len);
      const hw = w * 2.6 + 0.22 + maxLean / 2;
      const dur = DUR - start;
      const centre = (u: number): Vec2 => [base[0] + maxLean / 2, base[1] + 0.5 * height(u)];
      const l = (u: number): number => leanTo(u * dur);
      fx.shape(flame, {
        name: 'flame', at: start, dur, pos: centre, size: [hw, (u) => Math.max(0.001, height(u) / 1.7)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.9,
        p: { width: (u) => w * (1.15 - 0.15 * Math.min(1.3, height(u) / len)), lean: l, cx: maxLean / 2, flick, bloom: soft ? 1 : 0 },
      });
      fx.shape(flame, {
        name: 'flame', at: start, dur, pos: (u) => [base[0] + maxLean / 2, base[1] + 0.5 * 0.62 * height(u)],
        size: [hw * 0.6, (u) => Math.max(0.001, 0.62 * height(u) / 1.7)],
        color: 'core', color2: 'accent', glow: 0.9,
        p: { width: (u) => w * 0.55 * (1.15 - 0.15 * Math.min(1.3, height(u) / len)), lean: (u) => 0.4 * l(u), cx: maxLean / 2, flick: 0.6 * flick, bloom: 0 },
      });
    };

    // The helper flame has been burning from the start; it grows, then tips toward the new wick.
    const growUp = (age: number): number => ease.outBack(clamp01(age / 0.2));
    // A slight dip as the bead leaves it, the flame giving a little of itself away.
    const shamashRise = (age: number): number => growUp(age) * (1 - 0.12 * Math.sin(Math.PI * clamp01((age - (LEAVE - 0.05)) / 0.3)));
    const tipping = (age: number): number => lean * ease.outCubic(clamp01((age - 0.05) / (LEAVE - 0.05)));
    flameParts(shamashBase, shamashLen, 0, shamashRise, tipping, lean);
    // The new flame catches with a soft stretch upward.
    flameParts(newBase, newLen, tc, (age) => catchUp(clamp01(age / 0.7)), () => 0.04, 0.06);
    // A small bud starts on the next candle where the light moves on to.
    flameParts(nextBase, nextLen, tNext, (age) => ease.outBack(clamp01(age / 0.2)), () => 0, 0);

    // ---- the pools of light round each flame (soft themes only: a flat theme has no soft light to draw).
    if (soft) {
      const pool = (base: Vec2, len: number, start: number, rise: (age: number) => number): void => {
        const height = standing(len, start, rise);
        fx.shape(glow, {
          name: 'halo', at: start, dur: DUR - start, pos: (u) => [base[0], base[1] + 0.45 * Math.max(height(u), 0.2 * len)],
          size: (u) => Math.max(0.001, fx.p.halo * (0.3 + 0.55 * height(u))), color: 'secondary', color2: 'accent',
          alpha: (u) => 0.5 * Math.min(1, height(u) / len), glow: 1, p: { power: 1.7 },
        });
      };
      pool(shamashBase, shamashLen, 0, shamashRise);
      pool(newBase, newLen, tc, (age) => catchUp(clamp01(age / 0.7)));
      pool(nextBase, nextLen, tNext, (age) => ease.outBack(clamp01(age / 0.2)));
    }

    // ---- the bead and its thread of light. A bead is a shape riding a path, so a game's wind never blows it off the
    // wick; the sparks are the particles.
    const beadAlong = (leg: (t: number) => Vec2, start: number, dur: number, size: number, shrinkAtEnd: boolean): void => {
      const e = (u: number): number => ease.inOut(clamp01(u));
      const r = chunky(0.1 * size) / 0.8;
      // The bead grows from nothing at the start and, for the second, dwindles at the end; it is solid throughout.
      const sc = (u: number): number => {
        const a = clamp01(u / 0.12);
        const b = shrinkAtEnd ? 1 - ease.in(clamp01((u - 0.7) / 0.3)) : 1;
        return a * b;
      };
      if (soft) {
        fx.shape(glow, {
          name: 'bead', at: start, dur, pos: (u) => leg(e(u)), size: (u) => Math.max(0.001, 3.4 * r * sc(u)),
          color: 'accent', color2: 'primary', alpha: 0.7, glow: 1, p: { power: 2.2 },
        });
      }
      fx.shape(disc, {
        name: 'bead', at: start, dur, pos: (u) => leg(e(u)), size: (u) => Math.max(0.001, r * sc(u) * (1 + 0.1 * Math.sin(u * 30))),
        color: 'core', color2: 'core', glow: 0.8, p: { radius: 0.8, hole: -1, bloom: 0 },
      });
      // The thread: a band along the path from the bead back toward where it came from, drawing in once the bead lands.
      const run = dur + 0.2;
      const along = (u: number): number => Math.min(1, (u * run) / dur);
      fx.ribbon({
        name: 'thread', at: start, dur: run, path: (s) => leg(e(s)),
        head: (u) => e(along(u)),
        tail: (u) => {
          const t = u * run;
          if (t < dur) return Math.max(0, e(t / dur) - fx.p.thread);
          return (1 - fx.p.thread) + fx.p.thread * ease.smooth(clamp01((t - dur) / 0.2));
        },
        width: Math.max(0.05, 0.1 * size * (flat ? chunk * 0.8 : 1)), taper: (s) => s ** 0.8,
        color: ['secondary', 'primary', 'accent'], alpha: 1, glow: 0.9, segments: 28,
      });
    };
    beadAlong(leg1, LEAVE, fx.p.flight, bs, false);
    beadAlong(leg2, tc + WAIT, ONWARD, 0.6 * bs, true);

    // ---- sparks: a few leave the helper flame with the bead, a burst jumps off the new wick as it catches, and a
    // last handful where the light goes on. Real gravity, so a game's own gravity and wind reach them.
    const sparks = (name: string, at: Vec2, when: number, count: number, dir: number, spread: number, speed: readonly [number, number]): void => {
      if (count <= 0) return;
      fx.sprites({
        name, sprite: 'spark', at: when, count: count * fx.intensity, emit: 0.05, life: [0.3, 0.6], from: { shape: 'disc', r: 0.06, at },
        dir, spread, speed, drag: 2.4, gravity: 3.2, size: [0.05, 0.09], aspect: [1.5, 3], sizeOver: fall(0.25),
        color: ['core', 'primary', 'accent', 'secondary'], glow: 1,
      });
    };
    const n = fx.p.sparks;
    sparks('sparks', tip, LEAVE + 0.08, 0.22 * n, 1.1, 1.6, [1.4, 3.2]);
    sparks('sparks', wick1, tc, 0.55 * n, Math.PI / 2, 1.5, [1.6, 4.4]);
    sparks('sparks', wick2, tNext, 0.25 * n, Math.PI / 2, 1.3, [1.2, 3]);

    // ---- light: warm on the new wick from the moment it catches, and a short one on the next.
    fx.light({
      name: 'light', at: tc, dur: DUR - tc, pos: [newBase[0], newBase[1] + 0.4 * newLen], color: 'primary',
      intensity: (u) => 0.9 * out(tc + u * (DUR - tc)) * Math.min(1.3, 0.4 + 2 * u * (DUR - tc)), radius: 2.2 + 1.2 * fh,
    });

    fx.sound('whoosh', { at: LEAVE, volume: 0.5 });
    fx.sound('sparkle', { at: tc, volume: 0.7 });
    fx.signal('lit', tc);
  },
});
