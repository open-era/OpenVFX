import { clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { hexLattice } from '../../shapes/levitating-hex-grains.ts';

type Param = 'rings' | 'cell' | 'pack' | 'grain' | 'swirl' | 'rise' | 'hover' | 'hold' | 'motes' | 'drift';

/** Whole play length in seconds. Every layer finishes cleanly before it. */
const DURATION = 2.75;
/** Seconds when the honeycomb is fully assembled and the pulse ring starts. */
const LOCK = 1.02;
/** Seconds over which the release wave travels from the centre to the outer corners. */
const RELEASE_WAVE = 0.12;

interface LatticePoint {
  x: number;
  y: number;
  vertex: boolean;
  wave: number;
}

/** Unique grain sites of a point-up hex patch: corners, plus `pack` grains along each edge interior, deduplicated. */
function latticePoints(rings: number, cell: number, pack: number): LatticePoint[] {
  const s = cell * Math.sqrt(3);
  const map = new Map<string, { x: number; y: number; vertex: boolean }>();
  const put = (x: number, y: number, vertex: boolean): void => {
    const key = `${Math.round(x * 2000)},${Math.round(y * 2000)}`;
    const cur = map.get(key);
    if (cur) {
      if (vertex) cur.vertex = true;
      return;
    }
    map.set(key, { x, y, vertex });
  };
  for (let q = -rings; q <= rings; q += 1) {
    for (let r = -rings; r <= rings; r += 1) {
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= rings) {
        const cx = s * (q + r / 2);
        const cy = (s * Math.sqrt(3) / 2) * r;
        const vs: [number, number][] = [];
        for (let j = 0; j < 6; j += 1) {
          const a = ((30 + 60 * j) * Math.PI) / 180;
          vs.push([cx + cell * Math.cos(a), cy + cell * Math.sin(a)]);
        }
        for (let j = 0; j < 6; j += 1) {
          const a = vs[j] as [number, number];
          const b = vs[(j + 1) % 6] as [number, number];
          for (let m = 1; m <= pack; m += 1) {
            const f = m / (pack + 1);
            put(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, false);
          }
        }
        for (const v of vs) put(v[0], v[1], true);
      }
    }
  }
  const maxDist = Math.max(1e-3, rings * s);
  const out: LatticePoint[] = [];
  for (const p of map.values()) out.push({ ...p, wave: clamp01(Math.hypot(p.x, p.y) / maxDist) });
  return out;
}

interface Grain {
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  t0: number;
  flight: number;
  wave: number;
  size: number;
  rot: number;
  spin: number;
  role: Role;
  glow: number;
  rand: number;
  bob: number;
  bobFreq: number;
  bobPhase: number;
  swayPhase: number;
  swell: number;
  swirlMul: number;
  wPhase: number;
}

interface SimState {
  grains: Grain[];
}

/** Share of edge grains painted in each role so the grid shows primary, accent and secondary together. */
function edgeRole(u: number): Role {
  if (u < 0.46) return 'primary';
  if (u < 0.73) return 'accent';
  return 'secondary';
}

