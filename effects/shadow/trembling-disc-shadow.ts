import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { discBody, discGlint, shiverRing, tremblingShadow } from '../../shapes/trembling-disc-shadow.ts';

type Params = 'radius' | 'softness' | 'tremor' | 'quiver' | 'hover' | 'discSize' | 'tilt' | 'shiver' | 'motes';

const TAU = Math.PI * 2;
/** Whole number of drawings at 15 and 12 a second (30 and 24), so the steps never stutter at a period seam. */
const PERIOD = 2;
const RELEASE = 0.7;
/** Shrinks every standing part shut inside the release, with room for the last stepped drawing. */
const SHRINK = keys([0, 1], [0.26, 1], [0.82, 0]);
const MOTE_CLOSE = keys([0, 1], [0.3, 1], [0.8, 0]);

/**
 * Shared builder for the normal and reduced-motion plays. A torn-down 3D composition: the shadow and the broken
 * quivering ring lie flat on the ground (`space: 'ground'`), the disc hovers above them in the view plane and rocks,
 * and dust motes boil up out of a 3D slab over the shadow footprint (`from3d`).
 */
function paint(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const { radius, softness, tremor, quiver, hover, discSize, tilt, shiver, motes } = p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0 ? 1 : 0;
  const soft = fx.look.edge > 0.2;
  const calmK = calm ? 0.4 : 1;
  const R = radius * k;
  const hoverH = hover;
  const discR = discSize * k;
  const lobes = Math.max(1, Math.round(quiver));
  const wobble = tremor * calmK;
  // Ground plane: the quad holds the rim, its wobble and the full feathered penumbra inside uv = 1.
  const span = R * 1.42;
  const ringSpan = R * 1.5;
  const phase = fx.rand.range(0, TAU);
  const phase2 = fx.rand.range(0, TAU);
  const shake = tilt * (calm ? 0.45 : 1);
  const sway = shake * 0.09;
  const rock = shake * 0.18;
  const slide = shake * 0.08;

  // The shadow's centre shivers a little more than the disc sways: a slide from the tilt plus a fine tremor.
  const shiftx = (u: number): number =>
    (slide * Math.sin(TAU * 2 * u + phase + 0.35) + wobble * 0.3 * R * Math.sin(TAU * 4 * u + phase2)) / span;
  const shifty = (u: number): number => (wobble * 0.24 * R * Math.cos(TAU * 3 * u + phase)) / span;
  const discPos = (u: number): [number, number] => [
    sway * Math.sin(TAU * 2 * u + phase),
    hoverH + shake * 0.03 * Math.sin(TAU * 3 * u + phase2),
  ];
  const discRot = (u: number): number => rock * Math.sin(TAU * 2 * u + phase2);

  // 1. The round penumbra of the cast shadow, trembling on the floor and tinted by its role colour.
  fx.shape(tremblingShadow, {
    name: 'shadow', space: 'ground', dur: PERIOD, loop: true, size: span,
    color: 'secondary', glow: 0,
    p: {
      radius: 0.64, wobble, lobes, soft: 0.055 + softness * 0.21, shade: 0.42, tint: 0.85,
      shiftx, shifty, deep: 0.66, flat, phase: phase + 0.4,
    },
    close: { size: SHRINK },
  });

  // 2. The dense umbra at the heart of the shadow, tighter, darker and lagging a touch behind the rim.
  fx.shape(tremblingShadow, {
    name: 'shadow', space: 'ground', dur: PERIOD, loop: true, size: span,
    color: 'primary', glow: 0,
    p: {
      radius: 0.55, wobble: wobble * 0.84, lobes: lobes + 1, soft: 0.035 + softness * 0.11, shade: 0.33, tint: 0.8,
      shiftx: (u) => shiftx(u - 0.015), shifty: (u) => shifty(u - 0.015), deep: 0.55, flat, phase: phase + 1.3,
    },
    close: { size: SHRINK },
  });

  // 3. Broken quivering rings around the rim: the tremble made visible as light travelling round the shadow.
  if (shiver > 0) {
    const ringW = 0.034 + 0.062 * shiver;
    const ringGlow = soft ? 0.36 : 0.18;
    fx.shape(shiverRing, {
      name: 'shiver', space: 'ground', dur: PERIOD, loop: true, size: ringSpan,
      color: 'accent', color2: 'primary', glow: ringGlow,
      p: {
        radius: 0.68, width: ringW, wobble: wobble * 1.15 * 0.9, lobes: lobes + 2,
        gap: 0.42, phase: phase + 0.2, flat,
      },
      close: { size: SHRINK },
    });
    fx.shape(shiverRing, {
      name: 'shiver', space: 'ground', dur: PERIOD, loop: true, size: ringSpan,
      color: 'primary', color2: 'accent', glow: ringGlow,
      p: {
        radius: 0.59, width: ringW * 0.62, wobble: wobble * 1.15 * 0.7, lobes,
        gap: 0.52, phase: phase + 2.1, flat,
      },
      close: { size: SHRINK },
    });
  }

  // 4. The hovering disc: a round plate above the shadow, rocking gently with the tremble.
  const discS = discR / 0.84;
  const squash = 0.76;
  fx.shape(discBody, {
    name: 'disc', dur: PERIOD, loop: true, pos: discPos, rot: discRot, size: discS,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.12 : 0.05,
    p: { radius: 0.84, rim: 0.2, squash, boss: 0.34, groove: 0.58, shine: 0.75, turn: (u) => u },
    close: { size: SHRINK },
  });

  // 5. A specular crescent and star gliding over the disc face.
  fx.shape(discGlint, {
    name: 'disc', dur: PERIOD, loop: true, pos: discPos, rot: discRot, size: discS,
    color: 'core', color2: 'accent', glow: soft ? 0.7 : 0.22,
    p: { radius: 0.54, width: 0.045, arc: 0.6, turn: (u) => u, squash, flat },
    close: { size: SHRINK },
  });

  // 6. Dust motes shaken loose, boiling up in 3D out of a thin slab covering the shadow footprint.
  if (motes > 0) {
    const slab = R * 1.7;
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: motes * fx.intensity,
      life: [0.5, 1],
      from3d: { shape: 'box', w: slab, h: 0.1, d: slab, at: [0, 0.08, 0] },
      tilt: 0.55,
      speed: [0.1, 0.42],
      gravity: -0.9, gravityZ: 0, drag: 1.5, dragZ: 1.5,
      flow: { strength: 0.1, scale: 0.4, scroll: 1.2, z: 0.08 },
      size: [0.05 * k, 0.095 * k],
      sizeOver: keys([0, 0.55], [0.25, 1], [1, 0.35]),
      alphaOver: keys([0, 0], [0.16, 0.9], [0.65, 0.65], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.7 : 0.22,
      close: { size: MOTE_CLOSE },
    });
  }

  // A low hum while the disc hovers, and a soft pop as it settles away.
  fx.sound('hum', { loop: true, volume: 0.26, pitch: 0.72 });
  fx.sound('pop', { when: 'stop', volume: 0.32, pitch: 0.8 });
}

