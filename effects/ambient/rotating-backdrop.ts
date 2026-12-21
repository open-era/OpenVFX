import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { floorSpill, hazeVeil, pivotBackdrop, roomStage } from '../../shapes/rotating-backdrop.ts';

type Param = 'swing' | 'swingTime' | 'window' | 'stripes' | 'plant' | 'lamp' | 'spill' | 'motes' | 'haze' | 'glow';

const DURATION = 2.3;
/** Seconds of small anticipation before the panel lets go, and then starts to swing open. */
const T_OPEN = 0.18;
const EXTENT = 2.8;
const EXTENT_MAX = 3.7;

/**
 * One builder for the normal and the reduced-motion play. `calm` drops the anticipation and the overshoot on the
 * panel and uses a plain ease for the hinge, so the reveal reads without any bounce.
 *
 * Layers, in draw order: the moonlit room behind the opening (3D ray-cast perspective), the hinged scenery backdrop
 * with the old room painted on its face (3D slab ray-cast about a vertical hinge), the moonlight spill across the
 * floor (a ground layer), the drifting dust motes (a 3D field from the doorway) and the light haze standing in the
 * opening (a volume with its veil fallback).
 */
function draw(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const dur = fx.duration;
  const swing = p.swing;
  const swingTime = p.swingTime;
  const r = [fx.rand.next(), fx.rand.next(), fx.rand.next(), fx.rand.next(), fx.rand.next()];
  const seedA = r[0] ?? 0.5;
  const seedB = r[1] ?? 0.5;
  const seedC = r[2] ?? 0.5;
  const seedD = r[3] ?? 0.5;
  const hour = 0.1 + (r[4] ?? 0.5) * 1.2;
  const swingEnd = T_OPEN + swingTime;

  /** Hinge angle in radians: a tiny wind-up toward the viewer, then a smooth inward swing with a small settle. */
  const theta = (u: number): number => {
    const t = u * dur;
    if (t < T_OPEN) return calm ? 0 : -0.03 * ease.smooth(t / T_OPEN);
    const x = Math.min(1, (t - T_OPEN) / swingTime);
    let a = swing * (calm ? ease.inOut(x) : ease.smooth(x));
    if (!calm && t > swingEnd) {
      const rest = t - swingEnd;
      a += swing * 0.028 * Math.sin(rest * 16) * Math.exp(-rest * 7);
    }
    return a;
  };
  /** How far the panel has opened, 0..1, from a time in seconds. */
  const openAt = (t: number): number => {
    if (t < T_OPEN) return 0;
    const x = Math.min(1, (t - T_OPEN) / swingTime);
    return calm ? ease.inOut(x) : ease.smooth(x);
  };
  const exit = (u: number): number => (u < 0.84 ? 1 : 1 - ease.inOut((u - 0.84) / 0.16));
  const k = Math.sqrt(fx.intensity);

  // 1. The new room behind the opening.
  fx.shape(roomStage, {
    name: 'room', dur, pos: [0, 1.6], size: [2.8, 1.74],
    color: 'primary', color2: 'secondary', color3: 'core', alpha: exit, glow: 0,
    p: { window: p.window, plant: p.plant, lamp: p.lamp, glow: p.glow, seed: seedA, lit: u => openAt(u * dur) },
  });

  // 2. The pivoting scenery backdrop with the old room painted on its face.
  fx.shape(pivotBackdrop, {
    name: 'backdrop', dur, pos: [0, 1.6], size: [2.8, 1.74],
    color: 'accent', color2: 'primary', color3: 'core', alpha: exit, glow: 0,
    p: { angle: u => theta(u), thick: 0.1, stripes: Math.round(p.stripes), flame: 1, hour, seed: seedB },
  });

  // 3. Moonlight spilling out across the floor in front of the opening (ground layer).
  const spillAt = T_OPEN + 0.12;
  const spillDur = 1.62;
  const spillW = (u: number): number => {
    const o = 0.5 + 0.5 * openAt(spillAt + u * spillDur);
    return 2.15 * p.spill * o;
  };
  const spillH = (u: number): number => {
    const o = 0.5 + 0.5 * openAt(spillAt + u * spillDur);
    return 0.78 * p.spill * (0.55 + 0.45 * o);
  };
  fx.shape(floorSpill, {
    name: 'spill', space: 'ground', at: spillAt, dur: spillDur,
    pos: [0, -0.46], size: [spillW, spillH],
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: keys([0, 0], [0.2, 1], [0.72, 1], [1, 0]), glow: 0.5,
    p: { open: u => openAt(spillAt + u * spillDur), glow: 1, seed: seedC },
  });

  // 4. Dust motes catching the room light and drifting out through the opening in three dimensions.
  fx.field({
    name: 'motes', sprite: 'mote', at: T_OPEN + 0.18, emit: 0.55,
    count: Math.round(p.motes * fx.intensity),
    life: [0.5, 1.05],
    from: { shape: 'box', w: 2.0, h: 2.5, at: [0.9, 1.55] },
    from3d: { shape: 'box', w: 2.0, h: 2.5, d: 1.2, at: [0.9, 1.55, -0.4] },
    dir: 0.25, spread: 2.0, tilt: 0.3,
    speed: [0.45 * k, 1.25 * k], gravity: -0.1, drag: 1.2, dragZ: 1.1,
    flow: { strength: 0.35, scale: 0.6, scroll: 1.0, z: 0.25 },
    size: [0.055, 0.095], sizeOver: keys([0, 0.6], [0.25, 1], [0.75, 0.75], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 0.95], [0.65, 0.7], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });

  // 5. A soft light haze standing in the opened doorway (volume with an upright veil fallback).
  const hazeAt = T_OPEN + 0.12;
  const hazeDur = 1.62;
  const hazeW = (u: number): number => {
    const g = 0.55 + 0.45 * ease.outCubic(u);
    return 2.1 * p.haze * g;
  };
  const hazeH = (u: number): number => {
    return 1.75 * p.haze * (0.6 + 0.4 * ease.outCubic(u));
  };
  fx.volume({
    name: 'haze', material: 'steam', fallback: hazeVeil,
    at: hazeAt, dur: hazeDur, pos: [0.7, 1.68], size: [hazeW, hazeH],
    thickness: 0.6, density: u => p.haze * (0.5 + 0.5 * ease.out(u)), turbulence: 0.8, flow: 0.45,
    color: 'secondary', color2: 'primary', color3: 'core',
    alpha: keys([0, 0], [0.2, 1], [0.72, 1], [1, 0]), glow: 0.5,
    p: { open: u => openAt(hazeAt + u * hazeDur), glow: p.haze, seed: seedD },
  });

  if (!calm) fx.feel({ at: T_OPEN, shake: 0.05 });
  fx.sound('click', { at: Math.max(0, T_OPEN - 0.03), pitch: 1.25, volume: 0.4 });
  fx.sound('sweep', { at: T_OPEN, pitch: 0.8, volume: 0.55 });
  fx.sound('chime', { at: swingEnd + 0.05, pitch: 1.1, volume: 0.32 });
  fx.signal('revealed', swingEnd + 0.1);
}

