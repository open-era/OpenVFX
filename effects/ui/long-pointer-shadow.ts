import { clamp01, defineEffect, ease, fade, type Fx, type Role, type ShapeSpec } from '../../core/index.ts';
import { longPointerShadow } from '../../shapes/long-pointer-shadow.ts';

type Keys =
  | 'length' | 'size' | 'tilt' | 'tail' | 'width' | 'softness' | 'depth' | 'sweep' | 'cycles' | 'glow' | 'motes';

/** Half-size of the screen square the effect draws over. */
const EXTENT = 4;

type Placement = Pick<ShapeSpec, 'space' | 'facing' | 'pos'>;

/**
 * The shader fits the pointer and its swept shadow inside the quad from the parameters. This repeat of the fit
 * gives the pointer's artwork height above the origin, so the upright pointer can stand over its floor shadow.
 */
function fitCentre(length: number, ps: number, tilt: number, tail: number, width: number, softness: number, sweep: number, glowA: number): [number, number, number] {
  const sw = Math.min(1.2, Math.max(0, sweep));
  const s = Math.max(ps, 0.02);
  const tl = Math.min(1.5, Math.max(0.05, tail));
  const nod = 0.05 * sw;
  const aMax = Math.abs(tilt) + nod + 0.03;
  const ca = Math.abs(Math.cos(aMax));
  const sa = Math.abs(Math.sin(aMax));
  const ly = Math.max(1.02, 0.51 + 0.70 * tl);
  const lx = Math.max(0.34, 0.33 + 0.22 * tl);
  const hx = s * (ca * lx + sa * ly);
  const hy = s * (sa * lx + ca * ly);
  const smid = 0.85 + 2.35 * length;
  const w = Math.max(0.2, width);
  const smax = smid * (1 + 0.12 * sw);
  const reach = s * (1.3 * smax + 1.3);
  const a0 = -0.55;
  const da = 0.22 * sw + 0.02;
  const dxmin = Math.min(Math.cos(a0 - da), Math.cos(a0 + da));
  const dxmax = Math.max(Math.cos(a0 - da), Math.cos(a0 + da));
  const dymin = Math.min(Math.sin(a0 - da), Math.sin(a0 + da));
  const dymax = Math.max(Math.sin(a0 - da), Math.sin(a0 + da));
  const ext = 1.3 * s * Math.max(1, w);
  const pad = 0.05 + 5.5 * softness + 0.12 * glowA + 0.06 * sw;
  const minX = Math.min(-0.34 - hx, -0.34 + reach * dxmin - ext) - pad;
  const maxX = Math.max(-0.34 + hx, -0.34 + reach * dxmax + ext) + pad;
  const minY = Math.min(0.28 - hy, 0.28 + reach * dymin - ext) - pad;
  const maxY = Math.max(0.28 + hy, 0.28 + reach * dymax + ext) + pad;
  const halfExt = Math.max(maxX - minX, maxY - minY) * 0.5;
  return [(minX + maxX) * 0.5, (minY + maxY) * 0.5, Math.max(halfExt, 0.05) / 0.92];
}

function paint(fx: Fx<Keys>, calm: boolean): void {
  const { length, size, tilt, tail, width, softness, depth, sweep, cycles, glow, motes } = fx.p;
  const phase = fx.rand.angle();
  const sw = calm ? sweep * 0.18 : sweep;
  // 3D-first: the long cast shadow and its penumbra lie on the receiving floor (ground space); the pointer
  // cursor and its halo stand upright in the air directly above the shadow's attach point; the dust motes
  // spread through space. Each part keeps its original artwork, colours and coordinates, so the 2D
  // projection stays the same picture.
  const [, cy, zoom] = fitCentre(length, 0.25 * size, tilt, tail, width, softness, sw, glow);
  const lift = EXTENT * (0.28 - cy) / zoom;
  const floor: Placement = { space: 'ground' };
  const hover: Placement = { facing: [-0.16, 0.08, 0.984], pos: [0, 0, -lift] };
  const close = { size: (u: number) => ease.smooth(clamp01(1 - u * 2.6)) };
  const shared = {
    px: -0.34, py: 0.28, spin: tilt, tail, lx: -0.9, ly: 0.62,
    length, width, softness, depth, sweep: sw, cycles: Math.max(1, Math.round(cycles)),
    phase, glowA: glow, size: 0.25 * size,
  };
  const draw = (name: string, pass: number, color: Role, color2: Role, color3: Role, glowShare: number, place: Placement): void => {
    fx.shape(longPointerShadow, {
      name, size: EXTENT, close, color, color2, color3, glow: glowShare, ...place,
      p: { ...shared, pass },
    });
  };
  // 1. Penumbra fringe first, 2. the long shadow body, 3. the light halo, 4. the cursor pointer on top.
  draw('penumbra', 1, 'accent', 'primary', 'core', 0.4, floor);
  draw('shadow', 0, 'primary', 'secondary', 'accent', 0.12, floor);
  draw('halo', 3, 'accent', 'core', 'primary', 0.85, hover);
  draw('pointer', 2, 'core', 'primary', 'secondary', 0.3, hover);

  // Dust motes drifting through the light: long lives divide the 3 s loop. The planar box is the 2D emitter;
  // in the floor view a sphere fills the space around the hovering pointer and its shadow.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.6, 1],
    from: { shape: 'box', w: 2.6, h: 2.0, at: [0.55, -0.25] },
    flight: { from3d: { shape: 'sphere', at: [0.35, 0.85, -0.95], r: 0.7 } },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.4 * p.u,
    speed: [0.03, 0.16], gravity: -0.035, drag: 0.35, wobble: { amp: 0.04, freq: 1.3 },
    size: [0.03, 0.06], alphaOver: fade(0.22, 0.45), color: ['core', 'primary', 'accent'], glow: 0.85,
    close: { size: (u: number) => clamp01(1 - u * 2.6) },
  });
  fx.sound('hum', { loop: true, volume: 0.1, pitch: 1.15 });
}

