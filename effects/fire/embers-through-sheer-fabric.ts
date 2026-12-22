import { defineEffect, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { emberCoal, sheerFabric } from '../../shapes/embers-sheer-fabric.ts';

type Controls =
  | 'span' | 'drop' | 'embers' | 'emberSize' | 'weave' | 'folds'
  | 'billow' | 'sway' | 'fray' | 'emberGlow' | 'sparks';

const PERIOD = 3;
const RELEASE = 0.6;
const ATTACK = 0.25;

/** Candidate places behind the cloth: [x across half-width, y up the drop, extra depth behind cloth]. */
const COAL_SLOTS: readonly (readonly [number, number, number])[] = [
  [-0.52, 0.72, 0.20],
  [0.34, 0.78, 0.06],
  [-0.14, 0.48, 0.28],
  [0.62, 0.50, 0.16],
  [0.10, 0.26, 0.10],
  [-0.68, 0.34, 0.24],
  [0.44, 0.12, 0.20],
];

interface Panel {
  x0: number;
  x1: number;
  cx: number;
  cz: number;
  normal: Vec3 | 'upright';
  drift: number;
  phase: number;
  side: number;
}

const PANELS: readonly Panel[] = [
  { x0: -1.36, x1: -0.3, cx: -0.83, cz: -0.14, normal: [-0.44, 0, 0.9], drift: 1, phase: 1.9, side: 1 },
  { x0: 0.3, x1: 1.36, cx: 0.83, cz: -0.14, normal: [0.44, 0, 0.9], drift: 1, phase: 4.1, side: 1 },
  { x0: -0.5, x1: 0.5, cx: 0, cz: 0.12, normal: 'upright', drift: -1, phase: 0.3, side: 0 },
];

function dress(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p as Record<Controls, number>;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const W = p.span * k;
  const H = p.drop * k;
  const hN = H / W;
  const phase = fx.rand.next();
  const motion = calm ? 0.22 : 1;
  const weave = Math.max(4, Math.round(p.weave));
  const folds = Math.max(2, Math.round(p.folds));
  const yTop = hN + 0.16;
  const yBot = -0.5;
  const cy = 0.5 * (yTop + yBot) * W;
  const cloth = { hN, folds, billow: p.billow, phase, weave, fray: p.fray, sway: p.sway, calm: motion, fall: 1 };
  const collapse = {
    size: keys([0, 1], [0.5, 1], [0.82, 0.001]),
    p: { fall: keys([0, 1], [0.05, 1], [0.55, 0.008]) },
  };
  const panelPos = (panel: Panel) => (u: number): Vec3 => [
    panel.cx * W + panel.drift * 0.22 * p.sway * motion * W * Math.sin(TAU * u + panel.phase),
    cy,
    panel.cz * W + panel.drift * 0.65 * p.sway * motion * W * Math.sin(TAU * u + panel.phase + 0.8),
  ];

  // 1. The sheer cloth body: three upright panels curved around the scene at their own depths.
  for (const panel of PANELS) {
    fx.shape(sheerFabric, {
      name: 'fabric',
      dur: PERIOD,
      size: [0.5 * (panel.x1 - panel.x0) * W, 0.5 * (yTop - yBot) * W],
      pos: panelPos(panel),
      facing: panel.normal,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: 1,
      glow: flat ? 0 : 0.12,
      p: { layer: 0, x0: panel.x0, x1: panel.x1, y0: yBot, y1: yTop, ...cloth, side: panel.side },
      close: collapse,
    });
  }

  // 2. The distinct coals behind the cloth, each a glowing lump at its own depth behind the weave.
  const count = Math.max(0, Math.min(COAL_SLOTS.length, Math.round(p.embers)));
  const start = Math.floor(fx.rand.next() * COAL_SLOTS.length);
  const halo = 0.5 + 0.5 * p.emberGlow;
  for (let i = 0; i < count; i++) {
    const slot = COAL_SLOTS[(start + i * 3) % COAL_SLOTS.length]!;
    const xn = Math.max(-0.74, Math.min(0.74, slot[0] + (fx.rand.next() - 0.5) * 0.14));
    const fy = Math.max(0.14, Math.min(0.84, slot[1] + (fx.rand.next() - 0.5) * 0.08));
    const x = xn * W;
    const y = fy * H;
    const z = -(0.1 + slot[2] + fx.rand.next() * 0.1) * W;
    const r = p.emberSize * k * (0.74 + 0.5 * fx.rand.next());
    const coalPhase = fx.rand.next();
    const heatAt = (u: number): number =>
      (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(TAU * (2 * u + coalPhase)))) * (0.55 + 0.45 * p.emberGlow);
    fx.shape(emberCoal, {
      name: 'coals',
      dur: PERIOD,
      pos: [x, y, z],
      size: r * 2.2,
      color: 'primary',
      color2: 'core',
      color3: 'secondary',
      glow: flat ? 0.2 : 0.85,
      p: { phase: coalPhase, heat: heatAt, halo },
      close: { size: keys([0, 1], [0.35, 0.9], [0.85, 0.01]) },
    });
  }

  // 3. The weave threads and frayed edges in front of the coals, so the glow reads through the cloth.
  for (const panel of PANELS) {
    fx.shape(sheerFabric, {
      name: 'fabric',
      dur: PERIOD,
      size: [0.5 * (panel.x1 - panel.x0) * W, 0.5 * (yTop - yBot) * W],
      pos: panelPos(panel),
      facing: panel.normal,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: 1,
      glow: soft ? 0.12 : 0,
      p: { layer: 1, x0: panel.x0, x1: panel.x1, y0: yBot, y1: yTop, ...cloth, side: panel.side },
      close: collapse,
    });
  }

  // 4. Loose sparks drifting up in the space around the cloth, born at different depths.
  const rate = Math.max(0, p.sparks);
  if (rate > 0) {
    fx.field({
      name: 'sparks',
      dur: PERIOD,
      sprite: 'spark',
      material: 'embers',
      rate: rate * fx.intensity,
      life: [0.75, 1.5],
      from3d: { shape: 'box', w: W * 1.7, h: p.drop * 0.45, d: 0.65 * W, at: [0, p.drop * 0.38, -0.08 * W] },
      dir: Math.PI / 2,
      spread: 0.55,
      speed: [0.08, 0.4],
      gravity: -0.2,
      drag: 1.2,
      flow: { strength: 0.1 * motion, scale: 0.6, scroll: 0.5, z: 0.06 },
      size: [0.032, 0.07],
      sizeOver: fall(0.5),
      alphaOver: fade(0.12, 0.45),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: flat ? 0.25 : 0.85,
      close: { size: keys([0, 1], [0.3, 0.8], [0.55, 0]) },
    });
  }

  // 5. Warm light spilled from the glowing cloth onto the floor beneath it.
  const glowSize: readonly [number, number] = [W * 0.98 * (0.82 + 0.26 * p.emberGlow), (0.22 + 0.1 * p.emberGlow) * k];
  if (soft) {
    fx.shape(glow, {
      name: 'floorGlow',
      dur: PERIOD,
      space: 'ground',
      pos: [0, 0],
      size: glowSize,
      color: 'primary',
      color2: 'core',
      glow: 0.8,
      alpha: 0.5 * (0.55 + 0.45 * p.emberGlow),
      p: { radius: 1, power: 2 },
    });
  } else {
    fx.shape(disc, {
      name: 'floorGlow',
      dur: PERIOD,
      space: 'ground',
      pos: [0, 0],
      size: glowSize,
      color: 'primary',
      color2: 'secondary',
      glow: 0.15,
      alpha: 1,
      p: { radius: 0.82, hole: -0.1, bloom: 0.6 },
    });
  }

  fx.sound('fire', { loop: true, volume: 0.3, pitch: 0.82 });
}

