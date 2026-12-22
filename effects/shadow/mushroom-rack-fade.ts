import { clamp01, defineEffect } from '../../core/index.ts';
import type { MeshSpec, Role, Vec3 } from '../../core/index.ts';
import { rackFloorShadow, rackVeil } from '../../shapes/mushroom-rack-fade.ts';

type Param = 'cols' | 'tiers' | 'capSize' | 'spread' | 'shelfGap' | 'glow' | 'sweep' | 'spores';
type Geometry = MeshSpec['geometry'];

const DUR = 2.6;
const ENTER = 0.42;
const SEG = 5;
/** Mushroom profile: base point, stem, neck, cap rim, cap top (radius, height). */
const PROFILE: readonly (readonly [number, number])[] = [[0, 0], [0.05, 0.02], [0.045, 0.14], [0.21, 0.2], [0, 0.34]];
const GAP = 0.62;
const BASE = 0.34;
const SPACING = 0.38;
const MARGIN = 0.42;
const GAP_BAY = 0.14;
const BAY_D = 0.82;
const POST = 0.085;
const ROW_AWAY = 0.17;
const PLANK = 0.06;

type Mushroom = { bay: number; col: number; x: number; away: number; shelf: number; scale: number; yaw: number };

function smooth(x: number): number {
  const z = clamp01(x);
  return z * z * (3 - 2 * z);
}

/** Fixed pseudo-random number from two integers, so geometry stays the same for every play with the same parameters. */
function jitter(i: number, k: number): number {
  const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

function pushBox(positions: number[], indices: number[], x0: number, x1: number, a0: number, a1: number, u0: number, u1: number): void {
  const base = positions.length / 3;
  positions.push(
    x0, a0, u0, x1, a0, u0, x1, a1, u0, x0, a1, u0,
    x0, a0, u1, x1, a0, u1, x1, a1, u1, x0, a1, u1,
  );
  const faces = [0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5];
  for (const i of faces) indices.push(base + i);
}

function layout(cols: number, tiers: number, capSize: number, spread: number, shelfGap: number) {
  const bayW = (SPACING * (cols - 1) + MARGIN) * spread;
  const gap = GAP_BAY * spread;
  const bayX = [-(bayW + gap) / 2, (bayW + gap) / 2];
  const span = SPACING * (cols - 1) * spread;
  const shelfY: number[] = [];
  for (let t = 0; t < tiers; t += 1) shelfY.push(BASE + t * GAP * shelfGap);
  const postTop = shelfY[tiers - 1]! + 0.36;
  const mush: Mushroom[] = [];
  const colX: number[][] = [];
  for (let b = 0; b < 2; b += 1) {
    const bayCols: number[] = [];
    for (let c = 0; c < cols; c += 1) bayCols.push(bayX[b]! + (cols === 1 ? 0 : (c / (cols - 1) - 0.5)) * span);
    colX.push(bayCols);
  }
  let idx = 0;
  for (let b = 0; b < 2; b += 1) {
    for (let t = 0; t < tiers; t += 1) {
      for (let r = 0; r < 2; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          mush.push({
            bay: b,
            col: c,
            x: colX[b]![c]! + (jitter(idx, 1) - 0.5) * 0.04,
            away: (r === 0 ? -1 : 1) * ROW_AWAY + (jitter(idx, 2) - 0.5) * 0.025,
            shelf: shelfY[t]!,
            scale: capSize * (0.84 + 0.26 * jitter(idx, 3)),
            yaw: jitter(idx, 4) * Math.PI / 3,
          });
          idx += 1;
        }
      }
    }
  }
  return { bayW, gap, bayX, shelfY, postTop, mush, colX, rackHalf: bayW + gap / 2 };
}

function frameGeometry(centerX: number, bayW: number, shelfY: number[], postTop: number, spread: number): Geometry {
  const positions: number[] = [], indices: number[] = [];
  const pw = POST * spread;
  const hw = bayW / 2, hd = BAY_D / 2;
  for (const sx of [-1, 1]) for (const sa of [-1, 1]) {
    const cx = centerX + sx * (hw - pw / 2), ca = sa * (hd - pw / 2);
    pushBox(positions, indices, cx - pw / 2, cx + pw / 2, ca - pw / 2, ca + pw / 2, 0, postTop);
  }
  for (const y of shelfY) pushBox(positions, indices, centerX - hw, centerX + hw, -hd, hd, y - PLANK, y);
  return { kind: 'custom', positions, indices };
}

