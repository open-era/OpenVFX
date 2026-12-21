import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glassTile, tileCaustic, tileShadow, windowBeam } from '../../shapes/wobbling-glass-tile.ts';

type Params =
  | 'tileSize'
  | 'corner'
  | 'thickness'
  | 'stack'
  | 'wobble'
  | 'rockRate'
  | 'settle'
  | 'beam'
  | 'slant'
  | 'motes'
  | 'moteSize'
  | 'reach';

const DURATION = 3;
const ROCK_START = 0.12;

const sstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Builds the full play and the calm reduced-motion one from the same layers. */
function buildTile(fx: Fx<Params>, calm: boolean): void {
  const { tileSize, corner, thickness, stack, wobble, rockRate, settle, beam, slant, motes, moteSize, reach } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = reach * k;
  const B = beam * k;
  const T = tileSize * k * 0.62;
  const tiles = Math.max(1, Math.round(stack));
  const rockSpan = Math.max(0.05, settle * 0.8);

  // The light patch of the size the shader draws must stay inside the floor quad: its centre travels this far along
  // the band axis. The patch opens from nothing at the start of the cycle and closes at the end, so the loop is seamless.
  const ca = Math.cos(slant), sa = Math.sin(slant);
  const halfY = 0.40 * R;
  const bx = B * Math.abs(ca) + halfY * Math.abs(sa);
  const by = B * Math.abs(sa) + halfY * Math.abs(ca);
  const lim = 0.84 * R;
  const sxBound = (lim - bx) / Math.max(Math.abs(ca), 0.05);
  const syBound = Math.abs(sa) > 0.02 ? (lim - by) / Math.abs(sa) : 1e6;
  const travel = Math.max(0.05, Math.min(sxBound, syBound));

  const sweep = (u: number): number => (calm ? 0 : -travel + 2 * travel * u);
  const open = (u: number): number => (calm ? 1 : sstep(0, 0.1, u) * sstep(0, 0.1, 1 - u));

  // Rocking angles in radians: a damped rocking that rises when the light reaches the tile and settles to rest.
  const env = (u: number): number => {
    const t = clamp01((u - ROCK_START) / rockSpan);
    return Math.pow(Math.max(0, Math.sin(Math.PI * t)), 1.25) * (1 - 0.45 * t);
  };
  const rock = (u: number): number => (calm ? 0 : wobble * env(u) * Math.sin(TAU * rockRate * clamp01((u - ROCK_START) / rockSpan)));
  const roll = (u: number): number => {
    if (calm) return 0;
    const t = clamp01((u - ROCK_START) / rockSpan);
    return wobble * 0.6 * env(u) * Math.sin(TAU * rockRate * t + 1.1);
  };

  // How strongly the window light lies on the tile at time u (0 when the band has not reached it or has gone).
  const lit = (u: number): number => {
    if (calm) return 1;
    const p = Math.abs(sweep(u));
    const full = B + T;
    return clamp01((full - p) / Math.max(0.55 * B + T, 0.05)) * open(u);
  };

  // 1. The tile's shade on the floor, sliding as the tile rocks.
  fx.shape(tileShadow, {
    name: 'shadow',
    space: 'ground',
    dur: DURATION,
    size: tileSize * k * 1.15,
    color: 'secondary',
    color2: 'primary',
    glow: 0,
    p: {
      halfX: 0.68 * tileSize * k,
      halfY: 0.47 * tileSize * k,
      corner,
      dx: (u) => roll(u) * 0.75 + rock(u) * 0.2,
      dy: (u) => rock(u) * 0.45 - roll(u) * 0.25,
      soft: 0.26 * tileSize * k,
    },
  });

  // 2. The sliding window light on the floor, split into panes by a mullion cross.
  fx.shape(windowBeam, {
    name: 'lightBand',
    space: 'ground',
    dur: DURATION,
    size: R,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.24 : 0,
    p: { slant, sweep, open, beam: B, reach: R },
  });

  // 3. The caustic the glass throws on the floor: it swells and shifts as the tile tilts and the light arrives.
  fx.shape(tileCaustic, {
    name: 'caustic',
    space: 'ground',
    dur: DURATION,
    size: tileSize * k * 1.15,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.26 : 0,
    p: {
      half: 0.7 * tileSize * k,
      corner,
      lit,
      dx: (u) => -roll(u) * 0.8 + rock(u) * 0.25,
      dy: (u) => -rock(u) * 0.45 - roll(u) * 0.25,
      stretch: (u) => 1 + rock(u) * 0.45,
    },
  });

  // 4. The translucent tile slab in space (one tile, or a settling stack), rocking and catching the light.
  fx.shape(glassTile, {
    name: 'tile',
    dur: DURATION,
    size: tileSize * k * 1.2,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.18 : 0,
    p: {
      corner,
      thick: thickness,
      tiles,
      tiltX: rock,
      tiltY: roll,
      gloss: 0.34,
      sweep,
      open,
      beam: B,
      slant,
      reach: R,
    },
  });
  fx.light({
    name: 'tile',
    color: 'primary',
    intensity: (u) => (calm ? 1.2 : 0.3 + 1.6 * lit(u)),
    radius: 2.2 * k,
    pos: [0, 0.45],
  });

  // 5. Dust glints drifting in the beam in 3D space around the tile, in front of and behind it.
  fx.sprites({
    name: 'motes',
    sprite: 'flare',
    rate: (motes * fx.intensity) / 1.125,
    life: [0.75, 1.5],
    from: { shape: 'box', w: 2.0 * k, h: 1.0 * k, at: [0, 0.55 * k] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.55 * k, 0], r: 0.95 * k }, tilt: 0.4, dragZ: 0.7, flowZ: 0.08 },
    dir: 0.12,
    spread: 1.3,
    speed: [0.03, 0.18],
    gravity: -0.05,
    drag: 0.8,
    wobble: { amp: 0.04, freq: 2 },
    size: [moteSize * k * 0.55, moteSize * k],
    rot: [0, TAU],
    spin: [-0.5, 0.5],
    sizeOver: keys([0, 0], [0.2, 1], [0.65, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.18, 1], [0.7, 0.8], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.8 : 0.25,
  });
  fx.sound('shimmer', { loop: true, volume: 0.4 });
}