export default defineEffect({
  id: 'shadow.trembling-disc-shadow',
  title: 'Trembling shadow under a disc',
  category: 'shadow',
  use: 'Play on the ground under a hovering disc or saucer while it hovers and trembles, showing the round shadow quivering beneath it.',
  find: {
    en: ['trembling round shadow under disc', 'quivering shadow below a hovering disc', 'shivering ground shadow under a saucer', 'trembling cast shadow', 'hovering disc shadow'],
    zh: ['圆盘下颤抖的圆形影子', '悬浮圆盘下的抖动阴影', '地面发抖的圆影', '颤动投影'],
  },
  events: ['world.quake'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.8,
  extentMax: 2.65,
  center: [0, 0.35],
  kind: 'shadow',
  objects: ['disc'],
  params: {
    radius: { default: 0.95, min: 0.55, max: 1.5, about: 'Radius of the trembling shadow cast on the ground.' },
    softness: { default: 0.42, min: 0.16, max: 0.72, about: 'How wide and feathered the soft penumbra around the dark umbra is.' },
    tremor: { default: 0.055, min: 0.015, max: 0.12, about: 'How far the rim of the shadow and ring shiver from a circle.' },
    quiver: { default: 5, min: 3, max: 9, about: 'Number of wobbling lobes travelling round the shadow rim.' },
    hover: { default: 1.35, min: 0.6, max: 1.9, about: 'Height of the hovering disc above the ground.' },
    discSize: { default: 0.52, min: 0.3, max: 0.78, about: 'Radius of the hovering disc.' },
    tilt: { default: 0.55, min: 0, max: 1, about: 'How much the disc rocks and sways, and its shadow slides; 0 holds them level and still.' },
    shiver: { default: 0.7, min: 0, max: 1, about: 'Strength of the broken quivering ring hugging the shadow rim; 0 hides the ring.' },
    motes: { default: 20, min: 0, max: 40, about: 'Dust motes shaken loose per second; 0 for none.' },
  },
  variants: {
    tiny: {
      about: 'A small disc hovers low over a compact, tight shadow with quick, small shivers.',
      params: { radius: 0.62, hover: 0.78, discSize: 0.34, softness: 0.3, tremor: 0.07, motes: 6, shiver: 0.5 },
      speed: 1.2,
    },
    heavy: {
      about: 'A big disc hangs high over a broad, dark shadow that rocks and slides heavily.',
      params: { radius: 1.38, hover: 1.75, discSize: 0.72, softness: 0.6, tremor: 0.1, quiver: 8, tilt: 1, shiver: 0.9, motes: 30 },
      speed: 0.75,
    },
    ringed: {
      about: 'A bright broken ring buzzes tight around the shadow rim while the disc barely rocks.',
      colors: ['#7cffb2', '#1f7a6e', '#ffd166'],
      params: { radius: 0.92, shiver: 1, tremor: 0.085, quiver: 7, tilt: 0.2, motes: 10 },
      speed: 1.15,
    },
    dusty: {
      about: 'A pale disc floats over a soft shadow while a cloud of dust motes boils up off it.',
      colors: ['#e9d7ff', '#7f6bd6', '#ffb3c7'],
      params: { softness: 0.68, tremor: 0.035, motes: 38, tilt: 0.35, shiver: 0.35, quiver: 4 },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