function mushroomGeometry(mush: Mushroom[], bay: number, col: number): Geometry {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  const last = PROFILE.length - 1;
  const tangents: [number, number][] = [];
  for (let j = 1; j <= last; j += 1) {
    const [r, z] = PROFILE[j]!;
    const [pr, pz] = PROFILE[j - 1]!;
    const len = Math.hypot(z - pz, pr - r) || 1;
    tangents.push([(z - pz) / len, (pr - r) / len]);
  }
  const normalsAt: [number, number][] = [];
  for (let j = 0; j <= last; j += 1) {
    const r = PROFILE[j]![0];
    if (r === 0) {
      normalsAt.push([0, j ? 1 : -1]);
    } else {
      const a = tangents[Math.max(0, j - 1)]!;
      const b = tangents[Math.min(last - 1, j)]!;
      const nr = a[0] + b[0], nz = a[1] + b[1];
      const len = Math.hypot(nr, nz) || 1;
      normalsAt.push([nr / len, nz / len]);
    }
  }
  for (const m of mush) {
    if (m.bay === bay && m.col === col) {
      const base = positions.length / 3;
      const s = m.scale;
      for (let j = 0; j <= last; j += 1) {
        const [r, z] = PROFILE[j]!;
        const [nr, nz] = normalsAt[j]!;
        for (let i = 0; i < SEG; i += 1) {
          const t = (i * 2 * Math.PI) / SEG + m.yaw;
          const ct = Math.cos(t), st = Math.sin(t);
          positions.push(m.x + r * s * ct, m.away + r * s * st, m.shelf + z * s);
          normals.push(nr * ct, nr * st, nz);
        }
      }
      const at = (j: number, i: number): number => base + j * SEG + i;
      for (let i = 0; i < SEG; i += 1) {
        const k = (i + 1) % SEG;
        for (let j = 0; j < last; j += 1) {
          if (PROFILE[j]![0] > 0) indices.push(at(j, i), at(j, k), at(j + 1, k));
          if (PROFILE[j + 1]![0] > 0) indices.push(at(j, i), at(j + 1, k), at(j + 1, i));
        }
      }
    }
  }
  return { kind: 'custom', positions, normals, indices };
}

type Solids = { frame: [Geometry, Geometry]; caps: Geometry[][] };
const cache = new Map<string, Solids>();

function solidsFor(cols: number, tiers: number, capSize: number, spread: number, shelfGap: number): Solids {
  const key = `${cols}|${tiers}|${capSize.toFixed(4)}|${spread.toFixed(4)}|${shelfGap.toFixed(4)}`;
  const found = cache.get(key);
  if (found) return found;
  const lay = layout(cols, tiers, capSize, spread, shelfGap);
  const caps: Geometry[][] = [];
  for (let b = 0; b < 2; b += 1) {
    const row: Geometry[] = [];
    for (let c = 0; c < cols; c += 1) row.push(mushroomGeometry(lay.mush, b, c));
    caps.push(row);
  }
  const solids: Solids = {
    frame: [
      frameGeometry(lay.bayX[0]!, lay.bayW, lay.shelfY, lay.postTop, spread),
      frameGeometry(lay.bayX[1]!, lay.bayW, lay.shelfY, lay.postTop, spread),
    ],
    caps,
  };
  cache.set(key, solids);
  return solids;
}

