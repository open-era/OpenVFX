import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { steamBank, wetSheen } from '../../shapes/steam-ribs-translucent.ts';

type P = 'ribs' | 'ribWidth' | 'ribHeight' | 'spacing' | 'steam' | 'puffs' | 'curl' | 'speed' | 'glow';

/** Total play length in seconds. */
const D = 2.8;
/** When the steam front begins to cross the row. */
const SWEEP_START = 0.12;
/** Seconds the front takes to cross the row at speed 1. */
const SWEEP_BASE = 1.35;

/** Outline of a rounded-top upright board in [right, up], standing on y = 0. */
function boardOutline(w: number, h: number): [number, number][] {
  const hw = w / 2;
  const arch = Math.min(hw, h * 0.45);
  const straight = h - arch;
  const pts: [number, number][] = [[-hw, 0], [-hw, straight]];
  const steps = 6;
  for (let k = 1; k < steps; k++) {
    const a = Math.PI - Math.PI * k / steps;
    pts.push([Math.cos(a) * arch, straight + Math.sin(a) * arch]);
  }
  pts.push([hw, straight], [hw, 0]);
  return pts;
}

/** Shared builder: `calm` is the reduced-motion version with gentler turbulence and flow. */
function make(fx: Fx<P>, calm: boolean): void {
  const { ribs, ribWidth, ribHeight, spacing, steam, puffs, curl, speed, glow } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const count = Math.max(3, Math.round(ribs));
  const width = ribWidth * k;
  const height = ribHeight * k;
  const pitch = width * spacing;
  const arcR = Math.max(1.8 * k, count * pitch * 0.62);
  const dth = pitch / arcR;
  const spanX = arcR * Math.sin(dth * (count - 1) / 2);
  const rowHalf = spanX + width * 0.55;
  const sweepDur = (SWEEP_BASE / speed) * (calm ? 1.12 : 1);
  const x0 = -(rowHalf + 0.85 * k);
  const x1 = rowHalf + 0.62 * k;
  const length = x1 - x0;
  const frontAt = (t: number): number => clamp01((t - SWEEP_START) / sweepDur);
  const hMid = height * 0.58;
  const rs = rowHalf / (1.4 * k);
  const steamGrow = 0.86 + 0.14 * steam;
  const vw = 1.05 * k * (0.75 + 0.25 * rs) * steamGrow;
  const vh = height * 0.72;
  const glassPeak = flat ? 1 : 0.72;
  const swirl = curl * (calm ? 0.62 : 1);

  // ---- 1. The row of wooden ribs standing in a shallow arc on the floor. Each rib is an extruded
  //         rounded-top board; when the steam front reaches it the wooden rib dissolves and a glowing
  //         translucent glass rib fades in at the same spot.
  for (let i = 0; i < count; i++) {
    const a = (i - (count - 1) / 2) * dth;
    const x = arcR * Math.sin(a) + fx.rand.range(-0.025, 0.025) * k;
    const z = arcR * (Math.cos(a) - 1);
    const rot = a;
    const hJ = height * fx.rand.range(0.93, 1.07);
    const wJ = width * fx.rand.range(0.95, 1.05);
    const geo = { kind: 'extrude' as const, outline: boardOutline(wJ, hJ), depth: 0.14 * k, bevel: 0.02 * k };
    const sRib = clamp01((x - x0) / length);
    const hit = SWEEP_START + sweepDur * sRib + fx.rand.range(-0.025, 0.025);
    const erodeIn = (u: number): number => clamp01((u * D - hit) / 0.36);
    const glassIn = (u: number): number => ease.outCubic(clamp01((u * D - hit - 0.04) / 0.34));
    const glassOut = (u: number): number => 1 - ease.in(clamp01((u * D - (D - 0.75)) / 0.7));
    fx.mesh({
      name: 'ribs', dur: D, geometry: geo, size: 1, pos: [x, z, 0], rot,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.35 + 0.15 * glow, emissive: 0.03 + 0.05 * glow,
      erode: erodeIn, fallback: 'none',
    });
    fx.mesh({
      name: 'glaze', dur: D, geometry: geo, pos: [x, z, 0], rot,
      color: 'core', color2: 'accent', color3: 'primary',
      rim: 0.75 + 0.28 * glow, emissive: 0.42 + 0.32 * glow,
      // Flat themes have no see-through paint: the glass rib grows in and shrinks away by size, never by alpha.
      size: flat ? (u) => 1.015 * glassIn(u) * (1 - ease.in(clamp01((u * D - (D - 0.66)) / 0.6))) : 1.015,
      alpha: flat ? 1 : (u) => glassPeak * glassIn(u) * glassOut(u),
      fallback: 'none',
    });
  }

  // ---- 2. The steam bank: an upright ray-marched volume of steam that sweeps left to right across
  //         the row, with the billowing 2D bank shape as its ordinary fallback.
  fx.volume({
    name: 'steam', material: 'steam', fallback: steamBank, dur: D,
    pos: (u): [number, number] => [lerp(x0 + vw * 0.45, x1 - vw * 0.45, frontAt(u * D)), hMid + 0.12 * k * frontAt(u * D)],
    size: [vw, vh],
    thickness: (0.5 + 0.12 * steam) * (calm ? 0.85 : 1),
    // Density stays above 1 while the bank is visible; its fade lives in the alpha curve so flat themes
    // shrink the fallback bank away instead of leaving a grey alpha ghost.
    density: 0.9 + 1.3 * steam,
    alpha: (u) => {
      const t = u * D;
      const on = clamp01((t - 0.05) / 0.28);
      const off = 1 - ease.smooth(clamp01((t - (D - 0.66)) / 0.62));
      return on * off;
    },
    turbulence: swirl,
    flow: 0.5 * (calm ? 0.6 : 1),
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: soft ? 0.14 : 0,
    p: { swirl: curl, drift: 1, phase, dense: steam },
  });

  // ---- 3. Streaming steam puffs born in a box at the left end of the row and blown across it with
  //         the front, spreading through depth and drifting upward.
  const puffV = length / sweepDur;
  const gx = 0.55 * rs;
  const drag = 0.25;
  // Flat themes ink every mark outline, so they get fewer, chunkier puffs that read as cartoon cloud lobes.
  const puffBulk = flat ? 1.45 : 1;
  fx.field({
    name: 'steam', sprite: 'puff', material: 'steam',
    dur: D, at: SWEEP_START,
    count: Math.round(puffs * fx.intensity * (flat ? 0.38 : 1)),
    emit: sweepDur * 0.55,
    life: [1.0 / speed, 1.25 / speed],
    from3d: { shape: 'box', w: 0.42 * k, h: height * 0.72, d: 1.05 * k, at: [x0 + 0.12 * k, hMid, 0] },
    dir: 0.06, spread: 0.42,
    speed: [1.28 * puffV, 1.5 * puffV],
    gravity: [gx, -0.62 * rs],
    gravityZ: 0.16,
    drag, dragZ: 0.3,
    flow: { strength: 0.18 * swirl, scale: 0.72, scroll: 0.5, z: 0.16 * swirl },
    size: [0.22 * rs * k * puffBulk * steamGrow, 0.42 * rs * k * puffBulk * steamGrow],
    sizeOver: keys([0, 0.3], [0.14, 0.86], [0.68, 1.04], [1, 1.12]),
    alpha: soft ? 0.68 * (0.72 + 0.28 * steam) : 1,
    alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.84], [1, 0]),
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: soft ? 0.12 : 0,
  });

  // ---- 4. A curling wisp of bright steam that rides the front in three dimensions, weaving in depth
  //         around the ribs as the front passes them.
  const rp = fx.rand.next();
  const wispW = 0.16 * k * (0.8 + 0.25 * curl);
  fx.ribbon({
    name: 'steam', dur: D, material: 'steam',
    color: ['secondary', 'accent', 'core'],
    segments: 30,
    path: (s): Vec3 => {
      const x = lerp(x0 + 0.28 * k, x1 - 0.32 * k, s);
      const y = Math.max(0.2 * k, hMid + 0.3 * k * Math.sin(s * Math.PI * 2.3 + rp * TAU + 0.5) + 0.2 * k * (s - 0.35));
      const z = 0.42 * k * Math.cos(s * Math.PI * 1.7 + rp * TAU) - 0.12 * k;
      return [x, y, z];
    },
    head: (u) => frontAt(u * D),
    tail: (u) => clamp01((u * D - SWEEP_START - sweepDur * 0.42) / (sweepDur * 0.58)),
    width: (u) => wispW * Math.pow(Math.sin(Math.PI * frontAt(u * D)), 0.65),
    taper: (s) => 0.22 + 0.78 * Math.sin(Math.PI * s),
    alpha: flat ? 1 : 0.6,
    glow: soft ? 0.55 : 0,
  });

  // ---- 5. Contact marks on the floor: the warm wet sheen the steam leaves under the sliding front.
  fx.shape(wetSheen, {
    name: 'sheen', space: 'ground', dur: D,
    pos: [0, -0.1 * k],
    size: [rowHalf + 0.55 * k, 0.45 * k],
    color: 'secondary', color2: 'primary', color3: 'core',
    alpha: (u) => {
      const t = u * D;
      const level = soft ? 0.68 : 1;
      return level * clamp01((t - 0.25) / 0.3) * (1 - ease.in(clamp01((t - (D - 0.78)) / 0.74)));
    },
    glow: soft ? 0.16 : 0,
    p: {
      front: (u) => frontAt(u * D),
      dry: (u) => ease.in(clamp01((u * D - (D - 0.85)) / 0.8)),
      phase,
    },
  });

  fx.sound('hiss', { at: SWEEP_START, volume: 0.55, pitch: 0.88 });
  fx.sound('shimmer', { at: SWEEP_START + sweepDur * 0.38, volume: 0.32, pitch: 1.1 });
}

