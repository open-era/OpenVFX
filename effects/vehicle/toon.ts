import { defineEffect, fade, fall, keys, lerp, pulse, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';

/** One beat. 1 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 1;
// Seconds the ending takes after stop().
const RELEASE = 0.45;
/** Where the bands start, behind the runner's outline, in units. */
const BACK = 0.5;
/** The longest a particle lives: it divides the period, so the stream closes its loop. */
const LONGEST = 0.5;

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

export default defineEffect({
  id: 'vehicle.toon',
  title: 'Rushing speed bands',
  category: 'vehicle',
  kind: 'trail',
  objects: ['outline'],
  use: 'A runner, rider or vehicle moves fast to the right. Play it on the mover, with the mover facing +x; thin bright bands fan out behind and stretch toward the edge of the frame. Stop it when the speed ends.',
  find: {
    en: ['speed lines', 'rushing bands', 'speed streaks', 'running', 'sprint', 'dash trail', 'anime speed', 'motion lines', 'haste', 'boost'],
    zh: ['速度线', '冲刺', '疾跑', '动漫速度线', '加速', '残影'],
  },
  events: ['buff.speed'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  // The bands run back along -x, so the square that holds them sits behind the mover.
  extent: 3.2,
  center: [-2.4, 0],
  extentMax: 7.6,
  params: {
    bands: { default: 11, min: 5, max: 16, about: 'How many bands fan out behind the mover. Rounded to a whole number.' },
    fadeDistance: { default: 5.5, min: 3.5, max: 9, about: 'How far behind the mover the bands reach before they fade away, in units.' },
    streakLength: { default: 0.5, min: 0.25, max: 0.9, about: 'How much of its band is lit at once, as a share of the band: 0.25 a short dash, 0.9 nearly the whole band.' },
    fan: { default: 0.4, min: 0.1, max: 0.7, about: 'How wide the bands fan out, in radians either side of straight behind: 0.1 almost parallel, 0.7 a wide spray.' },
    thickness: { default: 0.2, min: 0.12, max: 0.5, about: 'Width of the bands at the mover, in units.' },
    rush: { default: 2, min: 1, max: 4, about: 'How many times a band shoots out each second. Rounded to a whole number so the loop has no jump.' },
    body: { default: 0.8, min: 0.3, max: 1.4, about: 'How tall the place the bands start from is, in units each side of the middle: about half the mover\'s height.' },
    flutter: { default: 0.5, min: 0, max: 1.5, about: 'How much the bands sway as they run; 0 holds them dead straight.' },
    dust: { default: 6, min: 0, max: 16, about: 'Puffs kicked up at the mover\'s heels each second; 0 for none.' },
    outline: { default: 1, min: 0.6, max: 1.6, about: 'Size of the bright arc that traces the back of the mover, as a share of the usual size.' },
  },
  variants: {
    sprint: {
      about: 'A short, fast dash: few, brief streaks that shoot out quickly.',
      speed: 1.3, params: { bands: 7, streakLength: 0.3, rush: 3, fadeDistance: 4, thickness: 0.3 },
    },
    blaze: {
      about: 'A fiery boost: a wide spray of orange bands with a lot of dust.',
      colors: ['#ff7a1a', '#ffb02e', '#fff1a8', '#ff3d00'], params: { bands: 13, fan: 0.6, dust: 14, thickness: 0.2 },
    },
    ghost: {
      about: 'A pale spectral rush: long thin bands with no dust.',
      colors: ['#bfe8ff', '#6aa8ff', '#ffffff'], opacity: 0.85, params: { streakLength: 0.85, thickness: 0.12, fadeDistance: 7, flutter: 0.8 }, parts: { dust: { off: true } },
    },
    drift: {
      about: 'A lazy cruise: a few slow, thick bands and no outline arc.',
      speed: 0.6, params: { bands: 5, thickness: 0.3, rush: 1, fan: 0.25 }, parts: { outline: { off: true } },
    },
    streetlightRush: {
      about: 'Amber and cool white streetlights streak past in nearly parallel lines.',
      colors: ['#ff921f', '#ffc15e', '#a7d6ff', '#fff7de'], glow: 1.5,
      params: { bands: 8, fan: 0.1, body: 1.4, flutter: 0, fadeDistance: 5.1, streakLength: 0.62, thickness: 0.25, rush: 3 },
      parts: { outline: { off: true }, dust: { off: true }, streaks: { off: true } },
    },
    windMerge: {
      about: 'Distinct pink, amber, cyan and violet wind bands run packed almost parallel and weave into one stream behind the mover.',
      colors: ['#ff3b6b', '#ffb52e', '#2fd8ff', '#8f5bff'], glow: 0.75,
      params: { bands: 14, fan: 0.1, body: 0.3, thickness: 0.24, streakLength: 0.85, flutter: 1.1, fadeDistance: 4.2, dust: 4 },
    },
  },
  source: 'toon/rushing-bands',
  build(fx) {
    const { fadeDistance: reach, streakLength: len, fan, thickness, body, flutter, outline } = fx.p;
    const count = Math.round(fx.p.bands);
    const rush = Math.round(fx.p.rush);
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // Hard-edged themes draw thin marks heavier: the bands are kept at least a bit wider so they read there.
    const minWidth = pix ? 0.12 : 0.05;

    // Each band takes one of three colours along its length: hot near the mover, deeper far away. Together they
    // paint the main colour, the second and the accent, so a list of colours shows each of them.
    const paints: readonly (readonly Role[])[] = [
      ['core', 'primary', 'primary'],
      ['core', 'secondary', 'secondary'],
      ['core', 'accent', 'accent'],
    ];

    // ---- the bands: thin lines fanning out behind the mover, a lit streak of each shooting away along it
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1; // -1 .. 1 across the fan
      const jitter = fx.rand.range(-0.5, 0.5);
      const angle = fan * (t * 0.92 + jitter * 0.08);
      const y0 = body * (t * 0.85 + jitter * 0.1);
      const x0 = -BACK - 0.25 * Math.abs(t) - 0.15 * fx.rand.next();
      const length = reach * (0.72 + 0.28 * fx.rand.next());
      const dx = -Math.cos(angle);
      const dy = Math.sin(angle);
      const off = (i * 0.618034) % 1;
      const phase = fx.rand.next() * TAU;
      const w = clamp(thickness * (0.6 + 0.8 * fx.rand.next()), minWidth, 1);
      const front = (u: number): number => {
        const k = (rush * u + off) % 1;
        return clamp(k * (1 + len), 0, 1);
      };
      const back = (u: number): number => {
        const k = (rush * u + off) % 1;
        return clamp(k * (1 + len) - len, 0, 1);
      };
      fx.ribbon({
        name: 'bands',
        path: (s, u) => {
          const sway = flutter * 0.12 * s * s * length * Math.sin(TAU * u + phase);
          return [x0 + dx * s * length - dy * sway, y0 + dy * s * length + dx * sway];
        },
        head: front,
        tail: back,
        // A streak that has only just begun, or is about to leave, is a stub: it thins to nothing rather than show as a dot.
        width: (u) => w * clamp((front(u) - back(u)) / 0.14, 0, 1),
        taper: (s) => 0.25 + 0.75 * Math.sin(Math.PI * clamp(s * 0.9 + 0.05, 0, 1)) ** 0.5 * (1 - 0.5 * s),
        color: paints[i % 3] as Role[],
        glow: 0.9,
        segments: 20,
        close: { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.8, 0]) },
      });
    }

    // ---- the outline: a bright arc tracing the back of the mover, breathing with every beat
    const rx = 0.62 * outline;
    const ry = 0.95 * outline;
    const breathe = pulse(2);
    fx.ribbon({
      name: 'outline',
      path: (s) => {
        const a = lerp(Math.PI * 0.62, Math.PI * 1.38, s);
        return [Math.cos(a) * rx, Math.sin(a) * ry];
      },
      head: 1,
      tail: 0,
      width: (u) => (0.1 + 0.05 * breathe(u)) * Math.max(1, chunk * 0.75),
      taper: (s) => Math.sin(Math.PI * s) ** 0.6,
      color: ['accent', 'core', 'accent'],
      glow: 1,
      segments: 20,
      close: { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.8, 0]) },
    });

    // ---- loose streaks: fast specks that shoot straight back and leave the frame
    fx.sprites({
      name: 'streaks', sprite: 'spark', rate: 14 * n, life: [0.25, LONGEST],
      from: { shape: 'box', w: 0.5, h: 2 * body, at: [-BACK, 0] }, dir: Math.PI, spread: 0.1 + fan * 0.6, speed: [reach * 1.2, reach * 2.4], drag: 0.4,
      size: pix ? [0.05, 0.08] : [0.04, 0.07], aspect: pix ? [1, 1] : [5, 9], rot: 'velocity', sizeOver: fall(0.5), color: ['core', 'accent', 'primary'], glow: 1,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // ---- dust at the heels
    fx.sprites({
      name: 'dust', sprite: 'puff', rate: fx.p.dust * n, life: [0.3, LONGEST],
      from: { shape: 'box', w: 0.4, h: 0.15, at: [-0.4, -body * 0.95] }, dir: Math.PI + 0.3, spread: 0.5, speed: [1.2, 3.2], drag: 2.2, gravity: -0.6,
      size: [0.08, 0.15], sizeOver: keys([0, 0.4], [0.25, 1], [1, 0]), alphaOver: pix ? undefined : fade(0.1, 0.5), color: ['accent', 'secondary'], glow: 0,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    fx.sound('whoosh', { volume: 0.7 });
    fx.sound('sweep', { when: 'stop', volume: 0.4 });
  },
});
