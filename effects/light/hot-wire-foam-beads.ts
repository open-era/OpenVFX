import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { foamMelt } from '../../shapes/hot-wire-foam-beads.ts';

type P = 'span' | 'beads' | 'beadSize' | 'heapDepth' | 'sag' | 'heat' | 'sweep' | 'melt' | 'steam' | 'sparks';

const D = 2.4;
const FRONT_START = 0.18;
const TOP = 0.46;

/** Height of the sagging wire at x: ends sit high, the middle sinks into the bead heap. */
function wireY(x: number, half: number, sag: number): number {
  const t = Math.max(-1, Math.min(1, x / half));
  return TOP - sag * (1 - t * t);
}

export default defineEffect({
  id: 'light.hot-wire-foam-beads',
  title: 'Glowing wire melting foam beads',
  category: 'light',
  use: 'Place over a heap of foam beads when a glowing hot wire sweeps through it and the beads collapse where it touches them.',
  find: {
    en: ['glowing wire melting foam beads', 'hot wire melting foam', 'wire sinking through foam beads', 'foam beads collapsing on a hot wire', 'melted foam bead puddle'],
    zh: ['发光电线融化泡沫珠', '热丝熔断泡沫珠', '泡沫珠熔化塌陷', '发光热线烫化泡沫球'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: D,
  center: [0, 0.5],
  extent: 1.7,
  extentMax: 2.05,
  kind: 'deform',
  objects: ['wire', 'beads'],
  elemental: true,
  params: {
    span: { default: 1.12, min: 0.78, max: 1.45, about: 'Half-length of the wire and the bead heap it crosses.' },
    beads: { default: 44, min: 16, max: 64, about: 'Number of foam beads resting in the heap.' },
    beadSize: { default: 0.125, min: 0.085, max: 0.17, about: 'Radius of the largest foam beads.' },
    heapDepth: { default: 0.95, min: 0.5, max: 1.3, about: 'Front-to-back depth of the bead heap around the wire.' },
    sag: { default: 0.29, min: 0.1, max: 0.4, about: 'How far the wire sinks into the middle of the heap.' },
    heat: { default: 1, min: 0.55, max: 1.3, about: 'Brightness of the glowing wire and its contact glow.' },
    sweep: { default: 0.95, min: 0.45, max: 1.35, about: 'Seconds the heat front takes to cross the wire.' },
    melt: { default: 0.72, min: 0.35, max: 1.2, about: 'Size of the melted foam puddle left under the wire.' },
    steam: { default: 32, min: 8, max: 48, about: 'Number of vapour puffs rising from the melt.' },
    sparks: { default: 22, min: 6, max: 40, about: 'Number of hot sparks sizzling off the wire.' },
  },
  variants: {
    mini: {
      about: 'A tiny quick melt on a handful of beads for a small prop.',
      params: { span: 0.8, beads: 16, beadSize: 0.1, heapDepth: 0.55, sag: 0.2, sweep: 0.6, heat: 0.9, melt: 0.5, steam: 10, sparks: 8 },
    },
    coldGlow: {
      about: 'An ice-blue glowing wire that flashes through a heap of cool beads.',
      colors: ['#55c8ff', '#16418a', '#c9f4ff', '#ffffff'],
      params: { sweep: 0.55, heat: 1.15, melt: 0.9, sag: 0.24 },
    },
    heavyMelt: {
      about: 'A thick slow sag that buries the wire and floods the floor with frothy melt.',
      speed: 0.85,
      params: { span: 1.3, beads: 60, beadSize: 0.16, heapDepth: 1.2, sag: 0.38, sweep: 1.3, heat: 1.25, melt: 1.15, steam: 44, sparks: 32 },
    },
    emberBurst: {
      about: 'A searing amber wire that spits a shower of sparks without any steam.',
      colors: ['#ff9a3c', '#7a2208', '#ffd98a', '#fff7e0'],
      parts: { steam: { off: true } },
      params: { sparks: 40, heat: 1.2, sweep: 0.75, melt: 0.85 },
    },
  },
  build(fx) {
    const { span, beads, beadSize, heapDepth, sag, heat, sweep, melt, steam, sparks } = fx.p as Record<P, number>;
    const half = span;
    const n = fx.intensity;
    const soft = fx.look.edge > 0.2;
    const phase = fx.rand.next() * Math.PI * 2;
    const meltK = 0.55 + 0.45 * melt;
    const frontAt = (u: number): number => clamp01((u * D - FRONT_START) / sweep);
    const frontX = (u: number): number => -half + frontAt(u) * 2 * half;

    // ---- the glowing hot wire: a taut glowing band sagging into the heap, hot in the middle
    fx.ribbon({
      name: 'wire',
      dur: D,
      segments: 48,
      path: (s) => {
        const x = (s * 2 - 1) * half;
        return [x, wireY(x, half, sag)];
      },
      width: keys([0, 0], [0.05, 0.055], [0.12, 0.064], [0.84, 0.058], [0.93, 0.014], [0.97, 0], [1, 0]),
      alpha: keys([0, 1], [0.84, 1], [0.95, 0], [1, 0]),
      taper: (s) => 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * s), 0.5),
      color: ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary'],
      glow: 0.85,
    });

    // ---- the hot front: a bright spot riding the wire as the heat sweeps across the beads
    const frontPos = (u: number): Vec2 => {
      const x = frontX(u);
      return [x, wireY(x, half, sag)];
    };
    const frontAlpha = (u: number): number => {
      const p = frontAt(u);
      return p <= 0 || p >= 1 ? 0 : Math.pow(Math.sin(Math.PI * p), 0.35);
    };
    fx.shape(soft ? glow : disc, {
      name: 'wire',
      dur: D,
      pos: frontPos,
      size: soft ? 0.34 * Math.sqrt(heat) : 0.17 * Math.sqrt(heat),
      color: 'core',
      color2: 'accent',
      alpha: frontAlpha,
      glow: 1,
      p: soft ? { radius: 1, power: 2 } : { radius: 0.8, hole: -0.1, bloom: 1 },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'wire',
        dur: D,
        pos: [0, wireY(0, half, sag) + 0.02],
        size: [half * 1.02, 0.36] as const,
        color: 'primary',
        color2: 'core',
        alpha: keys([0, 0], [0.08, 0.42], [0.5, 0.56], [0.84, 0.34], [1, 0]),
        glow: 1,
        p: { radius: 1, power: 2 },
      });
    }
    fx.light({
      name: 'wire',
      color: 'primary',
      pos: [0, wireY(0, half, sag) + 0.16],
      radius: half * 2.2,
      intensity: keys([0, 0], [0.12, 0.95], [0.52, 1.35], [0.86, 0.75], [1, 0]),
    });

    // ---- the foam beads: a heap of pale beads resting in space on the floor around the wire (a
    //      ball of beads per stretch of wire, so the heap has real depth). The heat front reaches
    //      each bead in turn; it swells a touch, then deflates and melts away where the wire touches.
    const SEGS = 5;
    const heapW = half * 1.78;
    const segW = (heapW / SEGS) * 1.06;
    const per = Math.max(2, Math.round((beads * n) / SEGS));
    const beadR = Math.max(0.16, segW * 0.7);
    // Beads are props resting on the floor: they do not take an element's lift.
    const beadGravity = Math.abs(fx.look.gravity) > 1e-6 ? fx.look.lift / fx.look.gravity : 0;
    for (let i = 0; i < SEGS; i += 1) {
      const xi = -heapW / 2 + heapW * (i + 0.5) / SEGS;
      fx.sprites({
        name: 'beads',
        sprite: 'mote',
        count: per,
        life: D,
        from: { shape: 'box', w: segW, h: 0.36, at: [xi, 0.24] },
        flight: { from3d: { shape: 'sphere', at: [xi, 0, 0.24], r: beadR } },
        size: [beadSize * 0.72, beadSize * 1.28],
        aspect: 1,
        gravity: beadGravity,
        alphaOver: 1,
        color: ['core', 'primary', 'accent'],
        glow: 0.18,
        each(p) {
          const arrive = FRONT_START + clamp01((p.x + half) / (2 * half)) * sweep * 0.9
            + 0.1 * Math.hypot(p.x * 0.5, p.y) + 0.07 * p.r[0];
          const c = clamp01((p.age - arrive) / 0.55);
          const swell = 1 + 0.16 * Math.sin(Math.PI * c);
          const collapse = c * c * (3 - 2 * c);
          p.size *= swell * (1 - collapse);
          p.aspect = 1 - 0.45 * collapse * (0.55 + 0.45 * heat);
          p.rot = (p.r[1] - 0.5) * 0.4 + (p.r[2] - 0.5) * 0.5 * collapse;
          p.alpha = 1 - Math.max(0, (c - 0.8) / 0.2);
          p.glow = clamp01(0.16 + (0.45 + 0.25 * heat) * Math.sin(Math.PI * c));
        },
      });
    }

    // ---- the melted foam puddle spreading on the floor under the wire: a wet ground mark
    const spread = (u: number): number => ease.outCubic(clamp01((u * D - 0.32) / 1.4));
    const dry = keys([0, 1], [0.86, 1], [0.98, 0.12], [1, 0]);
    fx.shape(foamMelt, {
      name: 'melt',
      space: 'ground',
      dur: D,
      pos: [0, 0],
      size: [(u: number) => half * 1.05 * meltK * dry(u), (u: number) => (heapDepth * 0.42 + 0.12) * meltK * dry(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.12,
      p: {
        spread,
        heat: (u: number) => heat * (0.55 + 0.45 * Math.sin(Math.PI * u)),
        phase,
        bubbles: Math.round(Math.max(2, Math.min(4, 1 + 3 * heat))),
      },
    });

    // ---- vapour puffs rising from the melt in space above the heap
    fx.field({
      name: 'steam',
      sprite: 'puff',
      count: Math.round(steam * n),
      at: 0.24,
      emit: 1.0,
      life: [0.62, 1.05],
      from3d: { shape: 'box', at: [0, 0.26, 0], w: half * 1.7, h: 0.2, d: heapDepth * 0.75 },
      from: { shape: 'box', w: half * 1.7, h: 0.22, at: [0, 0.26] },
      dir: Math.PI / 2,
      spread: 0.9,
      speed: [0.18, 0.5],
      gravity: -0.38,
      drag: 1.1,
      size: [0.13, 0.24],
      sizeOver: (u) => 0.7 + 1.35 * u,
      alphaOver: (u) => Math.min(1, u * 8) * (1 - u),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 0.28,
    });

    // ---- sizzling hot sparks popping off the wire contact line
    fx.field({
      name: 'sparks',
      sprite: 'spark',
      count: Math.round(sparks * n),
      at: 0.2,
      emit: 1.1,
      life: [0.26, 0.55],
      from3d: { shape: 'box', at: [0, 0.2, 0], w: half * 1.85, h: 0.14, d: heapDepth * 0.7 },
      from: { shape: 'box', w: half * 1.85, h: 0.16, at: [0, 0.2] },
      dir: Math.PI / 2,
      spread: 2.3,
      speed: [0.55, 1.65],
      gravity: 4.6,
      drag: 0.8,
      size: [0.02, 0.046],
      sizeOver: (u) => 1 - u * u,
      alphaOver: (u) => 1 - u * u,
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });

    fx.sound('hiss', { at: 0.24, volume: 0.4, pitch: 1.1 });
    fx.sound('pop', { at: 0.9, volume: 0.22, pitch: 0.85 });
    fx.sound('sparkle', { at: 0.42, volume: 0.24, pitch: 1.4 });
  },
});
