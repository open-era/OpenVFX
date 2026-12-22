import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { slitGlow, slitSwirl } from '../../shapes/water-slit-pull.ts';

type Param = 'height' | 'slitWidth' | 'pool' | 'swirl' | 'streams' | 'gush' | 'droplets' | 'spray';

/** Flat hosts lift a ground mesh's height by cos 30° (0.866); spatial water projects it at full height. */
const RIDE = 0.933;
/** Gap and lip thickness of the slit in slit half-widths. */
const GAP = 0.055;
const LIP_HALF = 0.06;

function barOutline(xHalf: number, yHalf: number): Vec2[] {
  const r = yHalf;
  const cx = xHalf - r;
  const out: Vec2[] = [];
  const steps = 5;
  for (let i = 0; i <= steps; i += 1) {
    const a = -Math.PI / 2 + (Math.PI * i) / steps;
    out.push([cx + Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i <= steps; i += 1) {
    const a = Math.PI / 2 + (Math.PI * i) / steps;
    out.push([-cx + Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

// Solid parts of the floating slit: outline in right/up, thickness along depth (ground-space mesh).
const LIP = { kind: 'extrude' as const, outline: barOutline(1, LIP_HALF), depth: 0.24, bevel: 0.024 };
const THROAT = { kind: 'extrude' as const, outline: barOutline(0.95, 0.034), depth: 0.13, bevel: 0.015 };

function makeBuild(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { height, slitWidth, pool, swirl, streams, gush, droplets, spray } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const W = slitWidth * k;
    const H = height * k;
    const P = pool * k;
    const R0 = P * 0.86;
    const Yend = H;
    const Hmesh = H / RIDE;
    const lipOff = (GAP + LIP_HALF) * W;
    const gw = gush * k;
    const speedK = calm ? 0.55 : 1;
    const nStreams = Math.max(1, Math.round(streams * fx.intensity * (calm ? 0.6 : 1)));
    const seedA = fx.rand.next() * TAU;
    const poolPhase = fx.rand.next();
    const twist = swirl * TAU * (calm ? 0.35 : 1);

    // ---- Pool on the floor: the wet surface the strands lift off, and its inward spiral currents.
    const poolClose = { size: keys([0, 1], [0.55, 0], [1, 0]) };
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: [0, 0],
      size: (u: number) => P * 0.88 * (0.985 + 0.015 * Math.sin(TAU * (u + poolPhase))),
      color: 'secondary', color2: 'primary', alpha: 1, glow: 0.1,
      p: { radius: 0.78, hole: -0.1, bloom: 0.7 }, close: poolClose,
    });
    fx.shape(slitSwirl, {
      name: 'pool', space: 'ground', pos: [0, 0],
      size: (u: number) => P * 0.98 * (0.985 + 0.015 * Math.sin(TAU * (u + poolPhase + 0.35))),
      color: 'primary', color2: 'accent', color3: 'core', alpha: 1, glow: 0.35,
      p: { arms: 5, twist: 4.4 + swirl * 1.3, spin: calm ? 1 : 2, hole: 0.16 }, close: poolClose,
    });

    // ---- Water strands: helical ribbons leaving the pool rim and bending along the slit.
    const streamClose = {
      size: keys([0, 1], [0.55, 0.25], [1, 0]),
      alpha: keys([0, 1], [0.6, 0.5], [1, 0]),
    };
    for (let i = 0; i < nStreams; i += 1) {
      const a0 = seedA + (i / nStreams) * TAU + (fx.rand.next() - 0.5) * 0.4;
      const bias = fx.rand.next();
      const frac = nStreams > 1 ? (i / (nStreams - 1)) * 2 - 1 : 0;
      const xEnd = frac * 0.76 * W;
      fx.ribbon({
        name: 'streams', segments: 20,
        width: (u: number) => gw * (0.92 + (calm ? 0.04 : 0.1) * Math.sin(TAU * (u + bias))) * (calm ? 0.8 : 1),
        taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.5) * (1.08 - 0.32 * s),
        path: (s: number, u: number): [number, number, number] => {
          const t = s;
          const wob = calm ? 0.03 : 0.11;
          const ang = a0 + twist * Math.pow(t, 1.2) + wob * Math.sin(TAU * (1.5 * t - u + bias));
          const r = R0 * Math.pow(1 - t, 0.85) * (1 + (calm ? 0.015 : 0.06) * Math.sin(TAU * (t - u + bias * 1.7)));
          const top = ease.smooth(Math.min(1, Math.max(0, (t - 0.78) / 0.22)));
          return [r * Math.cos(ang) + xEnd * top, 0.03 + (Yend - 0.03) * Math.pow(t, 1.35), r * Math.sin(ang)];
        },
        color: ['secondary', 'primary', 'accent', 'core'], alpha: 1, glow: 0.32, close: streamClose,
      });
    }

    // ---- Droplets torn off the pool and drawn up into the slot.
    const pull = (u: number): number => {
      const t = Math.max(0, Math.min(1, (u - 0.3) / 0.7));
      return t * t * (3 - 2 * t);
    };
    const dropClose = { size: keys([0, 1], [0.35, 0], [1, 0]) };
    fx.sprites({
      name: 'droplets', sprite: 'mote', count: Math.max(1, Math.round(droplets * fx.intensity)), emit: fx.duration,
      life: [0.9, 1.7], from: { shape: 'box', w: R0 * 2.0, h: 0.04, at: [0, 0.04] },
      dir: Math.PI / 2, spread: 1.15, speed: [0.45 * k * speedK, 1.05 * k * speedK], gravity: -0.95 * speedK, drag: 2.0,
      pull: { to: [0, Yend], over: pull },
      depthOffset: (p) => (p.r[2] * 2 - 1) * R0 * 0.95 * Math.pow(1 - p.u, 1.0),
      size: [0.05 * k, 0.1 * k], sizeOver: keys([0, 0.7], [0.25, 1], [1, 0.8]), aspect: [1.0, 1.5], rot: 'velocity',
      velocityStretch: calm ? 0 : 0.4,
      alphaOver: keys([0, 0], [0.08, 1], [0.8, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.45, close: dropClose,
    });

    // ---- Spray droplets shed around the slot mouth and falling back beside the funnel.
    const sprayClose = { size: keys([0, 1], [0.35, 0], [1, 0]) };
    fx.sprites({
      name: 'spray', sprite: 'spark', count: Math.max(1, Math.round(spray * fx.intensity)), emit: fx.duration,
      life: [0.35, 0.68], from: { shape: 'ring', r: W * 0.32, at: [0, Yend] },
      flight: { from3d: { shape: 'sphere', at: [0, Yend, 0], r: 0.3 * k }, tilt: 0, dragZ: 1.4, flowZ: 0 },
      dir: -Math.PI / 2, spread: 2.5, speed: [0.45 * k * speedK, 1.15 * k * speedK], gravity: 2.2, drag: 0.9,
      size: [0.04 * k, 0.075 * k], aspect: [1.1, 2.0], sizeOver: keys([0, 0.9], [1, 0.6]),
      alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.95], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.5, close: sprayClose,
    });

    // ---- The floating slit: a soft halo behind it, then the solid lips and the glowing throat between them.
    const slitClose = { size: keys([0, 1], [0.55, 0.2], [1, 0]) };
    fx.shape(slitGlow, {
      name: 'slit', pos: [0, Yend, -0.03], facing: 'upright', size: [W * 1.2, 0.4],
      color: 'accent', color2: 'core', alpha: 1, glow: calm ? 0.5 : 0.8,
      p: { radius: 0.26, width: 0.11, bloom: calm ? 0.6 : 1 }, close: slitClose,
    });
    fx.mesh({
      name: 'slit', geometry: THROAT, size: W, pos: [0, 0, Hmesh], rot: 0, tilt: 0, spin: 0, variation: 0,
      color: 'core', color2: 'accent', color3: 'primary', rim: 0.8, emissive: calm ? 0.6 : 0.85, alpha: 1,
      close: slitClose, fallback: 'none',
    });
    for (const side of [1, -1] as const) {
      fx.mesh({
        name: 'slit', geometry: LIP, size: W, pos: [0, 0, Hmesh + side * lipOff], rot: 0, tilt: 0, spin: 0, variation: 0,
        color: side > 0 ? 'primary' : 'secondary', color2: side > 0 ? 'secondary' : 'primary', color3: 'accent',
        rim: 0.7, emissive: calm ? 0.18 : 0.28, alpha: 1, close: slitClose, fallback: 'none',
      });
    }
    fx.light({
      name: 'slit', color: 'accent', radius: 2.4 * k, pos: [0, Yend, 0.3],
      intensity: (u: number) => (calm ? 0.55 : 0.8) * (0.75 + 0.25 * Math.sin(TAU * (u + 0.25))),
      close: { alpha: keys([0, 1], [1, 0]) },
    });
    fx.sound('water', { loop: true, volume: calm ? 0.38 : 0.5, pitch: 0.92 });
  };
}

export default defineEffect({
  id: 'water.upward-slit-pull',
  title: 'Upward slit pull',
  category: 'water',
  use: 'Place on a wet floor under a floating slit when it draws a pool of water upward into its glowing mouth.',
  find: {
    en: ['upward water pull into slit', 'water sucked up into a slot', 'slit siphon', 'rising water drain into a crack', 'upward whirlpool into an opening'],
    zh: ['水流向上被吸入裂缝', '向上吸水的狭缝', '水被抽入裂隙', '上升水流汇入缝隙'],
  },
  events: ['portal.open', 'absorb'],
  timing: 'loop',
  duration: 2,
  attack: 0.25,
  release: 0.5,
  center: [0, 0.5],
  extent: 1.7,
  extentMax: 2.15,
  kind: 'vortex', objects: [], elemental: true,
  params: {
    height: { default: 1.75, min: 1.35, max: 2.15, about: 'Height of the floating slit above the floor in units.' },
    slitWidth: { default: 1.05, min: 0.7, max: 1.35, about: 'Half-width of the slit that swallows the water.' },
    pool: { default: 1.2, min: 0.85, max: 1.5, about: 'Radius of the wet pool on the floor.' },
    swirl: { default: 0.7, min: 0.2, max: 1.4, about: 'How many turns the strands twist around the axis while rising.' },
    streams: { default: 5, min: 3, max: 7, about: 'Number of water strands pulled up into the slit.' },
    gush: { default: 0.22, min: 0.12, max: 0.34, about: 'Width of each water strand in units.' },
    droplets: { default: 46, min: 16, max: 100, about: 'Droplets lifted off the pool during one cycle.' },
    spray: { default: 34, min: 10, max: 64, about: 'Spray droplets shed around the slit during one cycle.' },
  },
  variants: {
    gentle: {
      about: 'A slow, wide, low pull with few strands for a quiet drain in a shallow pool.',
      speed: 0.72,
      params: { streams: 3, swirl: 0.35, droplets: 30, spray: 14, pool: 1.4, height: 1.55 },
    },
    torrent: {
      about: 'A fast, broad surge with many thick strands and heavy droplets for a huge slot.',
      speed: 1.25,
      params: { streams: 7, swirl: 1.25, gush: 0.3, droplets: 96, spray: 58, height: 2.05, slitWidth: 1.25 },
    },
    rift: {
      about: 'A tall, narrow violet slit with a tight swirl and sparse wide droplets for a dark magic gate.',
      colors: ['#b867ff', '#35206e', '#f3dcff', '#ffffff'],
      params: { slitWidth: 0.74, height: 2.1, swirl: 1.35, droplets: 36, spray: 24, gush: 0.28, pool: 1.05 },
    },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
