import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec2, Vec3 } from '../../core/index.ts';
import { hideCut, hideSheet } from '../../shapes/hide-curve-cut.ts';

type Params = 'bow' | 'length' | 'open' | 'curl' | 'blade' | 'sweep' | 'shavings' | 'dust' | 'glint';

/** Whole play: a curved skiving knife descends onto a hide on the bench, draws a curved cut edge to edge and lifts away. */
const D = 2.35;
const T_START = 0.3;
const T_FADE = 1.95;
const T_GONE = 2.24;
/** Ground half sizes of the leather sheet and of its cut quad. */
const HW = 1.95;
const HD = 1.5;
/** Height of the cut curve's middle line; a little above the origin so the 2D floor-view of the knife sits over it. */
const Y_MID = 0.06;

/** Skiving knife outline, local units with the cutting tip at (0, 0), drawing edge along -x, spine above. */
const BLADE_OUTLINE = [
  [0.0, 0.0], [-0.18, 0.068], [-0.4, 0.115], [-0.62, 0.135], [-0.78, 0.125],
  [-0.83, 0.248], [-0.6, 0.268], [-0.34, 0.275], [-0.12, 0.228],
] as const;
/** Steel ferrule between blade and grip. */
const FERRULE_OUTLINE = [
  [-0.75, 0.105], [-0.75, 0.258], [-0.83, 0.288], [-0.92, 0.276], [-0.93, 0.115], [-0.845, 0.095],
] as const;
/** Rounded grip running back from the ferrule. */
const HANDLE_OUTLINE = [
  [-0.83, 0.12], [-0.83, 0.275], [-1.02, 0.324], [-1.2, 0.344], [-1.36, 0.318], [-1.45, 0.25],
  [-1.458, 0.16], [-1.385, 0.092], [-1.2, 0.072], [-1.02, 0.085],
] as const;

const smooth = (t: number): number => ease.smooth(clamp01(t));