export default defineEffect({
  id: 'ambient.steam-ribs-translucent',
  title: 'Steam turning wooden ribs translucent',
  category: 'ambient',
  use: 'Place on a row of upright wooden ribs when a sweep of steam should glaze them into glowing glass one after another.',
  find: {
    en: ['steam turning wooden ribs translucent', 'steam glazing wooden ribs to glass', 'row of wooden ribs turned see-through', 'steam makes timber ribs glow translucent', 'rising steam clears ribs to glass'],
    zh: ['蒸汽让木肋变透明', '蒸汽扫过木条成玻璃', '木肋被蒸汽熏成透亮', '一排木肋变得半透明', '蒸汽使木排骨化'],
  },
  events: ['spawn'],
  timing: 'once', duration: D,
  extent: 2.9, extentMax: 4.0, center: [0, 1.0],
  kind: 'vapour', objects: ['ribs', 'glaze'],
  params: {
    ribs: { default: 5, min: 4, max: 6, about: 'Number of upright wooden ribs in the row.' },
    ribWidth: { default: 0.42, min: 0.32, max: 0.5, about: 'Width of each wooden rib in effect units.' },
    ribHeight: { default: 1.55, min: 1.05, max: 2.0, about: 'Height of each wooden rib in effect units.' },
    spacing: { default: 1.45, min: 1.15, max: 1.9, about: 'Distance between rib centres measured in rib widths.' },
    steam: { default: 1, min: 0.45, max: 1.6, about: 'Density and thickness of the steam bank.' },
    puffs: { default: 88, min: 36, max: 160, about: 'Number of steam puffs streaming across the ribs.' },
    curl: { default: 1, min: 0.35, max: 1.8, about: 'Turbulence and curl that churns the steam.' },
    speed: { default: 1, min: 0.85, max: 1.6, about: 'How fast the steam front sweeps across the row.' },
    glow: { default: 1, min: 0.4, max: 1.8, about: 'Brightness of the glowing translucent glass ribs.' },
  },
  variants: {
    denseEmber: {
      about: 'A slow, thick amber cloud turns warm timber into bright amber glass.',
      colors: ['#f3a24c', '#7c3a1a', '#ffd489', '#fff3d6'],
      params: { steam: 1.55, puffs: 130, curl: 1.6, speed: 0.88, glow: 1.5 },
    },
    quickBlast: {
      about: 'A fast, narrow jet snaps six slim ribs clear in a sudden burst of steam.',
      params: { speed: 1.55, curl: 0.45, spacing: 1.65, ribs: 6, ribWidth: 0.36, puffs: 46 },
    },
    paleFrost: {
      about: 'Cold blue-white vapour leaves the ribs glowing like pale frosted glass.',
      colors: ['#bfe9ff', '#3c6a8e', '#8fe8ff', '#ffffff'],
      params: { glow: 1.65, curl: 1.3, speed: 1.15, steam: 1.15 },
    },
    wideRow: {
      about: 'A wide, tall row of heavy ribs fills the frame while thick steam rolls through.',
      params: { ribs: 6, ribWidth: 0.5, ribHeight: 1.95, spacing: 1.9, steam: 1.3, puffs: 96 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
