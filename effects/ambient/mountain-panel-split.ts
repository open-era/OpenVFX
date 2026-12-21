import { defineEffect, ease, clamp01 } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { alpineLeaf } from '../../shapes/alpine-leaf.ts';

function phase(u: number, start: number, length: number) {
  return ease.smooth(clamp01((u - start) / length));
}

function panorama(fx: Fx) {
  const { span, height, panels, gap, lift, snow, pause, turn } = fx.p as Record<
    'span' | 'height' | 'panels' | 'gap' | 'lift' | 'snow' | 'pause' | 'turn', number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(panels);
  const drift = fx.rand.range(-0.079, 0.079);
  const calm = fx.reduced;
  const w = span / n;
  // Build in space: the prints stand as a shallow concave arc facing the viewer, each leaf turned about the
  // vertical axis by its side and set back at the edges. The mountain layer stands proud of its sky card at
  // its own depth, so the 0° and 45° views see real relief. As the ridge parts, the leaves travel outward
  // and slightly forward. The 2D view ignores z and facing and projects as before.
  const arc = 0.4;
  for (let i = 0; i < n; i++) {
    const lane = 2 * i + 1 - n;
    const side = lane / (n - 1);
    const distance = Math.abs(side);
    const start = pause + (1 - distance) * 0.055;
    const split = (u: number) => phase(u, start, 0.29);
    const open = (u: number) => phase(u, start + 0.035, 0.26);
    const close = (u: number) => phase(u, 0.72 + (1 - distance) * 0.055, 0.19);
    const spread = (u: number) => split(u) * (calm ? 0.45 : 1);
    const fold = (u: number) => 1 - (calm ? 0.06 : turn) * Math.sin(Math.PI * split(u));
    const y = (u: number) => k * lift * (0.5 - distance) * spread(u);
    const x = (u: number) => k * (lane * w + side * gap * spread(u));
    const width = (u: number) => 1.32 * w * k * fold(u) * (1 - close(u));
    const tall = (u: number) => 1.16 * k * height * (1 - close(u)) * (1 + 0.35 * close(u));
    const yaw = -0.34 * side;
    const facing: [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
    const baseZ = (u: number) => k * (-arc * side * side + 0.3 * spread(u) * (1 - 0.35 * distance));
    const skyPos = (u: number): [number, number, number] => [x(u), y(u), baseZ(u) - k * (0.07 + 0.04 * spread(u))];
    const peakPos = (u: number): [number, number, number] => [x(u), y(u), baseZ(u) + k * (0.09 + 0.05 * spread(u))];
    const size = [width, tall] as const;
    const p = { lane, count: n, drift, snow, open };
    fx.shape(alpineLeaf, { name: 'panels', dur: fx.duration, pos: skyPos, facing, size, glow: 0,
      color: 'accent', color2: 'secondary', color3: 'primary', p: { ...p, layer: 2 } });
    fx.shape(alpineLeaf, { name: 'peaks', dur: fx.duration, pos: peakPos, facing, size, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'core', p: { ...p, layer: 1 } });
  }
  // Each knife-line traces the future edge before its two leaves part.
  for (let i = 1; i < n; i++) {
    const seam = (2 * i - n) / n;
    const sideCut = (2 * i - n) / (n - 1);
    const start = pause - 0.085 + 0.055 * (1 - Math.abs(seam));
    fx.ribbon({ name: 'cuts', at: fx.duration * start, dur: fx.duration * 0.18,
      path: s => [seam * span * k, (0.72 - 1.42 * s) * height * k,
        k * (-arc * sideCut * sideCut + 0.18 + 0.05 * Math.sin(Math.PI * s))],
      head: u => phase(u, 0, 0.61), tail: u => phase(u, 0.35, 0.65),
      width: u => span * k * (calm ? 0.024 : 0.047) * Math.sin(Math.PI * u),
      color: ['accent', 'core', 'primary'], glow: 0.32 });
  }
  fx.sound('hit', { at: pause * fx.duration, volume: 0.22, pitch: 1.55 });
  fx.sound('hit', { at: (pause + 0.32) * fx.duration, volume: 0.16, pitch: 0.85 });
}

export default defineEffect({
  id: 'ambient.mountain-panel-split', title: 'Mountain peaks splitting into panels', category: 'ambient',
  use: 'Play at the centre of a map reveal as a snowcapped range parts into separate illustrated panels.',
  find: {
    en: ['mountain peaks splitting into panels', 'alpine panorama splits apart', 'mountain landscape separates into cards', 'sliced paper mountain range', 'snowy ridge panel reveal'],
    zh: ['山峰分裂成面板', '雪山切分成画片', '群山分屏展开', '山脉画卷分割'],
  },
  events: ['spell.cast'], kind: 'figure', objects: ['peaks'],
  timing: 'once', duration: 2.2, extent: 2.55, extentMax: 3.22,
  params: {
    span: { default: 1.83, min: 1.45, max: 2.24, about: 'Half the width of the uncut panorama.' },
    height: { default: 1.44, min: 1.08, max: 1.82, about: 'Vertical scale of the mountains and their sky.' },
    panels: { default: 5, min: 3, max: 7, about: 'Number of equal slices cut from the ridge.' },
    gap: { default: 0.57, min: 0.32, max: 0.83, about: 'Outward travel of the outermost panels.' },
    lift: { default: 0.42, min: 0.1, max: 0.78, about: 'Height difference between the centre and outer panels.' },
    snow: { default: 0.36, min: 0.19, max: 0.6, about: 'Depth of the serrated snowcaps below each summit.' },
    pause: { default: 0.26, min: 0.16, max: 0.34, about: 'Fraction of the play spent holding the ridge before cutting it.' },
    turn: { default: 0.33, min: 0.1, max: 0.62, about: 'Fraction of panel width hidden as each leaf turns edge-on.' },
  },
  variants: {
    triptych: { about: 'Three broad, slowly separating prints for a chapter title.', speed: 0.8, params: { panels: 3, lift: 0.14, gap: 0.43, turn: 0.16 } },
    glacier: { about: 'A tall ice range opens into seven narrow blue slats.', colors: ['#60cedc', '#254079', '#8cebd2', '#f2ffff'], params: { panels: 7, height: 1.78, snow: 0.56, lift: 0.7 } },
    canyon: { about: 'A low copper ridge snaps apart in four wide steps.', colors: ['#ed8943', '#7b3446', '#ffc461', '#fff4cb'], speed: 1.28, params: { panels: 4, height: 1.1, gap: 0.8, turn: 0.59, snow: 0.19 } },
  },
  build: panorama,
  reduced: panorama,
});
