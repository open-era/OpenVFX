import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { PEGS, templatePegs } from '../../shapes/vehicle-caribbean-carnival.ts';

type Param = 'span' | 'height' | 'wireWidth' | 'bend' | 'ribs' | 'pegSize' | 'sparks' | 'sequins';

const DURATION = 2.1;

/**
 * Closed wing path in normalised wing coordinates (x in 0..1, y in 0..1): starts at the midpoint of the spine,
 * runs round all eight template pegs in order, and closes back on the spine midpoint.
 */
const LOOP_PTS: readonly Vec2[] = [[0, 0.41], ...PEGS];
const N_PTS = LOOP_PTS.length;

/** Cumulative normalised arc lengths along LOOP_PTS so the bending head travels at an even pace. */
const ARC: readonly number[] = (() => {
  const lens: number[] = [0];
  let total = 0;
  for (let i = 0; i < N_PTS; i++) {
    const a = LOOP_PTS[i]!;
    const b = LOOP_PTS[(i + 1) % N_PTS]!;
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    lens.push(total);
  }
  return lens.map((l) => l / total);
})();

/** Outer pegs where inner feather struts anchor from the spine. */
const RIB_TARGETS: readonly number[] = [2, 4, 5, 1, 3, 6];

/** Peg indices where hot bending sparks fly off as the wire wraps round them. */
const SPARK_PEGS: readonly number[] = [1, 2, 3, 4, 5, 6];