export default defineEffect({
  id: 'ui.long-pointer-shadow',
  title: 'Long pointer shadow',
  category: 'ui',
  use: 'Play over a menu or map screen to show a large pointer hovering in the light, throwing its long shadow across the screen.',
  find: {
    en: ['long pointer shadow on screen', 'cursor shadow', 'pointer long shadow', 'big cursor on screen'],
    zh: ['屏幕上长长的指针影子', '光标长影', '鼠标指针投影', '屏幕指针影子'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: 3,
  release: 0.65,
  extent: EXTENT,
  kind: 'shadow',
  objects: ['pointer'],
  params: {
    length: { default: 1, min: 0.6, max: 1.8, about: "How far the pointer's cast shadow stretches across the screen." },
    size: { default: 1, min: 0.65, max: 1.55, about: 'Size of the pointer cursor and its shadow.' },
    tilt: { default: 0, min: -0.55, max: 0.55, about: 'Tilt of the pointer in radians, leaning left or right.' },
    tail: { default: 0.9, min: 0.2, max: 1.2, about: 'Length of the stem tail on the cursor pointer.' },
    width: { default: 1, min: 0.6, max: 1.45, about: 'How wide the cast shadow spreads across its length.' },
    softness: { default: 0.05, min: 0.008, max: 0.06, about: 'Blur width of the shadow edge and its penumbra.' },
    depth: { default: 0.85, min: 0.35, max: 1, about: 'Darkness inside the cast shadow.' },
    sweep: { default: 0.55, min: 0, max: 1, about: 'How far the light swings to sweep the shadow; 0 holds it still.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole sweeps of the light in each three second loop.' },
    glow: { default: 0.6, min: 0, max: 1, about: 'Strength of the light halo around the pointer; 0 for none.' },
    motes: { default: 6, min: 0, max: 24, about: 'Dust motes per second drifting in the light; 0 for none.' },
  },
  variants: {
    dusk: {
      about: 'Warm low sunset light throws a long amber shadow with drifting dust.',
      colors: ['#ffb44d', '#b03a6b', '#ffe9b0'],
      params: { length: 1.65, softness: 0.055, sweep: 0.75, glow: 0.85, motes: 16 },
    },
    spotlight: {
      about: 'A cold stage spotlight holds a crisp, large pointer with a tight dark shadow.',
      colors: ['#5cc8ff', '#1f3a92', '#ffffff'],
      params: { size: 1.35, length: 1.15, softness: 0.012, depth: 0.95, glow: 0.95, sweep: 0.25, width: 0.85, tail: 1.1, tilt: -0.2 },
    },
    minimal: {
      about: 'A flat grey shadow with no fringe or dust, for a quiet interface.',
      colors: ['#8a93a8', '#39415c', '#f4f7ff'],
      params: { softness: 0.01, sweep: 0.2, width: 0.8, depth: 0.95, glow: 0.15 },
      parts: { penumbra: { off: true }, motes: { off: true } },
    },
    drifting: {
      about: 'A violet light swings twice per loop, dragging a wide shadow across the screen.',
      colors: ['#9b7bff', '#3b2a8c', '#ffd9ff'],
      params: { sweep: 1, cycles: 2, length: 1.45, width: 1.35, tilt: 0.42, softness: 0.05, motes: 20 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
