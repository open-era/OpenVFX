import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Params =
  | 'length' | 'width' | 'thickness' | 'pivot' | 'tilt'
  | 'snap' | 'snapTime' | 'rebound' | 'reach' | 'dust' | 'glints';

/** Play length in seconds: the board leans, snaps level, holds a beat, then sinks cleanly away. */
const DURATION = 1.8;
/** Share of the play where the whole rig starts to shrink away. */
const EXIT_START = 0.835;
const EXIT_SPAN = 0.15;
/** The most time the little rebound past level is allowed to take. */
const SETTLE_MAX = 0.34;

function smooth(x: number): number {
  const s = clamp01(x);
  return s * s * (3 - 2 * s);
}

/** Side profile of the plank in [right, up]: a deck with tapered ends. */
function deckOutline(halfLength: number, thickness: number): Vec2[] {
  const tip = Math.min(0.16, thickness * 1.5);
  return [
    [-halfLength, thickness * 0.5],
    [-halfLength + tip, 0],
    [halfLength - tip, 0],
    [halfLength, thickness * 0.5],
    [halfLength - tip, thickness],
    [-halfLength + tip, thickness],
  ];
}

/** A narrow rounded pivot revolved around the up axis, bottom to top in [radius, height]. */
function fulcrumProfile(height: number): Vec2[] {
  const r = height;
  return [
    [0, 0],
    [0.6 * r, 0],
    [0.74 * r, 0.06 * r],
    [0.78 * r, 0.32 * r],
    [0.68 * r, 0.66 * r],
    [0.46 * r, 0.9 * r],
    [0.2 * r, 0.985 * r],
    [0, r],
  ];
}

