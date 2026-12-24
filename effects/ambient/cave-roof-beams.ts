import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Closing, Fx, Role } from '../../core/index.ts';
import { caveGap, cavePool } from '../../shapes/cave-roof-beams.ts';

type Params = 'gapSize' | 'shafts' | 'slant' | 'spread' | 'width' | 'span' | 'motes' | 'sparkles' | 'drift';

// Six seconds: a whole number of drawings in both stepped themes (90 at 15 fps toon, 72 at 12 fps pixel),
// and a multiple of the longest particle life (2 s motes, 1 s sparkles), so the loop closes without a jump.
const PERIOD = 6;
const RELEASE = 1.3;
const UP = Math.PI / 2;

/** Smooth 0..1 ramp between two edges (for taper profiles). */
function smooth01(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

interface RoofGap {
  x: number;
  y: number;
  z: number;
  size: number;
  phase: number;
  rim: Role;
  beamPaint: readonly [Role, Role, Role];
}

/** Shared builder for the normal and reduced-motion plays; `calm` holds the beams and dust steady. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { gapSize, shafts, slant, spread, width, span, motes, sparkles, drift } = fx.p;
  const k = fx.intensity;
  const ks = 0.84 + 0.16 * Math.sqrt(k);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const shaftCount = Math.max(1, Math.round(shafts));
  const driftScale = calm ? 0.3 : drift;
  // Rough cave roof rock reads as deep shade until a game recolours the openings, then it takes its second colour.
  const rockRole: Role = fx.recoloured('openings') ? 'secondary' : 'dark';

  // Three openings at different depths across the cave roof: the outer pair catch the main colour, the deep
  // centre opening glows with the accent, so the view separates in the round as the camera turns.
  const gapA: RoofGap = {
    x: -1.14, y: 2.14, z: 0.52, size: 0.43, phase: 0.13,
    rim: 'primary', beamPaint: ['core', 'primary', 'accent'],
  };
  const gapB: RoofGap = {
    x: 0.04, y: 2.46, z: -0.62, size: 0.49, phase: 0.64,
    rim: 'accent', beamPaint: ['core', 'accent', 'primary'],
  };
  const gapC: RoofGap = {
    x: 1.16, y: 2.22, z: 0.20, size: 0.41, phase: 0.37,
    rim: 'primary', beamPaint: ['core', 'primary', 'accent'],
  };
  const gaps: readonly RoofGap[] = [gapA, gapB, gapC];

  // Slow breathing of each opening around the loop; calm holds them nearly steady.
  const breath = (g: RoofGap): ((u: number) => number) => (u) =>
    calm ? 0.90 + 0.05 * Math.sin(TAU * (u + g.phase)) : 0.86 + 0.14 * Math.sin(TAU * (u + g.phase));

  // ---- 1. Roof openings: ragged bright holes high in the cave roof, placed in space at three depths.
  const gapClose: Closing = { size: keys([0, 1], [0.62, 0]), p: { open: keys([0, 1], [0.45, 0]) } };
  for (const g of gaps) {
    const gx = g.x * span;
    const half = 0.98 * gapSize * ks * (g.size / 0.46);
    fx.shape(caveGap, {
      name: 'openings', at: 0, dur: PERIOD, loop: true,
      pos: [gx, g.y, g.z],
      size: [half, half] as const,
      color: 'core', color2: g.rim, color3: rockRole,
      glow: soft ? 0.75 : 0,
      p: { open: breath(g), rock: 1, phase: g.phase },
      close: gapClose,
    });
  }

  // ---- 2. Light shafts: real slanted ribbons in space from each roof opening down to the cave floor,
  // fanning in width and depth, swaying gently and breathing with the opening that feeds them.
  const beamW = 0.40 * width * ks * (0.72 + 0.28 * gapSize);
  // Ribbon vertices carry the layer alpha even when their width shrinks to zero, so end on a zero alpha too.
  const beamClose: Closing = flat ? { size: keys([0, 1], [0.66, 0]), alpha: keys([0, 1], [0.66, 1], [0.70, 0]) }
    : { size: keys([0, 1], [0.78, 0]), alpha: keys([0, 1], [0.72, 0]) };
  for (const g of gaps) {
    const gx = g.x * span;
    const mouthY = g.y - 0.06;
    const drop = mouthY - 0.05;
    const landX = gx + drop * slant;
    for (let i = 0; i < shaftCount; i += 1) {
      const t = (i + 0.5) / shaftCount - 0.5;
      const topX = gx + t * 0.30;
      const topZ = g.z + t * 0.22;
      const botX = landX + t * spread * 1.9;
      const botY = 0.04;
      const botZ = g.z + t * spread * 0.55 + 0.06;
      const sway = (calm ? 0.016 : 0.060) * (0.35 + 0.65 * fx.rand.next()) * (i % 2 === 0 ? 1 : -1);
      const phase = fx.rand.next();
      fx.ribbon({
        name: 'beams', at: 0, dur: PERIOD, loop: true, segments: 18,
        path: (s, u): [number, number, number] => {
          const bend = Math.sin(Math.PI * s);
          const swing = sway * Math.sin(TAU * (u + phase));
          return [
            topX + (botX - topX) * s + swing * bend,
            mouthY + (botY - mouthY) * s,
            topZ + (botZ - topZ) * s + 0.09 * bend,
          ];
        },
        width: (u) => {
          const br = breath(g)(u);
          return flat ? beamW * (0.72 + 0.28 * br) : beamW * (0.68 + 0.32 * br) * (0.92 + 0.08 * br);
        },
        taper: (s) => (0.38 + 0.62 * s) * (1 - 0.84 * smooth01(0.60, 1.0, s)),
        color: g.beamPaint,
        alpha: flat ? 1 : (u) => Math.pow(breath(g)(u), 1.1) * 0.86,
        glow: soft ? 0.8 : 0.15,
        close: beamClose,
      });
    }
  }

  // ---- 3. Light pools on the cave floor beneath each opening, with a bright foot under every shaft.
  // They lie on the floor in three dimensions and read as squashed light patches in the 2D view.
  const poolClose: Closing = { size: keys([0, 1], [0.66, 0]) };
  const sizeScale = 0.72 + 0.28 * gapSize;
  for (const g of gaps) {
    const gx = g.x * span;
    const drop = g.y - 0.06 - 0.05;
    const landX = gx + drop * slant;
    const halfW = (0.88 + 0.34 * spread) * ks * sizeScale;
    const halfH = 0.56 * ks * sizeScale;
    fx.shape(cavePool, {
      name: 'pools', at: 0, dur: PERIOD, loop: true, space: 'ground',
      pos: [landX, -g.z * 0.9 + 0.06, 0.014],
      size: [halfW, halfH] as const,
      color: 'core', color2: 'accent', color3: 'secondary',
      glow: soft ? 0.6 : 0,
      p: { open: breath(g), shafts: shaftCount, spread, phase: g.phase },
      close: poolClose,
    });
  }

  // ---- 4. Dust motes: fine specks drifting through a box of cave air in three dimensions, floating up
  // on a slight buoyancy and curling through the shafts; the game's gravity and wind reach them.
  fx.field({
    name: 'motes', sprite: 'mote',
    at: 0, dur: PERIOD, loop: true,
    rate: motes * k * (calm ? 0.75 : 1),
    life: [1.0, 2.0],
    from3d: { shape: 'box', w: 3.5 * span, h: 1.9, d: 1.7, at: [0, 1.18, 0.05] },
    dir: UP, spread: 1.5,
    speed: [0.05 * driftScale, 0.20 * driftScale],
    gravity: -0.08, drag: 0.5,
    size: soft ? [0.032 * ks, 0.065 * ks] : [0.045 * ks, 0.082 * ks],
    sizeOver: flat ? keys([0, 0], [0.2, 1], [0.8, 0.9], [1, 0]) : keys([0, 0], [0.2, 1], [0.74, 0.84], [1, 0]),
    alpha: soft ? 0.9 : 1,
    alphaOver: flat ? 1 : (u) => smooth01(0, 0.2, u) * (1 - smooth01(0.68, 1.0, u)),
    flow: { strength: 0.05 + 0.10 * driftScale, scale: 0.65, scroll: 0.15 + 0.55 * driftScale, z: 0.06 },
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.9 : 0,
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  // ---- 5. Sparkles: crisp twinkling glints blinking in and out of the beams as they drift with the dust.
  fx.field({
    name: 'sparkles', sprite: 'spark',
    at: 0, dur: PERIOD, loop: true,
    rate: sparkles * k * (calm ? 0.55 : 1),
    life: calm ? [1.4, 2.0] : [0.5, 1.0],
    from3d: { shape: 'box', w: 3.3 * span, h: 1.8, d: 1.6, at: [0, 1.15, 0.06] },
    dir: UP, spread: 1.6,
    speed: [0.04 * driftScale, 0.14 * driftScale],
    gravity: -0.10, drag: 0.6,
    rot: [0, TAU], spin: [-2.5, 2.5],
    size: soft ? [0.060 * ks, 0.125 * ks] : [0.095 * ks, 0.170 * ks],
    sizeOver: calm ? keys([0, 0], [0.25, 1], [0.75, 0.9], [1, 0]) : keys([0, 0], [0.35, 1], [1, 0]),
    alphaOver: calm ? keys([0, 0], [0.25, 1], [0.75, 0.75], [1, 0]) : keys([0, 0], [0.25, 1], [0.6, 0.85], [1, 0]),
    alpha: soft ? 0.95 : 1,
    flow: { strength: 0.04 + 0.06 * driftScale, scale: 0.55, scroll: 0.10 + 0.40 * driftScale, z: 0.04 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 1.0 : 0,
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  // ---- 6. Light: three lights at the roof openings that breathe with them for hosts that light the scene.
  for (const g of gaps) {
    fx.light({
      name: 'openings', at: 0, dur: PERIOD, loop: true,
      pos: [g.x * span, g.y - 0.15, g.z + 0.15],
      color: 'core',
      intensity: (u) => (0.55 + 0.65 * breath(g)(u)) * (0.7 + 0.3 * Math.min(2, k)),
      radius: 3.2 * ks,
      close: { alpha: keys([0, 1], [0.55, 0]) },
    });
  }

  // Quiet echoing cave air that loops seamlessly and stops when the effect stops.
  fx.sound('wind', { loop: true, volume: calm ? 0.14 : 0.18, pitch: 0.6 });
}

export default defineEffect({
  id: 'ambient.cave-roof-beams',
  title: 'Cave roof beams',
  category: 'ambient',
  kind: 'lightcast',
  objects: [],
  use: 'Play it inside a cave or cavern when daylight falls through ragged openings in the roof and dust sparkles in the shafts; place it on the cave floor and stop it when the scene changes.',
  find: {
    en: ['cave roof beams sparkle', 'cave roof beams', 'sparkling cave roof light beams', 'sunbeams through cave roof', 'cave light shafts sparkle', 'sparkling dust in cave sunbeams', 'cavern roof light beams', 'cave god rays dust', 'roof beams sparkle'],
    zh: ['洞顶光束闪烁', '洞穴顶部光束', '洞穴光柱闪光', '洞顶透光尘埃', '岩洞光束微尘', '洞穴耶稣光'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.35,
  extent: 3.0,
  center: [0, 1.35],
  extentMax: 4.5,
  params: {
    gapSize: { default: 1.0, min: 0.6, max: 1.6, about: 'Size of the ragged daylight openings in the cave roof.' },
    shafts: { default: 2, min: 1, max: 3, about: 'Number of light shafts fanning down from each roof opening; rounded to a whole number.' },
    slant: { default: 0.25, min: -0.5, max: 0.55, about: 'Sideways lean of the shafts per unit of drop; negative leans left, 0 falls straight down.' },
    spread: { default: 0.52, min: 0.2, max: 0.85, about: 'How widely the shafts of one opening fan apart as they reach the cave floor.' },
    width: { default: 1.0, min: 0.55, max: 1.6, about: 'Thickness of every light shaft relative to the default.' },
    span: { default: 1.0, min: 0.65, max: 1.2, about: 'How far apart the three roof openings spread across the cave ceiling.' },
    motes: { default: 26, min: 8, max: 44, about: 'Dust motes drifting through the cave air per second.' },
    sparkles: { default: 26, min: 10, max: 36, about: 'Twinkling glints flashing in and out of the beams per second.' },
    drift: { default: 1.0, min: 0.25, max: 2.0, about: 'How briskly the dust stirs and the shafts sway; 0.25 is nearly still air, 2 a lively draft.' },
  },
  variants: {
    goldenHour: {
      about: 'Warm golden shafts fanning wide from broad roof openings while bright sparkles dance in the beams.',
      colors: ['#ffd766', '#8a4b1e', '#ff9a3c', '#fff6d6'],
      params: { gapSize: 1.25, shafts: 3, spread: 0.72, slant: 0.36, width: 1.15, motes: 18, sparkles: 30, drift: 1.15 },
    },
    moonlit: {
      about: 'Cool silver-blue shafts leaning left through narrow roof cracks, with sparse slow glints.',
      colors: ['#b8d8ff', '#2c3f70', '#7fa6e8', '#f0f6ff'],
      params: { gapSize: 0.82, shafts: 2, spread: 0.36, slant: -0.34, width: 0.82, motes: 28, sparkles: 10, drift: 0.6 },
    },
    crystal: {
      about: 'Thick bright shafts and a dense swarm of emerald sparkles for a crystal-filled cavern.',
      colors: ['#8dffe6', '#1c7a73', '#3fd0c9', '#eafff8'],
      params: { gapSize: 1.42, shafts: 3, spread: 0.8, width: 1.4, motes: 32, sparkles: 36, drift: 1.45 },
    },
    quiet: {
      about: 'A hushed dark cavern with thin quiet shafts, slow drifting dust and very few sparkles.',
      colors: ['#d8c9a8', '#3b3428', '#a08a64', '#fff2d8'],
      params: { gapSize: 0.7, shafts: 1, spread: 0.25, width: 0.62, span: 0.85, motes: 36, sparkles: 10, drift: 0.3 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
