import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { archiveBox, archiveGlow, archiveLid, archiveRecords } from '../../shapes/ambient-archive-lid.ts';

type Param = 'width' | 'height' | 'slide' | 'slideTime' | 'volumes' | 'light' | 'motes' | 'glints';

/** A closed solid in mesh-local axes [right, away, up], flat faces wound outward. */
type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

/** Seconds for the whole play. */
const D = 2.4;
/** The lid starts to lift at T0 and is sliding from SLIDE0. */
const T0 = 0.05;
const LIFT = 0.11;
/** Seconds the lid is in the air after it clears the rim. */
const DROP = 0.34;
/** The whole prop leaves from here to LEAVE_TO, before the end of the play. */
const LEAVE_FROM = 1.84;
const LEAVE_TO = 2.16;

/** One closed box from bounds in mesh-local axes, flat faces wound outward. */
function boxSolid(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Solid {
  return {
    kind: 'custom',
    positions: [
      x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0,
      x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1,
    ],
    indices: [
      4, 5, 6, 4, 6, 7, 0, 2, 1, 0, 3, 2,
      0, 5, 4, 0, 1, 5, 3, 6, 2, 3, 7, 6,
      1, 6, 5, 1, 2, 6, 0, 4, 7, 0, 7, 3,
    ],
  };
}

/** Merge several solids into one batch geometry. */
function mergeSolids(parts: readonly Solid[]): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const part of parts) {
    const offset = positions.length / 3;
    for (const v of part.positions) positions.push(v);
    for (const i of part.indices) indices.push(i + offset);
  }
  return { kind: 'custom', positions, indices };
}