export default defineEffect({
  id: 'ambient.rotating-backdrop',
  title: 'Rotating backdrop reveal',
  category: 'ambient',
  use: 'Place at the centre of a stage or room when a scenery backdrop pivots open on its hinge to reveal a different room behind it.',
  find: {
    en: ['rotating backdrop reveals new room', 'pivoting scenery panel', 'hidden room reveal', 'stage flat swings open', 'secret room behind wall'],
    zh: ['旋转背景板露出新房间', '幕布转开显露房间', '暗门转开后的新房间', '舞台景片旋转展开'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  center: [0, 1],
  kind: 'peel',
  objects: ['backdrop', 'room'],
  params: {
    swing: { default: 1.22, min: 0.72, max: 1.38, about: 'Radians the backdrop pivots open: low swings it only partway, high leaves the new room nearly clear.' },
    swingTime: { default: 0.9, min: 0.45, max: 1.4, about: 'Seconds the backdrop takes to swing open.' },
    window: { default: 1, min: 0.55, max: 1.35, about: 'Size of the arched window in the new room.' },
    stripes: { default: 12, min: 7, max: 18, about: 'Number of wallpaper stripes on the old backdrop.' },
    plant: { default: 1, min: 0.45, max: 1.55, about: 'Size of the potted plant in the new room.' },
    lamp: { default: 1, min: 0.4, max: 1.6, about: 'Size of the hanging pendant lamp in the new room.' },
    spill: { default: 1, min: 0.45, max: 1.35, about: 'Reach and width of the light pool across the floor.' },
    motes: { default: 52, min: 14, max: 110, about: 'Number of glowing dust motes drifting out of the revealed room.' },
    haze: { default: 0.65, min: 0.2, max: 1.2, about: 'Size and strength of the light haze in the opened doorway.' },
    glow: { default: 1, min: 0.55, max: 1.4, about: 'Brightness of the moonlight and lamp in the new room.' },
  },
  variants: {
    swift: {
      about: 'A quick, wide swing with only a thin trail of motes and a faint haze, for brisk room changes.',
      speed: 1.35,
      params: { swing: 1.38, swingTime: 0.52, motes: 30, haze: 0.35, spill: 1.15 },
    },
    moonlit: {
      about: 'A cool blue moonlit room with a huge window, a tall plant and thick silver haze.',
      colors: ['#5aa2ff', '#1b2550', '#f2d98a', '#f6faff'],
      speed: 0.9,
      params: { window: 1.32, plant: 1.3, haze: 0.95, glow: 1.25, stripes: 14 },
    },
    dustyStage: {
      about: 'A dusty, warm stage with many drifting motes, thick haze and a slow heavy swing.',
      colors: ['#e0a05a', '#5e3256', '#ffd98a', '#fff6e0'],
      speed: 0.85,
      params: { haze: 1.15, motes: 100, stripes: 9, swingTime: 1.25, spill: 0.8, window: 0.85 },
    },
    bigRoom: {
      about: 'A wide, slow reveal of a large bright room with a tall plant and a bold floor light pool.',
      params: { window: 1.35, plant: 1.5, lamp: 1.45, swing: 1.38, spill: 1.35, swingTime: 1.2, glow: 1.25 },
    },
  },
  build(fx) {
    draw(fx, false);
  },
  reduced(fx) {
    draw(fx, true);
  },
});
