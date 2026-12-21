import { bump, defineEffect, ease, fall, ramp, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'wisps' | 'rush' | 'height' | 'curl' | 'coils' | 'width' | 'linger' | 'flare' | 'sparks' | 'mist';

/** Whole length of the play, seconds. The latest wisp's thread is gone well before it. */
const DURATION = 3;
/** Seconds between one wisp leaving the jar and the next. */
const GAP = 0.12;
/** Seconds the fat body of a wisp takes to thin away once it has arrived, handing over to its thread. */
const THIN = 0.45;

const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.necromancy',
  title: 'Wisp in a jar',
  category: 'ambient',
  kind: 'trail',
  objects: [],
  use: 'A jar is opened and a pale spirit rushes out of it. Play it at the jar\'s mouth: the wisp curls up to the ceiling, flares there and leaves a faint thread that fades.',
  find: {
    en: ['wisp', 'spirit in a jar', 'ghost release', 'soul escape', 'necromancy', 'will-o-wisp', 'ectoplasm', 'ghost curl'],
    zh: ['鬼火', '瓶中灵魂', '灵魂逃脱', '亡灵', '幽灵', '死灵术'],
  },
  events: ['death.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [0, 1.5],
  extentMax: 5.2,
  source: 'necromancy/wisp-in-a-jar',
  params: {
    wisps: { default: 1, min: 1, max: 3, about: 'How many wisps rush out of the jar, one after another. Rounded to a whole number.' },
    rush: { default: 0.9, min: 0.5, max: 1.6, about: 'Seconds the wisp takes to reach the ceiling; 0.5 is a dart, 1.6 a slow drift.' },
    height: { default: 2.6, min: 1.5, max: 4, about: 'How high the ceiling is above the jar, in units.' },
    curl: { default: 0.6, min: 0.15, max: 0.9, about: 'How wide the wisp\'s curls are; 0.15 is a gentle wave, 0.9 a big looping coil.' },
    coils: { default: 1.75, min: 0.75, max: 2.5, about: 'How many turns the wisp makes on its way up.' },
    width: { default: 0.22, min: 0.1, max: 0.5, about: 'Thickness of the wisp\'s head in units; the body thins away behind it.' },
    linger: { default: 1.2, min: 0.4, max: 1.4, about: 'Seconds the faint thread it leaves behind takes to fade away.' },
    flare: { default: 1, min: 0.4, max: 2, about: 'Size of the flare where it strikes the ceiling; 2 is twice as big.' },
    sparks: { default: 14, min: 0, max: 30, about: 'Sparks thrown off at the ceiling for each wisp; 0 for none.' },
    mist: { default: 8, min: 0, max: 20, about: 'Puffs of mist that spill out of the jar\'s mouth; 0 for none.' },
  },
  variants: {
    banshee: {
      about: 'A shrieking green-white spirit: several wisps darting out fast with a large, sharp flare.',
      colors: ['#9dffb0', '#2fbf6a', '#f2fff4'], params: { wisps: 3, rush: 0.6, flare: 1.5, coils: 2 }, pitch: 1.2,
    },
    sorrow: {
      about: 'One slow, pale wisp that drifts up in a wide curl and leaves a long thread, for a gentle soul released.',
      colors: ['#c9d6ff', '#6f83d6', '#ffffff'], speed: 0.8, params: { wisps: 1, rush: 1.5, curl: 0.8, linger: 1.4, sparks: 4, mist: 4 }, volume: 0.7,
    },
    cursed: {
      about: 'A violet, hungry coil: a tight, fast spiral with a crackle of sparks at the ceiling and thick mist at the jar.',
      colors: ['#b44dff', '#5a1a9a', '#ffd6ff'], params: { coils: 2.4, curl: 0.3, width: 0.34, sparks: 26, mist: 16 },
    },
    lantern: {
      about: 'A warm golden will-o-wisp: a thin, straight-rising wisp with no mist, for a friendly guide spirit.',
      colors: ['#ffd060', '#ff9a2b', '#fff6d0'], params: { curl: 0.15, coils: 0.8, width: 0.14, mist: 0, sparks: 8 },
      parts: { mist: { off: true } },
    },
    greenThreads: {
      about: 'Thin curling green threads spreading outward in wide coils, with no head, flare or mist.',
      colors: ['#32e05c', '#147a34', '#a8ffbe'], stretch: [1.25, 0.95], glow: 0.65,
      params: { wisps: 3, rush: 1.35, height: 2.9, curl: 0.78, coils: 2.3, width: 0.1, linger: 1.4, sparks: 0, mist: 0 },
      parts: { head: { off: true }, flare: { off: true }, sparks: { off: true }, mist: { off: true } },
    },
    staticDust: {
      about: 'Pale electric threads crackling quickly through a drifting cloud of muted dust.',
      colors: ['#dff3ff', '#8ec2e6', '#ffffff'], stretch: [1.2, 0.95], pitch: 1.3,
      params: { wisps: 3, rush: 0.55, height: 2.9, curl: 0.68, coils: 2.5, width: 0.1, linger: 1.35, sparks: 12, mist: 20 },
      parts: {
        head: { off: true },
        flare: { off: true },
        sparks: { size: 0.65 },
        mist: {
          colors: ['#968e83', '#5c564f', '#bfb7ac'], size: 1.45, stretch: [2.0, 1.4], offset: [0, 0.5],
          delay: 0.08, speed: 0.55, brightness: 0.65, saturation: 0.45, blend: 'normal',
        },
      },
    },
    greyInk: {
      about: 'Thin charcoal-grey ink filaments looping upward in wide coils and lingering, with no head, flare or mist.',
      colors: ['#626262', '#303030', '#8f8f8f'], saturation: 0.1, brightness: 0.75, glow: 0.5, speed: 0.85,
      params: { wisps: 3, rush: 1.5, height: 2.9, curl: 0.85, coils: 2.5, width: 0.1, linger: 1.4, sparks: 0, mist: 0 },
      parts: { head: { off: true }, flare: { off: true }, sparks: { off: true }, mist: { off: true } },
    },
  },
  build(fx) {
    const n = Math.max(1, Math.round(fx.p.wisps));
    const { rush, height: H, width, linger } = fx.p;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const Ry = fx.p.curl;
    const Rx = 1.1 * fx.p.curl;
    const turns = fx.p.coils;

    // Where the head is along the path (0 at the jar's mouth, 1 at the ceiling) a time into the rush: it bursts out of
    // the jar and slows as it climbs.
    const reach = (t: number): number => {
      const x = Math.min(1, Math.max(0, t / rush));
      return 0.65 * ease.outCubic(x) + 0.35 * x;
    };

    for (let j = 0; j < n; j++) {
      const start = j * GAP;
      const arrive = start + rush;
      const phase = (j * TAU) / n;
      const mirror = j % 2 === 0 ? 1 : -1;
      /** The path of this wisp: a coil that opens out of the jar's mouth and closes onto one point under the ceiling. */
      const path = (w: number, sway = 0, u = 0): Vec2 => {
        const g = smooth(w / 0.18) * (1 - smooth((w - 0.8) / 0.2));
        const a = TAU * turns * w + phase;
        const ripple = sway * Math.sin(9 * w - 6 * u) * Math.sin(Math.PI * w);
        return [mirror * (Rx * g * Math.sin(a) + ripple), H * w + Ry * g * (Math.cos(a) - Math.cos(phase))];
      };

      // ---- The wisp: a fat head at the front and a body that thins to a thread behind it, drawn from the jar's mouth.
      const bodyDur = rush + THIN;
      const wisp = (u: number): number => reach(u * bodyDur);
      fx.ribbon({
        name: 'wisp', at: start, dur: bodyDur, loop: false, path: (s) => path(s),
        head: wisp, tail: 0,
        width: (u) => {
          const t = u * bodyDur;
          return width * Math.min(1, t / 0.08) * (t < rush ? 1 : 1 - ease.in((t - rush) / THIN));
        },
        taper: (q) => q ** 1.3,
        color: ['secondary', 'primary', 'core'], glow: 0.9, segments: 40,
      });
      // The bright head rides the path, as a shape, so it stays on it whatever pushes particles about.
      fx.shape(soft ? glow : disc, {
        name: 'head', at: start, dur: bodyDur, loop: false,
        pos: (u) => path(wisp(u)),
        size: (u) => {
          const t = u * bodyDur;
          return width * (soft ? 1.7 : 1.05) * Math.min(1, t / 0.08) * (t < rush ? 1 : 1 - ease.in((t - rush) / (THIN * 0.5)));
        },
        color: 'core', color2: 'primary', glow: 1, p: soft ? { power: 1.2 } : { radius: 0.8, bloom: 0 },
      });

      // ---- The thread it leaves: a faint, rippling line on the same path that thins away. Flat themes cannot fade, so
      // there it only thins.
      const threadAt = arrive - 0.05;
      const threadDur = Math.min(linger, DURATION - threadAt - 0.02);
      fx.ribbon({
        name: 'thread', at: threadAt, dur: threadDur, loop: false, path: (s, u) => path(s, 0.06, u),
        head: 1, tail: 0, width: (u) => 0.1 * (1 - u ** 3), color: ['secondary', 'primary'], alpha: soft ? fall(0.25) : 1,
        glow: 0.7, segments: 40,
      });

      // ---- The flare where it strikes the ceiling: a burst of spikes, a ring and a spray of sparks.
      const top = path(1);
      fx.shape(burst, {
        name: 'flare', at: arrive, dur: 0.4, loop: false, pos: top, size: 0.95 * fx.p.flare * Math.sqrt(1 + 0.2 * (n - 1)),
        color: 'core', color2: 'primary', glow: 1, alpha: fall(0.15, ease.out),
        p: { radius: ramp(0.55, 1, ease.outCubic), spikes: 7, sharp: 1.4, inner: 0.22, jitter: 0.4 },
      });
      if (flat) {
        fx.shape(solidRing, {
          name: 'flare', at: arrive, dur: 0.36, loop: false, pos: top, size: 1.3 * fx.p.flare, color: 'primary', color2: 'core', glow: 0,
          p: { radius: ramp(0.2, 0.9, ease.outCubic), width: ramp(0.18, 0.02, ease.out) },
        });
      } else {
        fx.shape(ring, {
          name: 'flare', at: arrive, dur: 0.4, loop: false, pos: top, size: 1.3 * fx.p.flare, color: 'primary', color2: 'accent', glow: 0.9,
          alpha: fall(0.2, ease.out), p: { radius: ramp(0.2, 0.9, ease.outCubic), width: ramp(0.16, 0.03, ease.out) },
        });
      }
      fx.sprites({
        name: 'sparks', at: arrive, loop: false, sprite: 'spark', count: (fx.p.sparks * k) / Math.sqrt(n), life: [0.3, 0.7], from: { shape: 'point', at: top },
        speed: [1.5, 4], drag: 2.5, gravity: 2.5, size: [0.05, 0.1], aspect: [2, 4], sizeOver: fall(0.3), color: ['core', 'primary', 'accent'], glow: 1,
      });
    }

    // ---- Mist spilling out of the jar's mouth as it is opened.
    fx.shape(soft ? glow : disc, {
      name: 'mist', dur: 0.3, loop: false, size: 0.7, color: 'primary', color2: 'accent', glow: 0.9, alpha: fall(0.3, ease.out),
      p: soft ? { power: 1.5 } : { radius: ramp(0.4, 0.9, ease.outCubic), bloom: 0 },
    });
    fx.sprites({
      name: 'mist', loop: false, sprite: 'puff', count: fx.p.mist * k, emit: 0.3, life: [0.6, 1.1], from: { shape: 'disc', r: 0.15 },
      dir: Math.PI / 2, spread: 1.4, speed: [0.5, 1.5], drag: 1.5, gravity: -0.5, size: [0.1, 0.2], sizeOver: bump(0.35), alphaOver: fall(0.5),
      color: ['accent', 'primary', 'secondary'], glow: 0.6,
    });

    fx.sound('rise', { volume: 0.7 });
    fx.sound('sparkle', { at: rush, volume: 0.6 });
  },
});
