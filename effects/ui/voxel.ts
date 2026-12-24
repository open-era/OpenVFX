import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role, SimIo, Vec2 } from '../../core/index.ts';

type Param = 'ghostOpacity' | 'snapSpeed' | 'edgeGlow' | 'cell' | 'hover' | 'hopHeight' | 'tint' | 'flash';

/** One breath of the hover and of the edge light, in seconds: a multiple of a third, so the stepped themes loop exactly. */
const PERIOD = 2;
/** Seconds a lock-in flash takes to play out, and an old cell's afterimage to fade. */
const FLASH = 0.4;
const AFTER = 0.35;
/** Hops a second at a snap speed of 1: a snap speed of 9 takes 0.25 s a hop. */
const HOP = 0.45;
const S3 = Math.sqrt(3) / 2;

interface Ghost { x: number; y: number; age: number }
interface State {
  /** Where the ghost hops from and to: the centres of cells, on the ground. */
  from: Vec2; to: Vec2;
  /** 0 to 1 through the current hop; 1 when it is sitting in its cell. */
  hop: number;
  flying: boolean;
  started: boolean;
  /** True for the first hop, which comes in from the side more slowly than the hops after it. */
  entering: boolean;
  /** Seconds since the last lock-in; large before there has been one. */
  lock: number;
  /** Where the sparks of a lock-in start round the cell, from the play's seed. */
  spin: number;
  /** The game's gravity as the hop last saw it: a top-down game (0) sees the ghost slide flat. */
  grav: number;
  /** Which side the first hop comes in from, -1 or 1, from the play's seed. */
  side: number;
  ghosts: Ghost[];
  t: number;
}

const SIT: Vec2 = [0, 0];

/** The cube's corners at unit size, seen from above and to one side: the near corner is the origin. */
const CORNERS = {
  near: [0, 0], right: [S3, 0.5], left: [-S3, 0.5], top: [0, 1], lowRight: [S3, -0.5], lowLeft: [-S3, -0.5], bottom: [0, -1],
} as const;
type Corner = keyof typeof CORNERS;
/** The nine edges a viewer sees: the three from the near corner, then the top, the uprights and the base. */
const EDGES: readonly (readonly [Corner, Corner])[] = [
  ['near', 'right'], ['near', 'left'], ['near', 'bottom'], ['right', 'top'], ['left', 'top'], ['right', 'lowRight'],
  ['left', 'lowLeft'], ['lowRight', 'bottom'], ['lowLeft', 'bottom'],
];

