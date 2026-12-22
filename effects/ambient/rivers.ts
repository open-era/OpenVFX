import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'height' | 'width' | 'hinge' | 'foam' | 'flow' | 'lanes' | 'depth';

/** One cycle of the standing wave, in seconds: 4 is a whole number of drawings at 12 and at 15 a second. */
const CYCLE = 4;
/** Half the length of the river shown, in units. */
const XL = 3.2;
/** Seconds into the cycle when the branch strikes the crest, and when the hump has finished rebuilding at the latest. */
const STRIKE = 1.7;
const BUILT = 3.9;
/** Where the crest sits along the river: just downstream of the boulder. */
const XC = 0.2;

/**
 * The water's surface at x, in units above the still level, `tt` seconds into the cycle. The hump over the boulder has
 * a long gentle back and a short steep front, and a few ripples trail away downstream. It holds until the strike,
 * collapses to a flat sheet, and rebuilds from upstream (behind the crest) to downstream.
 */
function surface(fx: Fx<Params>, calm: boolean) {
  const H = fx.p.height;
  const sw = 0.9 * fx.p.width;
  const hinge = fx.p.hinge;
  const down = 0.6 / hinge;
  const hold = 0.25 / hinge;
  const back = STRIKE + down + hold;
  const build = Math.max(0.3, Math.min(1 / hinge, BUILT - back));
  return (x: number, tt: number): number => {
    const d = x - XC;
    const hump = Math.exp(-((d / (d < 0 ? 1.25 * sw : 0.8 * sw)) ** 2));
    const ripple = d > 0 ? 0.13 * Math.cos(2.4 * d / sw) * Math.exp(-d / (2 * sw)) * ease.smooth(clamp01(d / (0.8 * sw))) : 0;
    const shape = H * (hump + ripple);
    if (calm || tt < STRIKE) return shape;
    if (tt < back) return shape * (1 - ease.smooth(clamp01((tt - STRIKE) / down)));
    // Rebuilding: the upstream side rises first and the rise sweeps downstream.
    const xn = clamp01((d + 1.6 * sw) / (3.2 * sw));
    return shape * ease.outCubic(clamp01(((tt - back) / build) * 1.5 - 0.5 * xn));
  };
}