export default defineEffect({
  id: 'fire.embers-through-sheer-fabric',
  title: 'Embers glowing through sheer fabric',
  category: 'fire',
  use: 'Hang at a doorway, screen or stall when distinct coals behind a sheer cloth should glow and drift through its thin weave.',
  find: {
    en: ['embers glowing through sheer fabric', 'coals glowing behind sheer cloth', 'glowing embers through thin veil', 'burning coals behind gauze curtain', 'sheer fabric lit by embers'],
    zh: ['余烬透过薄纱发光', '薄布后的炭火', '纱帘后的炭火', '布料透出的余烬光'],
  },
  events: ['fire.burn', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.6,
  extentMax: 1.95,
  center: [0, 1.1],
  elemental: true,
  kind: 'glow',
  objects: ['fabric'],
  params: {
    span: { default: 1, min: 0.8, max: 1.25, about: 'Half-width of the hanging cloth in units.' },
    drop: { default: 2.1, min: 1.6, max: 2.5, about: 'Height of the cloth from floor to its top edge in units.' },
    embers: { default: 5, min: 3, max: 7, about: 'Number of distinct glowing coals behind the cloth.' },
    emberSize: { default: 0.18, min: 0.11, max: 0.27, about: 'Radius of each coal in units.' },
    weave: { default: 26, min: 14, max: 38, about: 'Warp and weft threads across the full width of the cloth.' },
    folds: { default: 4, min: 2, max: 6, about: 'Pleats hanging across the cloth.' },
    billow: { default: 0.16, min: 0.06, max: 0.26, about: 'Depth of the waving folds and scalloped hem, as a share of the width.' },
    sway: { default: 0.06, min: 0.01, max: 0.12, about: 'Sideways and in-depth sway of the cloth while it hangs.' },
    fray: { default: 0.5, min: 0.15, max: 1, about: 'Length of the loose frayed threads at the edges and hem.' },
    emberGlow: { default: 0.8, min: 0.4, max: 1, about: 'Brightness of the coals and the warm spill on the floor.' },
    sparks: { default: 32, min: 0, max: 56, about: 'Embers per second drifting up off the cloth; 0 for none.' },
  },
  variants: {
    banked: {
      about: 'A banked, dying cloth: three dim small coals, shallow folds and only a few sparks.',
      colors: ['#ff7a2a', '#6e1f0c', '#ffcf7a'],
      speed: 0.8,
      params: { embers: 3, emberSize: 0.13, emberGlow: 0.45, weave: 32, billow: 0.07, sway: 0.02, fray: 0.3, sparks: 8 },
    },
    bonfire: {
      about: 'A roaring drape: seven large blazing coals, high folds, strong sway and a fast storm of sparks.',
      colors: ['#ff4a1a', '#a51b0a', '#ffe066'],
      params: { embers: 7, emberSize: 0.26, emberGlow: 1, weave: 16, billow: 0.25, sway: 0.11, fray: 0.95, folds: 5, sparks: 56 },
    },
    bareEmbers: {
      about: 'Only the glowing coals, sparks and floor spill, to play over fabric the game draws itself.',
      parts: { fabric: { off: true } },
      params: { embers: 6, emberGlow: 0.9, sparks: 38 },
    },
    moonWeave: {
      about: 'A pale cold cloth: blue-white coals behind fine gauze with only a little drift.',
      colors: ['#8fc4ff', '#243a72', '#e2f4ff'],
      params: { embers: 4, emberSize: 0.16, emberGlow: 0.6, weave: 34, sway: 0.03, fray: 0.7, sparks: 12 },
    },
  },
  build(fx) { dress(fx, false); },
  reduced(fx) { dress(fx, true); },
});