/** The ghost cube. `calm` is the reduced-motion version: it slides in place of hopping and shows its lock-in with a ring only. */
function ghost(fx: Fx<Param>, calm: boolean): void {
  const C = fx.p.cell;
  const a = 0.55 * C;
  const soft = fx.look.edge > 0.2;
  const g = fx.p.ghostOpacity;
  const glowMul = fx.p.edgeGlow;

  /** Where the cell under an aim point is: the centre of the cell that point is in. */
  const cellOf = (p: Vec2): Vec2 => [Math.round(p[0] / C) * C, Math.round(p[1] / C) * C];
  const placeOf = (s: State): Vec2 => {
    const e = ease.inOut(clamp01(s.hop));
    return [s.from[0] + (s.to[0] - s.from[0]) * e, s.from[1] + (s.to[1] - s.from[1]) * e + (calm ? 0 : fx.p.hopHeight * C * s.grav * Math.sin(Math.PI * clamp01(s.hop)))];
  };

  const spin0 = fx.rand.next() * TAU;
  const side0 = fx.rand.sign();
  const init = (_rng: RngLike): State => ({ from: SIT, to: SIT, hop: 0, flying: false, started: false, entering: false, lock: 99, spin: spin0, side: side0, grav: 1, ghosts: [], t: 0 });
  const step = (s: State, dt: number, t: number, io: SimIo): void => {
    s.t = t + dt;
    s.grav = Math.max(0, Math.min(1, io.gravity));
    const here = cellOf(io.target);
    if (!s.started) {
      // It drops in from above the aimed cell and locks in.
      s.started = true;
      s.to = here;
      s.from = [here[0] + s.side * C, here[1] + 0.6 * C];
      s.hop = 0;
      s.flying = true;
      s.entering = true;
    } else if (!io.stopped && (here[0] !== s.to[0] || here[1] !== s.to[1])) {
      // The pointer crossed a face: leave an afterimage in the old cell and hop to the new one.
      s.ghosts.push({ x: s.to[0], y: s.to[1], age: 0 });
      s.from = placeOf(s);
      s.to = here;
      s.hop = 0;
      s.flying = true;
      s.entering = false;
    }
    if (s.flying) {
      s.hop += (dt * io.input('snap', fx.p.snapSpeed) * HOP) / (s.entering ? 2 : 1);
      if (s.hop >= 1) {
        s.hop = 1;
        s.flying = false;
        s.lock = 0;
      }
    } else {
      s.lock += dt;
    }
    for (const o of s.ghosts) o.age += dt;
    s.ghosts = s.ghosts.filter((o) => o.age < AFTER);
  };

  /** The ghost's own place on screen: its cell's centre on the ground, with the cube hovering over it. */
  const bob = (t: number): number => (calm ? 0 : 0.06 * C * Math.sin((t / PERIOD) * TAU));
  const lift = (): number => fx.p.hover * C;
  const fitRole = (io: SimIo): Role => (io.input('fit', 1) >= 0.5 ? 'good' : 'bad');

  // Flat styles have no see-through paint: a faint face would be a grey ghost or a dither. There a face is solid and
  // `ghostOpacity` is how much of its face it fills, a panel set into the cube's frame; an afterimage shrinks away.
  const flat = fx.look.solid > 0;
  const inset = Math.min(1, 0.3 + 0.9 * g);

  // ---- the cell: a diamond on the ground where the ghost will land, and a shrinking one where it left.
  fx.sim<State>({
    name: 'cell', init, step: (s, dt, t, _r, io) => step(s, dt, t, io),
    draw: (s, pen, t, io) => {
      const role = fitRole(io);
      const breathe = calm ? 1 : 1 + 0.03 * Math.sin((t / PERIOD) * TAU);
      const diamond = (x: number, y: number, k: number, alpha: number, color: Role): void => {
        if (flat) pen.mark({ x, y, size: 0.5 * a * 1.2 * k * Math.sqrt(alpha), aspect: 1.732, sprite: 'diamond', color, alpha: 1, glow: 0 });
        else pen.mark({ x, y, size: 0.5 * a * 1.2 * k, aspect: 1.732, sprite: 'diamond', color, alpha, glow: 0.4 });
      };
      for (const o of s.ghosts) {
        const f = 1 - o.age / AFTER;
        diamond(o.x, o.y, (0.8 + 0.3 * (1 - f)) * f, 0.4 * f + (flat ? 0.6 * f : 0), 'primary');
      }
      diamond(s.to[0], s.to[1], 1.32 * breathe, s.flying ? 0.4 : 0.55, 'secondary');
      diamond(s.to[0], s.to[1], breathe, s.flying ? 0.45 : 0.6, role);
      diamond(s.to[0], s.to[1], 0.55 * breathe, s.flying ? 0.45 : 0.6, 'core');
    },
  });

  // ---- the cube: three faces, lighter on top, tinted by whether it fits.
  fx.sim<State>({
    name: 'cube', init, step: (s, dt, t, _r, io) => step(s, dt, t, io),
    draw: (s, pen, t, io) => {
      const P = placeOf(s);
      const x = P[0];
      const y = P[1] + lift() + a * 0.5 + bob(t);
      const role = fitRole(io);
      const tint = fx.p.tint;
      const squash = s.flying ? 1 : 1 - 0.1 * Math.exp(-s.lock * 18) * (calm ? 0 : 1);
      const faces: readonly (readonly [number, number, number, number, Role])[] = [
        [-0.5 * S3, -0.25, -Math.PI / 3, 1.0, 'primary'],
        [0.5 * S3, -0.25, Math.PI / 3, 0.85, 'secondary'],
        [0, 0.5, 0, 1.25, 'core'],
      ];
      for (const [dx, dy, rot, k, color] of faces) {
        const fx0 = x + dx * a;
        const fy0 = y + dy * a;
        const size = 0.5 * a * squash;
        if (flat) {
          pen.mark({ x: fx0, y: fy0, size: size * Math.min(1, inset * (0.85 + 0.15 * k)), aspect: 1.732, rot, sprite: 'diamond', color, alpha: 1, glow: 0 });
          if (tint > 0) pen.mark({ x: fx0, y: fy0, size: size * (0.15 + 0.45 * tint) * inset, aspect: 1.732, rot, sprite: 'diamond', color: role, alpha: 1, glow: 0 });
        } else {
          pen.mark({ x: fx0, y: fy0, size, aspect: 1.732, rot, sprite: 'diamond', color, alpha: Math.min(1, g * k * 1.35), glow: 0.8 });
          if (tint > 0) pen.mark({ x: fx0, y: fy0, size, aspect: 1.732, rot, sprite: 'diamond', color: role, alpha: Math.min(1, g * k * tint * 1.6), glow: 0.4 });
        }
      }
    },
  });

  // ---- the edges: nine lines of light, pulsing gently, with a halo in soft styles.
  fx.sim<State>({
    name: 'edges', init, step: (s, dt, t, _r, io) => step(s, dt, t, io),
    draw: (s, pen, t) => {
      const P = placeOf(s);
      const x = P[0];
      const y = P[1] + lift() + a * 0.5 + bob(t);
      const pulse = 0.82 + 0.18 * Math.sin((t / PERIOD) * TAU);
      const w = 0.04 * C * Math.sqrt(glowMul);
      for (const [p, q] of EDGES) {
        const ax = x + CORNERS[p][0] * a;
        const ay = y + CORNERS[p][1] * a;
        const bx = x + CORNERS[q][0] * a;
        const by = y + CORNERS[q][1] * a;
        const len = Math.hypot(bx - ax, by - ay);
        const rot = Math.atan2(by - ay, bx - ax);
        if (soft) {
          pen.mark({ x: (ax + bx) / 2, y: (ay + by) / 2, size: w * 3.2, aspect: len / 2 / (w * 3.2) + 0.5, rot, sprite: 'glow', color: 'accent', alpha: 0.35 * pulse * Math.min(1, glowMul), glow: 1 });
        }
        const sw = flat ? w * (0.85 + 0.15 * pulse) : w;
        pen.mark({ x: (ax + bx) / 2, y: (ay + by) / 2, size: sw, aspect: (len / 2) * (soft ? 1.2 : 1) / sw, rot, sprite: 'square', color: 'accent', alpha: flat ? 1 : 0.95 * pulse, glow: soft ? 1 : 0 });
      }
    },
  });

  // ---- the lock-in: a ring and a burst of sparks where the ghost lands, once each time it does.
  fx.sim<State>({
    name: 'flash', init, step: (s, dt, t, _r, io) => step(s, dt, t, io),
    draw: (s, pen) => {
      if (s.lock > FLASH * (flat ? 0.85 : 1)) return;
      const e = s.lock / FLASH;
      const k = fx.p.flash;
      const cx = s.to[0];
      const cy = s.to[1];
      const f = 1 - ease.out(e);
      pen.mark({ x: cx, y: cy, size: (0.16 + 0.22 * ease.outCubic(e)) * C * Math.sqrt(k), aspect: 1.732, sprite: 'ring', color: 'core', alpha: flat ? 1 : f, glow: soft ? 1 : 0 });
      if (soft) pen.mark({ x: cx, y: cy + 0.4 * a, size: 0.9 * a * k * (1 - 0.4 * e), sprite: 'glow', color: 'core', alpha: 0.7 * f, glow: 1 });
      if (!calm) {
        for (let i = 0; i < 6; i += 1) {
          const ang = (i / 6) * TAU + s.spin;
          const d = (0.3 + 1.1 * ease.outCubic(e)) * C * Math.sqrt(k);
          pen.mark({
            x: cx + Math.cos(ang) * d * S3, y: cy + Math.sin(ang) * d * 0.5, size: 0.05 * C * (1 - e), aspect: 3, rot: Math.atan2(Math.sin(ang) * 0.5, Math.cos(ang) * S3),
            sprite: 'spark', color: i % 2 === 0 ? 'accent' : 'core', alpha: 1, glow: soft ? 1 : 0,
          });
        }
      }
    },
  });

  fx.sound('pop', { at: 0.12, volume: 0.45, pitch: 1.3 });
}