/** Both versions share this builder; `calm` is the reduced-motion one: no bounce, fewer particles, gentler motion. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { width: W, height: H, slide, slideTime, volumes, light: column, motes: moteCount, glints: glintCount } = fx.p;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const sz = Math.sqrt(W / 1.7);
  const PAD = 0.1;
  const QF = 1 / (1 - PAD);
  // Box and tray proportions, all from the two size parameters.
  const wall = 0.055 * W;
  const Dd = 0.66 * W;
  const lidW = W + 0.18;
  const lidD = Dd + 0.18;
  const rimT = 0.03 * W;
  const lidT = 0.13 * H;
  const rimH = 0.24 * H;
  const trayH = lidT + rimH;
  const handleH = 0.15 * H;
  const gripW = 0.46 * lidW;
  const rowW = W - 2 * wall - 0.10;
  const rowDepth = Dd * 0.72;
  const recMax = 0.86 * (H - wall);
  const binders = Math.max(3, Math.round(volumes));
  // Timing.
  const slideStart = T0 + LIFT;
  const t1 = slideStart + slideTime;
  const t2 = t1 + DROP;
  const clearX = W / 2 + lidW / 2 + 0.02;
  const finalX = W / 2 + slide * W + lidW / 2;
  const riseStart = T0 + LIFT + slideTime * 0.22;
  const riseDur = 0.40 + slideTime * 0.30;
  const riseDist = 0.82 * H;
  const glowFrom = slideStart + slideTime * 0.22;
  const glowSpan = 0.30 + slideTime * 0.45;

  const alive = (t: number): number => 1 - ease.smooth(clamp01((t - LEAVE_FROM) / (LEAVE_TO - LEAVE_FROM)));
  const propSize = (t: number): number => alive(t);
  const propAlpha = (t: number): number => (flat ? 1 : alive(t));
  const glowIn = (t: number): number => ease.outCubic(clamp01((t - glowFrom) / glowSpan));
  const glowAlpha = (t: number): number => glowIn(t) * alive(t);
  const poolGrow = (t: number): number =>
    (0.45 + 0.55 * ease.outCubic(clamp01((t - slideStart) / (slideTime + 0.30)))) * alive(t);
  const zRec = (t: number): number => wall + riseDist * ease.outCubic(clamp01((t - riseStart) / riseDur));

  /** The sliding lid's centre position and tilt: lift, slide clear of the rim, fall flat beside the box. */
  const lidPose = (t: number): { x: number; z: number; tilt: number } => {
    const lift = ease.outCubic(clamp01((t - T0) / LIFT));
    const hover = H + (rimH + 0.014) * lift;
    if (t <= t1) {
      const s = ease.inOut(clamp01((t - slideStart) / slideTime));
      return { x: clearX * s, z: hover, tilt: 0 };
    }
    const d = clamp01((t - t1) / DROP);
    const x = clearX + (finalX - clearX) * ease.out(d);
    const fall = calm ? ease.inOut(d) : d * d;
    let z = hover + (rimH - hover) * fall;
    let tilt = calm ? 0 : -0.055 * Math.sin(Math.PI * d);
    if (!calm && t > t2) {
      const a = t - t2;
      const env = Math.exp(-11 * a);
      z = rimH + 0.026 * env * Math.abs(Math.sin(20 * a));
      tilt = 0.035 * env * Math.sin(26 * a);
    }
    return { x, z, tilt };
  };

  // ---- geometry
  const boxGeom = mergeSolids([
    boxSolid(-W / 2, W / 2, -Dd / 2, Dd / 2, 0, wall),
    boxSolid(-W / 2, W / 2, -Dd / 2, -Dd / 2 + wall, 0, H),
    boxSolid(-W / 2, W / 2, Dd / 2 - wall, Dd / 2, 0, H),
    boxSolid(-W / 2, -W / 2 + wall, -Dd / 2, Dd / 2, 0, H),
    boxSolid(W / 2 - wall, W / 2, -Dd / 2, Dd / 2, 0, H),
  ]);
  const lidGeom = mergeSolids([
    boxSolid(-lidW / 2, lidW / 2, -lidD / 2, lidD / 2, 0, lidT),
    boxSolid(-lidW / 2, lidW / 2, -lidD / 2, -lidD / 2 + rimT, -rimH, 0),
    boxSolid(-lidW / 2, lidW / 2, lidD / 2 - rimT, lidD / 2, -rimH, 0),
    boxSolid(-lidW / 2, -lidW / 2 + rimT, -lidD / 2, lidD / 2, -rimH, 0),
    boxSolid(lidW / 2 - rimT, lidW / 2, -lidD / 2, lidD / 2, -rimH, 0),
  ]);
  const gripHalfD = Math.min(0.10, lidD * 0.16);
  const footW = Math.max(0.07, 0.06 * gripW);
  const handleGeom = mergeSolids([
    boxSolid(-gripW / 2, gripW / 2, -gripHalfD, gripHalfD, handleH * 0.42, handleH),
    boxSolid(-gripW / 2, -gripW / 2 + footW, -gripHalfD, gripHalfD, 0, handleH * 0.42 + 0.01),
    boxSolid(gripW / 2 - footW, gripW / 2, -gripHalfD, gripHalfD, 0, handleH * 0.42 + 0.01),
  ]);
  const bookGap = 0.12;
  const slot = rowW / binders;
  const bookW = slot * (1 - bookGap);
  const bindParts: Solid[] = [];
  for (let i = 0; i < binders; i += 1) {
    const bx0 = -rowW / 2 + i * slot;
    const dep = rowDepth * (0.84 + 0.16 * (((i * 3 + 1) % 5) / 4));
    bindParts.push(boxSolid(bx0, bx0 + bookW, -rowDepth / 2, -rowDepth / 2 + dep, 0, recMax));
  }
  const recordsGeom = mergeSolids(bindParts);

  // ---- the pool of warm light spilling on the floor around the open box
  fx.shape(disc, {
    name: 'glow', space: 'ground', dur: D, pos: [0, -0.12, 0.001], glow: 0.6,
    size: [u => W * 1.075 * poolGrow(u * D), u => Dd * 0.825 * poolGrow(u * D)],
    color: 'primary', color2: 'core', alpha: u => glowAlpha(u * D) * 0.9,
    p: { hole: -0.1, radius: 0.8, bloom: 0.45 },
  });

  // ---- contact marks on the floor: a shadow under the box and one following the lid
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: D, pos: [0, 0, 0.003], glow: 0,
    size: [u => W * 0.85 * propSize(u * D), u => Dd * 0.70 * propSize(u * D)],
    color: 'secondary', color2: 'secondary', alpha: u => 0.30 * alive(u * D),
    p: { hole: -0.1, radius: 0.8, bloom: 0.15 },
  });
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: D, glow: 0,
    pos: u => [lidPose(u * D).x, -0.03, 0.004],
    size: [u => lidW * 0.55 * propSize(u * D), u => lidD * 0.35 * propSize(u * D)],
    color: 'secondary', color2: 'secondary', alpha: u => 0.24 * alive(u * D),
    p: { hole: -0.1, radius: 0.8, bloom: 0.15 },
  });

  // ---- the archive binders inside the box, lifting out as the lid clears the opening
  fx.mesh({
    name: 'records', dur: D, geometry: recordsGeom, count: 1, variation: 0, fallback: 'none',
    pos: u => {
      const t = u * D;
      const s = propSize(t);
      return [0, 0, zRec(t) + (recMax / 2) * (1 - s)];
    },
    size: u => propSize(u * D), alpha: u => propAlpha(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.32, emissive: 0.12,
  });
  fx.shape(archiveRecords, {
    name: 'records', dur: D, facing: 'upright', glow: 0.22,
    pos: u => { const t = u * D; return [0, zRec(t) + recMax / 2, rowDepth / 2 + 0.012]; },
    size: [u => (rowW / 2) * QF * propSize(u * D), u => (recMax / 2) * QF * propSize(u * D)],
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: u => propAlpha(u * D),
    p: { count: binders, gap: bookGap, inset: PAD },
  });

  // ---- the archive box: a hollow open-top solid shell with its painted front face
  fx.mesh({
    name: 'archive', dur: D, geometry: boxGeom, count: 1, variation: 0, fallback: 'none',
    pos: u => [0, 0, (H / 2) * (1 - propSize(u * D))],
    size: u => propSize(u * D), alpha: u => propAlpha(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.08,
  });
  fx.shape(archiveBox, {
    name: 'archive', dur: D, facing: 'upright', glow: 0.06,
    pos: [0, H / 2, Dd / 2 + 0.012],
    size: [u => (W / 2) * QF * propSize(u * D), u => (H / 2) * QF * propSize(u * D)],
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: u => propAlpha(u * D),
    p: { planks: 4, inset: PAD },
  });

  // ---- the sliding tray lid: solid tray, brass grab bar and its painted front edge
  const zc = (lidT - rimH) / 2;
  const trayHalf = trayH / 2;
  fx.mesh({
    name: 'lid', dur: D, geometry: lidGeom, count: 1, variation: 0, fallback: 'none',
    pos: u => {
      const t = u * D;
      const p = lidPose(t);
      const s = propSize(t);
      return [p.x, 0, p.z + zc * (1 - s)];
    },
    tilt: u => lidPose(u * D).tilt,
    size: u => propSize(u * D), alpha: u => propAlpha(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.42, emissive: 0.08,
  });
  fx.mesh({
    name: 'lid', dur: D, geometry: handleGeom, count: 1, variation: 0, fallback: 'none',
    pos: u => {
      const t = u * D;
      const p = lidPose(t);
      const s = propSize(t);
      return [p.x, 0, p.z + zc + s * trayHalf];
    },
    tilt: u => lidPose(u * D).tilt,
    size: u => propSize(u * D), alpha: u => propAlpha(u * D),
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.16,
  });
  fx.shape(archiveLid, {
    name: 'lid', dur: D, facing: 'upright', glow: 0.06,
    pos: u => { const p = lidPose(u * D); return [p.x, p.z + zc, lidD / 2 + 0.012]; },
    size: [u => (lidW / 2) * QF * propSize(u * D), u => trayHalf * QF * propSize(u * D)],
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: u => propAlpha(u * D),
    p: { panel: lidT / trayH, inset: PAD },
  });

  // ---- the light rising out of the opened archive: a soft halo in soft themes and a fan of hard shafts in every theme
  if (soft) {
    fx.shape(glow, {
      name: 'glow', dur: D, glow: 1,
      pos: u => [0, H + column * 0.42, 0.42],
      size: [u => W * 0.62 * propSize(u * D), u => column * 0.52 * propSize(u * D)],
      color: 'core', color2: 'primary', color3: 'accent', alpha: u => glowAlpha(u * D) * 0.55,
      p: { radius: 1, power: 1.8 },
    });
  }
  fx.shape(archiveGlow, {
    name: 'glow', dur: D, glow: 0.9,
    pos: [0, H + column / 2, 0.44],
    size: [u => W * 0.86 * propSize(u * D), u => (column / 2) * propSize(u * D)],
    color: 'core', color2: 'primary', color3: 'accent', alpha: u => glowAlpha(u * D),
  });

  // ---- dust motes lifting off the opening in the light, spread through the box mouth in space
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.30, emit: 0.80,
    count: Math.max(1, Math.ceil(moteCount * (calm ? 0.5 : 1) * n)),
    life: [0.50, 0.90],
    from: { shape: 'box', w: W * 0.66, h: 0.12, at: [0, H + 0.02] },
    from3d: { shape: 'box', at: [0, H + 0.02, 0], w: W * 0.66, h: 0.14, d: Dd * 0.5 },
    dir: Math.PI / 2, spread: 0.85, tilt: 0.10,
    speed: [0.32 * sz, 1.0 * sz], drag: 1.1, gravity: -0.42,
    flow: { strength: 0.20, scale: 0.5, scroll: 0.9, z: 0.10 },
    size: [0.032 * sz, 0.068 * sz],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.75, 0.85], [1, 0.2]),
    alphaOver: keys([0, 0], [0.18, 1], [0.68, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  // ---- glints of archive light lifting and winking out above the opening
  fx.sprites({
    name: 'glints', sprite: 'flare', at: 0.40, emit: 0.60,
    count: Math.max(1, Math.ceil(glintCount * (calm ? 0.45 : 1) * n)),
    life: [0.36, 0.72],
    from: { shape: 'disc', r: W * 0.30, at: [0, H + 0.02] },
    flight: { from3d: { shape: 'sphere', at: [0, H + 0.02, 0], r: W * 0.28 }, tilt: 0.14, dragZ: 0.8, flowZ: 0.12 },
    depthOffset: p => (p.r[3] - 0.5) * W * 0.45 * p.u,
    dir: Math.PI / 2, spread: 0.75, speed: [0.45 * sz, 1.25 * sz], drag: 1.2, gravity: -0.55,
    size: [0.055 * sz, 0.115 * sz],
    sizeOver: keys([0, 0.2], [0.22, 1], [0.7, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 1], [0.65, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  fx.light({
    name: 'glow', dur: D, pos: [0, H * 0.95, 0.10], color: 'primary', radius: W * 1.5,
    intensity: u => { const t = u * D; return 1.1 * glowIn(t) * alive(t); },
  });

  fx.signal('open', t1);
  fx.feel({ at: t2, shake: calm ? 0.03 : 0.09, zoom: 0.02 });
  fx.sound('sweep', { at: slideStart, volume: 0.42, pitch: 0.82 });
  fx.sound('click', { at: t1, volume: 0.42, pitch: 0.95 });
  fx.sound('sparkle', { at: t1 + 0.06, volume: 0.34, pitch: 1.12 });
  fx.sound('hit', { at: t2, volume: 0.40, pitch: 0.62 });
}

export default defineEffect({
  id: 'ambient.archive-lid-slide',
  title: 'Archive lid slides open',
  category: 'ambient',
  use: 'Place on an archive box or records box when its sliding tray lid lifts, slides off and drops beside it, revealing glowing binders inside.',
  find: {
    en: [
      'archive lid slides open', 'sliding archive box lid', 'archive box opens', 'lid slides off box',
      'records box lid', 'file box opens', 'ledger box reveal', 'library archive opens', 'sliding tray lid',
    ],
    zh: ['档案盒盖滑开', '档案箱滑盖', '滑动箱盖打开', '档案盒开启', '资料盒开盖', '档案柜滑盖'],
  },
  events: ['chest.open'],
  timing: 'once',
  duration: D,
  center: [0.64, 0.8],
  extent: 2.2,
  extentMax: 3.4,
  kind: 'sweep',
  objects: ['archive', 'lid', 'records'],
  needs: ['light'],
  params: {
    width: { default: 1.7, min: 1.4, max: 2.2, about: 'Width of the archive box in units; the tray lid and binder row follow it.' },
    height: { default: 0.82, min: 0.6, max: 1.1, about: 'Height of the box walls in units.' },
    slide: { default: 0.12, min: 0.03, max: 0.30, about: 'How far past the box rim the lid comes to rest, in box widths.' },
    slideTime: { default: 0.55, min: 0.32, max: 0.9, about: 'Seconds the lid takes to slide clear of the box.' },
    volumes: { default: 5, min: 3, max: 8, about: 'How many archive binders stand inside; rounded to a whole number.' },
    light: { default: 1.45, min: 0.8, max: 2.1, about: 'Height of the light rising above the box rim, in units.' },
    motes: { default: 80, min: 30, max: 150, about: 'How many dust motes lift out into the light.' },
    glints: { default: 14, min: 5, max: 28, about: 'How many glints wink above the opening.' },
  },
  variants: {
    quick: {
      about: 'A fast shove: the lid whips aside, the light flares tall and motes scatter in a hurry.',
      params: { slideTime: 0.32, light: 1.75, motes: 130, glints: 24, slide: 0.18 },
    },
    compact: {
      about: 'A small ledger box: a low lid slides a short way off a tight box with a modest glow.',
      scale: 0.74, params: { width: 1.45, height: 0.68, slide: 0.05, light: 1.0, motes: 44, glints: 8, volumes: 4 },
    },
    library: {
      about: 'A grand library archive: a long slow slide, a tall column of light and a dense storm of golden motes.',
      speed: 0.8, params: { width: 2.05, height: 1.02, slide: 0.24, slideTime: 0.86, volumes: 8, light: 2.0, motes: 146, glints: 27 },
    },
    dusty: {
      about: 'A neglected old archive: a dim quiet glow, thick slow dust and only a few faint glints.',
      colors: ['#b08968', '#4a3525', '#e6c9a8'], params: { light: 1.0, motes: 148, glints: 6, slideTime: 0.78 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