function river(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.height;
  const lanes = Math.max(1, Math.round(fx.p.lanes));
  const flow = Math.max(1, Math.round(fx.p.flow));
  const depth = fx.p.depth;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const surf = surface(fx, calm);
  // A pixel grid cannot draw a line thinner than a block.
  const least = pix ? 0.13 : 0.05;
  const closing = { size: keys([0, 1], [0.8, 0]), alpha: keys([0, 1], [0.8, 0]) };
  const x = (s: number): number => -XL + 2 * XL * s;
  const ends = (q: number): number => Math.min(1, q * 10, (1 - q) * 10);

  // The boulder lying under the water: camera-facing so Three.js floor pull keeps it visible beneath y = 0,
  // anchored in world space at z = 0 under the 3D river channel.
  fx.shape(disc, {
    name: 'boulder', dur: CYCLE, pos: [XC - 0.1, -depth * 0.95, 0], size: [1.15, 0.55], color: 'secondary', color2: 'secondary',
    alpha: 0.8, glow: 0.1, p: { radius: 0.85, hole: -0.1, bloom: 0 }, close: closing,
  });

  // The water: three depth-layered bands forming a 3D river channel over the boulder.
  const waterBands: readonly (readonly [number, number, number])[] = [
    [-0.56, 0.26, 0.2],
    [0, 0.36, 0.32],
    [0.56, 0.26, 0.2],
  ];
  for (const [wz, wa, wg] of waterBands) {
    fx.ribbon({
      name: 'water', dur: CYCLE, path: (s, u): Vec3 => [x(s), surf(x(s), u * CYCLE) - depth / 2, wz], head: 1, tail: 0,
      width: depth, taper: ends, color: ['secondary', 'primary', 'accent'], alpha: flat ? 1 : wa, glow: wg, segments: 30, close: closing,
    });
  }

  // Bright crest lines along the front and back edges of the standing wave.
  fx.ribbon({
    name: 'surface', dur: CYCLE, path: (s, u): Vec3 => [x(s), surf(x(s), u * CYCLE) + 0.02, -0.36], head: 0.82, tail: 0.2,
    width: Math.max(least, 0.09), taper: (q) => Math.sin(Math.PI * q) ** 0.5,
    color: ['primary', 'core', 'core', 'primary'], alpha: 0.55, glow: 0.4, segments: 30, close: closing,
  });
  fx.ribbon({
    name: 'surface', dur: CYCLE, path: (s, u): Vec3 => [x(s), surf(x(s), u * CYCLE) + 0.02, 0.36], head: 0.82, tail: 0.2,
    width: Math.max(least, 0.09), taper: (q) => Math.sin(Math.PI * q) ** 0.5,
    color: ['primary', 'core', 'core', 'primary'], alpha: 0.9, glow: 0.75, segments: 30, close: closing,
  });

  // The current: bright dashes streaming through the water, staggered across the channel width.
  for (let k = 0; k < lanes; k += 1) {
    const off = depth * (0.22 + (0.56 * k) / Math.max(1, lanes - 1 + 0.001) * (lanes > 1 ? 1 : 0));
    const laneZ = lanes > 1 ? -0.46 + (0.92 * k) / (lanes - 1) : 0.14;
    const len = 0.28;
    const phase = k / lanes;
    const saw = (u: number): number => ((u * flow + phase) % 1) * (1 + len);
    fx.ribbon({
      name: 'current', dur: CYCLE, path: (s, u): Vec3 => [x(s), surf(x(s), u * CYCLE) - off, laneZ],
      head: calm ? 0.65 : (u) => clamp01(saw(u)), tail: calm ? 0.35 : (u) => clamp01(saw(u) - len),
      width: Math.max(least, 0.1 + 0.04 * (k % 2)), taper: (q) => q ** 0.7, color: ['accent', 'core'], alpha: 0.9, glow: 0.6,
      segments: 10, close: closing,
    });
  }

  if (!calm) {
    // The branch: it floats down on the current, strikes the crest, and is pulled under as the hump falls.
    const t0 = STRIKE - 1.1;
    const span = 0.9;
    const pos = (t: number): number => XC - 0.15 - 3.2 * Math.max(0, Math.min(1.1, STRIKE - t)) * (1 - 0.2 * ease.out(clamp01((STRIKE - t) / 1.1)));
    const sink = 0.35;
    fx.ribbon({
      name: 'branch', dur: CYCLE,
      path: (s, u): Vec3 => {
        const t = u * CYCLE;
        const bx = pos(Math.min(t, STRIKE)) - span / 2 + s * span + (t > STRIKE ? 0.25 * ease.out(clamp01((t - STRIKE) / sink)) : 0);
        return [bx, surf(bx, t) + 0.12 - (t > STRIKE ? 0.5 * ease.in(clamp01((t - STRIKE) / sink)) : 0), 0.24 + 0.1 * (s - 0.5)];
      },
      head: 1, tail: 0,
      width: (u) => {
        const t = u * CYCLE;
        if (t < t0) return 0;
        return Math.max(least, 0.3) * (1 - ease.in(clamp01((t - STRIKE) / sink)));
      },
      taper: (q) => 1 - 0.7 * Math.abs(2 * q - 1) ** 2, color: ['accent', 'accent', 'core'], alpha: 1, glow: 0.3, segments: 8, close: closing,
    });
  }

  // Foam on the crest: held while the wave stands, thrown up when the branch strikes, and returning as it rebuilds.
  const crest: { shape: 'box'; w: number; h: number; at: Vec2 } = { shape: 'box', w: 1.1 * fx.p.width, h: 0.15, at: [XC, H * 0.92] };
  const foam = {
    name: 'foam', sprite: 'mote' as const, dur: CYCLE, from: crest, life: [0.4, 0.7] as const, dir: Math.PI / 2, spread: 1.2,
    speed: [0.4, 1.6] as const, gravity: 5, drag: 0.8, size: [0.07 / fx.look.chunk ** 0.5, 0.13 / fx.look.chunk ** 0.5] as const,
    sizeOver: fall(0.3), color: ['core', 'primary', 'accent'] as const, alpha: 0.9, alphaOver: fall(0.4), glow: 0.8, close: closing,
    depthOffset: (p: { readonly r: readonly [number, number, number, number] }): number => (p.r[3] - 0.5) * 1.15,
  };
  const dense = fx.p.foam * n;
  if (calm) {
    fx.sprites({ ...foam, at: 0, count: 10 * dense, emit: CYCLE - 0.8 });
  } else {
    fx.sprites({ ...foam, at: 0, count: 14 * dense, emit: STRIKE });
    fx.sprites({
      ...foam, at: STRIKE, count: 22 * dense, emit: 0.18, speed: [1.5, 4] as const, spread: 1.8, life: [0.35, 0.7] as const,
      from: { shape: 'box', w: 1.4 * fx.p.width, h: 0.2, at: [XC, H * 0.9] },
    });
    // Spray falling on the flat water, then the foam coming back as the hump rebuilds.
    fx.sprites({ ...foam, at: STRIKE + 0.2, count: 6 * dense, emit: 0.4, speed: [0.2, 0.8] as const, from: { shape: 'box', w: 2.2 * fx.p.width, h: 0.1, at: [XC + 0.3, 0.08] } });
    fx.sprites({ ...foam, at: 3.2, count: 8 * dense, emit: 0.7 });
  }

  fx.sound('rain', { loop: true, volume: 0.25, pitch: 0.6 });
}

