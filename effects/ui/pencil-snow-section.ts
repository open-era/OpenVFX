import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { snowBand } from '../../shapes/pencil-snow-section.ts';

type Params = 'width' | 'height' | 'crust' | 'slope' | 'wobble' | 'hatch' | 'pencil' | 'drawTime' | 'flakes';

const DURATION = 2.65;
const START = 0.04;
const LIFT = 0.42;
const REVEAL = 1.08;
const SIDE = 0.94;
const Y_TOP = 0.68;
const Y_POWDER = 0.28;
const Y_SLAB = 0.02;
const Y_BOTTOM = -0.86;

// The section's layer boundaries in the band shape's normalized -1..1 height, mirrored from the shader.
function edgeAt(x: number, base: number, which: number, slope: number, wobble: number, phase: number): number {
  const ph = phase * TAU;
  const w = wobble;
  const s = slope * x;
  if (which === 0) {
    const dome = 0.028 * Math.cos(1.9 * x + 0.6 * ph) + 0.016 * Math.sin(4.3 * x + 0.37 * ph);
    return base + s + dome + w * (0.58 * Math.sin(3.3 * x + ph) + 0.30 * Math.sin(6.9 * x - 1.7 * ph) + 0.16 * Math.sin(11.7 * x + 2.3 * ph));
  }
  if (which === 1) {
    return base + s + w * (0.55 * Math.sin(3.9 * x + 1.1 * ph) + 0.32 * Math.sin(7.3 * x - 1.4 * ph) + 0.18 * Math.sin(12.1 * x + 0.8 * ph));
  }
  if (which === 2) {
    return base + s + w * (0.50 * Math.sin(4.4 * x + 0.5 * ph) + 0.34 * Math.sin(8.1 * x + 1.8 * ph) + 0.16 * Math.sin(13.3 * x - 2.2 * ph));
  }
  if (which === 3) {
    return base + s + w * (0.52 * Math.sin(3.5 * x - 0.7 * ph) + 0.30 * Math.sin(6.7 * x + 1.3 * ph) + 0.18 * Math.sin(11.1 * x + 2.5 * ph));
  }
  return base + 0.25 * s + w * (0.22 * Math.sin(5.1 * x + ph));
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { width, height, crust, slope, wobble, hatch, pencil, drawTime, flakes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, 1);

  // Quad half-sizes: the cut block spans `width` units across its sides and `height` units from ground cut to surface.
  const W = (width / 2) * k / SIDE;
  const H = height * k / 1.54;

  const drawEnd = START + drawTime;
  const vanishStart = Math.min(DURATION - 0.52, drawEnd + 0.55);
  const vanishDur = 0.40;

  const topBase = [Y_TOP, Y_POWDER, Y_SLAB, Y_SLAB - crust];
  const botBase = [Y_POWDER, Y_SLAB, Y_SLAB - crust, Y_BOTTOM];
  const tPowder = Y_TOP - Y_POWDER;
  const tSlab = Y_POWDER - Y_SLAB;
  const tCrust = crust;
  const total = tPowder + tSlab + tCrust + (Y_SLAB - crust - Y_BOTTOM);
  const cum = [0, tPowder / total, (tPowder + tSlab) / total, (tPowder + tSlab + tCrust) / total, 1];

  const rAt = (t: number): number => clamp01((t - START) / drawTime);
  const progress = (i: number, t: number): number => clamp01((rAt(t) - cum[i]!) / (cum[i + 1]! - cum[i]!));
  const alive = (u: number): number => 1 - ease.inOut(clamp01((u * DURATION - vanishStart) / vanishDur));

  // ---- the layered snow section, four strata filling in turn as the pencil lead passes over them
  const bands: readonly {
    name: string; kind: number; z: number; c0: 'core' | 'primary' | 'secondary' | 'accent'; c1: 'core' | 'primary' | 'secondary' | 'accent';
    c2: 'core' | 'primary' | 'secondary' | 'accent';
  }[] = [
    { name: 'powder', kind: 0, z: 0.1, c0: 'core', c1: 'accent', c2: 'primary' },
    { name: 'slab', kind: 1, z: 0, c0: 'primary', c1: 'core', c2: 'secondary' },
    { name: 'crust', kind: 2, z: 0.06, c0: 'accent', c1: 'core', c2: 'secondary' },
    { name: 'hoar', kind: 3, z: -0.04, c0: 'secondary', c1: 'accent', c2: 'primary' },
  ];
  for (let i = 0; i < bands.length; i += 1) {
    const band = bands[i]!;
    const dir = i % 2 === 0 ? 1 : -1;
    fx.shape(snowBand, {
      name: band.name, dur: DURATION, pos: [0, 0, band.z], facing: 'upright', size: [W, H],
      color: band.c0, color2: band.c1, color3: band.c2, glow: 0.15,
      alpha: alive,
      p: {
        kind: band.kind, yTop: topBase[i]!, yBot: botBase[i]!, slope, wobble, phase, dir, hatch,
        prog: (u) => progress(i, u * DURATION), line: 0.032,
      },
    });
  }

  // ---- the pencil: a short stub held at the lead, riding the reveal front
  const L = 0.92 * k * pencil;
  const wB = 0.225 * k * pencil;
  const midV = (i: number, xn: number): number => {
    const cx = Math.max(-SIDE, Math.min(SIDE, xn));
    const top = edgeAt(cx, topBase[i]!, i, slope, wobble, phase);
    const bot = edgeAt(cx, botBase[i]!, i + 1, slope, wobble, phase);
    return 0.5 * (top + bot);
  };
  const bandAt = (r: number): number => {
    for (let i = 0; i < 3; i += 1) if (r < cum[i + 1]!) return i;
    return 3;
  };
  const pose = (t: number): { x: number; y: number; z: number; ang: number; lean: number; scale: number } => {
    const r = rAt(t);
    const i = bandAt(r);
    const local = progress(i, t);
    const dir = i % 2 === 0 ? 1 : -1;
    const xn = dir > 0 ? -REVEAL + 2 * REVEAL * local : REVEAL - 2 * REVEAL * local;
    let vn = midV(i, xn);
    let pz = bands[i]!.z + 0.08;
    if (i > 0 && local < 0.10) {
      const blend = ease.inOut(local / 0.10);
      vn = midV(i - 1, xn) + (vn - midV(i - 1, xn)) * blend;
      pz = bands[i - 1]!.z + 0.08 + (pz - (bands[i - 1]!.z + 0.08)) * blend;
    }
    let px = W * xn;
    let py = H * vn;
    let scale = t < 0.08 ? ease.outBack(clamp01(t / 0.08)) : 1;
    const liftQ = clamp01((t - drawEnd) / LIFT);
    if (t > drawEnd) {
      px += 0.30 * k * ease.out(liftQ);
      py += 0.46 * k * ease.out(liftQ);
      pz += 0.45 * k * ease.out(liftQ);
      scale = 1 - ease.in(liftQ);
    }
    const hand = calm ? 0 : 0.075 * Math.sin(t * 12 + phase * TAU) * (1 - 0.6 * liftQ);
    return { x: px, y: py, z: pz, ang: 1.14 + hand, lean: 0.48 + hand * 0.5, scale };
  };
  const facet = (color: 'ink' | 'core' | 'primary' | 'secondary' | 'accent',
    s0: number, s1: number, acc: number, wf: number, taper: (s: number) => number): void => {
    const zLayer = color === 'ink' ? -0.02 : (acc !== 0 ? 0.015 : 0);
    fx.ribbon({
      name: 'pencil', dur: DURATION, segments: 2, color, glow: 0,
      path: (s, u) => {
        const p = pose(u * DURATION);
        const along = L * (s0 + (s1 - s0) * s);
        const across = wB * acc;
        const nx = -Math.sin(p.ang);
        const ny = Math.cos(p.ang);
        return [
          p.x + along * Math.cos(p.ang) + across * nx,
          p.y + along * Math.sin(p.ang) + across * ny,
          p.z + along * p.lean + zLayer,
        ];
      },
      width: (u) => wB * wf * pose(u * DURATION).scale,
      alpha: (u) => Math.min(1, pose(u * DURATION).scale),
      taper,
    });
  };
  const unit = (): number => 1;
  const roundEnd = (s: number): number => {
    if (s < 0.90) return 1;
    const e = (s - 0.90) / 0.10;
    return Math.sqrt(Math.max(0, 1 - e * e));
  };
  const coneTaper = (s: number): number => Math.pow(Math.max(0, s), 0.85);
  const eraserTaper = (s: number): number => {
    const e = Math.max(0, (s - 0.42) / 0.58);
    return Math.sqrt(Math.max(0, 1 - e * e));
  };
  // Ink silhouette first, then the sharpened wood, graphite lead, painted body and its facets.
  facet('ink', 0, 0.285, 0, 1.16, coneTaper);
  facet('ink', 0.25, 0.995, 0, 1.16, roundEnd);
  facet('secondary', 0, 0.095, 0, 0.44, coneTaper);
  facet('core', 0.06, 0.265, 0, 0.88, coneTaper);
  facet('primary', 0.255, 0.80, 0, 0.88, unit);
  facet('core', 0.26, 0.79, 0.29, 0.28, unit);
  facet('secondary', 0.26, 0.79, -0.27, 0.30, unit);
  facet('core', 0.798, 0.884, 0, 1.04, unit);
  facet('secondary', 0.798, 0.814, 0, 1.04, unit);
  facet('accent', 0.878, 1.0, 0, 0.98, eraserTaper);

  // ---- loose crystals puffing off the fresh surface when the last layer is finished
  const surfaceAt = (xn: number): number => H * edgeAt(xn, Y_TOP, 0, slope, wobble, phase);
  const lifeMax = Math.min(0.72, Math.max(0.28, DURATION - 0.16 - drawEnd));
  fx.sprites({
    name: 'flakes', at: drawEnd, sprite: 'mote', count: Math.max(1, Math.round(flakes * fx.intensity)),
    from: { shape: 'line', from: [-W * 0.86, surfaceAt(-0.86)], to: [W * 0.86, surfaceAt(0.86)] },
    dir: Math.PI / 2, spread: 1.5, speed: [0.5, 1.7], gravity: 3.2, drag: 0.5,
    life: [0.30, lifeMax], size: [0.035, 0.075], sizeOver: (u) => 1 - 0.25 * u,
    color: ['core', 'primary'],
    alphaOver: (u) => Math.min(1, u / 0.12) * (1 - clamp01((u - 0.6) / 0.4)),
    glow: 0.8,
    depthOffset: (p) => bands[0]!.z + (p.r[3] - 0.5) * 0.9 * (0.25 + 0.75 * p.u),
  });

  fx.sound('click', { at: 0.02, volume: 0.7 });
  fx.sound('sweep', { at: 0.06, volume: 0.55 });
  fx.sound('sparkle', { at: drawEnd, volume: 0.55 });
}

