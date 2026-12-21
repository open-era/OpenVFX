import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Paint, Vec2, Vec3 } from '../../core/types.ts';

type Params = 'span' | 'hang' | 'cells' | 'sag' | 'cord' | 'sway' | 'swings' | 'count' | 'dropSize' | 'formTime' | 'fallSpeed' | 'spray';

const TAU = Math.PI * 2;
/** Height of the top rope above the ground origin at default size. */
const TOP = 3.4;
/** Camera distance of the perspective used to project the 3D net onto the view. */
const FOCUS = 4.8;
/** Seconds each splash ripple on the ground lasts. */
const RIPPLE = 0.46;

interface Drip {
  /** Position along the hem, -1 to 1. */
  a: number;
  /** When within the loop the drop lets go, in seconds. */
  tRel: number;
  /** Fall time from the hem to the ground, in seconds. */
  tFall: number;
  /** When within the loop the drop reaches the ground, in seconds. */
  tLand: number;
  /** When within the loop the bead starts to gather, in seconds. */
  beadAt: number;
  /** Screen point where the drop leaves the hem. */
  hx: number;
  hy: number;
}

function build(fx: Fx<Params>) {
  const { span, hang, cells, sag, cord, sway, swings, count, dropSize, formTime, fallSpeed, spray } = fx.p as Record<Params, number>;
  const period = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced ? 0.22 : 1;
  const spanW = span * k;
  const hangW = hang * k;
  const sagW = sag * k;
  const top = TOP * k;
  const swayAmp = sway * k * calm;
  const cycles = Math.max(1, Math.round(swings));
  const phase = fx.rand.angle();
  const dropR = dropSize * k;
  const g = Math.max(0.5, fallSpeed);
  const solid = fx.look.solid;
  const pixel = fx.look.theme.pixel > 0;
  const lw = cord * k * (pixel ? 1.45 : 1 + 0.22 * solid);
  // Stopping shrinks every layer's size and fades its alpha together, finishing
  // before the release ends, so the flat themes leave no pale ghost behind.
  const shut = (u: number): number => Math.pow(Math.max(0, 1 - u / 0.86), 1.35);

  // ---- The net in space ---------------------------------------------------
  // (a, b): a across the net (-1..1), b from the top rope (0) down the hem (1).
  // The cloth hangs from the rope, sags in the middle and sways in three
  // dimensions: sideways as a pendulum, and forward and back as a wave
  // travelling across the mesh. Every point is projected through a simple
  // perspective camera, so the near belly of the net is drawn larger.
  function surf(a: number, b: number, u: number): Vec3 {
    const aa = Math.max(-1, Math.min(1, a));
    const bb = Math.max(0, Math.min(1, b));
    const t = TAU * cycles * u + phase;
    const x0 = aa * spanW;
    const y0 = top - bb * hangW - sagW * (1 - aa * aa) * Math.pow(bb, 1.15);
    const swing = Math.pow(bb, 1.45);
    const xs = 0.62 * swayAmp * swing * Math.sin(t + 0.35 * aa);
    const z = swayAmp * Math.pow(bb, 1.05)
      * (0.85 * Math.sin(t - 1.2 * aa - 0.55 * bb) + 0.22 * Math.sin(2 * t - 2.1 * aa + 0.5));
    return [x0 + xs, y0, z];
  }
  const project = (p: Vec3): Vec2 => {
    const zc = Math.max(-2, Math.min(2, p[2]));
    const s = FOCUS / (FOCUS - zc);
    return [p[0] * s, p[1] * s];
  };
  const pointAt = (a: number, b: number, u: number): Vec2 => project(surf(a, b, u));

  // Drip schedule: every drop that leaves the hem in one loop, laid out across
  // the hem with seeded jitter so two plays never stamp the same drop.
  const n = Math.max(2, Math.round(count * fx.intensity));
  const drips: Drip[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = -0.87 + 1.74 * ((i + 0.15 + 0.7 * fx.rand.next()) / n);
    const tRel = 0.42 + (period - 1.62) * ((i + 0.2 + 0.6 * fx.rand.next()) / n);
    const rel = pointAt(a, 1, tRel / period);
    const hy = Math.max(0.3 * k, rel[1] - 0.8 * dropR);
    const tFall = Math.sqrt((2 * hy) / g);
    drips.push({ a, tRel, tFall, tLand: tRel + tFall, beadAt: ((tRel - formTime) % period + period) % period, hx: rel[0], hy });
  }

  // ---- Fine spray shaken off the wet net: a 3D cloud of droplets across its
  // whole height and depth, drifting down under gravity. The flat view uses
  // the planar box; a floor-view 3D host fills the sphere around it.
  const cloudY = top - hangW * 0.78;
  const cloudH = hangW * 0.72;
  fx.sprites({
    name: 'mist', sprite: 'mote', rate: spray * fx.intensity, life: [0.5, 1],
    from: { shape: 'box', at: [0, cloudY], w: spanW * 1.7, h: cloudH },
    flight: { from3d: { shape: 'sphere', at: [0, cloudY, 0], r: 0.5 * k }, tilt: -0.35, dragZ: 1.6 },
    dir: -Math.PI / 2, spread: 0.9, speed: [0.04, 0.36],
    gravity: g * 0.34, drag: 1.1,
    size: [dropR * 0.24, dropR * 0.5],
    sizeOver: keys([0, 0.35], [0.22, 1], [0.74, 0.86], [1, 0]),
    color: ['accent', 'core', 'accent'],
    alphaOver: keys([0, 0], [0.18, 0.85], [0.7, 0.75], [1, 0]), glow: 0.24,
    close: { size: shut, alpha: shut },
  });

  // ---- Rope, cords, wet beads, pendant beads and ground ripples: one ribbon run ----
  const ropeSag = 0.05 * k;
  fx.ribbon({
    name: 'rope', dur: period, segments: 14, taper: () => 1, glow: 0.04,
    path: (s, u) => {
      const a = s * 2 - 1;
      const weight = (1 - a * a) * 0.04 * swayAmp;
      const bob = Math.sin(TAU * cycles * u + phase);
      return [a * (spanW + 0.11) + weight * 0.6 * bob, top - ropeSag * (1 - a * a) + weight * bob];
    },
    width: lw * 1.55, color: ['secondary', 'primary', 'secondary'], close: { size: shut, alpha: shut },
  });
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'rope', dur: period, segments: 2, taper: s => 0.62 + 0.38 * Math.sin(Math.PI * s), glow: 0.04,
      path: (s, u) => [side * (spanW + 0.1) + side * 0.035 * (s - 0.5),
        top + 0.13 - s * 0.3 + 0.035 * swayAmp * Math.sin(TAU * cycles * u + phase + side)],
      width: lw * 1.9, color: ['secondary', 'primary'], close: { size: shut, alpha: shut },
    });
  }

  const cols = Math.max(3, Math.round(cells));
  const dCell = (2 * spanW) / cols;
  const band = Math.ceil((spanW + hangW) / dCell) + 1;
  const cordSegs = (len: number): number => Math.max(2, Math.min(9, Math.round(len / 0.32)));
  for (const fam of [1, -1] as const) {
    for (let m = -band; m <= band; m += 1) {
      const c = m * dCell;
      const x0 = fam === 1 ? Math.max(-spanW, c - hangW) : Math.max(-spanW, c);
      const x1 = fam === 1 ? Math.min(spanW, c) : Math.min(spanW, c + hangW);
      if (x1 - x0 > 0.03) {
        const segs = cordSegs(Math.SQRT2 * (x1 - x0));
        const paint: Paint = fam === 1
          ? ['secondary', 'primary', 'accent', 'primary', 'secondary']
          : ['primary', 'secondary', 'accent', 'secondary', 'primary'];
        fx.ribbon({
          name: 'net', dur: period, segments: segs, taper: () => 1, width: lw, color: paint, glow: 0, close: { size: shut, alpha: shut },
          path: (s, u) => {
            const X = x0 + s * (x1 - x0);
            const Y = fam === 1 ? c - X : X - c;
            return pointAt(X / spanW, Y / hangW, u);
          },
        });
      }
    }
  }
  // The stouter rope along the hem follows the swaying edge of the net.
  fx.ribbon({
    name: 'net', dur: period, segments: 18, taper: () => 1, glow: 0.04,
    path: (s, u) => pointAt(s * 2 - 1, 1, u),
    width: lw * 1.7, color: ['primary', 'secondary', 'primary'], close: { size: shut, alpha: shut },
  });

  // Wet beads along the cords, each with a small bright glint.
  const beadCount = Math.min(22, Math.max(7, Math.round(cols * 1.9)));
  for (let j = 0; j < beadCount; j += 1) {
    const a = -0.9 + 1.8 * ((j + 0.25 + 0.5 * fx.rand.next()) / beadCount);
    const b = 0.12 + 0.84 * Math.pow(fx.rand.next(), 0.9);
    const br = dropR * (0.4 + 0.32 * fx.rand.next());
    const ph = fx.rand.angle();
    const pulse = (u: number): number => 0.84 + 0.16 * Math.sin(TAU * cycles * u + ph);
    fx.ribbon({
      name: 'beads', dur: period, segments: 2, taper: s => Math.pow(Math.sin(Math.PI * s), 0.6), glow: 0.14, width: u => 2 * br * pulse(u), close: { size: shut, alpha: shut },
      path: (s, u): Vec2 => {
        const p = pointAt(a, b, u);
        const L = br * pulse(u) * 2.5;
        return [p[0], p[1] - (s - 0.5) * L];
      },
      color: ['accent', 'core', 'accent'],
    });
    fx.ribbon({
      name: 'beads', dur: period, segments: 2, taper: s => Math.pow(Math.sin(Math.PI * s), 0.55), glow: 0.34, width: u => br * 0.9 * pulse(u), close: { size: shut, alpha: shut },
      path: (s, u): Vec2 => {
        const p = pointAt(a, b, u);
        return [p[0] - br * 0.32, p[1] + br * 0.45 - s * br * pulse(u) * 0.95];
      },
      color: 'core',
    });
  }

  // Pendant beads swelling on the hem and ground ripples where drops land.
  const swell = (q: number): number => 0.2 * q + 0.8 * q * q * (3 - 2 * q);
  const activeIn = (u: number, dur: number): number => {
    const lt = u * period;
    return lt > 1e-6 && lt < dur ? 1 : 0;
  };
  for (const dr of drips) {
    fx.ribbon({
      name: 'pearls', at: dr.beadAt, dur: period, segments: 4, glow: 0.16, close: { size: shut, alpha: shut },
      taper: s => Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * s)), 0.55),
      alpha: u => activeIn(u, formTime),
      width: u => {
        const lt = u * period;
        if (!(lt > 1e-6 && lt <= formTime)) return 0;
        const q = lt / formTime;
        const neck = 1 - 0.85 * Math.pow(clamp01((q - 0.9) / 0.1), 2);
        return 2 * dropR * swell(q) * neck;
      },
      path: (s, u): Vec2 => {
        const lt = u * period;
        const tau = ((dr.beadAt + lt) % period + period) % period;
        const H = pointAt(dr.a, 1, tau / period);
        const q = clamp01(lt / formTime);
        const R = dropR * swell(q);
        return [H[0], H[1] - s * R * (1.35 + 0.7 * q ** 4)];
      },
      color: ['accent', 'core', 'accent'],
    });

    // Ripple where the drop lands: a ring lying flat on the ground plane.
    const lx = dr.hx;
    fx.ribbon({
      name: 'splash', space: 'ground', at: dr.tLand, dur: period, segments: 12, taper: () => 1, glow: 0.18, close: { size: shut, alpha: shut },
      alpha: u => activeIn(u, RIPPLE),
      width: u => {
        const q = (u * period) / RIPPLE;
        return q >= 1 ? 0 : lw * 1.15 * Math.pow(1 - q, 1.1);
      },
      path: (s, u): Vec2 => {
        const q = clamp01((u * period) / RIPPLE);
        const R = dropR * (1.25 + 2.9 * (1 - (1 - q) ** 2.2));
        return [lx + R * Math.cos(TAU * s), R * Math.sin(TAU * s)];
      },
      color: 'accent',
    });
  }

  // Falling drops, each with real gravity, and the little spit of droplets at
  // the ring where it hits.
  for (const dr of drips) {
    fx.sprites({
      name: 'drops', at: dr.tRel, dur: period, count: 1, sprite: 'drop', close: { size: shut, alpha: shut },
      from: { shape: 'point', at: [dr.hx, dr.hy] },
      life: dr.tFall + 0.02, speed: 0, gravity: g,
      size: 1.65 * dropR / fx.look.chunk, aspect: 1.22, rot: -Math.PI / 2,
      sizeOver: keys([0, 0.95], [0.5, 1.05], [0.86, 0.92], [1, 0]),
      color: ['accent', 'core', 'accent'], glow: 0.16,
    });
    fx.sprites({
      name: 'splash', at: dr.tLand, dur: period, count: Math.max(1, Math.round(2.2 * fx.intensity)), sprite: 'mote', close: { size: shut, alpha: shut },
      from: { shape: 'point', at: [dr.hx, 0.03] },
      dir: Math.PI / 2, spread: 1.1, speed: [0.3 * k, 0.95 * k], gravity: g * 0.8, drag: 0.5,
      life: [0.16, 0.28], size: [dropR * 0.3, dropR * 0.55],
      sizeOver: u => 1 - u * u, color: ['core', 'accent', 'accent'], glow: 0.2,
    });
  }

  fx.sound('water', { loop: true, volume: 0.22 });
  for (const dr of drips) fx.sound('drip', { at: dr.tRel, volume: 0.1, pitch: 1.18 - 0.2 * dr.a });
}

