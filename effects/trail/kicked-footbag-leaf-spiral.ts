import { clamp01, defineEffect, ease, fade, hash01, keys, lerp, TAU } from '../../core/index.ts';
import type { Curve, Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';
import { footbag } from '../../shapes/trail-kicked-footbag-leaf-spiral.ts';

type Params =
  | 'reach'
  | 'arcHeight'
  | 'bagSize'
  | 'spin'
  | 'coils'
  | 'tighten'
  | 'trailWidth'
  | 'leafCount'
  | 'leafSize'
  | 'kickLeaves';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps, 24 at 12 fps).
const DURATION = 2;
// Everything is gone before this, leaving the last stepped frames empty.
const END_T = 1.84;
// Seconds the kicked footbag spends in the air.
const FLIGHT = 1.24;
// Ground line in effect units.
const GROUND = 0.16;
// Vertical foreshortening of the leaf spiral so it reads as laid in perspective behind the kick.
const TILT = 0.68;
// The footbag shape's ball radius inside its quad.
const BAG_FILL = 0.84;
// Default half-size of the footbag in units.
const BAG_R = 0.4;

interface RidingLeaf {
  /** Place along the full spiral, 0 at its centre and 1 at the footbag. */
  s: number;
  /** Side of the ribbon and how far off it the leaf sits, in leaf sizes. */
  offset: number;
  along: number;
  size: number;
  aspect: number;
  spin: number;
  phase: number;
  freq: number;
  color: Role;
}

