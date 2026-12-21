import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pegContact, pegPost, pegShadow } from '../../shapes/soft-peg-sway.ts';

type Controls = 'length' | 'thickness' | 'softness' | 'lightAngle' | 'sway' | 'cycles' | 'pegHeight' | 'headSize' | 'motes';

const PERIOD = 4;
const RELEASE = 0.65;
/** Shrinks every standing layer shut inside the release, leaving room for the last stepped drawing. */
const SHRINK = keys([0, 1], [0.26, 1], [0.82, 0]);
const MOTE_CLOSE = keys([0, 1], [0.3, 1], [0.82, 0]);

/**
 * Shared builder for the full and reduced-motion plays. The peg stands on the ground at the origin as a column
 * mesh, its soft stubby shadow lies flat on the floor (`space: 'ground'`) and turns about the peg's foot as the
 * light sways, and dust motes drift overhead in a 3D slab above the shadow (`from3d`).
 */
function paint(fx: Fx<Controls>, calm: boolean): void {
  const { length, thickness, softness, lightAngle, sway, cycles, pegHeight, headSize, motes } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const L = length * k;
  const t = thickness * k;
  const soft = softness;
  const flat = fx.look.solid > 0 ? 1 : 0;
  const softLook = fx.look.edge > 0.2;
  const phase = fx.rand.range(0, TAU);
  const gust = fx.rand.range(0, TAU);
  const grain = fx.rand.range(1, 40);
  const motion = calm ? 0.12 : 1;
  const swings = Math.max(1, Math.round(cycles));
  const angleAt = (u: number): number => {
    const th = TAU * swings * u + phase;
    return lightAngle + sway * motion * (0.84 * Math.sin(th) + 0.16 * Math.sin(2 * th + gust));
  };
  const lenAt = (u: number): number => L * (1 + 0.035 * motion * Math.sin(TAU * swings * u + phase + 1.2));

  // The feathered far end and the penumbra band set how much room the shadow quad needs across its width.
  const headR = headSize * t;
  const penBlur = t * (0.08 + soft) * 1.17 * 1.7 * 1.18;
  const penGrow = t * (0.55 + 0.85 * soft);
  const Wq = headR + penBlur + penGrow + 0.12 * t + 0.05;
  const footPad = penGrow + penBlur + Math.max(0.06, 0.012 * L);
  const pSx = L * 0.5 + footPad;
  const halfLen = (u: number): number => lenAt(u) * 0.5 + footPad;
  const posAt = (u: number): [number, number] => {
    const a = angleAt(u);
    const d = halfLen(u) * (L * 0.5) / pSx;
    return [Math.cos(a) * d, Math.sin(a) * d];
  };
  const contactR = Math.max(t * 1.8, 0.26 * k);

  // 1. Wide feathered penumbra lying on the ground, turning about the peg's foot as the light sways.
  fx.shape(pegShadow, {
    name: 'penumbra', space: 'ground', dur: PERIOD, loop: true,
    pos: posAt, rot: angleAt, size: [halfLen, Wq],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close: { size: SHRINK },
    p: {
      layer: 0, len: L, thick: t, head: headSize, soft, flat, shade: 0.64,
      grow: penGrow, grain, rough: 0.028, sx: pSx, sy: Wq,
    },
  });

  // 2. Dense umbra inside the penumbra: the peg's shaft flaring at the foot and its round head knob.
  fx.shape(pegShadow, {
    name: 'shadow', space: 'ground', dur: PERIOD, loop: true,
    pos: posAt, rot: angleAt, size: [halfLen, Wq],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, close: { size: SHRINK },
    p: {
      layer: 1, len: L, thick: t, head: headSize, soft, flat, shade: 0.46,
      grow: -t * 0.05, grain: grain + 3.7, rough: 0.016, sx: pSx, sy: Wq,
    },
  });

  // 3. Soft contact pool gathered at the peg's foot where the shadow meets the ground.
  fx.shape(pegContact, {
    name: 'contact', space: 'ground', dur: PERIOD, loop: true,
    pos: (u: number): [number, number] => {
      const a = angleAt(u);
      const off = contactR * 0.16;
      return [Math.cos(a) * off, Math.sin(a) * off];
    },
    rot: angleAt, size: [contactR * 1.35 / 0.55, contactR * 0.95 / 0.55],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0, close: { size: SHRINK },
    p: { soft, flat, shade: 0.42, grain, rx: 0.55, ry: 0.55 },
  });

  // 4. The peg prop: a short rounded post standing at the origin on the shadow's foot.
  const pegH = pegHeight * k;
  const pegR = 0.22 * pegH;
  fx.mesh({
    name: 'peg', geometry: 'column', dur: PERIOD, loop: true, pos: [0, 0, 0], size: pegH,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.06, variation: 0,
    close: { size: SHRINK },
    fallback: {
      shape: pegPost,
      spec: {
        name: 'peg', dur: PERIOD, loop: true, pos: [0, pegH * 0.5], size: [pegR * 1.25, pegH * 0.5],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05, close: { size: SHRINK },
        p: { grain },
      },
    },
  });
  // 5. Slow dust motes drifting through the lit air over the shadow, boiling in a 3D slab.
  if (motes > 0) {
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: motes * fx.intensity * (calm ? 0.6 : 1),
      life: [1, 2],
      from3d: { shape: 'box', w: 1.4 * k, h: 0.5, d: 1.0 * k, at: [0.6 * k, 0.36, 0.28 * k] },
      tilt: 0.42,
      speed: [0.03, 0.12], gravity: -0.16, drag: 0.5, dragZ: 0.5,
      flow: { strength: 0.05, scale: 0.7, scroll: 0.8, z: 0.06 },
      size: [0.036 * k, 0.07 * k],
      sizeOver: keys([0, 0.5], [0.25, 1], [1, 0.5]),
      alphaOver: keys([0, 0], [0.22, 0.85], [0.7, 0.55], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: softLook ? 0.65 : 0.2,
      close: { size: MOTE_CLOSE },
    });
  }

  // A faint breeze under the swaying shadow.
  fx.sound('wind', { loop: true, volume: 0.09, pitch: 0.78 });
}