/** Shared builder for the plain and the reduced-motion play; `calm` gentles the swirl, hover and lift-off. */
function buildInto(fx: Fx<Param>, calm: boolean): void {
  const { rings: rawRings, cell, pack: rawPack, grain, swirl: rawSwirl, rise, hover: rawHover, hold, motes: rawMotes, drift: rawDrift } =
    fx.p as Record<Param, number>;
  const rings = Math.max(1, Math.min(3, Math.round(rawRings)));
  const k = Math.sqrt(fx.intensity);
  const pack = Math.max(1, Math.round(rawPack * k));
  const swirl = rawSwirl * (calm ? 0.15 : 1);
  const hover = rawHover * (calm ? 0.4 : 1);
  const motes = Math.max(1, Math.round(rawMotes * fx.intensity));
  const drift = rawDrift * (calm ? 0.5 : 1);
  const s = cell * Math.sqrt(3);
  const reach = rings * s + cell;
  const releaseAt = LOCK + hold;
  const releaseDur = Math.max(0.16, DURATION - releaseAt - RELEASE_WAVE - 0.03);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const grainMul = soft ? 1.45 : 1;
  const shapeSize = reach + cell + 0.3;
  const nodeBase = Math.max(0.034, cell * 0.135);

  // ---- 1. Honeycomb lattice revealed in an outward wave as the grains lock into place.
  const reachCurve = (u: number): number => {
    const t = u * DURATION;
    const q = clamp01((t - 0.52) / 0.44);
    return -0.35 + (reach + cell + 0.55) * q;
  };
  const nodeCurve = (u: number): number => {
    const t = u * DURATION;
    const e = clamp01((t - releaseAt) / releaseDur);
    return nodeBase * (1 - clamp01(e / 0.55));
  };
  const pulseCurve = (u: number): number => {
    const t = u * DURATION;
    const up = ease.out(clamp01((t - 0.72) / 0.3));
    const down = 1 - clamp01((t - LOCK) / 0.55);
    return 0.95 * up * down;
  };
  fx.shape(hexLattice, {
    name: 'lattice',
    dur: DURATION,
    size: shapeSize,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.55,
    alpha: u => {
      const t = u * DURATION;
      return t <= releaseAt ? 1 : Math.max(0, 1 - clamp01((t - releaseAt) / releaseDur));
    },
    p: { cell, reach: reachCurve, line: flat ? 0.034 : 0.017, node: nodeCurve, band: 0.18, pulse: pulseCurve, lock: LOCK },
  });

  // ---- 2. Loose dust motes drifting up around the grid, buoyant and unhurried.
  fx.sprites({
    name: 'motes',
    count: motes,
    emit: 1.35,
    life: [0.65, 1.45],
    from: { shape: 'disc', r: reach * 0.62, at: [0, -reach * 0.12] },
    dir: Math.PI / 2,
    spread: 1.15,
    speed: [0.04, 0.42 * drift],
    gravity: -0.34 * drift,
    drag: 0.75,
    wobble: { amp: 0.1 * (calm ? 0.3 : 1), freq: 1.8 },
    sprite: 'mote',
    size: [grain * 0.55 * grainMul, grain * 1.35 * grainMul],
    sizeOver: fall(0.32),
    alphaOver: fade(0.14, 0.4),
    color: ['core', 'accent', 'primary'],
    glow: 0.75,
  });

  // ---- 3. The grains themselves: they rise from a ground cloud, spiral up and lock into the hexagon edges and corners.
  fx.sim<SimState>({
    name: 'grains',
    init: rng => {
      const pts = latticePoints(rings, cell, pack);
      const grains: Grain[] = pts.map(pt => {
        const jitter = cell * 0.04;
        const size = grain * grainMul * (0.78 + 0.5 * rng.next()) * (0.86 + 0.14 * k);
        const role: Role = pt.vertex
          ? rng.next() < 0.68
            ? 'core'
            : 'accent'
          : edgeRole(rng.next());
        return {
          tx: pt.x + rng.range(-jitter, jitter),
          ty: pt.y + rng.range(-jitter, jitter),
          sx: rng.range(-0.66, 0.66) * reach,
          sy: -(0.16 + 0.68 * rise + rng.range(-0.06, 0.06)) * reach,
          t0: 0.03 + 0.28 * pt.wave + rng.range(0, 0.05),
          flight: 0.5 + 0.12 * rng.next(),
          wave: pt.wave,
          size,
          rot: rng.angle(),
          spin: rng.range(-1.1, 1.1) * (calm ? 0.3 : 1),
          role,
          glow: role === 'core' ? 1 : role === 'accent' ? 0.9 : role === 'primary' ? 0.82 : 0.72,
          rand: rng.next(),
          bob: 0.55 + 0.55 * rng.next(),
          bobFreq: TAU * (0.42 + 0.42 * rng.next()),
          bobPhase: rng.angle(),
          swayPhase: rng.angle(),
          swell: 0.68 + 0.55 * rng.next(),
          swirlMul: 0.55 + 0.85 * rng.next(),
          wPhase: rng.angle(),
        };
      });
      // Shuffle so a lower density (or reduced motion) keeps a well-spread subset of the lattice.
      for (let i = grains.length - 1; i > 0; i -= 1) {
        const j = rng.int(i + 1);
        const tmp = grains[i] as Grain;
        grains[i] = grains[j] as Grain;
        grains[j] = tmp;
      }
      return { grains };
    },
    step: () => {},
    draw: (st, pen, t, io) => {
      const density = clamp01(io.density);
      const shown = Math.ceil(st.grains.length * density - 1e-9);
      const floor = io.floor;
      const gv = io.gravity;
      const wind = io.wind;
      const markOf = (g: Grain): { x: number; y: number; size: number; color: Role; alpha: number; rot: number; glow: number; rand: number } | null => {
        if (t < g.t0) return null;
        const u = clamp01((t - g.t0) / g.flight);
        const relT = releaseAt + g.wave * RELEASE_WAVE;
        const relE = clamp01((t - relT) / releaseDur);
        if (t >= relT && relE >= 1) return null;
        const hx = hover * 0.55 * Math.sin(g.bobFreq * t + g.bobPhase);
        const hy = hover * g.bob * Math.sin(g.bobFreq * 1.27 * t + g.swayPhase);
        const droop = (gv - 1) * 0.03 * cell;
        let x: number;
        let y: number;
        if (u < 1) {
          const e = 1 - (1 - u) ** 2.2;
          const bx = g.sx + (g.tx - g.sx) * e;
          const by = g.sy + (g.ty - g.sy) * e;
          const ang = swirl * Math.sin(Math.PI * u) * g.swirlMul;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const wave = Math.sin(Math.PI * u);
          const fx0 = bx * ca - by * sa + wind * 0.03 * wave * (0.6 + 0.6 * g.swirlMul);
          const fy0 = bx * sa + by * ca - gv * 0.09 * cell * wave * (0.5 + 0.5 * g.wave);
          const w = ease.smooth(clamp01((u - 0.78) / 0.22));
          x = fx0 * (1 - w) + (g.tx + hx) * w;
          y = fy0 * (1 - w) + (g.ty + hy - droop) * w;
        } else if (relE > 0) {
          const a = Math.atan2(g.ty, g.tx);
          const swing = (0.3 + 0.55 * g.swirlMul) * (calm ? 0.25 : 1) * relE;
          const cs = Math.cos(swing);
          const ss = Math.sin(swing);
          const px = g.tx + hx * (1 - relE);
          const py = g.ty + hy * (1 - relE) - droop;
          const lift = 0.22 * reach * g.swell * relE ** 1.7 * (calm ? 0.55 : 1);
          const out = Math.cos(a) * 0.06 * reach * g.swell * relE * 0.5;
          x = px * cs - py * ss + out;
          y = px * ss + py * cs + lift;
        } else {
          x = g.tx + hx;
          y = g.ty + hy - droop;
        }
        let sizeF = 1;
        let alpha = 1;
        if (u < 1) {
          const intro = clamp01(u / 0.14);
          sizeF = 0.45 + 0.55 * intro;
          if (!flat) alpha = intro;
        } else if (relE > 0) {
          if (flat) {
            sizeF = (1 - relE) ** 1.35;
            if (sizeF < 0.3) return null;
          } else {
            const f = 1 - relE;
            if (f < 0.02) return null;
            alpha = f ** 1.4;
            sizeF = 1 - 0.35 * relE * relE;
          }
        }
        if (floor && y < floor.y) y = floor.y;
        return { x, y, size: g.size * sizeF, color: g.role, alpha, rot: g.rot + g.spin * t, glow: g.glow * (calm ? 0.85 : 1), rand: g.rand };
      };
      for (let i = 0; i < shown; i += 1) {
        const g = st.grains[i] as Grain;
        const m = markOf(g);
        if (m !== null) pen.mark({ ...m, sprite: 'mote' });
      }
    },
  });

  // ---- 4. The lock-in takes a breath: a bright pulse sweeps through the honeycomb as it settles.
  fx.light({
    name: 'lattice',
    at: LOCK - 0.02,
    dur: 1.2,
    color: 'primary',
    intensity: u => 1.7 * (u < 0.2 ? ease.out(u / 0.2) : 1 - (u - 0.2) / 0.8),
    radius: reach * 0.9,
  });

  fx.sound('rise', { at: 0.06, volume: 0.34, pitch: 1.15 });
  fx.sound('shimmer', { at: LOCK - 0.02, volume: 0.38, pitch: 1.22 });
  fx.sound('sparkle', { at: releaseAt, volume: 0.24, pitch: 1.1 });
  fx.feel({ at: LOCK - 0.02, zoom: 0.03, shake: 0.03 });
}