/** Shared builder for the full and the reduced-motion plays so parts, colours and sounds never drift apart. */
function assemble(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const length = p.length;
  const width = p.width;
  const thickness = p.thickness;
  const pivotH = p.pivot;
  const snapT = p.snap;
  const snapDur = p.snapTime * (calm ? 1.6 : 1);
  const snapEnd = snapT + snapDur;
  const settleDur = Math.max(0.12, Math.min(SETTLE_MAX, EXIT_START * D - snapEnd - 0.02));
  const settleEnd = snapEnd + settleDur;
  const side = fx.rand.next() < 0.5 ? -1 : 1;
  const lean = p.tilt * (calm ? 0.55 : 1) * fx.rand.range(0.94, 1);
  const rebound = calm ? 0 : p.rebound;

  // Lean further while waiting, snap quickly back to level, rebound a hair past it, then sit flat.
  const angleAt = (t: number): number => {
    if (t < snapT) return side * lean * (0.84 + 0.16 * smooth(t / snapT));
    if (t < snapEnd) return side * lean * (1 - ease.outQuint(clamp01((t - snapT) / snapDur)));
    if (t < settleEnd) {
      const y = (t - snapEnd) / settleDur;
      return -side * lean * rebound * Math.sin(Math.PI * y) * (1 - y) * (1 - y) * 2.2;
    }
    return 0;
  };
  const tiltCurve = (u: number): number => angleAt(u * D);
  // Grow in briefly at the start and shrink cleanly to nothing before the end.
  const unit = (u: number): number => smooth(u / 0.07) * smooth((0.985 - u) / EXIT_SPAN);
  const press = (u: number): number => {
    const t = (u * D - snapEnd + 0.03) / 0.055;
    return Math.exp(-t * t);
  };

  // ---- 1. The wooden plank (extruded solid: long along right, thick along up, deep along away).
  const bevel = Math.min(0.03, thickness * 0.36, width * 0.14);
  const boardGeo = { kind: 'extrude' as const, outline: deckOutline(length, thickness), depth: width, bevel };
  fx.mesh({
    name: 'board', geometry: boardGeo, size: unit, pos: [0, 0, pivotH], tilt: tiltCurve,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.18, fallback: 'none',
  });

  // ---- 2. The round fulcrum under the middle of the plank (lathed solid standing on the floor).
  const fulcrumGeo = { kind: 'lathe' as const, profile: fulcrumProfile(pivotH), segments: 24 };
  fx.mesh({
    name: 'fulcrum', geometry: fulcrumGeo, pos: [0, 0, 0],
    size: (u: number) => unit(u) * (1 - 0.045 * press(u)),
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.12, fallback: 'none',
  });

  // ---- 3. Ground contact rings on the floor, rolling out from under the board as it snaps flat.
  // Their ellipse follows the plank's footprint proportion (width over length).
  const reach = p.reach * k;
  const ringDepth = (width / length) * 1.05;
  const ringDur = Math.min(0.62, D - snapT - 0.06);
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: snapT, dur: ringDur, pos: [0, 0],
    size: [reach, reach * ringDepth], color: 'accent', color2: 'primary', color3: 'core', glow: 0.6,
    alpha: fade(0.06, 0.68),
    p: {
      radius: (u: number) => 0.24 + 0.66 * ease.outCubic(u),
      width: (u: number) => 0.2 * (1 - 0.74 * ease.out(u)),
      bloom: 0.85,
    },
  });
  const echoAt = snapEnd;
  const echoDur = Math.min(0.52, D - echoAt - 0.05);
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: echoAt, dur: echoDur, pos: [0, 0],
    size: [reach * 1.06, reach * ringDepth * 1.07], color: 'primary', color2: 'accent', color3: 'core', glow: 0.45,
    alpha: fade(0.1, 0.62),
    p: {
      radius: (u: number) => 0.16 + 0.8 * ease.outCubic(u),
      width: (u: number) => 0.13 * (1 - 0.72 * ease.out(u)),
      bloom: 0.7,
    },
  });

  // ---- 4. Dust puffs kicked up from under both ends when the plank slaps level. Planar box along the plank for
  // flat views, with a spatial flight cloud beneath it so the puffs also sit in 3D space.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: snapT, count: Math.max(1, Math.round(p.dust * fx.intensity)),
    life: [0.32, 0.6], from: { shape: 'box', w: length * 1.8, h: 0.04, at: [0, 0.06] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.3, 0], r: Math.min(length * 0.34, pivotH * 0.8) } },
    speed: [0.55, 1.6], gravity: -0.2, drag: 1.8, size: [0.06, 0.15], sizeOver: (u: number) => 1 + 0.6 * u,
    alphaOver: fade(0.1, 0.5), color: ['primary', 'secondary', 'accent'], glow: 0.2,
  });

  // ---- 5. Little glints popping off as the board comes down level (spatial sphere, tilted upward).
  const glintAt = snapT + snapDur * 0.35;
  fx.field({
    name: 'glints', sprite: 'spark', at: glintAt, count: Math.max(1, Math.round(p.glints * fx.intensity)),
    life: [0.24, 0.5], from3d: { shape: 'sphere', at: [0, pivotH + 0.02, 0], r: Math.min(length * 0.34, pivotH * 0.82) },
    tilt: 1.0, speed: [0.55, 1.65], gravity: 1.4, drag: 1.8, size: [0.045, 0.09], aspect: [1.6, 3.2],
    rot: 'velocity', sizeOver: (u: number) => 1 - u * u, alphaOver: fade(0.08, 0.5),
    color: ['core', 'accent', 'primary'], glow: 0.95,
  });

  // ---- 6. The level line: a bright horizontal bar that snaps out along the plank top once it sits flat.
  const levelAt = snapT + snapDur * 0.45;
  const levelDur = Math.min(0.62, D - levelAt - 0.05);
  const levelY = pivotH + thickness + 0.065;
  fx.ribbon({
    name: 'level', at: levelAt, dur: levelDur,
    path: (s: number) => [(2 * s - 1) * length * 1.04, levelY, 0],
    head: (u: number) => 0.5 + 0.5 * ease.outCubic(clamp01(u / 0.32)),
    tail: (u: number) => 0.5 - 0.5 * ease.outCubic(clamp01(u / 0.32)),
    width: (u: number) => 0.095 * (1 - ease.in(clamp01((u - 0.36) / 0.64))),
    taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.35),
    color: ['accent', 'core', 'accent'], glow: 0.8, segments: 24,
  });

  fx.feel({ at: snapEnd, shake: 0.12 });
  fx.signal('level', snapEnd);
  fx.sound('whoosh', { at: 0.02, pitch: 1.15, volume: 0.18 });
  fx.sound('click', { at: snapEnd, pitch: 0.9, volume: 0.5 });
  fx.sound('sparkle', { at: snapEnd + 0.04, pitch: 1.2, volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.balance-board-snaps-level',
  title: 'Balance board snaps level',
  category: 'ambient',
  use: 'Place under a foot or on a bench when a tilted balance board tips back and snaps to a level, flat resting position in one quick move.',
  find: {
    en: ['balance board snaps level', 'balance board tips level', 'wobble board settles flat', 'rocking plank snaps level', 'tilted board snaps flat', 'balance board rocks back level'],
    zh: ['平衡板瞬间回平', '平衡板摆正', '翘起的木板恢复水平', '晃板找平', '木板从倾斜到水平'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 1.9,
  kind: 'jolt',
  objects: ['board', 'fulcrum'],
  source: 'rola-bola-rocking-plank/rola-bola-corrective-tilt-nudge',
  params: {
    length: { default: 1, min: 0.78, max: 1.2, about: 'Half-length of the plank in world units.' },
    width: { default: 0.58, min: 0.42, max: 0.72, about: 'Width of the plank along the pivot axis.' },
    thickness: { default: 0.11, min: 0.075, max: 0.15, about: 'Thickness of the plank.' },
    pivot: { default: 0.38, min: 0.32, max: 0.52, about: 'Height of the round fulcrum under the plank.' },
    tilt: { default: 0.22, min: 0.09, max: 0.26, about: 'Starting lean of the plank in radians before it snaps level.' },
    snap: { default: 0.62, min: 0.42, max: 0.95, about: 'Seconds until the plank begins its snap back to level.' },
    snapTime: { default: 0.14, min: 0.08, max: 0.24, about: 'Seconds the plank takes to snap from its lean to level.' },
    rebound: { default: 0.14, min: 0, max: 0.26, about: 'How far past level the plank springs; 0 for a dead stop with no rebound.' },
    reach: { default: 1, min: 0.7, max: 1.35, about: 'Reach of the rings that spread across the floor at the snap.' },
    dust: { default: 14, min: 4, max: 30, about: 'Number of dust puffs kicked up when the plank snaps level.' },
    glints: { default: 10, min: 3, max: 22, about: 'Number of little glints that jump off as it snaps level.' },
  },
  variants: {
    snappy: {
      about: 'A small, light board that cracks back to level fast with a crisp rebound and a spray of glints.',
      colors: ['#ffb347', '#7a3b12', '#fff1c4', '#ffe066'],
      speed: 1.15,
      params: { length: 0.88, tilt: 0.23, snap: 0.46, snapTime: 0.09, rebound: 0.24, dust: 9, glints: 18 },
    },
    heavy: {
      about: 'A broad, thick plank on a low broad fulcrum that slams level slowly in a cloud of dust.',
      colors: ['#b07a45', '#5c3218', '#f0d9b5', '#ffcf7a'],
      speed: 0.9,
      params: { length: 1.16, width: 0.7, thickness: 0.145, pivot: 0.33, tilt: 0.15, snap: 0.78, snapTime: 0.21, rebound: 0.08, reach: 1.25, dust: 28, glints: 6 },
    },
    springy: {
      about: 'A slim bouncy board that tips back with a springy wobble past level and bright sparkles.',
      colors: ['#6ee7ff', '#1d4f7a', '#e8fbff', '#ffffff'],
      speed: 1.05,
      params: { length: 0.95, width: 0.5, thickness: 0.085, tilt: 0.24, snap: 0.52, snapTime: 0.11, rebound: 0.25, dust: 8, glints: 20 },
    },
  },
  build(fx) { assemble(fx, false); },
  reduced(fx) { assemble(fx, true); },
});