/** Shared builder for play and reduced motion; `calm` slows the spin and leaf flutter. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, arcHeight, bagSize, spin, coils, trailWidth, leafCount, leafSize, kickLeaves, tighten } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  // Pointed leaves: a soft theme blurs a stretched diamond into a bright pointed leaf; flat themes draw petal crisp.
  const leafSprite = soft ? 'diamond' : 'petal';
  const leafAspect: readonly [number, number] = soft ? [1.6, 2.15] : [1.08, 1.42];
  const leafAspectRide: readonly [number, number] = soft ? [1.45, 1.95] : [1.0, 1.35];
  // Flat themes enlarge marks smaller than 0.8 units by their chunk factor, so they start a little smaller;
  // art-pixel themes need the smallest start so the leaves stay leaf-shaped rather than square blocks.
  const leafUnit = leafSize * k * (soft ? 0.95 : (fx.look.theme.pixel > 0 ? 0.68 : 0.78));

  const bagR = BAG_R * bagSize * k;
  const bagQuad = bagR / BAG_FILL;
  const kickX = -(reach * k) / 2;
  const landX = (reach * k) / 2;
  const baseY = GROUND + bagR;
  const arc = arcHeight * k;
  const centre: Vec2 = [0, baseY + arc * 0.42];
  const tightPow = 1 + tighten;
  const coilTurns = coils;

  // Seeded choices, so no two plays draw the same kick.
  const baseRot = fx.rand.angle();
  const spinDir = fx.rand.sign();
  const popRot = fx.rand.angle();
  const seed = fx.rand.int(0x7fffffff);
  const spinTurns = spin * (calm ? 0.4 : 1);

  const bagPos = (f: number): Vec2 => [lerp(kickX, landX, f), baseY + 4 * arc * f * (1 - f)];

  // The spiral contracts toward its centre once the bag has landed.
  const contractAt = (t: number): number =>
    t <= FLIGHT ? 1 : 1 - ease.smooth(clamp01((t - FLIGHT) / (END_T - FLIGHT)));

  // The spiral unspools from a short arc near the bag back into its tight centre as the kick flies.
  const innerAt = (t: number): number => lerp(0.9, 0, ease.outCubic(clamp01(t / (FLIGHT * 0.82))));

  // Point s along the spiral at effect time t: 0 at the tightening centre, 1 at the footbag.
  const spiralAt = (s: number, t: number): Vec2 => {
    const f = clamp01(t / FLIGHT);
    const B = bagPos(f);
    const dx = B[0] - centre[0];
    const dy = (B[1] - centre[1]) / TILT;
    const R0 = Math.hypot(dx, dy);
    const c = contractAt(t);
    const thHead = Math.atan2(dy, dx) + (1 - c) * TAU * 0.5;
    const r = R0 * c * Math.pow(Math.max(0, s), tightPow);
    const th = thHead + TAU * coilTurns * (1 - s);
    return [centre[0] + r * Math.cos(th), centre[1] + TILT * r * Math.sin(th)];
  };

  const ribbonPath = (s: number, u: number): Vec2 => {
    const t = u * DURATION;
    return spiralAt(lerp(innerAt(t), 1, s), t);
  };

  const ribbonWidth = (u: number): number => {
    const t = u * DURATION;
    const open = ease.outCubic(clamp01(t / 0.06));
    const close = 1 - ease.inCubic(clamp01((t - (FLIGHT + 0.02)) / (END_T - FLIGHT - 0.02)));
    return trailWidth * k * open * close;
  };
  // Alpha stays at 1 while the band draws, and only drops once the width has already shut, so flat themes never
  // show a see-through ghost and the ribbons are fully gone before the last frame.
  const ribbonAlpha = keys([0, 1], [END_T / DURATION, 1], [0.96, 0], [1, 0]);

  // ---- 1. The tightening leaf ribbon trailing behind the kicked footbag: bright tight centre out to the bag.
  fx.ribbon({
    name: 'leafTrail', dur: DURATION, segments: 104,
    path: ribbonPath,
    width: ribbonWidth,
    // Pinched at the tight centre and tucked in again where the band meets the bag.
    taper: (s) => Math.pow(s, 0.5) * (1 - 0.55 * s ** 4),
    color: ['core', 'accent', 'primary', 'secondary'],
    alpha: ribbonAlpha,
    glow: soft ? 0.82 : 0.12,
  });
  // A slender bright filament along the middle of the ribbon keeps the spiral line crisp over light backdrops.
  fx.ribbon({
    name: 'leafTrail', dur: DURATION, segments: 96,
    path: ribbonPath,
    width: (u) => ribbonWidth(u) * 0.42,
    taper: (s) => Math.pow(s, 0.62) * (1 - 0.4 * s ** 4),
    color: ['accent', 'core', 'core'],
    alpha: ribbonAlpha,
    glow: soft ? 0.96 : 0.2,
  });

  // ---- 2. Leaves riding the tightening spiral, hidden behind the unspooling tip until their turn comes.
  const palette: readonly Role[] = ['primary', 'accent', 'secondary', 'core'];
  const leafClose = (t: number): number =>
    1 - ease.inCubic(clamp01((t - (FLIGHT + 0.04)) / (END_T - FLIGHT - 0.04)));
  const flutterScale = calm ? 0.25 : 1;
  fx.sim<{ leaves?: RidingLeaf[] }>({
    name: 'leaves',
    init: () => ({}),
    step(state, _dt, _t, _rng, io) {
      if (state.leaves) return;
      const n = io.density > 0 ? Math.max(0, Math.round(leafCount * fx.intensity * io.density)) : 0;
      state.leaves = Array.from({ length: n }, (_, i) => {
        const h = (j: number): number => hash01(seed, i, j);
        return {
          s: Math.pow(h(1), 1 / (tightPow + 1)),
          offset: (h(2) < 0.5 ? -1 : 1) * (0.22 + 0.7 * h(3)),
          along: (h(4) - 0.5) * 0.8,
          size: 0.55 + 0.45 * h(5),
          aspect: lerp(leafAspectRide[0], leafAspectRide[1], h(6)),
          spin: (h(7) < 0.5 ? -1 : 1) * (0.5 + 0.8 * h(7)),
          phase: h(8) * TAU,
          freq: 0.55 + 0.7 * h(9),
          color: palette[i % palette.length] ?? 'primary',
        };
      });
    },
    draw(state, pen, t) {
      if (!state.leaves) return;
      const u = clamp01(t / DURATION);
      const inner = innerAt(t);
      const closing = leafClose(t);
      for (const l of state.leaves) {
        const reveal = clamp01((l.s - inner) / 0.09);
        if (reveal > 0 && closing > 0) {
          const env = ease.smooth(reveal) * closing;
          const sz = leafUnit * l.size * env;
          if (sz >= 0.003) {
            const p0 = spiralAt(l.s, t);
            const pA = spiralAt(Math.min(1, l.s + 0.012), t);
            const pB = spiralAt(Math.max(0, l.s - 0.012), t);
            let tx = pA[0] - pB[0];
            let ty = pA[1] - pB[1];
            const tl = Math.hypot(tx, ty) || 1;
            tx /= tl;
            ty /= tl;
            const nx = -ty;
            const ny = tx;
            const wob = Math.sin(t * l.freq * TAU + l.phase) * flutterScale;
            const off = (l.offset + 0.2 * wob) * sz;
            const x = p0[0] + nx * off + tx * l.along * sz;
            const y = p0[1] + ny * off + ty * l.along * sz;
            const rot = l.phase + l.spin * t * (calm ? 0.3 : 1) + wob * 0.4;
            pen.mark({
              x, y, size: sz, sprite: leafSprite, color: l.color, aspect: l.aspect, rot,
              alpha: 0.95, glow: soft ? 0.85 : 0.12, rand: l.phase / TAU,
            });
          }
        }
      }
    },
  });

  // ---- 3. The kicked footbag itself: a stitched ball riding the arc, spinning, with a little landing bounce.
  const bagOpen = (t: number): number => ease.outCubic(clamp01(t / 0.06));
  const bagClose = (t: number): number => 1 - ease.inCubic(clamp01((t - (FLIGHT + 0.16)) / (END_T - FLIGHT - 0.16)));
  const bagHop = (t: number): number => {
    const tb = t - FLIGHT;
    return tb > 0 ? Math.sin(Math.PI * clamp01(tb / 0.16)) : 0;
  };
  const bagAt = (u: number): Vec2 => {
    const t = u * DURATION;
    const pos = bagPos(clamp01(t / FLIGHT));
    return [pos[0], pos[1] + bagHop(t) * 0.09 * k];
  };
  // Its ground shadow narrows and shrinks as the bag climbs away from the floor.
  const shadowW = (u: number): number => {
    const t = u * DURATION;
    const f = clamp01(t / FLIGHT);
    const h = 4 * f * (1 - f);
    return bagR * (1.18 - 0.46 * h) * bagOpen(t) * bagClose(t) * Math.max(0.05, 1 - bagHop(t) * 0.35);
  };
  const shadowSize: readonly [Curve, Curve] = [shadowW, (u: number) => shadowW(u) * 0.34];
  fx.shape(disc, {
    name: 'footbag', dur: DURATION,
    pos: (u) => {
      const t = u * DURATION;
      const pos = bagPos(clamp01(t / FLIGHT));
      return [pos[0], GROUND + 0.03];
    },
    size: shadowSize,
    color: 'secondary', color2: 'secondary', alpha: 0.45,
    p: { radius: 0.8, hole: -1, bloom: 0 },
  });
  fx.shape(footbag, {
    name: 'footbag', dur: DURATION,
    pos: bagAt,
    rot: (u) => baseRot + spinDir * TAU * spinTurns * clamp01((u * DURATION) / FLIGHT),
    size: (u) => {
      const t = u * DURATION;
      const squash = 1 - 0.1 * bagHop(t);
      return bagQuad * bagOpen(t) * bagClose(t) * squash;
    },
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.12 : 0,
  });

  // ---- 4. The kick pop at the launch point: a small burst and its soft light.
  const popSize = (0.45 + 0.28 * bagSize) * k;
  fx.shape(burst, {
    name: 'kickPop', dur: 0.24, pos: [kickX, baseY], rot: popRot,
    size: (u) => popSize * (0.55 + 0.75 * ease.outCubic(u)),
    color: 'accent', color2: 'core', glow: soft ? 0.88 : 0.14,
    alpha: keys([0, 0.72], [0.12, 1], [0.55, 0.85], [1, 0]),
    p: { spikes: 7, sharp: 1.5, inner: 0.2, jitter: 0.6 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'kickPop', dur: 0.22, pos: [kickX, baseY],
      size: (u) => popSize * 1.1 * (0.5 + 0.5 * ease.outCubic(u)),
      color: 'accent', color2: 'core', glow: 1,
      alpha: keys([0, 0.5], [0.15, 0.85], [1, 0]),
      p: { power: 2.2 },
    });
  }

  // ---- 5. Loose leaves flung off by the kick, and a smaller scatter where the bag lands; they fall with real gravity.
  const kickCount = Math.max(0, Math.round(kickLeaves * fx.intensity));
  if (kickCount > 0) {
    fx.sprites({
      name: 'kickLeaves', count: kickCount, emit: 0.08, life: [0.5, 0.85],
      sprite: leafSprite, from: { shape: 'disc', r: bagR * 0.5, at: [kickX, baseY] },
      dir: Math.PI / 2, spread: 1.6, speed: [0.7 * k, 2.0 * k], gravity: 4.8 * k, drag: 1.7,
      size: [leafUnit * 0.55, leafUnit * 1.0], aspect: leafAspect,
      rot: [-Math.PI, Math.PI], spin: [-9, 9],
      sizeOver: keys([0, 0], [0.14, 1], [0.72, 0.86], [1, 0]),
      alphaOver: fade(0.08, 0.32),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.8 : 0.14,
    });
    const landCount = Math.max(0, Math.round(kickLeaves * 0.55 * fx.intensity));
    if (landCount > 0) {
      fx.sprites({
        name: 'kickLeaves', at: FLIGHT, count: landCount, emit: 0.06, life: [0.3, 0.55],
        sprite: leafSprite, from: { shape: 'disc', r: bagR * 0.7, at: [landX, GROUND + 0.06] },
        dir: Math.PI / 2, spread: 1.9, speed: [0.5 * k, 1.5 * k], gravity: 4.2 * k, drag: 1.7,
        size: [leafUnit * 0.5, leafUnit * 0.9], aspect: leafAspect,
        rot: [-Math.PI, Math.PI], spin: [-7, 7],
        sizeOver: keys([0, 0], [0.16, 1], [0.68, 0.82], [1, 0]),
        alphaOver: fade(0.08, 0.34),
        color: ['secondary', 'primary', 'accent', 'core'],
        glow: soft ? 0.75 : 0.12,
      });
    }
  }

  fx.sound('whoosh', { at: 0.01, pitch: 1.12, volume: 0.32 });
  fx.sound('step', { at: 0.0, pitch: 0.92, volume: 0.28 });
  fx.sound('pop', { at: FLIGHT, pitch: 1.05, volume: 0.22 });
}

export default defineEffect({
  id: 'trail.kicked-footbag-leaf-spiral',
  title: 'Kicked footbag leaf spiral',
  category: 'trail',
  use: 'Play on the ground where a footbag is kicked: the bag arcs away and a tightening spiral of leaves trails behind it.',
  find: {
    en: [
      'kicked footbag leaves tightening spiral', 'kicked footbag', 'footbag kick arc', 'hacky sack kick',
      'leaves tightening spiral', 'leaf spiral trail', 'kicked beanbag leaves', 'footbag spiral',
    ],
    zh: ['踢起的沙包与落叶收紧螺旋', '沙包踢飞', '落叶螺旋收紧', '叶子螺旋拖尾', '踢沙包带起树叶'],
  },
  events: ['attack.melee', 'footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 1.45],
  extentMax: 3.5,
  kind: 'trail',
  objects: ['footbag'],
  elemental: true,
  params: {
    reach: { default: 2.5, min: 1.4, max: 3.8, about: 'How far the kick carries the footbag across the ground, in units.' },
    arcHeight: { default: 2.0, min: 1.0, max: 2.9, about: 'How high the kicked footbag rises above its launch point, in units.' },
    bagSize: { default: 1, min: 0.65, max: 1.5, about: 'Size of the stitched footbag.' },
    spin: { default: 2.4, min: 0.5, max: 4.5, about: 'How many full turns the footbag spins during its flight.' },
    coils: { default: 2.4, min: 1.0, max: 3.6, about: 'How many turns the leaf spiral winds behind the footbag.' },
    tighten: { default: 0.55, min: 0.2, max: 1.4, about: 'How tightly the spiral narrows toward its centre: 0.2 winds evenly, 1.4 bunches the inner turns tight.' },
    trailWidth: { default: 0.2, min: 0.09, max: 0.4, about: 'Width of the leaf ribbon near the footbag, in units.' },
    leafCount: { default: 26, min: 8, max: 56, about: 'How many leaves ride the tightening spiral.' },
    leafSize: { default: 0.22, min: 0.12, max: 0.34, about: 'Size of each leaf riding the spiral and in the kick burst.' },
    kickLeaves: { default: 14, min: 0, max: 34, about: 'Loose leaves kicked up at launch and landing; 0 for none.' },
  },
  variants: {
    autumn: {
      about: 'Warm amber and crimson leaves coil in a slower, tighter spiral after a gentle kick.',
      colors: ['#e8601c', '#7a2418', '#ffb02e', '#ffe9a8'],
      speed: 0.86,
      params: { coils: 2.9, tighten: 0.85, leafSize: 0.25, trailWidth: 0.22, kickLeaves: 20 },
    },
    spring: {
      about: 'Fresh green leaves burst loose in a looser, quicker spiral with more flying foliage.',
      colors: ['#6fdd4f', '#1e8a4c', '#ffe45c', '#f4ffe0'],
      speed: 1.08,
      params: { coils: 1.7, tighten: 0.3, leafCount: 31, kickLeaves: 22, spin: 1.8 },
    },
    cannon: {
      about: 'A huge wind-up kick sends a bigger footbag high across the field with a broad leaf ribbon.',
      colors: ['#5f8dff', '#23356e', '#9be7ff', '#ffffff'],
      scale: 1.1, speed: 1.12,
      params: {
        reach: 3.5, arcHeight: 2.75, bagSize: 1.35, spin: 3.8, coils: 3.0, trailWidth: 0.28,
        leafCount: 33, leafSize: 0.26, kickLeaves: 26,
      },
    },
    mini: {
      about: 'A compact light tap for small pickups: a tiny bag with a short, tight leaf curl.',
      colors: ['#ff8ac2', '#84205c', '#ffd1e8', '#fff5fb'],
      scale: 0.72, speed: 1.3,
      params: {
        reach: 1.7, arcHeight: 1.35, bagSize: 0.72, coils: 1.9, trailWidth: 0.16,
        leafSize: 0.175, leafCount: 16, kickLeaves: 8,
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
