import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'ribs' | 'radius' | 'height' | 'width' | 'spray' | 'bead' | 'fold';

const TAU = Math.PI * 2;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
};
const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 3;

/** Shared builder for the full and reduced-motion plays, so both show the same opening and folding umbrella. */
function umbrella<K extends string>(fx: Fx<K>, calm: boolean): void {
  const p = fx.p as Readonly<Record<Params, number>>;
  const { ribs, radius, height, width, spray, bead, fold } = p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const ribCount = Math.max(3, Math.round(ribs));
  const phase = fx.rand.range(0, TAU);
  const dur = fx.duration;

  const openDur = calm ? 0.34 : 0.46;
  const closeStart = Math.max(openDur + 0.12, fold * dur);
  const closeEnd = 0.93 * dur;
  const foldSpan = Math.max(0.12, closeEnd - closeStart);
  const retractStart = closeStart + foldSpan * 0.58;
  const retractSpan = Math.max(0.1, closeEnd - retractStart);

  const openS = (u: number) => easeOut((u * dur) / openDur);
  const foldS = (u: number) => smooth((u * dur - closeStart) / foldSpan);
  const retractS = (u: number) => smooth((u * dur - retractStart) / retractSpan);
  // The rim drops first as the umbrella folds, the radius pinches in only near the end.
  const radial = (u: number) => (0.12 + 0.88 * openS(u)) * (1 - 0.93 * Math.pow(foldS(u), 2.3));
  const apexY = (u: number) => height * (0.14 + 0.86 * openS(u)) * (1 - 0.34 * foldS(u));
  const rimRatio = (u: number) => 0.38 - 0.365 * smooth(Math.pow(foldS(u), 0.8));
  const head = (u: number) => clamp01(openS(u)) * (1 - 0.95 * retractS(u));
  const fade = (u: number) => smooth((u * dur) / 0.06) * (1 - retractS(u));
  const flow = (u: number) => smooth((u * dur) / 0.08) * (1 - retractS(u));
  const jetWidth = (u: number) => width * k * flow(u);

  // ---- 1. Central water column rising from the nozzle to the umbrella apex.
  fx.ribbon({
    name: 'stem', segments: 18, tail: () => 0, head,
    path: (s, u) => {
      const t = u * dur;
      const y = 0.02 + (apexY(u) - 0.02) * s;
      const sway = 0.024 * height * Math.sin(Math.PI * s) * Math.sin(t * 5.2 + phase) * openS(u) * (1 - foldS(u));
      return [sway, y, 0.55 * sway];
    },
    width: (u) => jetWidth(u) * 0.72,
    taper: (s) => 0.72 + 0.28 * Math.sin(Math.PI * s),
    color: ['accent', 'secondary', 'primary', 'core'],
    alpha: fade,
    glow: 0.22,
  });

  // ---- 2. Curved jets fanning out from the apex into the umbrella canopy, folding down and shut together.
  for (let i = 0; i < ribCount; i++) {
    const az = phase + (i * TAU) / ribCount + fx.rand.range(-0.06, 0.06);
    const reach = fx.rand.range(0.92, 1.06);
    const arch = fx.rand.range(0.9, 1.08);
    const wave = fx.rand.range(0, TAU);
    const ca = Math.cos(az);
    const sa = Math.sin(az);
    fx.ribbon({
      name: 'ribs', segments: 34, tail: () => 0, head,
      path: (s, u) => {
        const t = u * dur;
        const r = radius * radial(u) * reach * s;
        const ap = apexY(u);
        const ry = ap * rimRatio(u);
        let y = ap - (ap - ry) * Math.pow(s, 1.62 * arch);
        y -= 0.07 * ap * Math.pow(s, 4);
        y += 0.028 * ap * Math.sin(Math.PI * s) * Math.sin(t * 7.4 + wave + i * 0.9) * openS(u) * (1 - foldS(u));
        return [r * ca, Math.max(0.02, y), r * sa];
      },
      width: (u) => jetWidth(u) * (i % 2 === 0 ? 1 : 0.85),
      taper: (s) => 0.58 + 0.42 * Math.sin(Math.PI * s),
      alpha: fade,
      color: i % 4 === 0
        ? ['secondary', 'primary', 'accent', 'core']
        : i % 4 === 1
          ? ['primary', 'accent', 'core', 'secondary']
          : i % 4 === 2
            ? ['accent', 'core', 'secondary', 'primary']
            : ['core', 'secondary', 'primary', 'accent'],
      glow: 0.18,
    });
  }

  // ---- 3. Droplet sheet falling off the canopy, born through the cone volume in three dimensions.
  const emitStart = 0.1;
  const maxLife = 0.56;
  const emitEnd = Math.min(closeEnd - 0.1, dur - 0.06 - maxLife);
  const emitDur = Math.max(0.2, emitEnd - emitStart);

  fx.field({
    name: 'curtain', sprite: 'mote', at: emitStart, count: Math.round((spray + 20) * n), emit: emitDur,
    life: [0.42, maxLife],
    from3d: { shape: 'cone', r: radius * 0.96, h: height * 0.66, at: [0, height * 0.94, 0] },
    dir: -Math.PI / 2,
    speed: calm ? [0.22, 0.78] : [0.5, 1.9],
    gravity: calm ? 2.2 : 4.6, drag: calm ? 1.0 : 0.55, dragZ: calm ? 1.0 : 0.65,
    size: [bead * 0.55 * k, bead * 1.2 * k],
    aspect: [1.25, 2.1], rot: 'velocity',
    sizeOver: (u) => (0.55 + 0.45 * smooth(u / 0.18)) * (1 - smooth((u - 0.68) / 0.32)),
    alphaOver: keys([0, 0], [0.08, 1], [0.7, 0.88], [0.9, 0.3], [1, 0]),
    color: ['core', 'accent', 'secondary', 'primary'],
    glow: 0.34,
    flow: { strength: 0.08, z: 0.06, scale: 0.55, scroll: 0.8 },
  });

  // ---- 4. Fine spray jetting up from the nozzle along an inner cone, curving back inside the umbrella.
  fx.field({
    name: 'spray', sprite: 'mote', at: emitStart + 0.04, count: Math.round(spray * 0.75 * n), emit: emitDur,
    life: [0.36, 0.54],
    from3d: { shape: 'cone', r: radius * 0.56, h: height * 0.86, at: [0, 0.05, 0] },
    speed: calm ? [0.8, 1.6] : [1.8, 3.6],
    gravity: calm ? 2.4 : 4.2, drag: calm ? 1.1 : 0.7, dragZ: calm ? 1.1 : 0.7,
    size: [bead * 0.45 * k, bead * 1.0 * k],
    aspect: [1.15, 1.9], rot: 'velocity',
    sizeOver: (u) => (0.55 + 0.45 * smooth(u / 0.18)) * (1 - smooth((u - 0.62) / 0.38)),
    alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.84], [0.86, 0.25], [1, 0]),
    color: ['core', 'primary', 'secondary', 'accent'],
    glow: 0.32,
    flow: { strength: 0.1, z: 0.08, scale: 0.5, scroll: 0.9 },
  });

  // ---- 5. Ground contact: a ripple on the floor under the canopy that pinches in with it.
  const rq = radius * 0.86;
  const rw = (w: number) => w / rq;
  fx.shape(ring, {
    name: 'ripples', space: 'ground', pos: [0, 0], size: rq,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.35,
    alpha: keys([0, 0], [0.07, 0.85], [0.7, 0.7], [0.84, 0.25], [0.9, 0], [1, 0]),
    p: {
      radius: (u: number) => {
        const t = Math.max(0, u * dur - 0.04);
        const open = easeOut(t / openDur);
        const folded = smooth((t - closeStart) / foldSpan);
        const rr = radius * 0.64 * (0.12 + 0.88 * open) * (1 - 0.93 * Math.pow(folded, 2.3));
        return clamp01(rr / rq);
      },
      width: keys([0, 0], [0.06, rw(0.085 * k)], [0.5, rw(0.11 * k)], [0.74, rw(0.14 * k)], [0.9, 0], [1, 0]),
      bloom: 1.1,
    },
  });

  // ---- 6. Ground contact: a floor ripple spreading from the nozzle as the jets first hit the floor.
  const rq2 = radius * 0.72;
  const rw2 = (w: number) => w / rq2;
  fx.shape(ring, {
    name: 'ripples', space: 'ground', pos: [0, 0], at: 0.04, dur: calm ? 1.0 : 0.78,
    size: rq2,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.28,
    alpha: keys([0, 0], [0.08, 0.8], [0.62, 0.45], [1, 0]),
    p: {
      radius: keys([0, 0.06], [0.45, 0.58], [1, 0.82]),
      width: keys([0, 0], [0.06, rw2(0.1 * k)], [0.55, rw2(0.06 * k)], [1, 0]),
      bloom: 1,
    },
  });

  fx.sound('splash', { at: 0.06, volume: 0.65, pitch: 1.05 });
  fx.sound('water', { at: closeStart, volume: calm ? 0.32 : 0.45, pitch: 0.9 });
  fx.sound('drip', { at: closeEnd - 0.12, volume: 0.3, pitch: 1.2 });
}