export default defineEffect({
  id: 'ambient.rivers',
  title: 'Rivers, Lakes and Waterfalls',
  category: 'ambient',
  use: 'A river runs over a sunken boulder and stands in a wave: a scenic river, a rapid, a water level. Play it side-on at the water line; stop it when the scene ends.',
  find: {
    en: ['river', 'standing wave', 'rapids', 'white water', 'current', 'boulder', 'stream', 'water', 'river wave'],
    zh: ['河流', '驻波', '激流', '急流', '浪花', '溪流', '水流'],
  },
  events: ['weather.rain'],
  timing: 'sustained',
  duration: CYCLE,
  release: 0.6,
  attack: 0.3,
  extent: 3.5,
  center: [0, 0.6],
  extentMax: 3.7,
  params: {
    height: { default: 1.1, min: 0.3, max: 1.6, about: 'Height of the standing wave above the still water, in units.' },
    width: { default: 1, min: 0.6, max: 1.6, about: 'Width of the hump: 0.6 a short steep wave, 1.6 a long swell.' },
    hinge: { default: 1, min: 0.6, max: 2, about: 'How fast the hump collapses when struck and rebuilds: 0.6 slow and heavy, 2 almost at once.' },
    foam: { default: 1, min: 0, max: 3, about: 'How much foam sits on the crest and flies when it breaks; 0 for none.' },
    flow: { default: 4, min: 2, max: 8, about: 'Dashes of current that cross the river in each 4 second cycle, a whole number.' },
    lanes: { default: 3, min: 1, max: 4, about: 'Lanes of current running through the water, a whole number.' },
    depth: { default: 0.55, min: 0.3, max: 1.1, about: 'Thickness of the water band, in units, and how much of the boulder is covered.' },
  },
  variants: {
    whitewater: {
      about: 'Violent white water: a tall wave, heavy foam and a quick collapse.',
      params: { height: 1.4, foam: 2.5, hinge: 1.8, flow: 7 },
    },
    glacial: {
      about: 'Icy meltwater: a pale blue, slow and heavy wave.',
      colors: ['#8fd8ff', '#2f6fb0', '#e8f8ff'], params: { hinge: 0.65, foam: 0.5, flow: 2 },
    },
    muddy: {
      about: 'A brown flood: thick water, a low swollen hump and little foam.',
      colors: ['#b0844a', '#5e3f1c', '#e8cfa0'], params: { depth: 1, height: 0.55, width: 1.5, foam: 0.4 },
    },
    toxic: {
      about: 'A green chemical stream with fizzing foam and a sluggish wave.',
      colors: ['#a6ff3d', '#2e7a1e', '#e9ff9c'], glow: 1.4, params: { foam: 2, hinge: 0.8 },
    },
  },
  source: 'rivers/standing-wave-hinge',
  build(fx) {
    river(fx, false);
  },
  reduced(fx) {
    river(fx, true);
  },
});