/** Evaluate a point on the right-hand wing loop at normalised arc position s in [0, 1], with its segment and t. */
function evalWingNorm(s: number, bend: number): readonly [number, number, number, number] {
  const sc = clamp01(s);
  let seg = N_PTS - 1;
  for (let i = N_PTS - 1; i >= 0; i--) {
    if (sc <= (ARC[i + 1] ?? 1)) seg = i;
  }
  const a0 = ARC[seg] ?? 0;
  const a1 = ARC[seg + 1] ?? 1;
  const t = clamp01((sc - a0) / Math.max(1e-6, a1 - a0));

  const p0 = LOOP_PTS[(seg - 1 + N_PTS) % N_PTS]!;
  const p1 = LOOP_PTS[seg]!;
  const p2 = LOOP_PTS[(seg + 1) % N_PTS]!;
  const p3 = LOOP_PTS[(seg + 2) % N_PTS]!;

  // Straight segment between the two pegs.
  const lx = lerp(p1[0], p2[0], t);
  const ly = lerp(p1[1], p2[1], t);

  // Smooth Catmull-Rom curve hugging the pegs; keep spine segments from crossing x = 0.
  const t2 = t * t;
  const t3 = t2 * t;
  let cx = 0.5 * (
    2 * p1[0]
    + (-p0[0] + p2[0]) * t
    + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
    + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
  );
  const cy = 0.5 * (
    2 * p1[1]
    + (-p0[1] + p2[1]) * t
    + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
    + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
  );
  if (p1[0] === 0 && p2[0] === 0) cx = 0;
  else if (cx < 0) cx = 0;

  return [lerp(lx, cx, bend), lerp(ly, cy, bend), seg, t];
}

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const span = fx.p.span;
  const height = fx.p.height;
  const wireW = fx.p.wireWidth;
  const bend = fx.p.bend;
  const ribCount = Math.round(fx.p.ribs);
  const pegRad = fx.p.pegSize;
  const sparkTotal = fx.p.sparks;
  const sequinTotal = fx.p.sequins;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lockSpin = fx.rand.angle();

  // The peg template stands upright in the wing plane at z = 0. The bent wire, ribs and glitter live in space
  // around it: the wire bows back in depth between every pair of pegs and the ribs arch back from the spine, so
  // the frame is a shallow 3D shell that reaches the pegs on the template plane and projects onto the 2D wing.
  const shellZ = (nx: number, ny: number): number =>
    -span * 0.36 * Math.pow(clamp01(nx), 1.3) * (0.78 + 0.22 * Math.sin(clamp01(ny) * Math.PI));
  const wingPoint = (s: number, side: number): Vec3 => {
    const [nx, ny, seg, t] = evalWingNorm(s, bend);
    return [side * nx * span, (ny - 0.5) * height, shellZ(nx, ny) * Math.sin(Math.PI * t)];
  };

  // ---- 1. Wooden template pegs (object part): pop in sequentially, hold while wire bends, shrink cleanly away.
  const margin = pegRad + 0.22;
  const hx = span + margin;
  const hy = height * 0.5 + margin;
  fx.shape(templatePegs, {
    name: 'pegs',
    at: 0,
    dur: 1.94,
    pos: [0, 0, 0],
    facing: 'upright',
    size: [
      (u: number): number => (u > 0.95 ? 0 : hx),
      (u: number): number => (u > 0.95 ? 0 : hy),
    ],
    alpha: 1,
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0,
    p: {
      kx: span / hx,
      ky: height / hy,
      bx: 0,
      by: (-0.5 * height) / hy,
      rad: pegRad / hy,
      mirror: 1,
      open: keys([0, 0], [0.15, 1], [1, 1]),
      scale: keys([0, 1], [0.76, 1], [0.92, 0], [1, 0]),
    },
  });

  // ---- 2. Main bent wire frame: twin symmetric wing frames tracing around the pegs from the spine midpoint.
  const wireStart = 0.06;
  const wireDur = 1.88;
  const drawEndU = 0.51; // wire finishes closing at ~1.02 s
  const wireHead = (u: number): number => ease.inOut(clamp01(u / drawEndU));
  const wireWidthCurve = keys([0, wireW], [0.54, wireW], [0.6, wireW * 1.16], [0.76, wireW], [0.86, wireW * 0.48], [0.92, 0], [1, 0]);

  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'wire',
      at: wireStart,
      dur: wireDur,
      segments: 48,
      head: wireHead,
      tail: 0,
      width: wireWidthCurve,
      taper: (s: number): number => 0.84 + 0.26 * Math.sin(s * Math.PI),
      color: ['secondary', 'primary', 'accent', 'core'],
      alpha: 1,
      glow: 0.72,
      path: (s: number, u: number): Vec3 => {
        const [x, y, z] = wingPoint(s, side);
        if (calm || u >= 0.7) return [x, y, z];
        // Slight springy twang behind the bending head as wire snaps taut round each peg.
        const h = wireHead(u);
        const behind = clamp01(1 - Math.abs(h - s) * 7);
        const fadeOut = clamp01(1 - Math.max(0, u - drawEndU) / 0.18);
        const twang = 0.045 * span * behind * fadeOut * Math.sin(u * 38 + s * 16);
        return [x + side * twang, y + twang * 0.5, z + twang * 1.6];
      },
    });
  }

  // ---- 3. Inner feather ribs / struts: shoot out from the spine to the outer pegs once the frame takes shape.
  if (ribCount > 0) {
    const ribColors: readonly (readonly Role[])[] = [
      ['secondary', 'accent', 'core'],
      ['primary', 'secondary', 'accent'],
      ['accent', 'primary', 'core'],
    ];
    for (let i = 0; i < ribCount; i++) {
      const pegIdx = RIB_TARGETS[i] ?? 2;
      const target = PEGS[pegIdx]!;
      const spineY = clamp01(target[1] * 0.72 + 0.12);
      const startPt: Vec3 = [0, (spineY - 0.5) * height, 0];
      const ribAt = 0.58 + i * 0.055;
      const ribDur = Math.max(0.75, 1.92 - ribAt);
      const ribW = wireW * 0.7;
      const col = ribColors[i % ribColors.length]!;
      for (const side of [-1, 1]) {
        const endPt: Vec3 = [side * target[0] * span, (target[1] - 0.5) * height, 0];
        const midX = side * target[0] * span * 0.52;
        const midY = lerp(startPt[1], endPt[1], 0.5) + (0.08 * bend) * height * (target[1] > 0.45 ? 1 : -0.6);
        const midZ = shellZ(target[0] * 0.52, midY / height + 0.5);
        const ctrlZ = 2 * midZ - 0.5 * (startPt[2] + endPt[2]);
        fx.ribbon({
          name: 'ribs',
          at: ribAt,
          dur: ribDur,
          segments: 14,
          head: keys([0, 0], [0.28, 1], [1, 1]),
          tail: 0,
          width: keys([0, ribW], [0.75, ribW], [0.86, ribW * 0.45], [0.92, 0], [1, 0]),
          taper: (s: number): number => 0.76 + 0.34 * Math.sin(s * Math.PI),
          color: col,
          alpha: 1,
          glow: 0.62,
          path: (s: number): Vec3 => {
            const inv = 1 - s;
            const x = inv * inv * startPt[0] + 2 * inv * s * midX + s * s * endPt[0];
            const y = inv * inv * startPt[1] + 2 * inv * s * midY + s * s * endPt[1];
            const z = inv * inv * startPt[2] + 2 * inv * s * ctrlZ + s * s * endPt[2];
            return [x, y, z];
          },
        });
      }
    }
  }

  // ---- 4. Weld / bending tip, completion sheen & lock: hot tip rides the growing wire, then locks at the spine.
  const tipDur = wireDur * drawEndU;
  for (const side of [-1, 1]) {
    fx.shape(disc, {
      name: 'weld',
      at: wireStart,
      dur: tipDur,
      pos: (u: number): Vec3 => wingPoint(ease.inOut(u), side),
      size: keys([0, 0], [0.06, wireW * 1.8], [0.88, wireW * 1.8], [1, 0]),
      color: 'accent',
      color2: 'core',
      alpha: 1,
      glow: 1,
      p: { radius: 0.68, hole: -0.08, bloom: 0.85 },
    });
  }
  const lockAt = wireStart + tipDur - 0.02;
  const lockY = (0.41 - 0.5) * height;
  // Bright sheen racing round the completed frame right as it locks shut.
  if (!calm) {
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'wire',
        at: lockAt,
        dur: 0.42,
        segments: 36,
        head: ramp(0.05, 1, ease.outCubic),
        tail: ramp(0, 1, ease.inCubic),
        width: keys([0, wireW * 0.9], [0.7, wireW * 0.72], [1, 0]),
        taper: (s: number): number => Math.sin(s * Math.PI),
        color: ['primary', 'accent', 'core'],
        alpha: 1,
        glow: 0.7,
        path: (s: number): Vec3 => wingPoint(s, side),
      });
    }
  }
  fx.shape(ring, {
    name: 'weld',
    at: lockAt,
    dur: 0.34,
    pos: [0, lockY],
    size: ramp(0.34, 1.2 + span * 0.32, ease.outCubic),
    color: 'accent',
    color2: 'core',
    alpha: flat || pix ? 1 : fall(0.35, ease.out),
    glow: 0.85,
    p: { radius: ramp(0.2, 0.72, ease.outCubic), width: keys([0, 0.24], [0.65, 0.08], [1, 0]), bloom: 0.85 },
  });
  fx.shape(burst, {
    name: 'weld',
    at: lockAt,
    dur: 0.34,
    pos: [0, lockY],
    size: keys([0, 0.14], [0.18, 0.48 + span * 0.14], [0.7, 0.36], [1, 0]),
    rot: lockSpin,
    color: 'primary',
    color2: 'core',
    alpha: flat || pix ? 1 : fall(0.45, ease.out),
    glow: 1,
    p: { radius: 0.92, spikes: 8, sharp: 2, inner: 0.24, jitter: 0.35 },
  });

  // ---- 5. Hot bending sparks: fly off each outer peg as the wire wraps round it, falling under real gravity.
  if (sparkTotal > 0) {
    const perPeg = Math.max(1, (sparkTotal / (SPARK_PEGS.length * 2)) * n * (calm ? 0.5 : 1));
    for (const pegIdx of SPARK_PEGS) {
      const loopIdx = pegIdx + 1; // offset by spine midpoint at index 0
      const arcS = ARC[loopIdx] ?? 0.5;
      // Approximate arrival time under ease.inOut.
      const invU = arcS < 0.5 ? Math.sqrt(arcS * 0.5) : 1 - Math.sqrt((1 - arcS) * 0.5);
      const hitAt = wireStart + invU * tipDur;
      const peg = PEGS[pegIdx]!;
      for (const side of [-1, 1]) {
        const px = side * peg[0] * span;
        const py = (peg[1] - 0.5) * height;
        const outDir = Math.atan2(py, px);
        fx.sprites({
          name: 'sparks',
          sprite: 'spark',
          at: hitAt,
          count: perPeg,
          emit: 0.04,
          life: [0.22, 0.42],
          from: { shape: 'point', at: [px, py] },
          flight: { from3d: { shape: 'sphere', at: [px, py, 0], r: 0.025 }, dragZ: 2.8 },
          depthOffset: (p) => (p.r[0] - 0.5) * 0.22 * p.u,
          dir: outDir,
          spread: 1.2,
          speed: calm ? [0.9, 1.9] : [1.6, 3.6],
          drag: 2.8,
          gravity: 5.5,
          size: [0.065, 0.11],
          aspect: [2.2, 4.2],
          sizeOver: keys([0, 0.45], [0.2, 1], [0.75, 0.6], [1, 0]),
          alphaOver: flat || pix ? undefined : fall(0.45),
          color: ['core', 'primary', 'accent'],
          glow: 1,
        });
      }
    }
  }

  // ---- 6. Carnival sequins & feather-motes: twinkle across the newly bent wings with gentle real gravity.
  if (sequinTotal > 0) {
    const halfSeq = Math.max(1, (sequinTotal * 0.55) * n * (calm ? 0.55 : 1));
    const petalSeq = Math.max(1, (sequinTotal * 0.45) * n * (calm ? 0.5 : 1));
    const wingDepth = (p: Readonly<{ x: number; y: number }>): number => shellZ(Math.abs(p.x) / span, p.y / height + 0.5);
    fx.sprites({
      name: 'sequins',
      sprite: 'flare',
      at: lockAt - 0.02,
      count: halfSeq,
      emit: 0.44,
      life: [0.24, 0.44],
      from: { shape: 'box', w: span * 1.85, h: height * 0.88, at: [0, 0] },
      depthOffset: (p) => wingDepth(p) + (p.r[0] - 0.5) * 0.12 * span,
      speed: [0.15, 0.45],
      drag: 1.8,
      gravity: 1.4,
      size: [0.1, 0.19],
      rot: [0, TAU],
      spin: calm ? 0 : [-2.8, 2.8],
      sizeOver: bump(0.4),
      alphaOver: flat || pix ? undefined : bump(0.4),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
    fx.sprites({
      name: 'sequins',
      sprite: 'petal',
      at: lockAt + 0.02,
      count: petalSeq,
      emit: 0.4,
      life: [0.28, 0.48],
      from: { shape: 'box', w: span * 1.9, h: height * 0.88, at: [0, 0] },
      depthOffset: (p) => wingDepth(p) + (p.r[0] - 0.5) * 0.2 * span,
      dir: Math.PI / 2,
      spread: 2.2,
      speed: [0.45, 1.2],
      drag: 1.6,
      gravity: 1.8,
      size: [0.08, 0.14],
      aspect: [1.3, 2.0],
      rot: [0, TAU],
      spin: calm ? 0 : [-4, 4],
      wobble: calm ? undefined : { amp: 0.08, freq: 2.2 },
      sizeOver: keys([0, 0.35], [0.2, 1], [0.75, 0.8], [1, 0]),
      alphaOver: flat || pix ? undefined : fade(0.15, 0.4),
      color: ['secondary', 'accent', 'primary'],
      glow: 0.65,
    });
  }

  // ---- 7. Light, camera feel and sounds.
  fx.light({
    name: 'light',
    at: 0,
    dur: 1.95,
    pos: [0, 0],
    color: 'primary',
    radius: 2.4 + span * 0.9,
    intensity: keys([0, 0], [0.12, 0.45], [0.54, 1], [0.76, 0.65], [0.94, 0], [1, 0]),
  });

  if (!calm) {
    fx.feel({ at: lockAt, shake: 0.09, zoom: 0.025 });
  }
  fx.sound('whoosh', { at: 0.06, volume: 0.45, pitch: 1.15 });
  fx.sound('sweep', { at: 0.3, volume: 0.35, pitch: 1.2 });
  fx.sound('sparkle', { at: lockAt, volume: 0.65 });
}

export default defineEffect({
  id: 'vehicle.caribbean-carnival',
  title: 'Wire wing frame',
  category: 'vehicle',
  kind: 'trace',
  objects: ['pegs'],
  elemental: true,
  use: 'A carnival costume wire bends round a peg template to form twin wing frames, throwing sparks at the corners and flashing with sequins. Play it at the centre of a costume rack, workbench or character back.',
  find: {
    en: ['wire wing frame', 'caribbean carnival', 'carnival wings', 'mas costume', 'wire bending', 'wing frame', 'feather frame', 'trinidad carnival', 'costume craft', 'peg template'],
    zh: ['铁丝羽翼骨架', '加勒比狂欢节', '狂欢节翅膀', '服饰骨架', '弯丝塑形', '羽翼框架', '嘉年华羽翼'],
  },
  events: ['achievement', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.4,
  params: {
    span: { default: 1.55, min: 0.9, max: 2.1, about: 'Half-width of the wing frame from the spine to each outer tip, in units.' },
    height: { default: 2.15, min: 1.2, max: 2.8, about: 'Full height of the wing frame from the lower lobe to the crown, in units.' },
    wireWidth: { default: 0.15, min: 0.08, max: 0.24, about: 'Thickness of the bent frame wire, in units: from a fine strand to a heavy carnival rod.' },
    bend: { default: 0.65, min: 0, max: 1, about: 'How smoothly the wire curves around the pegs: 0 for crisp straight facets, 1 for sweeping butterfly arcs.' },
    ribs: { default: 4, min: 0, max: 6, about: 'Inner wire struts tied from the spine to the outer frame on each wing; 0 for none. Rounded to a whole number.' },
    pegSize: { default: 0.1, min: 0.05, max: 0.16, about: 'Radius of each wooden template peg the wire bends round, in units.' },
    sparks: { default: 20, min: 0, max: 40, about: 'Hot sparks thrown off as the wire bends round the pegs; 0 for none.' },
    sequins: { default: 18, min: 0, max: 36, about: 'Shimmering sequins and feather glints flashing over the finished frame; 0 for none.' },
  },
  variants: {
    goldMas: {
      about: 'A grand gold and crimson Carnival King wing frame with wide sweeping arcs, six ribs and a shower of sequins.',
      colors: ['#ffd000', '#e0243c', '#ff7b00', '#fff8d6'],
      params: { span: 1.85, height: 2.4, wireWidth: 0.18, bend: 0.95, ribs: 6, sequins: 32 },
    },
    workshop: {
      about: 'Raw steel wire bent into crisp angular facets on heavy pegs, with extra welding sparks and no sequins.',
      colors: ['#7fd4ff', '#6b7a8f', '#ff9b3d', '#ffffff'],
      params: { bend: 0.05, pegSize: 0.14, wireWidth: 0.11, ribs: 2, sparks: 38, sequins: 0 },
    },
    paradeNight: {
      about: 'Electric turquoise, magenta and lime neon wire glowing in the dark with the pegboard hidden, for a night parade.',
      colors: ['#00f0ff', '#ff2d95', '#b6ff00', '#ffffff'],
      parts: { pegs: { off: true } },
      params: { bend: 0.85, ribs: 5, sequins: 28, sparks: 12 },
      glow: 1.4,
    },
    compact: {
      about: 'A tight, brisk shoulder wing frame for quick costume swaps or small props.',
      scale: 0.72,
      speed: 1.35,
      volume: 0.7,
      params: { span: 1.05, height: 1.4, ribs: 2, wireWidth: 0.16, sparks: 10, sequins: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