/** Shared builder for normal and reduced-motion plays. `calm` keeps the same parts with fewer, gentler shavings. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { bow, length, open, curl, blade, sweep, shavings, dust, glint } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const tEnd = T_START + sweep;
  const enterT = T_START - 0.24;
  const grain = fx.rand.next();

  // ---- The curved cut across the hide (ground axes: x right, y away, z height).
  const curve = (s: number): Vec2 => {
    const c = clamp01(s);
    return [-length + 2 * length * c, Y_MID + bow * (Math.sin(Math.PI * c) - 0.5)];
  };
  const slopeAt = (s: number): number => (bow * Math.PI * Math.cos(Math.PI * clamp01(s))) / (2 * length);
  const normalAt = (s: number): Vec2 => {
    const m = slopeAt(s);
    const h = Math.hypot(1, m);
    return [-m / h, 1 / h];
  };
  const yawAt = (s: number): number => Math.atan(slopeAt(s));
  const cutS = (t: number): number => (t <= T_START ? 0 : t >= tEnd ? 1 : ease.inOut((t - T_START) / sweep));

  // Fade-in at the start and fade-out at the end of the whole bench scene.
  const env = (u: number): number => {
    const t = u * D;
    return Math.min(smooth(t / 0.07), 1 - smooth((t - T_FADE) / (T_GONE - T_FADE)));
  };
  const envU: Curve = (u: number) => env(u);
  const shrinkU: Curve = (u: number) => Math.sqrt(env(u));
  // Flat themes shrink the sheet away; soft themes fade it, keeping the visual weight as the core prefers.
  const sceneSize: readonly [Curve, Curve] = flat ? [u => HW * shrinkU(u), u => HD * shrinkU(u)] : [HW, HD];
  const sceneAlpha: Curve = flat ? 1 : envU;

  // ---- 1. The hide sheet itself: a flat hide on the floor with its soft contact shadow under it.
  fx.shape(hideSheet, {
    name: 'hide', space: 'ground', pos: [0, 0, 0.012], dur: D, size: sceneSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: sceneAlpha,
    p: { grain },
  });

  // ---- 2. The curved cut itself: the opened slit and flat curled lip band hugging the hide.
  fx.shape(hideCut, {
    name: 'cut', space: 'ground', pos: [0, 0, 0.03], dur: D, size: sceneSize,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, alpha: sceneAlpha,
    p: { len: length, bow, ymid: Y_MID, open, curl, tip: (u: number) => cutS(u * D) },
  });

  // ---- 3. Lifted cut lips: two ribbons that climb in z behind the blade as the leather springs open.
  const lipAt = (side: number, s: number, t: number): Vec3 => {
    const sc = clamp01(s);
    const [cx, cy] = curve(sc);
    const [nx, ny] = normalAt(sc);
    const prof = Math.pow(Math.max(0, Math.sin(Math.PI * sc)), 0.38);
    const ds = cutS(t) - sc;
    const openK = smooth(ds / 0.16);
    const w = open * (0.18 + 0.82 * openK) * prof;
    const lipW = curl * (0.035 + 0.45 * w) * (0.35 + 0.65 * openK) * prof;
    const off = w + lipW * 0.55;
    const lift = (0.01 + curl * 0.11 * openK) * prof * (side > 0 ? 1.1 : 0.85);
    return [cx + nx * off * side, cy + ny * off * side, 0.028 + Math.max(0, lift)];
  };
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'lips', space: 'ground', dur: D,
      path: (s: number, u: number): Vec3 => lipAt(side, s, u * D),
      head: (u: number) => cutS(u * D), tail: 0,
      width: (u: number) => 0.02 + 0.075 * curl,
      taper: (s: number) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.5),
      color: ['primary', 'accent', 'core'], glow: 0.12, alpha: envU, segments: 26,
    });
  }

  // ---- 4. The glint: a bright streak on the lit lip that trails just behind the blade tip.
  const glintSpan = 0.22;
  const glintAt = (s: number, t: number): Vec3 => {
    const sc = clamp01(s);
    const [cx, cy] = curve(sc);
    const [nx, ny] = normalAt(sc);
    const prof = Math.pow(Math.max(0, Math.sin(Math.PI * sc)), 0.38);
    const ds = cutS(t) - sc;
    const openK = smooth(ds / 0.16);
    const w = open * (0.18 + 0.82 * openK) * prof * 0.65;
    const lift = (0.016 + curl * 0.088 * openK) * prof;
    return [cx + nx * w, cy + ny * w, 0.045 + lift];
  };
  fx.ribbon({
    name: 'glint', space: 'ground', dur: D,
    path: (s: number, u: number): Vec3 => glintAt(s, u * D),
    head: (u: number): number => cutS(u * D),
    tail: (u: number): number => {
      const t = u * D;
      const h = cutS(t);
      const closeK = t > tEnd ? 1 - smooth((t - tEnd) / 0.16) : 1;
      return Math.max(0, h - glintSpan * closeK);
    },
    width: (u: number) => 0.05 * glint,
    taper: (q: number) => Math.pow(Math.sin(Math.PI * clamp01(q)), 0.55),
    color: ['accent', 'core', 'core'], glow: 0.85, segments: 20,
  });

  // ---- 5. The skiving knife: extruded steel blade, ferrule and grip, riding the cut in space.
  const pose = (t: number): { x: number; y: number; z: number; rot: number; tilt: number } => {
    const [sx, sy] = curve(0);
    const [ex, ey] = curve(1);
    const yaw0 = yawAt(0);
    const yaw1 = yawAt(1);
    if (t < T_START) {
      const f = smooth((t - enterT) / (T_START - enterT));
      return { x: sx, y: sy, z: 0.035 + 0.56 * (1 - f) * (1 - f), rot: yaw0, tilt: 0.42 - 0.2 * f };
    }
    if (t <= tEnd) {
      const s = cutS(t);
      const [cx, cy] = curve(s);
      return { x: cx, y: cy, z: 0.035, rot: yawAt(s), tilt: 0.22 };
    }
    const f = smooth((t - tEnd) / 0.28);
    return { x: ex + 0.22 * f, y: ey - 0.08 * f, z: 0.035 + 0.6 * f, rot: yaw1 + 0.42 * f, tilt: 0.22 + 0.28 * f };
  };
  const bs = 1.0 * blade * k;
  const bladeSize = (u: number): number => {
    const t = u * D;
    const inn = smooth((t - (T_START - 0.26)) / 0.1);
    const out = 1 - smooth((t - (tEnd + 0.14)) / 0.16);
    return bs * inn * out;
  };
  const bladePos = (u: number): Vec3 => {
    const p = pose(u * D);
    return [p.x, p.y, p.z];
  };
  fx.mesh({
    name: 'blade', dur: D, geometry: { kind: 'extrude', outline: BLADE_OUTLINE, depth: 0.05, bevel: 0.009 },
    pos: bladePos, rot: (u: number) => pose(u * D).rot, tilt: (u: number) => pose(u * D).tilt, size: bladeSize,
    color: 'core', color2: 'secondary', color3: 'accent', rim: 0.82, emissive: 0.28, fallback: 'none',
  });
  fx.mesh({
    name: 'blade', dur: D, geometry: { kind: 'extrude', outline: FERRULE_OUTLINE, depth: 0.115, bevel: 0.016 },
    pos: bladePos, rot: (u: number) => pose(u * D).rot, tilt: (u: number) => pose(u * D).tilt, size: bladeSize,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.78, emissive: 0.2, fallback: 'none',
  });
  fx.mesh({
    name: 'blade', dur: D, geometry: { kind: 'extrude', outline: HANDLE_OUTLINE, depth: 0.1, bevel: 0.03 },
    pos: bladePos, rot: (u: number) => pose(u * D).rot, tilt: (u: number) => pose(u * D).tilt, size: bladeSize,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.48, emissive: 0.07, fallback: 'none',
  });

  // ---- 6. Leather shavings flicked off along the cut, fanning through space and falling back.
  const shN = Math.max(2, Math.round((shavings * fx.intensity * (calm ? 0.5 : 1)) / 3));
  for (const ss of [0.22, 0.5, 0.78]) {
    const [cx, cy] = curve(ss);
    const dir = Math.PI / 2 + Math.atan(slopeAt(ss)) * 0.4;
    fx.sprites({
      name: 'shavings', sprite: 'shard', at: T_START + ss * sweep, emit: 0.1, count: shN,
      life: [0.3, 0.6],
      from: { shape: 'point', at: [cx, cy] },
      flight: { from3d: { shape: 'sphere', at: [cx, 0.045, -cy], r: 0.055 }, tilt: 0.55, dragZ: 1.5 },
      dir, spread: 1.5,
      speed: [0.4 * (calm ? 0.6 : 1), 1.3 * (calm ? 0.65 : 1)],
      gravity: 4.4, drag: 1.1,
      size: [0.05, 0.095], aspect: [1.4, 2.6], rot: [0, TAU], spin: [-8, 8],
      sizeOver: keys([0, 0.55], [0.1, 1], [0.75, 0.95], [1, 0.85]),
      alphaOver: keys([0, 0.9], [0.1, 1], [0.68, 0.9], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.32 : 0.12,
    });
  }

  // ---- 7. Tanning dust puffed up along the cut, drifting and settling on the hide and floor.
  const duN = Math.max(4, Math.round((dust * fx.intensity * (calm ? 0.6 : 1)) / 2));
  for (const ss of [0.28, 0.66]) {
    const [cx, cy] = curve(ss);
    fx.sprites({
      name: 'dust', sprite: 'mote', at: T_START + ss * sweep, emit: 0.16, count: duN,
      life: [0.45, 0.72],
      from: { shape: 'disc', r: 0.07, at: [cx, cy] },
      flight: { from3d: { shape: 'sphere', at: [cx, 0.06, -cy], r: 0.07 }, tilt: 0.5, dragZ: 1.3 },
      spread: 2.6, speed: [0.1, 0.42 * (calm ? 0.6 : 1)],
      gravity: 0.35, drag: 1.7,
      size: [0.055, 0.11], aspect: [1, 1.4], rot: [0, TAU], spin: [-2, 2],
      sizeOver: keys([0, 0.45], [0.2, 1], [0.7, 1.05], [1, 0.7]),
      alphaOver: keys([0, 0.85], [0.12, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: soft ? 0.38 : 0.1,
    });
  }

  // ---- 8. Sounds and the small press of the cut.
  fx.sound('slash', { at: T_START, volume: 0.55, pitch: 1.04 });
  fx.sound('whoosh', { at: T_START - 0.1, volume: 0.28, pitch: 1.22 });
  fx.sound('sparkle', { at: tEnd, volume: 0.22, pitch: 1.1 });
  fx.feel({ at: T_START + sweep * 0.5, shake: 0.06, zoom: 0.012 });
}

export default defineEffect({
  id: 'ambient.hide-curve-cut',
  title: 'Curved cut through hide',
  category: 'ambient',
  use: 'Play on a workbench or table when a leatherworker draws a curved knife through a fresh hide, opening a curved slit with curled lips and flying shavings.',
  find: {
    en: ['blade slicing curve through leather', 'curved cut through leather hide', 'knife slicing a hide', 'leather curve cut', 'skiving a curved slit in hide', 'cutting a curved slice of leather'],
    zh: ['刀刃划过皮革的弧线', '弯曲裁开皮革', '皮料划出弧形切口', '裁革弧线切痕'],
  },
  events: ['attack.slash', 'ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 2.6,
  extentMax: 3.25,
  kind: 'trace',
  objects: ['hide', 'blade'],
  params: {
    bow: { default: 0.62, min: 0.25, max: 0.92, about: 'How far the curved cut bows upward through the hide in units.' },
    length: { default: 1.15, min: 0.92, max: 1.32, about: 'Half the length of the curved cut across the hide.' },
    open: { default: 0.075, min: 0.04, max: 0.115, about: 'How wide the cut opens behind the passing blade.' },
    curl: { default: 1, min: 0.4, max: 1.6, about: 'How far the cut lips curl up off the hide.' },
    blade: { default: 1, min: 0.7, max: 1.35, about: 'Size of the curved skiving knife.' },
    sweep: { default: 1.12, min: 0.72, max: 1.42, about: 'Seconds the blade takes to draw the cut across the hide.' },
    shavings: { default: 24, min: 6, max: 44, about: 'How many leather shavings flick off along the cut.' },
    dust: { default: 30, min: 8, max: 60, about: 'How many tanning dust motes puff up along the cut.' },
    glint: { default: 1, min: 0.5, max: 1.5, about: 'Width and brightness of the glint running along the fresh cut.' },
  },
  variants: {
    deepSkive: {
      about: 'A wide, deep curved cut with high curled lips, a larger knife and a heavy shower of shavings.',
      colors: ['#8a5326', '#4a2a13', '#e0a25b', '#fff0cf'],
      speed: 0.92,
      params: { open: 0.115, curl: 1.55, blade: 1.22, shavings: 40, bow: 0.78 },
    },
    quickScore: {
      about: 'A quick shallow score over a short, gently bowed cut with only a few fine shavings.',
      speed: 1.08,
      params: { sweep: 0.72, open: 0.045, length: 0.98, bow: 0.36, shavings: 8, dust: 10, blade: 0.82 },
    },
    longSweep: {
      about: 'A long, slow, nearly straight pass with a broad polished blade, a bright glint and plenty of dust.',
      colors: ['#c98b4a', '#7a4a22', '#ffd9a0', '#fff8e8'],
      params: { length: 1.3, bow: 0.28, sweep: 1.38, blade: 1.3, dust: 50, glint: 1.4, curl: 0.7 },
    },
    rawCut: {
      about: 'A clean raw cut in pale unfinished hide with no glint or dust, just the knife and the curled edge.',
      colors: ['#d9c3a0', '#8f7550', '#fff2d8', '#ffffff'],
      parts: { glint: { off: true }, dust: { off: true } },
      params: { curl: 1.25, open: 0.09, shavings: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
