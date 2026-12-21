import { defineEffect, ease, fade, keys, ramp, type Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { lintelBeam, stoneBlock } from '../../shapes/window-lintel.ts';

type Param =
  | 'openingWidth'
  | 'openingHeight'
  | 'overhang'
  | 'thickness'
  | 'dropHeight'
  | 'dropTime'
  | 'rebound'
  | 'bevel'
  | 'grooves'
  | 'dust'
  | 'chips';

/** Total play length in seconds (once). */
const DURATION = 2.2;
/** Short held pause at the top before the lintel starts to fall. */
const LEAD = 0.05;
/** Seconds over which the placed assembly fades away cleanly at the end of the play. */
const END = 0.26;
/** Rebound bounce period and damping. */
const BOUNCE_PERIOD = 0.34;
const BOUNCE_DAMP = 6.2;

/** Drawn extents of the stone shapes inside their quads (fractions of the quad half-size). */
const BLOCK_W = 0.95;
const BLOCK_H = 0.88;

/** Quad half-sizes and aspect for a stone block drawn at the given half extents (half-width, half-height). */
function fitBlock(halfW: number, halfH: number): { size: readonly [number, number]; aspect: number } {
  const hw = halfW / BLOCK_W;
  const hh = halfH / BLOCK_H;
  return { size: [hw, hh], aspect: hw / hh };
}

function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const power = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  // ---- Layout in space: the window opening stands on its sill on the ground plane, the lintel lands on the jambs ----
  const halfW = p.openingWidth;
  const H = p.openingHeight;
  const jambW = 0.24 * H;
  const outerW = halfW + jambW;
  const sillH = 0.22 * H;
  const topY = sillH + H;
  const halfL = outerW + p.overhang;
  const T = p.thickness;
  const restY = topY + T * 0.5;
  const dropH = p.dropHeight;
  const dropT = calm ? p.dropTime * 1.35 : p.dropTime;
  const tHit = LEAD + dropT;
  const rebound = calm ? 0 : p.rebound;
  const grooves = Math.max(2, Math.round(p.grooves));
  const bevel = p.bevel;
  const dustN = Math.max(1, Math.round(p.dust * power));
  const chipsN = Math.max(1, Math.round(p.chips * power));

  // The whole assembly is gone before the play ends: `settleStart` is when the fade begins.
  const settleStart = DURATION - END;
  const avail = Math.max(0.6, settleStart - 0.05 - tHit);
  const endU = settleStart / DURATION;
  const fadeOut = keys([0, 1], [endU, 1], [0.992, 0], [1, 0]);

  // ---- Motion: fall under its own weight, thud onto the jambs, bounce and rock down to rest ----
  const yAt = (t: number): number => {
    if (t <= LEAD) return restY + dropH;
    if (t < tHit) {
      const q = (t - LEAD) / dropT;
      return restY + dropH * (1 - q * q);
    }
    if (rebound <= 0.001) return restY;
    const dt = t - tHit;
    const amp = 0.115 * rebound * k;
    return restY + amp * Math.abs(Math.sin(Math.PI * dt / BOUNCE_PERIOD)) * Math.exp(-BOUNCE_DAMP * dt);
  };
  const rotAt = (t: number): number => {
    if (t <= LEAD) return 0.022;
    if (t < tHit) {
      const q = (t - LEAD) / dropT;
      return 0.022 * (1 - q);
    }
    if (rebound <= 0.001) return 0;
    const dt = t - tHit;
    return 0.032 * rebound * Math.exp(-4.8 * dt) * Math.sin(2 * Math.PI * dt / 0.46);
  };

  // ---- 1. Ground contact: soft shadow under the opening that widens with the thud, and a dust shock ring ----
  const shadowW = outerW + 0.42;
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0],
    size: [shadowW / 0.8, shadowW * 0.44],
    color: 'dark',
    color2: 'dark',
    alpha: (u: number) => (flat ? 1 : 0.34) * fadeOut(u),
    glow: 0,
    p: { radius: 0.8, hole: -0.1, bloom: 0 },
  });
  const ringLife = Math.min(0.66, avail * 0.85);
  fx.shape(ring, {
    name: 'ring',
    space: 'ground',
    at: tHit,
    dur: ringLife,
    pos: [0, 0],
    size: [(outerW + 0.65) * (calm ? 0.84 : 1), 0.95 * (calm ? 0.84 : 1)] as const,
    color: 'primary',
    color2: 'accent',
    alpha: flat ? 1 : keys([0, 0.6], [0.3, 0.9], [1, 0]),
    glow: soft ? 0.36 : 0.05,
    p: {
      radius: ramp(0.22, 0.82, ease.outCubic),
      width: keys([0, 0.14], [0.35, 0.07], [1, 0]),
      bloom: 0.45,
    },
  });

  // ---- 2. Window opening (object): dressed stone sill and two jambs the lintel will land on ----
  const openingGlow = soft ? 0.14 : 0.04;
  const sillW = outerW + 0.1;
  const sillFit = fitBlock(sillW, sillH * 0.5);
  fx.shape(stoneBlock, {
    name: 'opening',
    dur: DURATION,
    pos: [0, sillH * 0.5],
    size: sillFit.size,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: fadeOut,
    glow: openingGlow,
    p: { aspect: sillFit.aspect, bevel, panels: Math.max(2, Math.round(sillW * 1.2)), grain: 0.45 },
  });
  const jambFit = fitBlock(jambW * 0.5, H * 0.5);
  for (const side of [-1, 1] as const) {
    fx.shape(stoneBlock, {
      name: 'opening',
      dur: DURATION,
      pos: [side * (halfW + jambW * 0.5), sillH + H * 0.5],
      size: jambFit.size,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: fadeOut,
      glow: openingGlow,
      p: { aspect: jambFit.aspect, bevel, panels: 2, grain: 0.45 },
    });
  }

  // ---- 3. The lintel: the rigid carved crosspiece that drops into place across the top of the opening ----
  const beamFit = fitBlock(halfL, T * 0.5);
  fx.shape(lintelBeam, {
    name: 'lintel',
    dur: DURATION,
    pos: u => [0, yAt(u * DURATION)] as const,
    rot: u => rotAt(u * DURATION),
    size: beamFit.size,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: fadeOut,
    glow: soft ? 0.18 : 0.05,
    p: { aspect: beamFit.aspect, bevel, panels: grooves, grain: 0.5 },
  });

  // ---- 4. Broken stone chips: 3D chunks tumble off both bearing ends, fine grit showers the full span ----
  const chunkCount = Math.max(1, Math.round(chipsN * 0.32));
  const chunkDur = Math.min(0.62, avail * 0.55);
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'crumbs',
      geometry: 'chunks',
      at: tHit,
      dur: chunkDur,
      count: chunkCount,
      pos: [side * (outerW - 0.12), 0.1, topY],
      radius: 0.1 * k,
      size: u => (0.115 + 0.035 * k) * (1 - 0.25 * u),
      speed: (calm ? 0.55 : 1.05) * k,
      lift: (calm ? 0.4 : 0.85) * k,
      gravity: 6.5,
      drag: 0.9,
      spin: calm ? 2 : 5.5,
      variation: 0.5,
      erode: keys([0, 0], [0.6, 0], [1, 1]),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.5,
      emissive: 0,
      fallback: 'none',
    });
  }
  fx.field({
    name: 'crumbs',
    sprite: 'shard',
    at: tHit,
    emit: 0.08,
    count: Math.max(2, Math.round(chipsN * 1.6)),
    life: [Math.min(0.4, avail * 0.36), Math.min(0.72, avail * 0.62)],
    from3d: { shape: 'box', w: 2 * outerW * 0.96, h: 0.1, d: 0.32, at: [0, topY + T * 0.25, 0] },
    dir: -Math.PI / 2,
    spread: 1.5,
    speed: [0.3 * k, 1.25 * k],
    gravity: 6.5,
    drag: 1.2,
    size: [0.042 * k, 0.085 * k],
    aspect: [1.2, 2.2],
    sizeOver: u => 1 - 0.3 * u,
    rot: [0, 6.28],
    spin: [-6, 6],
    alphaOver: fade(0.06, 0.3),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.18 : 0.02,
  });

  // ---- 5. Mortar dust: a burst from the bearing seam, then a slow sift down the face of the opening ----
  const dustSprite = soft ? 'mote' : 'puff';
  fx.field({
    name: 'dust',
    sprite: dustSprite,
    at: tHit,
    emit: 0.08,
    count: Math.max(2, Math.round(dustN * 0.8)),
    life: [avail * 0.5, avail * 0.88],
    from3d: { shape: 'box', w: 2 * outerW * 0.94, h: 0.1, d: 0.34, at: [0, topY + T * 0.35, 0] },
    dir: Math.PI / 2,
    spread: 2.7,
    speed: [0.4 * (calm ? 0.7 : 1) * k, 1.7 * (calm ? 0.65 : 1) * k],
    gravity: 0.55,
    drag: 2.2,
    size: soft ? [0.075 * k, 0.17 * k] : [0.11 * k, 0.22 * k],
    sizeOver: keys([0, 0.55], [0.35, 0.95], [0.75, 1.15], [1, 1]),
    alpha: soft ? 0.62 : 0.92,
    alphaOver: fade(0.08, 0.5),
    rot: [0, 6.28],
    spin: [-1.1, 1.1],
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.3 : 0.04,
  });
  // Dust squeezing sideways out of both bearing joints.
  const jetCount = Math.max(1, Math.round(dustN * 0.16));
  for (const side of [-1, 1] as const) {
    fx.field({
      name: 'dust',
      sprite: dustSprite,
      at: tHit,
      emit: 0.05,
      count: jetCount,
      life: [avail * 0.35, avail * 0.62],
      from3d: { shape: 'sphere', r: 0.07, at: [side * (outerW + 0.02), topY + T * 0.1, 0] },
      dir: side > 0 ? 0 : Math.PI,
      spread: 1.0,
      speed: [0.5 * k, 1.6 * k],
      gravity: 0.45,
      drag: 2.0,
      size: soft ? [0.06 * k, 0.13 * k] : [0.09 * k, 0.18 * k],
      sizeOver: keys([0, 0.55], [0.4, 1.0], [0.8, 1.2], [1, 1]),
      alpha: soft ? 0.55 : 0.9,
      alphaOver: fade(0.08, 0.45),
      rot: [0, 6.28],
      spin: [-0.9, 0.9],
      color: ['core', 'primary', 'secondary'],
      glow: soft ? 0.28 : 0.04,
    });
  }
  fx.field({
    name: 'dust',
    sprite: dustSprite,
    at: tHit + avail * 0.05,
    emit: avail * 0.35,
    count: Math.max(2, Math.round(dustN * 0.6)),
    life: [avail * 0.3, avail * 0.55],
    from3d: { shape: 'box', w: 2 * halfW * 0.92, h: 0.08, d: 0.22, at: [0, topY - 0.04, 0] },
    dir: -Math.PI / 2,
    spread: 0.55,
    speed: [0.12, 0.5],
    gravity: 1.35,
    drag: 0.9,
    size: soft ? [0.05 * k, 0.11 * k] : [0.08 * k, 0.14 * k],
    sizeOver: u => 0.7 + 0.55 * u,
    alpha: soft ? 0.5 : 0.82,
    alphaOver: fade(0.1, 0.5),
    color: ['secondary', 'primary', 'core'],
    glow: soft ? 0.18 : 0.03,
  });

  // ---- 6. Feel and sound: the whoosh of the fall, the heavy stone thud, the settling grit ----
  fx.feel({ at: tHit, shake: calm ? 0 : 0.16 * Math.min(1.3, 0.5 + 0.5 * rebound) });
  fx.sound('whoosh', { at: LEAD, volume: 0.35, pitch: 0.82 });
  fx.sound('heavy', { at: tHit, volume: 0.8, pitch: 0.7 });
  fx.sound('hit', { at: tHit, volume: 0.35, pitch: 0.55 });
  fx.sound('hiss', { at: tHit + avail * 0.12, volume: 0.3, pitch: 0.62 });
}