export default defineEffect({
  id: 'light.wobbling-glass-tile',
  title: 'Wobbling translucent tile',
  category: 'light',
  use: 'Place on a loose floor or table tile as window light slides across it, rocking the glass and catching its panes.',
  find: {
    en: ['translucent tile wobbling with light', 'wobbling glass tile', 'window light on glass tile', 'loose tile rocking in sunlight', 'shimmering translucent slab'],
    zh: ['半透明瓷砖晃动', '玻璃砖摇晃反光', '窗光扫过透明砖', '晃动的地砖'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  extent: 2.2,
  extentMax: 2.95,
  kind: 'sweep',
  objects: ['tile'],
  params: {
    tileSize: { default: 1.15, min: 0.8, max: 1.6, about: 'Half the width of the tile.' },
    corner: { default: 0.16, min: 0.05, max: 0.4, about: 'Rounding of the tile corners as a share of its half width.' },
    thickness: { default: 0.1, min: 0.04, max: 0.2, about: 'Thickness of the glass slab as a share of its half width.' },
    stack: { default: 1, min: 1, max: 4, about: 'Number of tiles in the stack; rounded to a whole number, 1 for a single tile.' },
    wobble: { default: 0.3, min: 0.12, max: 0.58, about: 'Rocking angle of the tile in radians.' },
    rockRate: { default: 2.4, min: 1.3, max: 4, about: 'Number of rocks the tile makes before it settles.' },
    settle: { default: 0.86, min: 0.25, max: 0.95, about: 'Share of the cycle over which the tile rocks and settles.' },
    beam: { default: 0.55, min: 0.32, max: 0.95, about: 'Half breadth of the window light band.' },
    slant: { default: 0.3, min: -0.75, max: 0.75, about: 'Angle of the window band across the floor in radians.' },
    motes: { default: 32, min: 8, max: 64, about: 'Number of dust glints drifting in the beam.' },
    moteSize: { default: 0.075, min: 0.035, max: 0.11, about: 'Half width of the largest dust glint.' },
    reach: { default: 2.2, min: 1.8, max: 2.9, about: 'Half width of the floor area the window light sweeps across.' },
  },
  variants: {
    stack: {
      about: 'A stack of four glass tiles rocks and settles as the window light passes over it.',
      params: { stack: 4, wobble: 0.34, rockRate: 1.6, settle: 0.95, tileSize: 1.2, thickness: 0.11, corner: 0.14 },
    },
    moonlight: {
      about: 'One cold blue-white tile catches a narrow beam on a slow, quiet pass.',
      colors: ['#bfe4ff', '#2b4a78', '#f2ffff'],
      params: { beam: 0.4, slant: -0.55, corner: 0.32, motes: 14, tileSize: 1.05, rockRate: 1.5, wobble: 0.2 },
      speed: 0.75,
    },
    amberDusk: {
      about: 'Wide low amber light warms a thick tile with tight corners and a strong wobble.',
      colors: ['#ffb05c', '#8f4518', '#fff0c8'],
      params: { beam: 0.92, slant: 0.62, thickness: 0.16, corner: 0.08, wobble: 0.4, settle: 0.85, motes: 40, moteSize: 0.075 },
      speed: 1.2,
    },
    cozyMini: {
      about: 'A small quick tile rocks twice under a tight beam with only a few dust glints.',
      params: { tileSize: 0.85, beam: 0.4, motes: 10, moteSize: 0.045, rockRate: 3.2, settle: 0.42, wobble: 0.32, reach: 1.85 },
      scale: 0.72,
    },
  },
  build(fx) {
    buildTile(fx, false);
  },
  reduced(fx) {
    buildTile(fx, true);
  },
});
