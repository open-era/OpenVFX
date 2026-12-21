import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Param = 'count' | 'size' | 'oval' | 'reach' | 'spin' | 'contact' | 'dust' | 'glint' | 'scatter';

/** Seconds the whole spill lasts: the links have bounced, skidded and settled before the end. */
const DURATION = 2.05;

/** Build both the calm (reduced-motion) and the full spill from one body. */
function spill(fx: Fx<Param>, calm: boolean): void {
  const { count, size, oval, reach, spin, contact, dust, glint, scatter } = fx.p;
  const calmDown = calm ? 0.45 : 1;
  const n = fx.intensity;

  // 1. The heap hits the floor: one heavy ring spreading out under the spill.
  fx.shape(ring, {
    name: 'pulse', space: 'ground', at: 0, dur: 0.58, pos: [0, 0],
    size: 0.62 + 0.9 * reach, color: 'primary', color2: 'accent', glow: 0.36,
    p: {
      radius: (u: number) => 0.08 + 0.68 * ease.outCubic(u),
      width: (u: number) => 0.3 * Math.pow(1 - u, 1.6),
      bloom: 0.5,
    },
  });

  // 2. Contact marks on the floor: short clink rings where a link strikes the ground.
  // In ink-outlined themes a thin ring is all ink, so the clink is a bright solid dot there.
  fx.field({
    name: 'clinks', space: 'ground', sprite: fx.look.outline > 0.1 ? 'disc' : 'ring',
    count: Math.max(1, Math.round(contact * n)),
    at: 0.06, emit: 1.14, life: [0.17, 0.27],
    from: { shape: 'disc', r: reach * scatter * 1.05 },
    speed: [0, 0], gravity: 0, rot: [0, TAU], aspect: [1.0, 1.3],
    size: [glint * 0.8, glint * 1.4],
    sizeOver: keys([0, 0.5], [0.22, 1], [1, 0.85]),
    alphaOver: keys([0, 0.0], [0.2, 1], [0.66, 0.85], [0.96, 0.05], [1, 0]),
    color: ['core', 'accent'], glow: 0.8,
  });

  // 3. Floor dust kicked out from under the hard landings, drifting outward along the ground.
  fx.field({
    name: 'dust', space: 'ground', sprite: 'puff',
    count: Math.max(1, Math.round(dust * 1.15 * n)),
    at: 0.1, emit: 1.04, life: [0.3, 0.56],
    from: { shape: 'disc', r: reach * scatter * 0.92 },
    speed: [0.05, 0.4], gravity: 0, rot: [0, TAU], aspect: [1.0, 1.35],
    size: [size * 1.0, size * 2.0],
    sizeOver: keys([0, 0.45], [0.22, 1], [0.66, 0.85], [1, 0]),
    alphaOver: keys([0, 0.0], [0.16, 1], [0.62, 0.8], [0.95, 0.1], [1, 0]),
    color: ['secondary', 'core'], glow: 0.12,
  });

  // 4. The iron links themselves: oval rings flung from the heap, tumbling, bouncing on the
  // floor and skidding out across it. Two fans lean into near and far depth so the analytic
  // launch (a host without the installed motion path) fills the floor in 3D too; the planar
  // fallback skids them radially across the ground from the heap footprint.
  const half = Math.max(1, Math.round(count * n / 2));
  for (const lean of [0.45, -0.45]) {
    fx.field({
      name: 'links', sprite: 'ring',
      count: half, life: [1.6, 1.95],
      from: { shape: 'disc', r: 0.2 * reach },
      from3d: { shape: 'box', at: [0, 0.03 * reach, 0], w: 0.36 * reach, h: 0.06 * reach, d: 0.4 * reach },
      path: 'debris', pathScale: reach,
      speed: [1.9 * reach, 3.6 * reach], gravity: 0, drag: 2.4,
      tilt: lean, dragZ: 0.12,
      size: [size * 0.82, size * 1.18],
      aspect: [oval * 0.88, oval * 1.12],
      rot: [0, TAU], spin: [-spin * calmDown, spin * calmDown],
      sizeOver: keys([0, 0.55], [0.07, 1], [1, 1]),
      alphaOver: keys([0, 0.0], [0.06, 1], [0.86, 1], [0.97, 0], [1, 0]),
      color: ['primary', 'secondary', 'accent', 'core'], glow: 0.45,
    });
  }

  // Heavy drop into a run of metallic clinks.
  fx.sound('heavy', { at: 0.01, volume: 0.5, pitch: 0.84 });
  const clinks = [0.44, 0.64, 0.84, 1.02, 1.16];
  for (let i = 0; i < clinks.length; i++) {
    const at = clinks[i]!;
    fx.sound(i % 2 ? 'tick' : 'coin', { at, volume: 0.28 - i * 0.035, pitch: fx.rand.range(0.9, 1.32) });
  }
  fx.sound('sparkle', { at: 0.06, volume: 0.2, pitch: 1.12 });
  fx.feel({ shake: 0.14, zoom: 0.02 });
}

