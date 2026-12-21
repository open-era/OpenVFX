import { defineEffect, ease, keys, TAU, clamp01 } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paperBag } from '../../shapes/paper-bag.ts';

type Params = 'width' | 'height' | 'bulge' | 'wrinkle' | 'rise' | 'hold' | 'streams' | 'shine' | 'puff';

const DUR = 3;

type P2 = readonly [number, number];

/** Cubic bezier through p0..p3 at s. */
function bez(s: number, p0: P2, p1: P2, p2: P2, p3: P2): [number, number] {
  const m = 1 - s;
  const a = m * m * m;
  const b = 3 * m * m * s;
  const c = 3 * m * s * s;
  const d = s * s * s;
  return [p0[0] * a + p1[0] * b + p2[0] * c + p3[0] * d, p0[1] * a + p1[1] * b + p2[1] * c + p3[1] * d];
}

/** Both the full-motion and reduced-motion versions share this builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, height, bulge, wrinkle, rise, hold, streams, shine, puff } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0 ? 1 : 0;
  // One seeded offset for the paper creases, drawn up front so every play differs and restyling never shifts it.
  const seed = fx.rand.next() * TAU;

  const unitW = 1.15 * width * k;
  const unitH = 1.25 * height * k;
  const appearDur = 0.15;
  const inflateStart = 0.06;
  const inflateEnd = inflateStart + rise;
  const releaseAt = inflateEnd + hold;
  const deflateDur = 0.5;
  const deflateEnd = releaseAt + deflateDur;
  const outStart = DUR - 0.44;
  const outEnd = DUR - 0.09;

  // How full of air the bag is at time t, in seconds: flat, swelling, held taut, then slack again.
  const puffAt = (t: number): number => {
    if (t <= inflateStart) return 0;
    if (t < inflateEnd) return ease.outCubic((t - inflateStart) / rise);
    if (t < releaseAt) {
      const s = (t - inflateEnd) / Math.max(1e-3, hold);
      const wob = calm ? 0 : 0.035 * Math.sin(s * Math.PI * 2) * (1 - s);
      return 1 + wob;
    }
    if (t < deflateEnd) {
      const s = (t - releaseAt) / deflateDur;
      return 1 - 0.92 * ease.outCubic(s);
    }
    const s = Math.max(0, t - deflateEnd);
    const settle = calm ? 0 : 0.025 * Math.sin(s * 2.8) * Math.exp(-0.9 * s);
    return 0.08 + settle;
  };
  const appear = (t: number): number => (t <= 0 ? 0 : ease.outBack(clamp01(t / appearDur)));
  const exit = (t: number): number => 1 - ease.inOut(clamp01((t - outStart) / (outEnd - outStart)));

  const sx = (u: number): number => {
    const t = u * DUR;
    return unitW * appear(t) * exit(t) * (1 - 0.03 * clamp01(puffAt(t)));
  };
  const sy = (u: number): number => {
    const t = u * DUR;
    return unitH * appear(t) * exit(t) * (1 - 0.04 * clamp01(puffAt(t)));
  };
  const mouthAt = (t: number): number =>
    (0.61 - 0.035 * clamp01(puffAt(t))) * unitH * appear(t) * exit(t) * (1 - 0.04 * clamp01(puffAt(t)));

  const shared = {
    puff: (u: number) => puffAt(u * DUR),
    wrinkle,
    bulge,
    shine,
    seed,
    solid: flat,
  };

  // ---- the paper sack: body, creases and the taut sheen across the bulge
  fx.shape(paperBag, {
    name: 'bag', size: [sx, sy], color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...shared, pass: 0 },
  });
  fx.shape(paperBag, {
    name: 'folds', size: [sx, sy], color: 'accent', color2: 'secondary', color3: 'primary',
    p: { ...shared, pass: 1 },
  });
  fx.shape(paperBag, {
    name: 'sheen', size: [sx, sy], color: 'core', color2: 'accent', color3: 'primary',
    p: {
      ...shared, pass: 2,
      sweep: (u: number) => ease.inOut(clamp01((u * DUR - inflateStart * 1.5) / (rise + hold + 0.3))),
    },
  });

  // ---- breath: curling streams of air drawn into the open mouth while it fills
  const streamTotal = Math.max(2, Math.round(streams));
  const streamShown = calm ? Math.max(1, Math.ceil(streamTotal / 2)) : streamTotal;
  const slots = Math.max(1, Math.ceil(streamTotal / 2));
  const streamSeeds: Array<[number, number, number]> = [];
  for (let i = 0; i < streamTotal; i += 1) {
    streamSeeds.push([fx.rand.next(), fx.rand.next(), fx.rand.next()]);
  }
  for (let i = 0; i < streamShown; i += 1) {
    const rank = Math.floor(i / 2);
    const spread = slots > 1 ? rank / (slots - 1) : 0.5;
    const seedI = streamSeeds[i] as [number, number, number];
    const r1 = seedI[0];
    const r2 = seedI[1];
    const r3 = seedI[2];
    const order = (((i * 0.618 + r3 * 0.31) % 1) + 1) % 1;
    const sstart = 0.08 + order * rise * 0.45;
    const sdur = Math.max(0.4, rise * 0.58);
    const sw = unitW * (0.11 + 0.05 * r1);
    const theta = Math.PI * (0.08 + 0.84 * ((((i * 0.618 + r1 * 0.37) % 1) + 1) % 1));
    const r0 = unitW * (0.45 + 0.24 * spread + 0.15 * r2);
    const sweepAng = 0.85 + 0.5 * r3;
    fx.ribbon({
      name: 'breath',
      at: sstart,
      dur: sdur,
      path: (s, u) => {
        const t = sstart + u * sdur;
        const pf = clamp01(puffAt(t));
        const scy = appear(t) * exit(t) * (1 - 0.04 * pf);
        const scx = appear(t) * exit(t) * (1 - 0.03 * pf);
        const my = (0.61 - 0.035 * pf) * unitH * scy;
        // A short spiral curling around the mouth and drawn down into it.
        const C: P2 = [0, my - 0.04 * unitH * scy];
        const R = r0 * scx;
        const ring = (ang: number, rad: number): P2 => [C[0] + Math.cos(ang) * rad, C[1] + Math.sin(ang) * rad * 0.82];
        const ap0 = ring(theta, R);
        const ap1 = ring(theta - sweepAng * 0.34, R * 0.96);
        const ap2 = ring(theta - sweepAng * 0.7, R * 0.58);
        const mp0 = ring(theta - sweepAng, R * 0.14);
        const wig = 0.035 * unitW * Math.sin(s * TAU * 1.5 + r1 * TAU) * Math.sin(Math.PI * s);
        const pt = bez(s, ap0, ap1, ap2, mp0);
        return [pt[0] + Math.cos(theta + 1.57) * wig, pt[1] + Math.sin(theta + 1.57) * wig];
      },
      width: (u) => sw * Math.pow(Math.sin(Math.PI * u), 0.5),
      head: (u) => ease.out(clamp01(u * 1.6)),
      tail: (u) => ease.inOut(clamp01((u - 0.16) / 0.84)),
      taper: (s) => 0.1 + 0.9 * Math.pow(Math.sin(Math.PI * s), 0.7),
      color: ['primary', 'core', 'accent'],
      glow: 0.45,
    });
  }

  // ---- puff: escaping air wisps and paper flecks shaken loose when the bag lets go
  const wispTotal = Math.max(1, Math.round(3.5 * puff));
  const wispShown = calm ? Math.max(1, Math.round(1.8 * puff)) : wispTotal;
  const wispSeeds: Array<[number, number, number]> = [];
  for (let j = 0; j < wispTotal; j += 1) {
    wispSeeds.push([fx.rand.next(), fx.rand.next(), fx.rand.next()]);
  }
  for (let j = 0; j < wispShown; j += 1) {
    const seedJ = wispSeeds[j] as [number, number, number];
    const r1 = seedJ[0];
    const r2 = seedJ[1];
    const r3 = seedJ[2];
    const frac = (j + 0.5) / wispTotal;
    const ang = (frac - 0.5) * 2 * (0.85 + 0.18 * r1);
    const dx = Math.sin(ang);
    const dy = Math.cos(ang);
    const wstart = releaseAt + 0.02 + 0.07 * r2;
    const wdur = 0.5 + 0.16 * r3;
    const ww = unitW * (0.075 + 0.045 * r1) * (0.7 + 0.35 * puff);
    fx.ribbon({
      name: 'puff',
      at: wstart,
      dur: wdur,
      path: (s, u) => {
        const t = wstart + u * wdur;
        const pnow = clamp01(puffAt(t));
        const my = mouthAt(t);
        const mx = dx * 0.10 * unitW + 0.03 * unitW * (r1 - 0.5);
        const p0: P2 = [mx, my - 0.03 * unitH];
        const p1: P2 = [mx + dx * 0.20 * unitW, my + unitH * (0.14 + 0.08 * pnow) * dy];
        const p2: P2 = [
          mx + dx * 0.46 * unitW,
          my + unitH * (0.24 + 0.12 * pnow) * dy + 0.06 * unitH * (r3 - 0.5),
        ];
        const p3: P2 = [
          mx + dx * 0.72 * unitW * (0.85 + 0.3 * pnow) + 0.06 * unitW * (r2 - 0.5),
          my + unitH * (0.30 + 0.18 * pnow) * dy + 0.10 * unitH * (r2 - 0.5),
        ];
        return bez(s, p0, p1, p2, p3);
      },
      width: (u) => ww * Math.pow(Math.sin(Math.PI * u), 0.7),
      head: (u) => ease.outCubic(clamp01(u * 1.6)),
      tail: (u) => ease.inOut(clamp01((u - 0.25) / 0.75)),
      taper: (s) => 0.2 + 0.8 * Math.sin(Math.PI * s),
      color: ['core', 'primary', 'accent'],
      glow: 0.3,
    });
  }
  // A brief soft cloud of escaping air that floats a little upward.
  const nPuffs = Math.max(1, Math.round(5 * puff * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'puff',
    at: releaseAt + 0.02,
    sprite: 'puff',
    count: nPuffs,
    from: { shape: 'point', at: [0, mouthAt(releaseAt) + 0.04 * unitH] },
    dir: Math.PI / 2,
    spread: 1.25,
    speed: [0.12 * unitH, 0.42 * unitH],
    gravity: -1.6,
    drag: 1.8,
    life: [0.42, 0.68],
    size: [0.11 * k, 0.2 * k],
    sizeOver: keys([0, 0.3], [0.22, 1], [0.68, 0.95], [1, 0]),
    color: ['primary', 'core', 'accent'],
    glow: 0.45,
  });
  const nFlecks = Math.max(1, Math.round(11 * puff * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'puff',
    at: releaseAt,
    sprite: 'mote',
    count: nFlecks,
    from: { shape: 'point', at: [0, mouthAt(releaseAt)] },
    dir: Math.PI / 2,
    spread: 1.35,
    speed: [0.45 * unitH, 0.95 * unitH],
    gravity: 4.2,
    drag: 1.2,
    life: [0.42, 0.78],
    size: [0.05 * k, 0.1 * k],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.62, 0.95], [1, 0]),
    color: ['accent', 'primary', 'core'],
    glow: 0.3,
  });

  fx.sound('whoosh', { at: inflateStart, volume: 0.5, pitch: 1.15 });
  fx.sound('hiss', { at: releaseAt, volume: 0.45, pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.inflating-paper-bag',
  title: 'Inflating paper bag',
  category: 'ambient',
  use: 'Play at a prop or pickup as a crumpled paper bag fills with air, bulges taut and then settles flat.',
  find: {
    en: [
      'inflating paper bag',
      'paper bag puffing up',
      'bulging paper sack',
      'folded paper bag filled with air',
      'paper bag bulge',
    ],
    zh: ['充气的纸袋', '纸袋鼓起', '纸袋膨胀变形', '折叠纸袋鼓起来'],
  },
  events: ['spawn', 'item.drop'],
  timing: 'once',
  duration: DUR,
  extent: 1.55,
  extentMax: 1.9,
  kind: 'deform',
  objects: ['bag', 'folds'],
  params: {
    width: { default: 1, min: 0.72, max: 1.34, about: 'Width of the paper bag relative to its usual size.' },
    height: { default: 1, min: 0.76, max: 1.28, about: 'Height of the paper bag relative to its usual size.' },
    bulge: { default: 0.85, min: 0.45, max: 1, about: 'How far the belly of the bag swells outward with air.' },
    wrinkle: { default: 1, min: 0.4, max: 1.7, about: 'Depth of the paper creases and crinkles across the bag.' },
    rise: { default: 0.95, min: 0.6, max: 1.15, about: 'Seconds the bag takes to fill with air before it holds.' },
    hold: { default: 0.5, min: 0.18, max: 0.72, about: 'Seconds the full bag stays swollen before the air escapes.' },
    streams: { default: 6, min: 2, max: 10, about: 'Number of air streams drawn into the open mouth.' },
    shine: { default: 1, min: 0.4, max: 1.6, about: 'Size of the taut highlight across the bulge.' },
    puff: { default: 1, min: 0.35, max: 1.8, about: 'Amount of escaping air and paper flecks as it deflates.' },
  },
  variants: {
    kraft: {
      about: 'A warm brown kraft paper bag with deep creases and a bigger breath of escaping air.',
      colors: ['#c98a45', '#7d4b25', '#f0c77a', '#fff0d0'],
      params: { wrinkle: 1.2, bulge: 0.94, streams: 7, puff: 1.15, shine: 1.05 },
    },
    bakery: {
      about: 'A slim cream bakery bag that fills quickly and settles into crisp light creases.',
      colors: ['#efe6d2', '#8f8268', '#d9a94e', '#fff8e8'],
      params: { width: 0.84, height: 1.08, bulge: 0.7, wrinkle: 0.68, rise: 0.7, hold: 0.3, streams: 4, shine: 1.35, puff: 0.8 },
    },
    blowout: {
      about: 'A giant over-inflated bag that bulges hard, creases deep and lets out a forceful puff.',
      params: { width: 1.28, height: 1.22, bulge: 1, wrinkle: 1.6, hold: 0.68, streams: 10, shine: 1.5, puff: 1.7 },
    },
    quiet: {
      about: 'A small blue bag that puffs softly with a thin thread of air and a quiet settle.',
      colors: ['#7f93b8', '#2d3f63', '#cfd8ec'],
      params: { width: 0.86, height: 0.88, bulge: 0.6, wrinkle: 0.55, rise: 1.08, hold: 0.62, streams: 3, shine: 0.8, puff: 0.42 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
