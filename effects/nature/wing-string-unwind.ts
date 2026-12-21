import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { stringWing } from '../../shapes/nature-wing-string-unwind.ts';

type Params = 'span' | 'turns' | 'length' | 'gauge' | 'whip' | 'fray' | 'unwind' | 'fluff' | 'flap';

const DURATION = 2.2;
const BEND = 1.3;

/** Shared builder for the full and the calm (reduced-motion) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, turns, length, gauge, whip, fray, unwind, fluff, flap } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const Lw = span * k;
  const goalDiameter = gauge * k;
  const reach = length * k;
  const whipAmp = whip * k * (calm ? 0.42 : 1);
  const fraySep = fray * k * (calm ? 0.55 : 1);
  const beatLift = flap * (calm ? 0.55 : 1);
  const tUnwind = Math.max(0.16, Math.min(0.94, unwind));
  // The wing shape spans local x -0.8..0.8, so this maps ±0.8 to ±half the wing length.
  const S = Lw * 0.625;
  const P0: Vec2 = [0.02, 0.09];
  const phase0 = fx.rand.range(0, TAU);
  const phaseW = fx.rand.range(0, TAU);
  const ply0 = fx.rand.range(0, TAU);

  // Wing lifts out of a low rest during the first half, then settles with one soft beat.
  const wingAngle = (u: number): number => {
    const lift = ease.outCubic(clamp01(u / 0.5));
    const settle = ease.smooth(clamp01((u - 0.7) / 0.3));
    const beat = Math.sin(TAU * u);
    return 0.04 + beatLift * (0.78 * lift - 0.26 * settle) + beatLift * 0.13 * beat * (1 - clamp01((u - 0.74) / 0.26));
  };
  const frameAt = (u: number) => {
    const phi = wingAngle(u);
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    return { dx: c, dy: s, nx: -s, ny: c };
  };
  // Fraction of the cord still wrapped around the wing: 1 at rest, 0 once the string is off.
  const bOf = (u: number): number => 1 - ease.smooth(clamp01((u - 0.06) / Math.max(0.08, tUnwind - 0.06)));
  // The string shrinks away by width (nothing left to ghost in flat themes).
  const cordOut = (u: number): number => 1 - ease.in(clamp01((u - 0.78) / 0.18));
  const wingOut = (u: number): number => 1 - ease.in(clamp01((u - 0.82) / 0.16));
  const reachNow = (u: number): number => reach * ease.outCubic(clamp01((u - 0.02) / Math.max(0.16, tUnwind - 0.02)));
  const thetaStart = (u: number): number => 0.62 - 0.16 * ease.smooth(clamp01(u / Math.max(0.2, tUnwind)));

  // A coil of the cord around the wing's leading-edge arm, projected from a helix in space:
  // it circles the arm (cosine across the arm, sine along depth z) and a small perspective
  // shift of z lays the loops out as 3D ellipses. Remaining turns stay put while the outer
  // ones peel away toward the shoulder.
  const wound = (s: number, u: number, fr: { dx: number; dy: number; nx: number; ny: number }): Vec2 => {
    const af = 0.08 + 0.72 * s;
    const b = bOf(u);
    const loosen = clamp01((s - (b - 0.2)) / 0.2) * clamp01(b / 0.04);
    // The loops circle the wing chord (leading edge to feather tips) at the arm station,
    // widening gently out toward the longer primaries at the tip.
    const r = Lw * (0.2 + 0.1 * af) * (1 + 0.12 * loosen);
    const alpha = TAU * turns * s + phase0;
    const ox = r * Math.cos(alpha);
    const oz = r * Math.sin(alpha);
    const cx = P0[0] + fr.dx * Lw * af - fr.nx * r * 0.3;
    const cy = P0[1] + fr.dy * Lw * af - fr.ny * r * 0.3;
    return [cx + fr.nx * ox + oz * 0.5, cy + fr.ny * ox + oz * 0.24];
  };

  // Centreline of the cord for cord coordinate s (0 tied near the shoulder .. 1 free tip).
  // While s <= b it lies on the wing coil; beyond b it peels off tangentially and streams
  // out along a drooping arc with waves travelling down its free length.
  const pAt = (s: number, u: number): Vec2 => {
    const fr = frameAt(u);
    const b = bOf(u);
    if (s <= b + 1e-6) return wound(s, u, fr);
    const q = clamp01((s - b) / Math.max(1e-4, 1 - b));
    const A = wound(b, u, fr);
    const A2 = wound(b + 0.006, u, fr);
    let ux = A2[0] - A[0];
    let uy = A2[1] - A[1];
    const ul = Math.hypot(ux, uy) || 1;
    ux /= ul;
    uy /= ul;
    const th0 = thetaStart(u);
    const th = th0 - BEND * q;
    const R = reachNow(u);
    const bx = (Math.sin(th0) - Math.sin(th)) / BEND;
    const by = (Math.cos(th) - Math.cos(th0)) / BEND;
    let x = A[0] + R * bx;
    let y = A[1] + R * by;
    // Peel off the coil tangentially before relaxing into the stream direction.
    const curl = goalDiameter * 1.5 * (1 - Math.exp(-q / 0.055)) * Math.exp(-q / 0.13);
    x += (ux - Math.cos(th0)) * curl;
    y += (uy - Math.sin(th0)) * curl;
    // Travelling waves along the free length; the tip flutters the most.
    const px = -Math.sin(th);
    const py = Math.cos(th);
    const env = Math.pow(q, 1.15) * (0.58 + 0.42 * Math.sin(q * 3.1 + phaseW + u * 2.0));
    const wv = whipAmp * env * Math.sin(q * TAU * 1.55 - u * 9.5 + phaseW * 1.7)
      + whipAmp * 0.34 * Math.pow(q, 1.45) * Math.sin(q * TAU * 3.1 - u * 14.0 + phaseW * 0.6);
    x += px * wv;
    y += py * wv;
    return [x, y];
  };

  // A ply of the twisted cord: wraps the centreline by a helical twist stripe, then splays
  // clear of its neighbours at the free end as the string unravels into three strands.
  const plyPoint = (s: number, u: number, kStr: number): Vec2 => {
    const h = 0.006;
    const a = pAt(Math.max(0, s - h), u);
    const c = pAt(Math.min(1, s + h), u);
    let tx = c[0] - a[0];
    let ty = c[1] - a[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const nx = -ty;
    const ny = tx;
    const p = pAt(s, u);
    const twist = TAU * (turns * 2.2) * s + ply0 + (kStr * TAU) / 3;
    const rp = goalDiameter * 0.29;
    const splay = Math.pow(clamp01((s - 0.52) / 0.48), 2.1);
    const side = kStr - 1;
    const wob = Math.sin(TAU * 2.3 * s - u * 10 + kStr * 2.2 + ply0);
    const offN = rp * Math.cos(twist) + side * fraySep * splay * (0.85 + 0.35 * wob);
    const offT = rp * 0.55 * Math.sin(twist) + side * fraySep * 0.42 * splay;
    return [p[0] + nx * offN + tx * offT, p[1] + ny * offN + ty * offT];
  };

  // 1. The bird wing (object part): a spread feathered wing, plus its shadow on the ground below.
  const midArm = (u: number): Vec2 => {
    const fr = frameAt(u);
    return [P0[0] + fr.dx * Lw * 0.5, P0[1] + fr.dy * Lw * 0.5];
  };
  fx.shape(stringWing, {
    name: 'wing',
    dur: DURATION,
    pos: midArm,
    rot: (u) => wingAngle(u),
    size: (u) => S * wingOut(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.18 : 0,
    alpha: keys([0, 1], [0.74, 1], [1, 0]),
    p: {
      open: (u) => 0.32 + 0.68 * ease.outCubic(clamp01(u / 0.46)),
      ruff: (u) => (calm ? 0.25 : 1) * Math.sin(TAU * u),
    },
  });
  fx.shape(disc, {
    name: 'wing',
    space: 'ground',
    dur: DURATION,
    pos: (u) => {
      const fr = frameAt(u);
      return [P0[0] + fr.dx * Lw * 0.56, -0.48 - Lw * 0.24];
    },
    size: [(u) => Lw * 0.6 * wingOut(u), (u) => Lw * 0.13 * wingOut(u)],
    color: 'ink',
    color2: 'dark',
    color3: 'dark',
    alpha: keys([0, 0.18], [0.08, 0.3], [0.72, 0.26], [0.92, 0]),
    glow: 0,
    p: { radius: 0.8, hole: -0.1, bloom: 0.25 },
  });

  // 2. Coils of the string still wound around the wing.
  fx.ribbon({
    name: 'coil',
    dur: DURATION,
    segments: 74,
    path: (s, u) => pAt(s, u),
    head: (u) => bOf(u),
    tail: 0,
    width: (u) => goalDiameter * 0.8 * cordOut(u),
    taper: () => 1,
    color: ['secondary', 'primary', 'accent'],
    alpha: (u) => cordOut(u),
    glow: soft ? 0.18 : 0,
  });

  // 3. The released length streaming off the wing, with a bright core sheen on top.
  fx.ribbon({
    name: 'string',
    dur: DURATION,
    segments: 92,
    path: (s, u) => pAt(s, u),
    tail: (u) => bOf(u),
    head: 1,
    width: (u) => goalDiameter * 0.8 * cordOut(u),
    taper: (q) => 0.82 + 0.18 * Math.sin(Math.PI * clamp01(q)),
    color: ['secondary', 'primary', 'accent'],
    alpha: (u) => cordOut(u),
    glow: soft ? 0.2 : 0,
  });
  fx.ribbon({
    name: 'string',
    dur: DURATION,
    segments: 92,
    path: (s, u) => pAt(s, u),
    tail: (u) => bOf(u),
    head: 1,
    width: (u) => goalDiameter * 0.26 * cordOut(u),
    taper: (q) => 0.7 + 0.3 * Math.sin(Math.PI * clamp01(q)),
    color: ['core', 'core', 'accent'],
    alpha: (u) => cordOut(u),
    glow: soft ? 0.55 : 0,
  });

  // 4. Three plies twisting around the cord, splaying apart at the free end.
  const plyCols: readonly (readonly Role[])[] = [
    ['core', 'accent'],
    ['accent', 'secondary'],
    ['primary', 'accent'],
  ];
  for (let i = 0; i < 3; i += 1) {
    fx.ribbon({
      name: 'plies',
      dur: DURATION,
      segments: 76,
      path: (s, u) => plyPoint(s, u, i),
      width: (u) => goalDiameter * (i === 1 ? 0.46 : 0.38) * cordOut(u),
      taper: (q) => 0.55 + 0.45 * Math.pow(Math.sin(Math.PI * clamp01(q * 0.9 + 0.05)), 0.6),
      color: plyCols[i]!,
      alpha: (u) => cordOut(u),
      glow: soft ? 0.3 : 0,
    });
  }

  // 5. The knot bead on the free tip, riding the end of the cord.
  fx.shape(disc, {
    name: 'tip',
    dur: DURATION,
    pos: (u) => pAt(1, u),
    size: (u) => goalDiameter * 0.9 * (0.72 + 0.28 * ease.outCubic(clamp01(u / 0.35))) * cordOut(u),
    color: 'accent',
    color2: 'core',
    color3: 'core',
    glow: soft ? 0.65 : 0,
    p: { radius: 0.8, hole: -0.1, bloom: 0.45 },
  });

  // 6. Down feathers and lint shaken loose from the wing as the string slips off, in 3D.
  const downAt = DURATION * 0.06;
  const downEmit = DURATION * 0.5;
  fx.field({
    name: 'down',
    at: downAt,
    emit: downEmit,
    count: Math.max(1, Math.round(fluff * 1.2 * fx.intensity * (calm ? 0.5 : 1))),
    sprite: 'mote',
    life: [0.55, 0.82],
    from3d: { shape: 'box', at: [Lw * 0.42, 0.34, 0], w: Lw * 0.72, h: 0.78, d: 0.62 },
    dir: 0.5,
    spread: 2,
    tilt: 0.2,
    speed: [0.25, 1 * k],
    gravity: 0.7,
    gravityZ: 0.1,
    drag: 0.9,
    dragZ: 1.2,
    flow: { strength: 0.28, scale: 0.45, scroll: 0.8, z: 0.16 },
    spin: [-1.2, 1.2],
    size: [0.08 * k, 0.16 * k],
    aspect: [1.3, 2.4],
    sizeOver: keys([0, 0.4], [0.1, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'accent', 'secondary'],
    alpha: 1,
    alphaOver: keys([0, 0.2], [0.1, 1], [0.58, 0.85], [1, 0]),
    glow: soft ? 0.35 : 0,
  });

  fx.sound('whoosh', { at: DURATION * 0.12, volume: 0.34, pitch: 1.1 });
  fx.sound('sweep', { at: DURATION * Math.min(0.9, tUnwind * 0.8), volume: 0.22, pitch: 1.32 });
}

export default defineEffect({
  id: 'nature.wing-string-unwind',
  title: 'String unwinding from a bird wing',
  category: 'nature',
  use: 'Place on a bird wing as it opens or beats: a coiled string slips off the wing, streams free and frays into plies.',
  find: {
    en: ['string unwinding from bird wing', 'wing wrapped in string uncoiling', 'cord unspooling off a wing',
      'twine coiled around a bird wing', 'string slips off feathers', 'wing string unwind'],
    zh: ['鸟翼上的绳子松开', '绳线从翅膀上解下', '翅膀缠绕的线松开', '鸟翼解绳', '羽毛上的绳子散开'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: DURATION,
  center: [1.3, 0.06],
  extent: 1.8,
  extentMax: 2.8,
  kind: 'cord',
  objects: ['wing'],
  params: {
    span: { default: 1.5, min: 1, max: 1.9, about: 'Length of the bird wing from shoulder to tip in units.' },
    turns: { default: 4, min: 2, max: 6.5, about: 'Turns of string wound around the wing.' },
    length: { default: 2.35, min: 1.4, max: 3.2, about: 'Length of the loose string streaming off the wing.' },
    gauge: { default: 0.16, min: 0.11, max: 0.24, about: 'Thickness of the twisted string.' },
    whip: { default: 0.19, min: 0.06, max: 0.34, about: 'Waviness of the free string as it flies.' },
    fray: { default: 0.12, min: 0.02, max: 0.24, about: 'How far the plies separate at the free end.' },
    unwind: { default: 0.68, min: 0.42, max: 0.86, about: 'Fraction of the play over which the string leaves the wing.' },
    fluff: { default: 20, min: 8, max: 36, about: 'Number of loose down motes shaken off.' },
    flap: { default: 0.42, min: 0.16, max: 0.8, about: 'How high the wing lifts as the string comes off.' },
  },
  variants: {
    frayed: {
      about: 'A long frayed cord peels off in wide untwisting plies on a slow wing beat.',
      colors: ['#f7e6b0', '#c9823a', '#6f4030', '#fffbe6'],
      speed: 0.85,
      params: { turns: 6.2, length: 3, whip: 0.32, fray: 0.2, gauge: 0.115, unwind: 0.8 },
    },
    flick: {
      about: 'A short taut string snaps free of the wing in one quick whip.',
      colors: ['#ffe07a', '#e0592a', '#27b7a8', '#fff8dc'],
      speed: 1.45,
      params: { span: 1.15, turns: 2.4, length: 1.55, gauge: 0.12, whip: 0.09, unwind: 0.42, fray: 0.05, flap: 0.6 },
    },
    plumed: {
      about: 'A broad wing lifts in a heavy beat, shaking loose a cloud of down as a thick string unwinds.',
      colors: ['#d9e9ff', '#4a6a9c', '#ffd27a', '#ffffff'],
      params: { span: 1.88, flap: 0.78, fluff: 32, gauge: 0.18, turns: 5.5, length: 2.7 },
    },
    loose: {
      about: 'The string unwinds and flies away on its own with the bird wing left out of frame.',
      colors: ['#ff3d7f', '#2ad5c0', '#fff0a8', '#ffffff'],
      parts: { wing: { off: true } },
      params: { turns: 3.2, length: 2.9, whip: 0.3, unwind: 0.55 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