export default defineEffect({
  id: 'water.closing-umbrella-spray',
  title: 'Closing umbrella spray',
  category: 'water',
  use: 'Play at a ground fountain nozzle to throw curved water jets out into an umbrella canopy, then fold the canopy shut as the spray drains onto the floor.',
  find: {
    en: ['closing umbrella spray', 'umbrella shaped water jets', 'curved water jets folding shut', 'folding fountain canopy', 'closing fountain umbrella'],
    zh: ['收拢的伞形水花', '弧形水柱伞', '伞状喷泉收拢', '闭合伞形喷水'],
  },
  events: ['water.splash', 'spawn'],
  timing: 'once',
  duration: 2.4,
  center: [0, 1.15],
  extent: 2.15,
  extentMax: 2.85,
  kind: 'spray',
  objects: [],
  elemental: true,
  params: {
    ribs: { default: 7, min: 4, max: 9, about: 'Number of curved water jets fanning out into the umbrella.' },
    radius: { default: 1.55, min: 1.05, max: 2.05, about: 'Radius of the open umbrella canopy in units.' },
    height: { default: 2.1, min: 1.45, max: 2.55, about: 'Height of the umbrella apex above the nozzle.' },
    width: { default: 0.16, min: 0.09, max: 0.22, about: 'Thickness of each curved jet in units.' },
    spray: { default: 170, min: 70, max: 270, about: 'Number of droplets thrown off the canopy and up from the nozzle.' },
    bead: { default: 0.075, min: 0.05, max: 0.1, about: 'Typical radius of a free water drop.' },
    fold: { default: 0.52, min: 0.36, max: 0.68, about: 'Share of the play after which the umbrella folds closed.' },
  },
  variants: {
    wide: {
      about: 'A broad, low canopy of many thick jets that holds open longer before folding.',
      colors: ['#22d3ee', '#0b5cab', '#9ff4ff', '#f0ffff'],
      params: { ribs: 9, radius: 2, height: 1.75, width: 0.2, fold: 0.6 },
    },
    mist: {
      about: 'A tall, narrow umbrella of fine mist and thin jets that folds early.',
      colors: ['#7dd3fc', '#2563eb', '#bae6fd', '#f8fbff'],
      params: { ribs: 5, radius: 1.25, height: 2.45, width: 0.095, spray: 265, bead: 0.052, fold: 0.4 },
    },
    golden: {
      about: 'Thick golden jets that hang open late and close slowly.',
      colors: ['#ffd700', '#d97706', '#ffb347', '#fff4c2'],
      params: { ribs: 8, radius: 1.6, height: 2.35, width: 0.205, spray: 200, bead: 0.085, fold: 0.67 },
    },
    mini: {
      about: 'A small quick umbrella that closes almost at once.',
      scale: 0.68,
      colors: ['#40e0d0', '#0f766e', '#a7f3d0', '#f0fdfa'],
      params: { ribs: 5, radius: 1.08, height: 1.5, width: 0.11, spray: 90, bead: 0.06, fold: 0.37 },
    },
  },
  build(fx) {
    umbrella(fx, false);
  },
  reduced(fx) {
    umbrella(fx, true);
  },
});