export default defineEffect({
  id: 'earth.window-lintel-drop',
  title: 'Window lintel dropping into place',
  category: 'earth',
  use: 'Place at the top of a stone window opening under construction when its carved lintel drops from above, thuds onto the jambs and settles with dust and loose chips.',
  find: {
    en: [
      'window lintel dropping into place',
      'stone lintel drop',
      'lintel set onto window jambs',
      'doorway crosspiece landing',
      'masonry lintel thud',
      'carved beam falls into slot',
    ],
    zh: ['窗楣落位', '石门楣落下', '过梁就位', '石梁落座', '窗框横梁安放'],
  },
  events: ['break.stone', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.2,
  center: [0, 1.5],
  kind: 'debris',
  objects: ['opening'],
  elemental: true,
  params: {
    openingWidth: { default: 0.95, min: 0.65, max: 1.25, about: 'Half-width of the window opening between the jambs, in units.' },
    openingHeight: { default: 1.25, min: 0.85, max: 1.65, about: 'Height of the window opening from the sill to the lintel seat, in units.' },
    overhang: { default: 0.38, min: 0.2, max: 0.65, about: 'How far the lintel sticks out past each outer jamb, in units.' },
    thickness: { default: 0.44, min: 0.28, max: 0.64, about: 'Thickness of the lintel beam, in units.' },
    dropHeight: { default: 1.0, min: 0.45, max: 1.85, about: 'How far above its seat the lintel starts before dropping, in units.' },
    dropTime: { default: 0.42, min: 0.24, max: 0.72, about: 'Seconds the lintel takes to fall to the jambs.' },
    rebound: { default: 0.55, min: 0, max: 1.2, about: 'How strongly the lintel bounces and rocks after landing; 0 for a flat dead landing.' },
    bevel: { default: 0.28, min: 0.12, max: 0.45, about: 'How rounded and chiselled the dressed stone edges look.' },
    grooves: { default: 5, min: 2, max: 8, about: 'How many carved dentils run along the face of the lintel.' },
    dust: { default: 28, min: 8, max: 56, about: 'How many mortar dust puffs burst out and sift down.' },
    chips: { default: 14, min: 4, max: 30, about: 'How many broken stone chunks and chips break loose.' },
  },
  variants: {
    heavy: {
      about: 'A massive thick lintel falls from high and lands hard, kicking up a heavy cloud of mortar dust and chipped stone.',
      params: { thickness: 0.58, dropHeight: 1.5, dust: 46, chips: 24, rebound: 0.8, grooves: 7 },
    },
    gentle: {
      about: 'A carefully lowered lintel drifts down slowly and settles with almost no bounce and only light dust and few chips.',
      params: { dropTime: 0.68, rebound: 0.08, dropHeight: 0.6, dust: 12, chips: 6, thickness: 0.36 },
    },
    grand: {
      about: 'A broad grand window with a tall opening and a long deeply carved lintel that drops in with plenty of dust.',
      params: { openingWidth: 1.2, openingHeight: 1.58, overhang: 0.55, thickness: 0.52, dropHeight: 1.4, dust: 36, chips: 18, grooves: 8 },
    },
    narrow: {
      about: 'A tall narrow lancet opening with a short lintel that drops quickly and scatters a little grit.',
      params: { openingWidth: 0.68, openingHeight: 1.55, overhang: 0.24, thickness: 0.32, dropTime: 0.3, dust: 14, chips: 7, grooves: 3 },
    },
    grooveChips: {
      about: 'Stone chips break loose from the landed lintel and scatter down into a narrow recessed groove between the jambs.',
      colors: ['#b6ad9c', '#4d463d', '#efe6d2'],
      params: { openingWidth: 0.65, openingHeight: 1.62, overhang: 0.22, thickness: 0.36, dropHeight: 0.6, dropTime: 0.3, rebound: 0.35, grooves: 2, chips: 30, dust: 8 },
      parts: {
        crumbs: { stretch: [0.4, 1.45], size: 0.85, speed: 0.55 },
        dust: { density: 0.5 },
        ring: { opacity: 0.4 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