export default defineEffect({
  id: 'water.swaying-wet-net',
  category: 'water',
  title: 'Swaying wet net dripping water',
  use: 'Place on the ground under a hanging fishing or drying net in a breeze when it sways wet and drips.',
  find: {
    en: ['swaying wet net', 'wet fishing net dripping', 'hanging net swaying in wind', 'rain-soaked net dripping water', 'wet mesh net drip'],
    zh: ['摇晃的湿网滴水', '湿渔网滴水', '挂网摇摆', '渔网水珠滴落', '雨中摇晃的网'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: 3,
  release: 0.5,
  extent: 2.5,
  extentMax: 3.65,
  center: [0, 1.55],
  kind: 'drops',
  objects: ['net', 'rope'],
  elemental: true,
  params: {
    span: { default: 1.85, min: 1.4, max: 2.35, about: 'Half the width of the net between its two tied ends.' },
    hang: { default: 1.9, min: 1.45, max: 2.4, about: 'Drop of the net below its top rope.' },
    cells: { default: 8, min: 5, max: 12, about: 'Number of mesh openings across the net.' },
    sag: { default: 0.38, min: 0.12, max: 0.55, about: 'How far the middle of the hem bellies down below the corners.' },
    cord: { default: 0.06, min: 0.042, max: 0.082, about: 'Thickness of each woven cord.' },
    sway: { default: 0.42, min: 0.12, max: 0.72, about: 'Height of the net swing and its billow in the breeze.' },
    swings: { default: 2, min: 1, max: 4, about: 'Full swings of the net in one loop.' },
    count: { default: 10, min: 5, max: 18, about: 'Drops that let go of the hem in one loop.' },
    dropSize: { default: 0.095, min: 0.06, max: 0.125, about: 'Radius of the beads on the strands and of each falling drop.' },
    formTime: { default: 0.5, min: 0.32, max: 0.72, about: 'Seconds a bead swells on the hem before it lets go.' },
    fallSpeed: { default: 7.5, min: 4.5, max: 11, about: 'Downward acceleration of a freed drop in units per second squared.' },
    spray: { default: 60, min: 25, max: 160, about: 'Fine droplets shaken off the wet mesh per second.' },
  },
  variants: {
    gust: { about: 'A strong gust swings the net hard and shakes loose a heavy fall of drops.', params: { sway: 0.68, swings: 3, count: 15, dropSize: 0.11, spray: 120 }, speed: 1.15 },
    fine: { about: 'A fine taut net holds small beads that drip slowly after a light shower.', params: { cells: 11, sag: 0.16, cord: 0.045, count: 6, dropSize: 0.068, formTime: 0.68, sway: 0.22, spray: 35 }, speed: 0.85 },
    soaked: { about: 'A waterlogged coarse net sags low and pours heavy drips in a downpour.', colors: ['#6fe3ef', '#1b6382', '#a9edf5', '#f2feff'], params: { hang: 2.25, sag: 0.52, cells: 6, cord: 0.078, count: 16, dropSize: 0.12, fallSpeed: 10, spray: 140 } },
    lazy: { about: 'A slow easy sway lets a few large beads fall in still air.', params: { sway: 0.26, swings: 1, count: 5, dropSize: 0.11, formTime: 0.7, fallSpeed: 5.2 }, speed: 0.8 },
  },
  build,
});