export default defineEffect({
  id: 'shadow.soft-peg-sway',
  title: 'Swaying soft peg shadow',
  category: 'shadow',
  use: 'Place on a sunlit floor where a short wooden peg casts a soft stubby shadow that rocks slowly as the light sways.',
  find: {
    en: ['soft peg shadow swaying slowly', 'slow swaying peg shadow', 'stubby post shadow rocking gently', 'soft cast shadow of a short peg', 'gentle peg shadow on the ground'],
    zh: ['缓缓摇曳的木桩柔影', '轻柔摆动的短桩影子', '地面木桩柔边投影', '慢慢晃动的桩影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.9,
  extentMax: 3.5,
  center: [0.75, 0.6],
  kind: 'shadow',
  objects: ['peg'],
  params: {
    length: { default: 1.55, min: 0.9, max: 2.2, about: 'Cast length of the peg shadow from its foot to the head tip, in units.' },
    thickness: { default: 0.2, min: 0.11, max: 0.3, about: 'Half width of the shadow shaft and the size of the head knob.' },
    softness: { default: 0.46, min: 0.12, max: 0.9, about: 'How wide the penumbra feathers toward the far head of the shadow.' },
    lightAngle: { default: 0.44, min: 0.05, max: 1.35, about: 'Mean direction the shadow falls across the ground, in radians.' },
    sway: { default: 0.27, min: 0.05, max: 0.45, about: 'Peak angle the shadow swings to either side of the light direction.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole slow sways in each four second loop.' },
    pegHeight: { default: 0.85, min: 0.5, max: 1.15, about: 'Height of the peg standing at the shadow foot.' },
    headSize: { default: 1.55, min: 1.25, max: 1.95, about: 'Radius of the round head knob in multiples of the shaft half width.' },
    motes: { default: 10, min: 0, max: 24, about: 'Dust motes drifting through the light per second; 0 for none.' },
  },
  variants: {
    lowSun: {
      about: 'A long low-sun shadow stretches far across late floor light with a very soft head.',
      colors: ['#e8b06a', '#5a3a4e', '#ffe3ad'],
      params: { length: 2.2, lightAngle: 0.18, softness: 0.72, sway: 0.26, thickness: 0.22, pegHeight: 0.66 },
      speed: 0.8,
    },
    brisk: {
      about: 'A breezy afternoon rocks the peg shadow faster with a shorter swing and a crisper edge.',
      params: { cycles: 3, sway: 0.36, length: 1.3, softness: 0.24, headSize: 1.4 },
      speed: 1.1,
    },
    stubby: {
      about: 'A short thick peg casts a compact fat shadow with only a faint slow sway.',
      params: { length: 1.05, thickness: 0.3, headSize: 1.9, softness: 0.5, sway: 0.1, pegHeight: 0.98 },
    },
    quiet: {
      about: 'A still pale shadow with no drifting dust for a quiet interior floor.',
      colors: ['#d8d2ea', '#5b5578', '#fff1cf'],
      params: { sway: 0.06, softness: 0.6, motes: 0, length: 1.35, pegHeight: 0.6 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
