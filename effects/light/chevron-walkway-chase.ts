import { clamp01, defineEffect } from '../../core/index.ts';
import { chevronHousing, chevronLamp, chevronSpill, railGuide } from '../../shapes/chevron-walkway.ts';

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

const duration = 2.6;
const start = 0.14;
const tail = 0.26;
const ARM = 0.86;
const RIM = 0.07;

export default defineEffect({
  id: 'light.chevron-walkway-chase',
  title: 'Industrial chevron walkway lights',
  category: 'light',
  use: 'Lay along a factory walkway or service lane to chase its industrial chevron lights one by one in the direction of travel.',
  find: {
    en: ['industrial walkway chevron lights', 'chevron floor lights in sequence', 'factory walkway lights chase', 'runway chevron markers light up', 'service lane guide lights'],
    zh: ['工业走道人字灯依次亮起', '走道箭头灯追逐', '工厂通道地灯顺序点亮', '人字形引导灯'],
  },
  events: ['level.start', 'ui.ready'],
  timing: 'once',
  duration,
  extent: 2.85,
  extentMax: 4.75,
  kind: 'lamprow',
  objects: ['rails', 'chevrons'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of chevron lights along the walkway.' },
    spacing: { default: 0.9, min: 0.85, max: 1.1, about: 'Distance between neighbouring chevrons along the walkway.' },
    width: { default: 0.5, min: 0.34, max: 0.68, about: 'Half-width of each chevron across the walkway.' },
    depth: { default: 0.34, min: 0.24, max: 0.46, about: 'Length of each chevron from its back arms to its point.' },
    gauge: { default: 0.145, min: 0.1, max: 0.19, about: 'Half-thickness of the chevron light bar as a share of its half-width.' },
    sequence: { default: 0.85, min: 0.55, max: 1.3, about: 'Seconds from lighting the first chevron to lighting the last.' },
    linger: { default: 0.6, min: 0.45, max: 0.8, about: 'Seconds each chevron stays lit before fading.' },
    flare: { default: 0.62, min: 0.4, max: 0.85, about: 'Reach of the light pool cast on the floor beyond each chevron.' },
    sparks: { default: 8, min: 3, max: 16, about: 'Tiny rising light motes released by each chevron as it lights.' },
  },
  variants: {
    runway: {
      about: 'Seven short amber chevrons chase quickly down a narrow strip with small tight glows.',
      colors: ['#ffb23a', '#b0451c', '#ffe27a', '#fff7cf'], speed: 1.25,
      params: { count: 7, spacing: 0.86, width: 0.36, depth: 0.3, gauge: 0.16, sequence: 0.62, linger: 0.5, flare: 0.48, sparks: 5 },
    },
    hazard: {
      about: 'Four broad hazard chevrons burn red and blue with heavy floor spill and many sparks.',
      colors: ['#ff4a3d', '#7a1630', '#53c8ff', '#ffe9e0'], speed: 0.85,
      params: { count: 4, spacing: 1, width: 0.66, depth: 0.44, gauge: 0.185, sequence: 1.05, linger: 0.74, flare: 0.85, sparks: 14 },
    },
    dim: {
      about: 'Three low green indicator chevrons light quietly with little spill and only a few sparks.',
      colors: ['#59e08c', '#1c5a44', '#b6ff8a', '#f2fff0'], speed: 0.85,
      params: { count: 3, spacing: 0.88, width: 0.4, depth: 0.28, gauge: 0.12, sequence: 0.7, linger: 0.48, flare: 0.4, sparks: 3 },
      parts: { spill: { opacity: 0.45 } },
    },
    grand: {
      about: 'Five tall violet chevrons in a wide lane hold a slow stately sequence with large pools of light.',
      colors: ['#b18bff', '#4a2a8c', '#ffd0f0', '#fff4ff'], speed: 0.75,
      params: { count: 5, spacing: 1, width: 0.68, depth: 0.46, gauge: 0.14, sequence: 1.28, linger: 0.8, flare: 0.85, sparks: 16 },
    },
  },
  build(fx) {
    const { count, spacing, width, depth, gauge, sequence, linger, flare, sparks } = fx.p as Record<
      'count' | 'spacing' | 'width' | 'depth' | 'gauge' | 'sequence' | 'linger' | 'flare' | 'sparks', number>;
    const n = Math.max(2, Math.round(count));
    const k = Math.sqrt(fx.intensity);
    const w = width * k;
    const d = depth * k;
    const hold = linger;
    const life = hold + tail;
    const lead = start + fx.rand.range(-0.02, 0.02);
    const span = (n - 1) * spacing * k / 2;
    const ax = d / (2 * w);
    const pitch = spacing / width;
    const reachQ = 0.55 * (w + flare * k) / w;
    const poolQ = gauge + RIM + 0.22;
    // Per-play scale jitter (up to 1.06) and the lateral jitter must clear the quad edge with a margin, because
    // the shape is judged at 97% of its quad half-size.
    const grow = 1.06;
    const jitter = 0.0225;
    const houseXq = (span / w + grow * (ax + gauge + RIM) + 0.03) / 0.96;
    const houseYq = (grow * (ARM + gauge + RIM) + jitter + 0.03) / 0.96;
    const spillXq = (span / w + grow * (ax + reachQ) + 0.03) / 0.96;
    const spillYq = (grow * (ARM + reachQ) + jitter + 0.03) / 0.96;
    const houseX = houseXq * w;
    const houseY = houseYq * w;
    const spillX = spillXq * w;
    const spillY = spillYq * w;
    const endAll = lead + sequence * 1.03 + hold + tail + 0.02;
    const railY = (ARM + gauge + RIM + 0.25) * w + 0.04 * k;
    const halfLen = span + 0.5 * d + 0.22 * k;
    const show = (u: number): number => smooth(u / 0.075) * smooth((0.955 - u) / 0.09);

    // Floor pools of light lie under the hardware; their lit chevrons are timed inside the row shader.
    fx.shape(chevronSpill, {
      name: 'spill', space: 'ground', dur: endAll,
      size: [spillX, spillY],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0.72,
      p: { rowX: spillXq, rowY: spillYq, pitch, count: n, ax, arm: ARM, pool: poolQ, reach: reachQ,
        start: lead, sweep: sequence, hold, tail },
    });

    // Two riveted steel guide strips flank the walkway on the floor.
    for (const side of [-1, 1]) {
      fx.shape(railGuide, {
        name: 'rails', space: 'ground', pos: [0, side * railY],
        size: [u => halfLen * show(u), u => 0.09 * k * show(u)],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
        p: { ticks: Math.max(4, Math.round(halfLen * 5.2)) },
      });
    }

    // The cast chevron bezels of the whole row.
    fx.shape(chevronHousing, {
      name: 'chevrons', space: 'ground',
      size: [u => houseX * show(u), u => houseY * show(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.12,
      p: { rowX: houseXq, rowY: houseYq, pitch, count: n, ax, arm: ARM, gauge, rim: RIM },
    });

    // The lit diffusers: one layer, each chevron igniting in order and fading after its hold.
    fx.shape(chevronLamp, {
      name: 'lamps', space: 'ground', dur: endAll,
      size: [houseX, houseY],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.92,
      p: { rowX: houseXq, rowY: houseYq, pitch, count: n, ax, arm: ARM, gauge,
        cells: Math.max(3, Math.round(2 + d * 13)),
        start: lead, sweep: sequence, hold, tail },
    });

    // Per-chevron local lights, relay clicks and rising chimes, and the buoyant motes each one releases.
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0;
      const cx = (2 * t - 1) * span;
      const yJit = fx.rand.range(-0.012, 0.012) * w;
      const on = lead + sequence * t;
      const glow = (u: number): number => {
        const time = u * life;
        return smooth(time / 0.075) * (1 - smooth((time - hold) / tail));
      };
      fx.light({
        name: 'lamps', at: on, dur: life, pos: [cx, yJit], color: 'primary',
        radius: (w + flare * k) * 0.85, intensity: u => 1.5 * glow(u),
      });
      fx.sound('click', { at: on, pitch: 1.1 + 0.3 * t, volume: 0.12 });
      fx.sound('chime', { at: on + 0.01, pitch: 0.78 + 0.44 * t, volume: 0.2 });
      fx.field({
        name: 'motes', sprite: 'mote', at: on, emit: 0.13,
        count: Math.max(1, Math.round(sparks * fx.intensity)),
        from: { shape: 'box', at: [cx, yJit], w: d * 0.7, h: w * 1.4 },
        from3d: { shape: 'box', at: [cx, 0.04, yJit], w: d * 0.7, h: 0.06, d: w * 1.4 },
        dir: Math.PI / 2, spread: 1.8, tilt: 0.3,
        speed: [0.15, 0.55], gravity: -1.5, drag: 0.9,
        life: [0.4, 0.75],
        size: [0.045 * k, 0.09 * k],
        sizeOver: u => smooth(u / 0.16) * (1 - smooth((u - 0.62) / 0.38)),
        alphaOver: u => smooth(u / 0.12) * (1 - smooth((u - 0.55) / 0.45)),
        color: ['core', 'accent', 'primary'], glow: 0.95,
      });
    }
  },
});