export default defineEffect({
  id: 'ui.voxel',
  title: 'Ghost cube preview',
  category: 'ui',
  kind: 'hud',
  objects: [],
  source: 'voxel/ghost-cube-preview',
  use: 'A translucent cube hovers over the cell the player is aiming at, tints green where a block fits and hops to the next cell with a flash; aim it with handle.aim and set fit to 0 where it does not.',
  find: {
    en: ['ghost cube', 'block placement', 'build preview', 'voxel cursor', 'placement ghost', 'cell highlight', 'build mode', 'sandbox cursor'],
    zh: ['放置预览', '方块光标', '建造预览', '体素', '幽灵方块'],
  },
  events: ['objective'],
  timing: 'reactive',
  duration: PERIOD,
  release: 0.4,
  attack: 0.2,
  extent: 3.2,
  center: [0, 0.9],
  extentMax: 6.2,
  params: {
    ghostOpacity: { default: 0.45, min: 0.15, max: 0.75, about: 'How solid the ghost cube\'s faces are.' },
    snapSpeed: { default: 9, min: 3, max: 20, about: 'Hops a second: how fast the ghost snaps to the next cell.' },
    edgeGlow: { default: 1, min: 0.3, max: 2.5, about: 'Thickness and glow of the light along the cube\'s edges.' },
    cell: { default: 1.4, min: 0.8, max: 2, about: 'Width of one cell in units; the cube and the cell marker grow with it.' },
    hover: { default: 0.35, min: 0, max: 1, about: 'How high the cube floats above its cell, in cells; 0 sits it on the ground.' },
    hopHeight: { default: 0.6, min: 0, max: 1.5, about: 'How high the ghost arcs as it hops to the next cell, in cells; 0 slides it flat.' },
    tint: { default: 0.45, min: 0, max: 1, about: 'How strongly the cube is tinted green where it fits and red where it does not; 0 leaves it untinted.' },
    flash: { default: 1, min: 0.3, max: 2, about: 'Size of the ring and sparks as the ghost locks into a cell.' },
  },
  variants: {
    glass: {
      about: 'A pale glass block: nearly clear faces, a bright edge and a small, quick flash.',
      params: { ghostOpacity: 0.2, edgeGlow: 2, flash: 0.6, snapSpeed: 16, tint: 0.2 },
    },
    solid: {
      about: 'A heavy, solid-looking block that hovers low and lands with a big flash.',
      params: { ghostOpacity: 0.65, edgeGlow: 0.5, hover: 0.1, flash: 1.8, hopHeight: 1.2, snapSpeed: 6 },
    },
    chunk: {
      about: 'A big chunk: a wide cell and a slow, high hop, for placing large pieces.',
      params: { cell: 2, hopHeight: 1.1, snapSpeed: 5, edgeGlow: 1.4 },
    },
    neon: {
      about: 'A hot pink-and-cyan cursor with strong edges, for a night-time build mode.',
      colors: { primary: '#ff2d95', secondary: '#7a00ff', accent: '#3cf0ff', core: '#fff0fb' },
      params: { edgeGlow: 2.2, ghostOpacity: 0.4, flash: 1.4 },
    },
  },
  build(fx) {
    ghost(fx, false);
  },
  reduced(fx) {
    ghost(fx, true);
  },
});