export default defineEffect({
  id: 'earth.levitating-hex-grains',
  title: 'Levitating grains hex grid',
  category: 'earth',
  use: 'Play at a spell target where loose dust lifts off the ground and locks into a hovering honeycomb of grains.',
  find: {
    en: ['levitating grains hex grid', 'dust forming honeycomb', 'grains rise into hex grid', 'sand assembles hexagons', 'floating grain lattice'],
    zh: ['悬浮颗粒形成六边形网格', '沙尘升起结成蜂巢', '漂浮微粒汇聚六角格', '尘埃凝成六边形阵列'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  extentMax: 4.15,
  elemental: true,
  kind: 'motes',
  objects: [],
  params: {
    rings: { default: 2, min: 1, max: 3, about: 'Concentric rings of hexagons in the assembled grid.' },
    cell: { default: 0.42, min: 0.3, max: 0.5, about: 'Outer radius of each hexagon in units.' },
    pack: { default: 4, min: 2, max: 5, about: 'Grains packed along each edge of every hexagon.' },
    grain: { default: 0.06, min: 0.042, max: 0.085, about: 'Half-width of a single grain in units.' },
    swirl: { default: 0.9, min: 0, max: 2.2, about: 'Radians a grain spirals around the grid while it rises; 0 rises straight up.' },
    rise: { default: 0.72, min: 0.2, max: 1, about: 'How far below the grid centre the loose grains begin, as a share of its reach.' },
    hover: { default: 0.06, min: 0.02, max: 0.14, about: 'How far in units the settled grains bob while levitating.' },
    hold: { default: 0.75, min: 0.35, max: 1.15, about: 'Seconds the complete honeycomb hovers before its grains lift away.' },
    motes: { default: 24, min: 6, max: 48, about: 'Number of loose dust motes drifting around the grid.' },
    drift: { default: 0.45, min: 0.15, max: 0.8, about: 'How fast the loose dust motes climb, as a share of their full drift.' },
  },
  variants: {
    goldenHive: {
      about: 'A broad warm gold honeycomb of tightly packed grains that hovers a long time.',
      colors: ['#ffc93c', '#a85b12', '#fff2a8'],
      params: { rings: 3, cell: 0.36, pack: 5, grain: 0.044, swirl: 0.7, rise: 0.8, hover: 0.05, hold: 1.05, motes: 36, drift: 0.5 },
    },
    swiftSwarm: {
      about: 'A fast tight swirl of small grains snaps into a crisp grid and whisks away quickly.',
      colors: ['#7df5ff', '#1f6f9c', '#eaffff'],
      speed: 1.15,
      params: { rings: 2, cell: 0.34, pack: 5, grain: 0.044, swirl: 2, rise: 0.85, hover: 0.035, hold: 0.4, motes: 30, drift: 0.72 },
    },
    slowCrown: {
      about: 'A slow lofty drift of big separated grains that hovers high before lifting gently away.',
      colors: ['#d6a2ff', '#5d3b9e', '#fff0ff'],
      speed: 0.8,
      params: { rings: 2, cell: 0.46, pack: 3, grain: 0.062, swirl: 1.4, rise: 0.92, hover: 0.13, hold: 1.1, motes: 16, drift: 0.28 },
    },
  },
  build(fx) {
    buildInto(fx, false);
  },
  reduced(fx) {
    buildInto(fx, true);
  },
});