export default defineEffect({
  id: 'shadow.mushroom-rack-fade',
  title: 'Mushroom racks fade into shadow',
  category: 'shadow',
  use: 'Place on a stacked mushroom rack when its glowing caps dim row by row and a rolling shadow swallows the shelves.',
  find: {
    en: ['mushroom racks fade into shadow', 'rack of glowing mushrooms dimming', 'stacked mushroom shelf lights going out', 'shadow swallowing mushroom trays', 'dimming mushroom rack'],
    zh: ['蘑菇货架隐入阴影', '成排蘑菇灯依次熄灭', '蘑菇架渐渐变暗', '阴影吞没蘑菇架'],
  },
  events: ['enemy.lost'],
  timing: 'once',
  duration: DUR,
  center: [0, 1.02],
  extent: 2.45,
  extentMax: 3.2,
  elemental: true,
  kind: 'lamprow',
  objects: ['racks', 'mushrooms'],
  params: {
    cols: { default: 3, min: 2, max: 4, about: 'Mushroom columns across each rack shelf.' },
    tiers: { default: 3, min: 2, max: 3, about: 'Shelf tiers in each mushroom rack.' },
    capSize: { default: 1, min: 0.78, max: 1.24, about: 'Size of each mushroom cap and stem.' },
    spread: { default: 1, min: 0.86, max: 1.14, about: 'Width of each rack and the gap between the two racks.' },
    shelfGap: { default: 1, min: 0.84, max: 1.16, about: 'Vertical spacing between shelf tiers.' },
    glow: { default: 1, min: 0.5, max: 1.55, about: 'Size and brightness of the halo on each mushroom.' },
    sweep: { default: 1.25, min: 0.75, max: 1.5, about: 'Seconds the shadow takes to cross the racks.' },
    spores: { default: 90, min: 30, max: 160, about: 'Loose glowing motes shedding as the lights go out.' },
  },
  variants: {
    deepDark: {
      about: 'A wider, heavier shadow takes longer to swallow the racks.',
      colors: ['#6d7bff', '#1f1854', '#ffcf6b', '#f4f0ff'],
      params: { sweep: 1.5, glow: 0.72, capSize: 1.14 },
    },
    quickOut: {
      about: 'A fast wave of darkness snuffs the racks out in a heartbeat.',
      colors: ['#31f0c9', '#0d4f60', '#ffe36e', '#f2fffa'],
      params: { sweep: 0.75, cols: 4, capSize: 0.86, glow: 1.35 },
      speed: 1.1,
    },
    tallStack: {
      about: 'Two tall, sparse racks rise high on narrow shelves.',
      colors: ['#ff9d4a', '#7c2d2a', '#ffe9a8', '#fff7e2'],
      params: { tiers: 3, shelfGap: 1.16, spread: 0.88, cols: 2, capSize: 0.82, glow: 0.85 },
    },
    sporeStorm: {
      about: 'A thick cloud of spores lifts off the racks as the shadow passes.',
      colors: ['#c59bff', '#3d2470', '#7dffd4', '#fdf5ff'],
      params: { spores: 160, glow: 0.7, capSize: 1.08, sweep: 1.32 },
    },
  },
  build(fx) {
    const { cols, tiers, capSize, spread, shelfGap, glow, sweep, spores } = fx.p as Record<Param, number>;
    const nCols = Math.round(cols), nTiers = Math.round(tiers);
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const solids = solidsFor(nCols, nTiers, capSize, spread, shelfGap);
    const lay = layout(nCols, nTiers, capSize, spread, shelfGap);

    const rackHalf = lay.rackHalf;
    const xStart = -(rackHalf + 0.1);
    const xEnd = rackHalf + 0.1;
    const travel = xEnd - xStart;
    const timeAt = (x: number): number => ENTER + sweep * clamp01((x - xStart) / travel);
    const veilX = (t: number): number => xStart + travel * clamp01((t - ENTER) / sweep);
    const colWindow = (b: number, c: number) => {
      const xc = lay.colX[b]![c]!;
      const e0 = timeAt(xc - 0.18);
      const e1 = Math.max(timeAt(xc + 0.19), e0 + 0.15);
      return { e0, e1 };
    };
    const phases = lay.mush.map(() => fx.rand.next());
    const halos = lay.mush.map((m, i) => {
      const phase = phases[i]!;
      const w = colWindow(m.bay, m.col);
      return {
        x: m.x,
        y: 0.88 * (m.shelf + 0.2 * m.scale) + 0.02,
        z: -m.away,
        a0: w.e0, a1: w.e1,
        base: 0.125 * m.scale * glow,
        phase,
        sway: 0.016 + 0.02 * jitter(i, 7),
      };
    });

    // Floor contact shadow under both racks: it widens as the light dies, then shrinks away.
    const floorScale = (t: number): number => {
      const grow = 0.72 + 0.28 * smooth((t - ENTER * 0.6) / (sweep * 1.05));
      const out = 1 - smooth((t - (DUR - 0.6)) / 0.48);
      return Math.max(0, grow * out);
    };
    fx.shape(rackFloorShadow, {
      name: 'shadow', dur: DUR, space: 'ground', facing: 'floor', pos: [0, -0.36, 0.014],
      size: [(u: number) => rackHalf * 1.14 * k * floorScale(u * DUR), (u: number) => 0.48 * k * floorScale(u * DUR)],
      color: 'secondary', color2: 'dark', glow: 0, p: { solid: flat ? 1 : 0 },
    });

    // The two rack frames stand on the floor and dissolve just behind the dark front.
    for (let b = 0; b < 2; b += 1) {
      const half = lay.bayW / 2;
      const r0 = timeAt(lay.bayX[b]! - half + 0.06);
      const r1 = Math.max(r0 + 0.22, Math.min(DUR - 0.22, timeAt(lay.bayX[b]! + half + 0.04) + 0.12));
      fx.mesh({
        name: 'racks', dur: DUR, geometry: solids.frame[b]!, size: 1, count: 1, variation: 0,
        color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.22, emissive: 0,
        erode: (u: number) => smooth((u * DUR - r0) / (r1 - r0)),
        fallback: 'none',
      });
    }

    // Each mushroom column snuffs out as the shadow reaches it.
    for (let b = 0; b < 2; b += 1) {
    for (let c = 0; c < nCols; c += 1) {
      const w = colWindow(b, c);
      const even = c % 2 === 0;
      fx.mesh({
        name: 'mushrooms', dur: DUR, geometry: solids.caps[b]![c]!, size: 1, count: 1, variation: 0,
        color: even ? 'primary' : 'secondary', color2: even ? 'secondary' : 'primary', color3: 'accent', rim: 0.9, emissive: 0.74,
        erode: (u: number) => smooth((u * DUR - w.e0) / (w.e1 - w.e0)),
        fallback: 'none',
      });
      }
    }

    // The rolling shadow band: an upright veil the height of the racks, sliding across them and thinning out.
    const veilShow = (t: number): number => smooth((t - (ENTER - 0.26)) / 0.26) * (1 - smooth((t - (ENTER + sweep * 0.86)) / 0.4));
    fx.shape(rackVeil, {
      name: 'shadow', dur: DUR, facing: 'upright',
      pos: (u: number): Vec3 => [veilX(u * DUR), 0.47 * lay.postTop, 0.5],
      size: [0.95 * Math.sqrt(spread), 0.43 * lay.postTop],
      color: 'secondary', color2: 'dark', alpha: (u: number) => veilShow(u * DUR), glow: 0,
      p: { width: 0.62, feather: 0.36, show: (u: number) => veilShow(u * DUR), solid: flat ? 1 : 0 },
    });

    // A soft halo on every cap, dimming column by column as the shadow front reaches it.
    fx.sim<null>({
      name: 'glow',
      init: () => null,
      step() {},
      draw(_s, pen, t, io) {
        const stride = io.density >= 0.999 ? 1 : Math.max(2, Math.round(1 / Math.max(io.density, 0.01)));
        for (let i = 0; i < halos.length; i += 1) {
          const h = halos[i]!;
          const b0 = 1 - smooth((t - h.a0) / (h.a1 - h.a0));
          if (b0 > 0.02 && i % stride === 0) {
            const flicker = 0.86 + 0.14 * Math.sin(t * (5.2 + h.phase * 3.2) + h.phase * 6.283);
            const b = b0 * flicker;
            const x = h.x + h.sway * Math.sin(t * 2.3 + h.phase * 6.283);
            const color: Role = b > 0.68 ? 'core' : b > 0.34 ? 'accent' : 'primary';
            if (flat) {
              const size = h.base * k * (0.1 + 0.9 * b) * 0.82;
              if (size >= 0.008) pen.mark({ x, y: h.y, z: h.z, size, sprite: 'mote', color, alpha: 1, glow: 0.78 });
            } else {
              pen.mark({ x, y: h.y, z: h.z, size: h.base * k * (0.58 + 0.42 * b), sprite: 'mote', color, alpha: Math.min(1, b * 1.3), glow: 0.86 });
            }
          }
        }
      },
    });

    // Spores lift off the dimming racks into the dark.
    const emit = Math.max(0.2, sweep * 0.75);
    fx.field({
      name: 'spores', at: 0.42, dur: DUR - 0.42, sprite: 'mote',
      count: Math.round(spores * fx.intensity), emit,
      life: [0.55, 0.95],
      from3d: { shape: 'box', w: 2.5 * spread, h: 1.7 * (0.85 + 0.15 * capSize), d: 0.84, at: [0, 0.98, 0] },
      speed: [0.06, 0.4 * k], gravity: -0.26, drag: 0.55,
      size: [0.045 * capSize * k, 0.095 * capSize * k],
      sizeOver: (u: number) => 1 - u * u,
      alphaOver: (u: number) => Math.min(1, u * 6) * (1 - u * u * u),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 0.8,
    });

    // The warm light the racks cast on the floor dies with them.
    fx.light({
      name: 'glow', color: 'primary', pos: [0, 1.0, 0.16], radius: 2.0 * k,
      intensity: (u: number) => {
        const t = u * DUR;
        const lit = 1 - smooth((t - ENTER) / (sweep * 0.95));
        return 2 * smooth(t / 0.2) * lit;
      },
    });

    fx.sound('whoosh', { at: ENTER - 0.06, volume: 0.34, pitch: 0.7 });
    fx.sound('hiss', { at: ENTER + sweep * 0.2, volume: 0.22, pitch: 0.82 });
  },
});