export default defineEffect({
  id: 'ui.pencil-snow-section',
  title: 'Pencil drawing a layered snow section',
  category: 'ui',
  use: 'Play at the centre of a survey panel or level diagram to sketch a cutaway snowpack section layer by layer with a pencil.',
  find: {
    en: ['pencil drawing layered snow section', 'snowpack cross section sketch', 'hand drawn snow layers cutaway', 'pencil cutaway snow strata', 'snow layering diagram'],
    zh: ['铅笔画分层积雪剖面', '手绘雪层剖面图', '积雪分层素描'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: DURATION,
  extent: 2.2, extentMax: 2.85,
  kind: 'trace', objects: ['pencil'],
  params: {
    width: { default: 2.9, min: 2.0, max: 3.7, about: 'Width of the snow section in game units.' },
    height: { default: 2.15, min: 1.6, max: 2.75, about: 'Height of the snow section from ground cut to surface.' },
    crust: { default: 0.22, min: 0.14, max: 0.34, about: 'Thickness of the glossy ice crust band inside the section.' },
    slope: { default: 0.08, min: -0.16, max: 0.18, about: 'Tilt of the snow layers across the section; 0 draws level strata.' },
    wobble: { default: 0.03, min: 0, max: 0.05, about: 'Hand-drawn wobble in the layer boundaries; 0 draws ruled lines.' },
    hatch: { default: 24, min: 12, max: 36, about: 'Density of the hatching and grains in each snow layer.' },
    pencil: { default: 1, min: 0.72, max: 1.28, about: 'Size of the pencil drawing the section.' },
    drawTime: { default: 1.5, min: 0.9, max: 1.9, about: 'Seconds the pencil takes to sweep through the layers.' },
    flakes: { default: 16, min: 4, max: 24, about: 'Loose snow crystals that puff off the finished surface.' },
  },
  variants: {
    frostCore: {
      about: 'A deep blue ice study with a thin bright crust and steeper tilted layers.',
      params: { crust: 0.15, hatch: 32, slope: 0.16 },
      colors: ['#5cc8ff', '#103a78', '#ffb35c'],
    },
    charcoal: {
      about: 'A bold white-on-black charcoal sketch with sparse heavy hatching.',
      params: { wobble: 0.048, hatch: 16, pencil: 1.22, slope: -0.1 },
      colors: ['#f2f2f2', '#9aa0a6', '#ffd166'],
    },
    mini: {
      about: 'A small quick sketch note with no snow puff at the end.',
      params: { width: 2.1, height: 1.65, drawTime: 0.95, pencil: 0.82, hatch: 16, flakes: 4 },
      parts: { flakes: { off: true } },
    },
    nightSurvey: {
      about: 'A large slow moonlit survey with a heavy crust and many drifting crystals.',
      params: { width: 3.5, height: 2.6, crust: 0.32, slope: -0.14, wobble: 0.045, hatch: 32, drawTime: 1.85, pencil: 1.24, flakes: 20 },
      colors: ['#b388ff', '#4a2c8f', '#6ef7ff'],
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
