import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { downTuft } from '../../shapes/thorn-tufts.ts';

type Params = 'count' | 'span' | 'arch' | 'thickness' | 'barb' | 'fluff' | 'strands' | 'wisps';

/** Three seconds: whole drawings in every stepped theme and a multiple of the wisps' longest life (1.5 s). */
const PERIOD = 3;
/** Seconds after stop() for the briar and tufts to draw shut. */
const RELEASE = 0.48;

export default defineEffect({
  id: 'nature.thorn-tufts',
  title: 'Glowing tufts caught on thorns',
  category: 'nature',
  use: 'Place at the centre of a briar to show luminous tufts of down snagged on hooked thorns, pulsing brighter and shedding drifting flecks.',
  find: {
    en: ['glowing tufts cling to thorns', 'luminous fluff caught on briars', 'glowing down on hooked thorns', 'glowing fluff snagged on thorny bramble', 'light tufts clinging to thorns'],
    zh: ['发光绒毛挂在荆棘上', '荆棘上的发光绒球', '挂在刺上的发光绒絮', '缠在荆棘上的光绒', '荆棘丛中的发光绒毛'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.2,
  extentMax: 4.2,
  center: [0, 0.5],
  elemental: true,
  kind: 'motes',
  objects: ['briar', 'thorns'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of hooked thorns, each holding a glowing tuft of down.' },
    span: { default: 2.05, min: 1.5, max: 2.6, about: 'Half the horizontal reach of the briar cane.' },
    arch: { default: 0.82, min: 0.24, max: 1.15, about: 'Height of the bow in the briar cane.' },
    thickness: { default: 0.2, min: 0.13, max: 0.3, about: 'Width of the cane and the roots of its thorns.' },
    barb: { default: 0.85, min: 0.55, max: 1.15, about: 'Length of the hooked thorns that catch the tufts.' },
    fluff: { default: 0.74, min: 0.44, max: 1.05, about: 'Half-size of each glowing tuft of down.' },
    strands: { default: 14, min: 7, max: 24, about: 'Number of fine glowing filaments in each tuft.' },
    wisps: { default: 6, min: 2, max: 14, about: 'Loose glowing flecks shed per second.' },
  },
  variants: {
    frostDown: {
      about: 'Large icy-blue tufts with many fine strands ride a wide frosted briar that sheds only a few flecks.',
      colors: ['#8ee9ff', '#173f5e', '#d8f8ff', '#ffffff'],
      params: { count: 3, span: 2.5, arch: 0.5, thickness: 0.23, barb: 1.0, fluff: 0.9, strands: 20, wisps: 4 },
    },
    emberBriar: {
      about: 'A compact warm amber briar carries five small glowing tufts and sheds a flurry of drifting flecks.',
      colors: ['#ffb45c', '#7a2c1c', '#ffe6a0', '#fff6d8'],
      params: { count: 5, span: 1.8, arch: 0.32, thickness: 0.17, barb: 0.62, fluff: 0.55, strands: 9, wisps: 12 },
    },
    moonVeil: {
      about: 'Three tall pale-violet tufts sway slowly on a high arching briar.',
      colors: ['#c9b6ff', '#2b2263', '#efe6ff', '#ffffff'],
      speed: 0.72,
      params: { count: 3, span: 2.55, arch: 1.12, thickness: 0.15, barb: 0.9, fluff: 1.0, strands: 16, wisps: 7 },
    },
    brambleBloom: {
      about: 'A thick thorny briar lush with six dense lime-gold tufts and no loose drifting flecks.',
      colors: ['#b6e86a', '#2f5a22', '#f7ffc4', '#ffffff'],
      params: { count: 6, span: 1.95, arch: 0.68, thickness: 0.3, barb: 0.72, fluff: 0.64, strands: 22, wisps: 3 },
      parts: { wisps: { off: true } },
    },
  },
  build(fx) {
    const { count, span, arch, thickness, barb, fluff, strands, wisps } = fx.p as Record<Params, number>;
    const n = Math.max(2, Math.round(count));
    const strandCount = Math.max(5, Math.round(strands));
    const k = Math.sqrt(fx.intensity);

    // Standing parts close by size, so flat themes end cleanly with no ghost.
    const close = { size: keys([0, 1], [0.24, 0.86], [0.74, 0], [1, 0]) };
    const ribbonClose = { ...close, alpha: close.size };

    const bend = (fx.rand.next() - 0.5) * 0.32;
    const phase0 = fx.rand.next() * TAU;
    const sway = (s: number, u: number) => (0.015 + 0.085 * s) * Math.sin(TAU * u + phase0 - 1.6 * s);
    const stem = (s: number, u: number): readonly [number, number] => {
      const z = 2 * s - 1;
      const x = span * z;
      const y = -0.18 + (0.24 + bend) * z + arch * (1 - z * z) + 0.055 * Math.sin(5.4 * s) + sway(s, u);
      return [x, y] as const;
    };
    const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.42) * (1.08 - 0.16 * s);
    const basis = (s: number, u: number) => {
      const [x, y] = stem(s, u);
      const s0 = Math.max(0, s - 0.012);
      const s1 = Math.min(1, s + 0.012);
      const [x0, y0] = stem(s0, u);
      const [x1, y1] = stem(s1, u);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const l = Math.hypot(dx, dy) || 1;
      const tx = dx / l;
      const ty = dy / l;
      let nx = -ty;
      let ny = tx;
      if (ny < 0) { nx = -nx; ny = -ny; }
      return { x, y, tx, ty, nx, ny };
    };

    // The briar cane and its lit ridge.
    fx.ribbon({ name: 'briar', path: stem, width: thickness * 1.35, taper, segments: 36,
      color: 'secondary', glow: 0, close: ribbonClose });
    fx.ribbon({ name: 'briar', path: (s, u) => {
      const [x, y] = stem(s, u);
      const s0 = Math.max(0, s - 0.01);
      const s1 = Math.min(1, s + 0.01);
      const [x0, y0] = stem(s0, u);
      const [x1, y1] = stem(s1, u);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const l = Math.hypot(dx, dy) || 1;
      const off = thickness * 0.24 * taper(s);
      return [x - (dy / l) * off, y + (dx / l) * off] as const;
    }, width: thickness * 0.4, taper, segments: 36, color: 'accent', glow: 0, close: ribbonClose });

    // Hooked thorns, each tipped with a glowing tuft of down.
    for (let i = 0; i < n; i++) {
      const spreadS = n === 1 ? 0.5 : i / (n - 1);
      const s0 = 0.16 + 0.68 * spreadS + (fx.rand.next() - 0.5) * 0.05;
      const rTilt = fx.rand.next() - 0.5;
      const rLen = fx.rand.next();
      const rHook = fx.rand.next();
      const rTuft = fx.rand.next();
      const reach = barb * (0.78 + 0.42 * rLen);
      const tilt = rTilt * 0.8;
      const hook = 0.34 + 0.2 * rHook;
      const backSign = s0 < 0.5 ? 1 : -1;
      const thornDir = (u: number) => {
        const b = basis(s0, u);
        const ux0 = b.nx + tilt * b.tx;
        const uy0 = b.ny + tilt * b.ty;
        const m = Math.hypot(ux0, uy0) || 1;
        return { b, ux: ux0 / m, uy: uy0 / m };
      };
      const thornPoint = (t: number, u: number): readonly [number, number] => {
        const { b, ux, uy } = thornDir(u);
        const out = 0.95 * (2 * t - t * t);
        const back = hook * t * t;
        return [
          b.x + reach * (out * ux + backSign * back * b.tx),
          b.y + reach * (out * uy + backSign * back * b.ty),
        ] as const;
      };
      fx.ribbon({ name: 'thorns', path: thornPoint, segments: 12, width: thickness * 1.55,
        taper: t => Math.pow(1 - t, 0.85) * (0.55 + 0.45 * (1 - t)),
        color: ['secondary', 'secondary', 'primary'], glow: 0, close: ribbonClose });

      const phaseT = (i / n) * TAU + rTuft * TAU;
      const pulse = (u: number) => {
        const s = 0.5 + 0.5 * Math.sin(TAU * u + phaseT);
        return s * s * (3 - 2 * s);
      };
      const tuftSize = (u: number) => fluff * k * (0.93 + 0.12 * pulse(u));
      const localRot = (u: number) => {
        const { ux, uy } = thornDir(u);
        return Math.atan2(-ux, uy) + 0.07 * Math.sin(TAU * u + phaseT * 1.7);
      };
      const tuftPos = (u: number): readonly [number, number] => {
        const [tx, ty] = thornPoint(1, u);
        const r = localRot(u);
        const size = tuftSize(u);
        return [tx + Math.sin(r) * 0.76 * size, ty - Math.cos(r) * 0.76 * size] as const;
      };
      fx.shape(downTuft, {
        name: 'tufts',
        pos: tuftPos,
        size: tuftSize,
        rot: localRot,
        color: 'primary', color2: 'accent', color3: 'core',
        glow: 0.78,
        close,
        p: {
          strands: strandCount,
          spread: 1.16 + 0.08 * rTuft,
          curl: 0.3 + 0.32 * rLen,
          sway: (u: number) => Math.sin(TAU * u + phaseT * 1.3) * (0.55 + 0.4 * rTuft),
          shine: pulse,
          vary: rTuft,
        },
      });
    }

    // Loose glowing flecks shed by the tufts. Longest life (1.5 s) divides PERIOD (3 s) so the loop closes.
    fx.sprites({
      name: 'wisps',
      dur: PERIOD,
      sprite: 'mote',
      rate: wisps * fx.intensity,
      life: [0.75, 1.5],
      from: { shape: 'box', w: span * 1.5, h: 0.65 + arch * 0.8, at: [0, 0.5 + arch * 0.4] },
      dir: Math.PI / 2,
      spread: 1.3,
      speed: [0.2, 0.62],
      gravity: -0.32,
      drag: 0.45,
      size: [0.045, 0.1],
      alphaOver: fade(0.14, 0.42),
      wobble: { amp: 0.18, freq: 1.25 },
      color: ['core', 'primary', 'accent'],
      glow: 0.86,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    fx.sound('sparkle', { at: 0.38, pitch: 1.26, volume: 0.16 });
  },
});