export default defineEffect({
  id: 'impact.iron-links-scatter',
  title: 'Iron links bouncing across floor',
  category: 'impact',
  use: 'Place on the floor where a tangled bundle of heavy iron chain links drops and spills: loose links bounce, clink and skid across the ground.',
  find: {
    en: ['iron links bouncing across floor', 'loose chain links scatter', 'chain links spill and bounce', 'heavy iron links clatter across floor', 'broken chain links tumbling'],
    zh: ['铁链环弹跳散落地面', '松脱铁链环滚过地板', '铁环散落弹跳', '铁链断裂散开'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 3.3,
  center: [0, 0.42],
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 20, min: 8, max: 44, about: 'Number of loose iron links in the spill.' },
    size: { default: 0.085, min: 0.06, max: 0.12, about: 'Half-width of a link before it tumbles.' },
    oval: { default: 1.6, min: 1.3, max: 2.0, about: 'How long each link is relative to its width.' },
    reach: { default: 1, min: 0.78, max: 1.35, about: 'How far from the heap the links arc and scatter across the floor.' },
    spin: { default: 6.5, min: 2, max: 11, about: 'Rate the links tumble as they fly and bounce, in radians a second.' },
    contact: { default: 18, min: 6, max: 32, about: 'Clink marks where links strike the floor.' },
    dust: { default: 18, min: 5, max: 28, about: 'Dust puffs kicked up from the hard landings.' },
    glint: { default: 0.085, min: 0.055, max: 0.12, about: 'Half-width of each clink mark on the floor.' },
    scatter: { default: 0.8, min: 0.45, max: 1.2, about: 'How wide the floor contact marks spread relative to the reach.' },
  },
  variants: {
    brass: {
      about: 'A bright brass spill of small lively links that hop high and scatter widely.',
      colors: ['#ffd166', '#b06a2c', '#fff1b8', '#fffbe6'],
      params: { size: 0.072, oval: 1.42, count: 30, reach: 1.1, spin: 8, dust: 24, contact: 24 },
      speed: 1.06,
    },
    anchor: {
      about: 'A few heavy anchor links that thud down, bounce low and skid short distances.',
      colors: ['#8fa2ba', '#2c3a52', '#c8d6e5', '#f2f7ff'],
      params: { size: 0.12, oval: 1.9, count: 12, reach: 0.86, spin: 3.5, contact: 12, dust: 24, glint: 0.11 },
      speed: 0.82,
    },
    flurry: {
      about: 'A fast flurry of many small links that tumble far across the floor in a wide spray.',
      params: { count: 40, size: 0.065, oval: 1.38, reach: 1.25, spin: 9.5, contact: 28, dust: 22, scatter: 1.05 },
      speed: 1.18,
    },
    forge: {
      about: 'Hot forge-glow links leave brighter sparks and dust as they bounce.',
      colors: ['#ff7a2e', '#8e2a2f', '#ffd166', '#fff2c8'],
      glow: 1.6,
      params: { count: 24, spin: 7.5, contact: 26, dust: 22, glint: 0.105 },
      speed: 1.05,
    },
  },
  build(fx) { spill(fx, false); },
  reduced(fx) { spill(fx, true); },
});
