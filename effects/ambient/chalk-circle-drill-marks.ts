import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Origin, Vec3 } from '../../core/index.ts';
import { chalkDrillMarks, chalkDrillRing } from '../../shapes/ambient-chalk-circle-drill-marks.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'path'
  | 'speed'
  | 'width'
  | 'dashStitch'
  | 'inkSpread'
  | 'glowHead'
  | 'fadeTail'
  | 'roughness'
  | 'count'
  | 'persist'
  | 'radius'
  | 'drillMarks'
  | 'dustCount'
  | 'liftHeight';

const DURATION = 1.8;
const UP = Math.PI / 2;

/** Local 2D point matching `tracePt` in `shapes/ambient-chalk-circle-drill-marks.ts`. */
function traceLocal(t: number, mode: number, r: number): [number, number] {
  if (mode <= 1) {
    const span = TAU * (1 - 0.4 * mode);
    const a = t * span;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  const x2 = (-1.04 + 2.08 * t) * r;
  const y2 = 0.42 * r * Math.sin(t * TAU);
  if (mode >= 2) {
    const k = Math.min(1, mode - 2);
    const x3 = (-1.06 + 2.12 * t) * r;
    const y3 = 0.05 * r * Math.sin(t * Math.PI);
    return [x2 + (x3 - x2) * k, y2 + (y3 - y2) * k];
  }
  const k = mode - 1;
  const a1 = t * (TAU * 0.6);
  const x1 = Math.cos(a1) * r;
  const y1 = Math.sin(a1) * r;
  return [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k];
}

/** World-space point on the ground trace (with optional lane offset and 3D ground lift). */
function tracePoint(s: number, mode: number, r: number, startAngle: number, laneOff: number, liftZ: number): Vec3 {
  const c = Math.cos(startAngle);
  const sn = Math.sin(startAngle);
  if (mode <= 1) {
    const span = TAU * (1 - 0.4 * mode);
    const a = startAngle + s * span;
    const rad = r + laneOff;
    return [Math.cos(a) * rad, Math.sin(a) * rad, liftZ];
  }
  const [lx, ly] = traceLocal(s, mode, r);
  const [nx, ny] = traceLocal(Math.min(1, s + 0.03), mode, r);
  const [px, py] = traceLocal(Math.max(0, s - 0.03), mode, r);
  const tx = nx - px;
  const ty = ny - py;
  const tl = Math.hypot(tx, ty) || 1;
  const ox = lx - (ty / tl) * laneOff;
  const oy = ly + (tx / tl) * laneOff;
  return [ox * c - oy * sn, ox * sn + oy * c, liftZ];
}

/**
 * Shared builder for normal and reduced-motion plays. In `calm` mode the trace reveals smoothly in place
 * without a fast whipping sweep, airborne specks lift gently, and camera feel is omitted.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const pathMode = fx.p.path;
  const speed = fx.p.speed;
  const widthScale = fx.p.width;
  const dashStitch = fx.p.dashStitch;
  const inkSpread = fx.p.inkSpread;
  const glowHead = fx.p.glowHead;
  const fadeTail = fx.p.fadeTail;
  const roughness = fx.p.roughness;
  const lineCount = Math.max(1, Math.min(5, Math.round(fx.p.count)));
  const persist = fx.p.persist;

  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const marks = Math.round(fx.p.drillMarks);
  const lift = calm ? fx.p.liftHeight * 0.45 : fx.p.liftHeight;
  const dustCount = fx.p.dustCount * fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Deterministic starting angle / path orientation, varied per seed.
  const startAngle = fx.rand.angle();

  // Stroke duration from `speed` (at speed=1 -> 0.48 s, matching the original default).
  const rawStroke = 0.48 / speed;
  const strokeDur = calm ? Math.min(0.42, rawStroke) : Math.min(1.08, rawStroke);

  // Total time the traced marks remain before clearing completely before DURATION (zero ghosts at 12/15 fps).
  const ringDur = Math.min(1.68, Math.max(strokeDur * 0.92 + 0.30, 0.34 + 1.22 * persist));
  const closeAt = Math.min(strokeDur * 0.88, ringDur * 0.56);
  const sweepFrac = Math.min(0.64, strokeDur / ringDur);

  // Quad room widens slightly for heavy ink spread so bloom and bleed never clip the quad edges.
  const ringRoom = 1.44 + Math.max(0, inkSpread - 0.4) * 0.2;
  const quad = R * ringRoom;
  const baseWidth = Math.max((0.088 * widthScale * Math.sqrt(chunk)) / ringRoom, pix ? 0.21 / quad : 0);
  const spreadScale = inkSpread / 0.4;
  const baseShoulder = inkSpread < 0.01
    ? 0
    : Math.max((0.064 * widthScale * spreadScale * (0.55 + 0.65 * roughness)) / ringRoom, pix ? 0.14 / quad : 0);

  // Hold duration scales with `persist` so min/default/max are all clearly distinct while ending cleanly.
  const holdFrac = Math.min(0.84, Math.max(0.38, 0.34 + 0.34 * persist));
  const holdEnd = Math.min(0.82, Math.max(sweepFrac + 0.08, sweepFrac + (1 - sweepFrac) * holdFrac));
  const flatEnd = Math.min(0.89, holdEnd + 0.1);
  const flatThin = keys([0, 1], [holdEnd, 1], [flatEnd, 0], [1, 0]);
  const softFade = keys([0, 0.85], [0.06, 1], [holdEnd, 1], [0.95, 0], [1, 0]);

  // 1. Main progressive ground trace: circle, arc, S-curve route, or parallel scratch grooves.
  const headCurve = (u: number): number => {
    const fadeOut = 1 - ease.in(Math.max(0, (u - holdEnd) / Math.max(0.05, 0.94 - holdEnd)));
    return glowHead * fadeOut;
  };
  fx.shape(chalkDrillRing, {
    name: 'chalkRing',
    space: 'ground',
    dur: ringDur,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.42 + 0.48 * glowHead,
    alpha: flat ? 1 : softFade,
    p: {
      radius: 1 / ringRoom,
      width: flat ? (u) => baseWidth * flatThin(u) : (u) => baseWidth * (0.92 + 0.08 * Math.min(1, u / Math.max(sweepFrac, 0.05))),
      shoulder: flat ? (u) => baseShoulder * flatThin(u) : baseShoulder,
      sweep: calm ? 1 : (u) => ease.outCubic(Math.min(1, u / Math.max(sweepFrac, 0.05))),
      start: startAngle,
      grain: roughness,
      bloom: soft ? 0.72 : 0,
      path: pathMode,
      dash: dashStitch,
      spread: inkSpread,
      glowHead: headCurve,
      fadeTail,
      count: lineCount,
    },
  });

  // 2. Interior drill footwork marks / path waypoints revealed as the trace sweeps past.
  const baseMark = Math.max((0.062 * (0.78 + 0.32 * widthScale) * Math.sqrt(chunk)) / ringRoom, pix ? 0.14 / quad : 0);
  fx.shape(chalkDrillMarks, {
    name: 'drillMarks',
    space: 'ground',
    dur: ringDur,
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.4 + 0.45 * glowHead,
    alpha: flat ? 1 : softFade,
    p: {
      radius: 0.74 / ringRoom,
      outerTick: 1.15 / ringRoom,
      marks,
      markSize: flat ? (u) => baseMark * flatThin(u) : baseMark,
      sweep: calm ? 1 : (u) => ease.outCubic(Math.min(1, u / Math.max(sweepFrac, 0.05))),
      start: startAngle,
      grain: roughness,
      path: pathMode,
      fadeTail,
    },
  });

  // 3. Active sweeping trace ribbon(s) slightly lifted above the floor in 3D, closing cleanly to width 0.
  const ribbonDur = Math.min(strokeDur + 0.12, ringDur * 0.78, DURATION - 0.18);
  const laneStepWorld = pathMode <= 1
    ? Math.min(0.115, 0.34 / Math.max(lineCount - 1, 1)) * quad
    : Math.min(0.135, 0.44 / Math.max(lineCount - 1, 1)) * quad;
  const rCenterShift = pathMode <= 1 ? -0.5 * (lineCount - 1) * laneStepWorld * 0.45 : 0;
  const ribbonWidthBase = 0.15 * widthScale * k * (1 - 0.35 * dashStitch) * (0.85 + 0.35 * glowHead);
  const liftZ = 0.03 + 0.045 * glowHead;
  const tailLag = Math.max(0.08, 0.16 * (1 - 0.45 * fadeTail));

  if (!calm) {
    const segs = lineCount > 1 ? 20 : 36;
    for (let li = 0; li < lineCount; li++) {
      const laneOff = rCenterShift + (li - 0.5 * (lineCount - 1)) * laneStepWorld;
      const stagger = lineCount > 1 ? (li / Math.max(lineCount - 1, 1)) * 0.16 : 0;
      const durL = Math.max(0.16, ribbonDur * (1 - stagger * 0.5));
      const atL = Math.min(stagger * strokeDur * 0.5, Math.max(0, DURATION - durL - 0.18));
      fx.ribbon({
        name: 'chalkStroke',
        space: 'ground',
        at: atL,
        dur: durL,
        segments: segs,
        path: (s) => tracePoint(s, pathMode, R, startAngle, laneOff, liftZ),
        head: (u) => ease.outCubic(Math.min(1, u / 0.82)),
        tail: (u) => ease.inOut(Math.max(0, (u - tailLag) / (1 - tailLag))),
        width: (u) => ribbonWidthBase * (1 - ease.in(Math.max(0, (u - 0.65) / 0.35))) / (lineCount > 2 ? 1.25 : 1),
        taper: (s) => 0.25 + (0.75 + 0.45 * glowHead) * Math.sin(Math.pow(s, 1 - 0.3 * glowHead) * Math.PI),
        color: ['secondary', 'primary', 'core'],
        alpha: flat ? 1 : keys([0, 0.95], [0.75, 0.95], [1, 0]),
        glow: 0.2 + 0.8 * glowHead,
      });
    }
  } else {
    fx.ribbon({
      name: 'chalkStroke',
      space: 'ground',
      dur: ribbonDur,
      segments: 24,
      path: (s) => tracePoint(s * 0.45, pathMode, R, startAngle, 0, liftZ),
      head: 1,
      tail: 0,
      width: (u) => 0.11 * widthScale * k * (0.85 + 0.3 * glowHead) * (1 - ease.out(u)),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['secondary', 'primary', 'core'],
      alpha: flat ? 1 : keys([0, 0.72], [0.5, 0.72], [1, 0]),
      glow: 0.18 + 0.65 * glowHead,
    });
  }

  // 4. Lifted powder / ink-spread hush wave: puffs outward just as the stroke closes, then settles flat.
  const waveDur = Math.min(0.74, Math.max(0.28, 0.30 + 0.32 * persist));
  const waveAt = Math.min(closeAt, DURATION - waveDur - 0.18);
  const waveSpread = 0.68 + 0.72 * inkSpread;
  const waveQuad = R * (1.36 + 0.2 * inkSpread);
  if (flat) {
    fx.shape(solidRing, {
      name: 'powderWave',
      space: 'ground',
      at: waveAt,
      dur: waveDur,
      size: waveQuad,
      color: 'secondary',
      color2: 'core',
      color3: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.66, 0.85, ease.outCubic),
        width: keys(
          [0, 0.088 * widthScale * waveSpread * Math.sqrt(chunk)],
          [0.25, 0.098 * widthScale * waveSpread * Math.sqrt(chunk)],
          [0.86, 0],
          [1, 0],
        ),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'powderWave',
      space: 'ground',
      at: waveAt,
      dur: waveDur,
      size: waveQuad,
      color: 'secondary',
      color2: 'core',
      color3: 'accent',
      glow: 0.45 + 0.45 * glowHead,
      alpha: keys([0, 0], [0.16, 0.55 + 0.35 * inkSpread], [0.65, 0.28 + 0.18 * inkSpread], [1, 0]),
      p: {
        radius: ramp(0.66, 0.85, ease.outCubic),
        width: ramp(0.1 * widthScale * waveSpread, 0.03 * widthScale * waveSpread, ease.out),
        bloom: 0.75,
      },
    });
  }

  // Origin shape & 3D depth spread matching the traced ground path so particles rise from the 3D ground geometry.
  let dustOrigin: Origin;
  let speckOrigin: Origin;
  if (pathMode <= 0.5) {
    dustOrigin = { shape: 'ring', r: R };
    speckOrigin = { shape: 'ring', r: R * 0.96 };
  } else if (pathMode <= 1.5) {
    const span = TAU * (1 - 0.4 * Math.min(1, pathMode));
    dustOrigin = { shape: 'arc', r: R, a0: startAngle, a1: startAngle + span };
    speckOrigin = { shape: 'arc', r: R * 0.96, a0: startAngle, a1: startAngle + span };
  } else {
    const p0 = tracePoint(0, pathMode, R, startAngle, 0, 0);
    const p1 = tracePoint(1, pathMode, R, startAngle, 0, 0);
    dustOrigin = { shape: 'line', from: [p0[0], p0[1]], to: [p1[0], p1[1]] };
    speckOrigin = { shape: 'line', from: [p0[0] * 0.94, p0[1] * 0.94], to: [p1[0] * 0.94, p1[1] * 0.94] };
  }

  const ringDepth = (p: { readonly x: number; readonly u: number; readonly r: readonly [number, number, number, number] }): number => {
    if (pathMode <= 1.5) {
      const side = p.r[3] < 0.5 ? 1 : -1;
      const xc = Math.min(R, Math.abs(p.x));
      const rz = Math.sqrt(Math.max(0.02, R * R - xc * xc));
      return side * rz * (0.85 + 0.18 * p.u) + (p.r[2] - 0.5) * 0.32 * R * p.u;
    }
    return (p.r[3] - 0.5) * R * (0.95 + 0.35 * p.u);
  };

  // 5. Fine airborne chalk dust / luminous sparks: lift off the 3D ground trace and fall back under real gravity.
  const dustAt = Math.max(0, Math.min(waveAt - 0.04, DURATION - 0.54));
  const dustEmit = Math.min(0.24, waveDur * 0.38);
  const dustMaxLife = Math.max(0.22, Math.min(0.90, 0.28 + 0.54 * persist, DURATION - dustAt - dustEmit - 0.16));
  const dustMinLife = Math.max(0.16, dustMaxLife * 0.58);
  fx.sprites({
    name: 'chalkDust',
    sprite: 'mote',
    at: dustAt,
    emit: dustEmit,
    count: Math.max(4, Math.round(dustCount)),
    life: [dustMinLife, dustMaxLife],
    from: dustOrigin,
    dir: UP,
    spread: 1.25,
    speed: [1.2 * lift, 2.35 * lift],
    gravity: 2.8,
    drag: 1.85,
    size: [0.065, 0.115],
    sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.72, 0.85], [1, 0]) : keys([0, 0.32], [0.18, 1], [0.75, 0.78], [1, 0.15]),
    alphaOver: pix ? undefined : fade(0.12, 0.3),
    wobble: calm ? undefined : { amp: 0.09, freq: 1.5 },
    depthOffset: ringDepth,
    color: ['core', 'primary', 'secondary'],
    glow: 0.45 + 0.5 * glowHead,
  });

  // 6. Coarser chalk crumbs / clay chips flicked up along the trace, arcing in 3D and settling onto the floor.
  const speckAt = Math.min(waveAt, DURATION - 0.48);
  const speckEmit = Math.min(0.16, dustEmit * 0.65);
  const speckMaxLife = Math.max(0.20, Math.min(0.72, 0.24 + 0.38 * persist, DURATION - speckAt - speckEmit - 0.16));
  const speckMinLife = Math.max(0.15, speckMaxLife * 0.55);
  fx.sprites({
    name: 'claySpecks',
    sprite: 'shard',
    at: speckAt,
    emit: speckEmit,
    count: Math.max(4, Math.round(dustCount * (0.4 + 0.15 * roughness))),
    life: [speckMinLife, speckMaxLife],
    from: speckOrigin,
    dir: UP,
    spread: 1.15,
    speed: [1.35 * lift, 2.4 * lift],
    gravity: 5.2,
    drag: 1.3,
    size: [0.06, 0.098],
    aspect: [1.15, 1.85],
    rot: 'velocity',
    spin: calm ? 0 : [-4, 4],
    sizeOver: pix ? keys([0, 0.6], [0.15, 1], [0.76, 0.82], [1, 0]) : keys([0, 0.5], [0.15, 1], [0.8, 0.72], [1, 0.15]),
    alphaOver: pix ? undefined : fade(0.08, 0.28),
    depthOffset: ringDepth,
    color: ['accent', 'accent', 'secondary'],
    glow: 0.25 + 0.45 * glowHead,
  });

  // Ground light warming the freshly drawn trace, scaled by glowHead.
  fx.light({
    name: 'dawnLight',
    dur: Math.min(ringDur, 1.64),
    color: 'primary',
    intensity: keys(
      [0, 0.25 * (0.4 + 1.2 * glowHead)],
      [sweepFrac, 0.55 + 1.35 * glowHead],
      [holdEnd, 0.35 + 0.6 * glowHead],
      [1, 0],
    ),
    radius: R * (2.2 + 0.9 * glowHead),
  });

  if (!calm) {
    fx.feel({ at: waveAt, shake: 0.04, zoom: 0.015 });
  }
  fx.sound('sweep', { at: 0, volume: 0.45, pitch: 0.95 + 0.2 * speed });
  fx.sound('whoosh', { at: waveAt, volume: 0.35, pitch: 1.35 });
}

export default defineEffect({
  id: 'ambient.chalk-circle-drill-marks',
  title: 'Chalk Circle Drill Marks',
  category: 'ambient',
  kind: 'trace',
  objects: [],
  use: 'A progressive ground trace drawn over time—from a training-yard chalk circle with lifted dust to stitches, pen strokes, glowing routes and scratch grooves.',
  find: {
    en: [
      'chalk circle',
      'drill marks',
      'training ring',
      'chalk dust',
      'sparring boundary',
      'footwork marks',
      'packed clay ring',
      'progressive trace',
      'stitch line',
      'pen stroke',
      'glowing route',
      'scratch marks',
    ],
    zh: ['粉笔圆圈', '训练场标线', '粉尘落定', '步法圆环', '演武场圈线', '渐进轨迹', '缝线', '笔触', '发光路线', '划痕'],
  },
  events: ['level.start', 'checkpoint', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  // At radius 2.2, liftHeight 1.8, width 2 and inkSpread 1, the powder wave and lifted specks stay within 3.9.
  extentMax: 3.9,
  elemental: true,
  source: 'chalk-circle-drill-marks/tamped-ring-hush',
  params: {
    path: {
      default: 0,
      min: 0,
      max: 3,
      about: 'Traced path shape: 0 closed chalk circle, 1 open sweeping arc, 2 winding S-curve route, 3 straight groove.',
    },
    speed: {
      default: 1,
      min: 0.45,
      max: 2.5,
      about: 'How fast the trace sweeps along the path: 0.45 draws slowly, 2.5 snaps across quickly.',
    },
    width: {
      default: 1,
      min: 0.45,
      max: 2,
      about: 'Thickness of the traced line, tamped powder rim and sweeping stroke: 0.45 is a fine line, 2 is a bold band.',
    },
    dashStitch: {
      default: 0,
      min: 0,
      max: 1,
      about: 'Breaks the continuous trace into evenly spaced dashes or stitch marks: 0 is solid, 1 is crisp short stitches.',
    },
    inkSpread: {
      default: 0.4,
      min: 0,
      max: 1,
      about: 'Outer powder shoulder and ink bleed along the traced line: 0 is razor-crisp, 1 is a wide dusty or wet spread.',
    },
    glowHead: {
      default: 0.35,
      min: 0,
      max: 1,
      about: 'Brightness and size of the luminous leading tip tracing the path: 0 is dry matte chalk, 1 is a blazing beacon head.',
    },
    fadeTail: {
      default: 0,
      min: 0,
      max: 1,
      about: 'How much the trailing end tapers and fades behind the moving head: 0 stays solid end-to-end, 1 leaves a short wake.',
    },
    roughness: {
      default: 0.55,
      min: 0.05,
      max: 1,
      about: 'Hand-drawn chalk or scratch roughness and edge tooth: 0.05 is sleek and smooth, 1 is heavily textured and jagged.',
    },
    count: {
      default: 1,
      min: 1,
      max: 5,
      about: 'Number of parallel or nested traced strokes drawn together, rounded to a whole number: 1 single line, 5 dense hatching.',
    },
    persist: {
      default: 1,
      min: 0.3,
      max: 1.5,
      about: 'How long the traced marks and lifted dust linger before clearing: 0.3 clears briskly, 1.5 lingers nearly to the end.',
    },
    radius: {
      default: 1.35,
      min: 0.7,
      max: 2.2,
      about: 'Radius or half-span of the traced path on the floor, in units.',
    },
    drillMarks: {
      default: 8,
      min: 4,
      max: 16,
      about: 'Heel dots, stance ticks or waypoint marks spaced along the trace; rounded to a whole number.',
    },
    dustCount: {
      default: 28,
      min: 8,
      max: 64,
      about: 'How many fine chalk or spark specks lift off the fresh trace into the air.',
    },
    liftHeight: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'How high the lifted dust and specks rise off the floor before gravity pulls them back down.',
    },
  },
  variants: {
    dawnClay: {
      about: 'Warm sunlit clay and pale dawn chalk: a wider, rough-grained ring with thick lingering dust.',
      colors: ['#f6e7c8', '#d97b43', '#ffcf6b'],
      params: { radius: 1.75, persist: 1.25, roughness: 0.9, dustCount: 44, inkSpread: 0.65 },
    },
    slateChalk: {
      about: 'Crisp studio mat chalk in cool slate and ice blue: a thin smooth ring with sixteen stance ticks and no clay specks.',
      colors: ['#d8f0ff', '#5c94d8', '#7df2d6'],
      params: { width: 0.65, drillMarks: 16, roughness: 0.15, persist: 0.58, speed: 1.6, inkSpread: 0.2 },
      parts: { claySpecks: { off: true } },
    },
    sparringRing: {
      about: 'A bold crimson bout boundary: wide tamped band, brisk closing stroke and a tall puff of dust and crumbs.',
      colors: ['#ff5c4d', '#b83228', '#ffd166'],
      params: { radius: 1.9, width: 1.75, dustCount: 54, liftHeight: 1.5, speed: 1.7, inkSpread: 0.6 },
      shake: 1.8,
    },
    quietPractice: {
      about: 'A small, subdued solo footwork circle with four cardinal heel marks, light dust and no powder wave.',
      params: { radius: 0.8, drillMarks: 4, dustCount: 14, liftHeight: 0.55, width: 0.8 },
      parts: { powderWave: { off: true } },
    },
    bluePowderSpread: {
      about: 'A vivid blue chalk powder mark that snaps down and puffs outward in a dusty spreading haze.',
      colors: ['#2191ff', '#1266e6', '#7ad0ff'],
      glow: 0.65,
      params: {
        radius: 1.32,
        width: 1.95,
        roughness: 1,
        inkSpread: 0.95,
        dustCount: 62,
        liftHeight: 1.35,
        speed: 2,
        persist: 1.15,
      },
      parts: {
        drillMarks: { off: true },
        powderWave: { colors: ['#2998ff', '#7ad0ff', '#1266e6'], size: 1.05 },
        chalkDust: { size: 1.25 },
      },
    },
    sequentialGlowingMarks: {
      about: 'Luminous chalk footwork marks that appear one after another in a glowing sequence with faint drifting chalk dust.',
      colors: ['#a8f4ff', '#38b6ff', '#fff0a6'],
      glow: 1.8,
      params: {
        radius: 1.45,
        width: 1.7,
        drillMarks: 10,
        speed: 0.56,
        roughness: 0.65,
        glowHead: 0.9,
        dustCount: 22,
        liftHeight: 0.8,
        persist: 1.15,
      },
      parts: {
        chalkRing: { off: true },
        chalkStroke: { off: true },
        powderWave: { off: true },
        claySpecks: { off: true },
        drillMarks: { size: 1.15 },
      },
    },
    glowingWhiteChalk: {
      about: 'Glowing white chalk strokes trace a circle and short ticks, leaving fine powder along the rim.',
      colors: ['#ffffff', '#e3e8ee', '#ffffff'],
      glow: 1.7,
      params: {
        radius: 1.55,
        width: 0.9,
        roughness: 0.84,
        glowHead: 0.8,
        drillMarks: 6,
        speed: 0.56,
        dustCount: 12,
        liftHeight: 0.45,
        persist: 1.15,
      },
      parts: {
        powderWave: { off: true },
        claySpecks: { off: true },
      },
    },
    pastelChalkLine: {
      about: 'A dusty chalk line that sweeps in and shifts across soft pastel pink, mint, lavender, and buttercup hues.',
      colors: ['#ffadd2', '#a8f0d8', '#c8b6ff'],
      glow: 0.9,
      params: {
        radius: 1.4,
        width: 1.15,
        roughness: 0.72,
        dustCount: 38,
        liftHeight: 1.05,
        speed: 0.74,
        persist: 1.1,
      },
      parts: {
        drillMarks: { off: true },
        claySpecks: { off: true },
        chalkRing: { colors: ['#ffadd2', '#c8b6ff', '#fff3b0'] },
        chalkStroke: { colors: ['#a8f0d8', '#a0dcff', '#ffadd2'] },
        powderWave: { colors: ['#c8b6ff', '#fff3b0', '#a8f0d8'] },
        chalkDust: { colors: ['#fff3b0', '#ffadd2', '#a8f0d8'] },
      },
    },
    stitch: {
      about: 'Crisp dashed thread stitches sewn progressively along a curved seam with pinhole marks and no powder haze.',
      colors: ['#f5d996', '#c96b3b', '#fff0b3'],
      params: {
        path: 2,
        dashStitch: 0.85,
        width: 0.95,
        inkSpread: 0,
        roughness: 0.12,
        glowHead: 0.25,
        speed: 1.35,
        persist: 1.15,
        drillMarks: 8,
        dustCount: 14,
        liftHeight: 0.55,
      },
      parts: { powderWave: { off: true }, claySpecks: { off: true } },
    },
    penStroke: {
      about: 'A smooth calligraphic ink pen stroke sweeping across an open arc with wet ink spread and tapered ends.',
      colors: ['#5688ff', '#2c52bf', '#c4dcff'],
      params: {
        path: 1,
        width: 1.3,
        roughness: 0.08,
        inkSpread: 0.85,
        glowHead: 0.1,
        fadeTail: 0.15,
        speed: 1.45,
        persist: 1.25,
        dustCount: 16,
        liftHeight: 0.55,
      },
      parts: { drillMarks: { off: true }, powderWave: { off: true } },
    },
    glowingRoute: {
      about: 'A luminous waypoint route tracing a winding S-curve with a blazing beacon head, fading tail wake and markers.',
      colors: ['#18c8e8', '#0d6efd', '#ffe885'],
      glow: 1.6,
      params: {
        path: 2,
        width: 0.95,
        dashStitch: 0.55,
        glowHead: 1,
        fadeTail: 0.55,
        roughness: 0.08,
        inkSpread: 0.35,
        speed: 1.1,
        count: 2,
        drillMarks: 10,
        dustCount: 34,
      },
      parts: { powderWave: { off: true }, claySpecks: { off: true } },
    },
    scratchMarks: {
      about: 'Four rough parallel claw or chisel scratch grooves slashed swiftly across the ground, kicking up coarse chips.',
      colors: ['#ffb06b', '#d95b34', '#fff2c6'],
      params: {
        path: 3,
        count: 4,
        width: 0.78,
        roughness: 1,
        inkSpread: 0.1,
        glowHead: 0.2,
        fadeTail: 0.2,
        speed: 2.2,
        persist: 1.15,
        dustCount: 36,
        liftHeight: 1.35,
      },
      parts: { drillMarks: { off: true }, powderWave: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
