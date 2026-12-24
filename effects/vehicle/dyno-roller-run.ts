import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { dynoRollerBed, dynoWheel } from '../../shapes/vehicle-dyno-roller-run.ts';

type Params =
  | 'rampSpeed'
  | 'wheelSeatGlow'
  | 'wheelSize'
  | 'rockAmount'
  | 'spokes'
  | 'bayRadius'
  | 'sparks'
  | 'dust';

// 1.0 s: exact whole number of frames in toon (15 at 15 fps) and pixel (12 at 12 fps).
const DURATION = 1.0;
const ROOM = 1.16;
const UP = Math.PI / 2;

/**
 * Exact rolling position (x, y) and no-slip rotation of the wheel creeping up the left ramp,
 * cresting the left steel roller, dropping into the twin-roller cradle, and rocking to rest.
 */
function wheelMotion(
  t: number,
  seatT: number,
  W: number,
  rockAmt: number,
  calm: boolean,
): { x: number; y: number; rot: number; seated: number } {
  const xStart = -1.18 * W;
  const xCrest = -0.504 * W;
  // Calibrated so the tyre tread rests directly on the slanted ramp, crests the left drum,
  // and nestles firmly into the V-groove between the twin steel rollers.
  const yStart = 0.20 * W;
  const yCrest = 0.60 * W;
  const ySeat = 0.475 * W;
  const wheelR = 0.634 * W;

  if (t < seatT) {
    const p = clamp01(t / Math.max(0.12, seatT));
    // Smooth creep up the ramp and over the first roller into the groove.
    const progress = ease.inOut(p);
    const x = xStart + (0 - xStart) * progress;
    // Height climbs the ramp up to the left roller crest (p ~ 0.62), then drops into the groove.
    let y: number;
    if (x < xCrest) {
      const rp = clamp01((x - xStart) / Math.max(1e-4, xCrest - xStart));
      y = yStart + (yCrest - yStart) * ease.out(rp);
    } else {
      const gp = clamp01((x - xCrest) / Math.max(1e-4, -xCrest));
      y = yCrest + (ySeat - yCrest) * ease.in(gp);
    }
    return { x, y, rot: -(x - xStart) / wheelR, seated: clamp01((p - 0.78) / 0.22) };
  }

  // Damped rock forward and back in the steel roller groove before coming to rest.
  const r = t - seatT;
  const amp = (calm ? 0.08 : 0.17) * rockAmt * W;
  const rockX = amp * Math.sin(r * TAU * (calm ? 1.6 : 2.3)) * Math.exp(-r * 6.2);
  // Subtle cradle curvature: rocking sideways lifts the wheel slightly up the roller slope.
  const rockY = ySeat + 0.16 * W * (rockX / Math.max(0.28 * W, 0.05)) ** 2;
  const rot = -(rockX - xStart) / wheelR;
  return { x: rockX, y: rockY, rot, seated: 1 };
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const rampSpd = fx.p.rampSpeed;
  const seatGlow = fx.p.wheelSeatGlow;
  const W = fx.p.wheelSize;
  const rock = fx.p.rockAmount;
  const spokes = Math.round(fx.p.spokes);
  const bayR = fx.p.bayRadius;
  const spkCount = fx.p.sparks;
  const dustCount = fx.p.dust;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const puffScale = 1 / Math.sqrt(chunk);

  // Moment the front wheel drops into the twin-roller groove (faster rampSpeed seats earlier).
  const seatT = clamp01(0.44 - 0.16 * (rampSpd - 0.55) / 1.1);
  const rigDur = 0.82;
  const bedHalf = 1.68 * W * k;
  const wheelQuad = 0.88 * W * k;

  // Clean reveal & closing scale so the rig sits grounded on frame 1 and vanishes cleanly with no tiny scrap.
  const rigOpen = (u: number): number => {
    if (u < 0.06) return 0.72 + 0.28 * ease.out(u / 0.06);
    if (u < 0.80) return 1;
    return Math.max(0, 1 - ease.in(clamp01((u - 0.80) / 0.16)));
  };

  // ---- 1. Bay floor confirmation ring pulsing outward beneath the rollers when the wheel seats
  const ringSize = bayR * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'seatRing',
      space: 'ground',
      at: seatT,
      dur: 0.42,
      pos: [0, -0.32 * W * k],
      size: ringSize,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.22, 0.94, ease.outCubic),
        width: keys([0, 0.135 * Math.sqrt(chunk)], [0.24, 0.11 * Math.sqrt(chunk)], [0.84, 0]),
      },
    });
    fx.shape(solidRing, {
      name: 'seatRing',
      space: 'ground',
      at: seatT + 0.06,
      dur: 0.34,
      pos: [0, -0.32 * W * k],
      size: ringSize * 0.72,
      color: 'secondary',
      color2: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.88, ease.outCubic),
        width: keys([0, 0.095 * Math.sqrt(chunk)], [0.82, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'seatRing',
      space: 'ground',
      at: seatT,
      dur: 0.44,
      pos: [0, -0.32 * W * k],
      size: ringSize * ROOM,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.85,
      alpha: fall(0.22, ease.out),
      p: {
        radius: ramp(0.2 / ROOM, 0.94 / ROOM, ease.outCubic),
        width: ramp(0.14 / ROOM, 0.022 / ROOM, ease.out),
        bloom: 0.82,
      },
    });
    fx.shape(ring, {
      name: 'seatRing',
      space: 'ground',
      at: seatT + 0.06,
      dur: 0.36,
      pos: [0, -0.32 * W * k],
      size: ringSize * 0.72 * ROOM,
      color: 'secondary',
      color2: 'primary',
      glow: 0.55,
      alpha: keys([0, 0.7], [0.26, 0.6], [1, 0]),
      p: {
        radius: ramp(0.16 / ROOM, 0.86 / ROOM, ease.outCubic),
        width: ramp(0.1 / ROOM, 0.02 / ROOM, ease.out),
        bloom: 0.55,
      },
    });
  }

  // ---- 2. Recessed steel dyno twin-roller bed & low left approach ramp
  fx.shape(dynoRollerBed, {
    name: 'rollers',
    dur: rigDur,
    pos: [0, 0],
    size: bedHalf,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.52 : 0,
    alpha: flat ? 1 : keys([0, 0.25], [0.08, 1], [0.80, 0.95], [1, 0]),
    p: {
      // Steel drums spin gently backward as the tyre bites into the groove and rocks.
      spin: (u) => {
        const t = u * rigDur;
        if (t < seatT) return 0.35 * (t / Math.max(0.1, seatT));
        const r = t - seatT;
        return 0.35 + (calm ? 0.8 : 2.4) * ease.outCubic(clamp01(r / 0.42)) - 0.55 * rock * Math.sin(r * TAU * 2.3) * Math.exp(-r * 6.0);
      },
      seatGlow: (u) => {
        const t = u * rigDur;
        if (t < seatT) return 0.25 * seatGlow * ease.in(t / Math.max(0.1, seatT));
        const r = clamp01((t - seatT) / (rigDur - seatT));
        return seatGlow * (0.35 + 0.95 * Math.sin(clamp01(r / 0.55) * Math.PI * 0.5) * (1 - 0.45 * ease.in(r)));
      },
      open: rigOpen,
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'rollers',
      at: seatT - 0.03,
      dur: 0.46,
      pos: [0, -0.05 * W * k],
      size: [(1.15 * W + 0.4 * seatGlow) * k, (0.65 * W + 0.25 * seatGlow) * k],
      color: 'primary',
      color2: 'core',
      alpha: keys([0, 0], [0.2, calm ? 0.35 : Math.min(0.75, 0.42 * seatGlow)], [1, 0]),
      glow: 1,
      p: { power: 1.8 },
    });
  }

  // ---- 3. Twin curved wheel-seat lock-in guide arcs hugging the tyre-roller cradle on seat
  const arcW = (0.145 + 0.075 * seatGlow) * k * (pix ? 0.95 : Math.min(1.2, Math.sqrt(chunk)));
  const arcR = 0.92 * W * k;
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'seatArcs',
      at: seatT - 0.02,
      dur: calm ? 0.42 : 0.36,
      segments: 18,
      path: (s, u) => {
        const spread = 0.92 + 0.24 * ease.outCubic(u);
        // Curve along the lower-side cradle of the tyre from bottom groove upward around each flank.
        const a0 = -Math.PI * 0.5 + side * 0.14;
        const a1 = -Math.PI * 0.5 + side * (1.36 + 0.28 * Math.min(1.6, seatGlow));
        const a = a0 + (a1 - a0) * s;
        return [Math.cos(a) * arcR * spread, 0.475 * W * k + Math.sin(a) * arcR * spread];
      },
      head: ramp(0.16, 1, ease.outCubic),
      tail: ramp(0, 1, ease.inCubic),
      width: keys([0, arcW * 0.4], [0.24, arcW], [0.76, arcW * 0.38], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.65,
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      glow: soft ? 0.88 : 0,
    });
  }

  // ---- 4. Spoked alloy car wheel & grooved rubber tyre creeping up the ramp and rocking into the groove
  fx.shape(dynoWheel, {
    name: 'wheel',
    dur: rigDur,
    pos: (u) => {
      const m = wheelMotion(u * rigDur, seatT, W * k, rock, calm);
      const s = u < 0.06 ? rigOpen(u) : 1;
      return [m.x * s, m.y * s];
    },
    size: wheelQuad,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.5 : 0,
    alpha: flat ? 1 : keys([0, 0.3], [0.08, 1], [0.80, 0.95], [1, 0]),
    p: {
      rot: (u) => wheelMotion(u * rigDur, seatT, W * k, rock, calm).rot,
      spokes,
      bite: (u) => {
        const m = wheelMotion(u * rigDur, seatT, W * k, rock, calm);
        return (0.2 + 0.85 * m.seated) * seatGlow;
      },
      open: rigOpen,
    },
  });

  // ---- 5. Metallic roller bite sparks kicking off both steel drums with real downward gravity
  if (spkCount >= 1) {
    const sparkTop = (3.4 + 1.4 * seatGlow) * k;
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'sparks',
        sprite: 'spark',
        at: seatT,
        emit: calm ? 0.08 : 0.05,
        count: Math.max(2, Math.round(spkCount * 0.5 * n)),
        life: [0.18, 0.30],
        from: { shape: 'box', w: 0.22 * W * k, h: 0.12 * k, at: [side * 0.38 * W * k, -0.02 * W * k] },
        dir: side > 0 ? 0.55 : Math.PI - 0.55,
        spread: 0.85,
        speed: calm ? [sparkTop * 0.38, sparkTop * 0.65] : [sparkTop * 0.58, sparkTop],
        drag: 2.8,
        gravity: (calm ? 4.4 : 8.2) * k,
        size: [0.064, 0.105],
        aspect: [2.4, 4.4],
        sizeOver: pix ? keys([0, 0.6], [0.16, 1], [0.72, 0.72], [1, 0]) : fall(0.35),
        alphaOver: pix ? undefined : fall(0.45),
        color: ['core', 'accent', 'primary'],
        glow: 1,
      });
    }
  }

  // ---- 6. Bay floor dust puffs lifting off the ramp and steel rollers when the tyre seats
  if (dustCount >= 1) {
    const dustSpeed = (1.6 + 0.75 * bayR) * k;
    const halfDust = Math.max(1, Math.round(dustCount * 0.5 * n));
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'dust',
        sprite: 'puff',
        at: seatT + 0.01,
        emit: 0.06,
        count: halfDust,
        life: [0.20, 0.32],
        from: { shape: 'box', w: 0.36 * W * k, h: 0.14 * k, at: [side * 0.56 * W * k, -0.14 * W * k] },
        dir: side > 0 ? 0.38 : Math.PI - 0.38,
        spread: 0.72,
        speed: calm ? [dustSpeed * 0.42, dustSpeed * 0.68] : [dustSpeed * 0.58, dustSpeed],
        drag: 3.4,
        gravity: (calm ? 1.4 : 2.6) * k,
        size: [0.18 * puffScale * k, 0.31 * puffScale * k],
        sizeOver: pix
          ? keys([0, 0.48], [0.22, 1], [0.72, 0.84], [1, 0])
          : keys([0, 0.45], [0.25, 1.08], [1, 0.5]),
        rot: [0, TAU],
        spin: [-1.0, 1.0],
        color: ['secondary', 'primary', 'secondary'],
        alpha: flat ? 1 : 0.82,
        alphaOver: pix ? undefined : fade(0.12, 0.42),
        glow: 0.1,
      });
    }
  }

  // ---- 7. Dyno bay light, subtle seat thump feel, and mechanical garage audio
  fx.light({
    name: 'light',
    dur: 0.84,
    pos: [0, 0.15 * W * k],
    color: 'primary',
    radius: (2.4 + bayR) * k,
    intensity: keys([0, 0.2], [seatT / 0.84, calm ? 1.15 : 1.75 * Math.min(1.3, seatGlow)], [1, 0]),
  });

  fx.feel(calm ? { at: seatT, hitstop: 20 } : { at: seatT, shake: 0.18, hitstop: 30, zoom: 0.03 });
  fx.sound('whoosh', { at: 0.04, volume: 0.4, pitch: 0.78 });
  fx.sound('heavy', { at: seatT, volume: 0.75, pitch: 0.92 });
  fx.sound('pop', { at: seatT + 0.12, volume: 0.42, pitch: 1.28 });
}

export default defineEffect({
  id: 'vehicle.dyno-roller-run',
  title: 'Dyno Roller Run',
  category: 'vehicle',
  kind: 'jolt',
  objects: ['rollers', 'wheel'],
  source: 'dyno-roller-run/ramp-onto-dyno-rollers',
  use: 'A car wheel creeps up a low garage ramp and settles between two flush steel dyno rollers with a damped rock, wheel-seat groove glow, metallic sparks and bay dust. Place at the roller pit center.',
  find: {
    en: [
      'dyno',
      'dyno rollers',
      'chassis dyno',
      'wheel seat',
      'garage ramp',
      'tuner bay',
      'tyre groove',
      'car rollers',
      'workshop dyno',
    ],
    zh: ['测功机', '滚筒测试', '汽车上台', '轮胎落槽', '改装车间', '轮毂落位'],
  },
  events: ['land', 'checkpoint', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  // At wheelSize 1.35 + bayRadius 2.5 * ROOM 1.16 the ramp entry, bay ring, sparks and dust stay inside 4.4 units.
  extentMax: 4.4,
  center: [0, 0.15],
  elemental: true,
  params: {
    rampSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'How briskly the wheel creeps up the ramp into the twin steel roller groove before rocking to rest.',
    },
    wheelSeatGlow: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Brightness and width of the groove glow, confirmation arcs and drum sheen when the tyre seats.',
    },
    wheelSize: {
      default: 1.02,
      min: 0.55,
      max: 1.35,
      about: 'Radius scale of the spoked alloy wheel, rubber tyre and matching twin steel rollers, in units.',
    },
    rockAmount: {
      default: 0.85,
      min: 0.2,
      max: 1.5,
      about: 'How noticeably the tyre rocks forward and back inside the roller groove before settling.',
    },
    spokes: {
      default: 6,
      min: 4,
      max: 10,
      about: 'Number of alloy wheel spokes turning as the tyre rolls up the ramp; rounded to a whole number.',
    },
    bayRadius: {
      default: 1.65,
      min: 0.85,
      max: 2.5,
      about: 'Radius of the bay floor confirmation ring pulsing outward when the wheel seats, in units.',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Metallic bite sparks kicking off both steel drums as the tyre seats; 0 for none.',
    },
    dust: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Bay floor dust puffs lifting off the ramp and steel rollers; 0 for none.',
    },
  },
  variants: {
    streetTuner: {
      about: 'Midnight street tuner bay: vivid cyan-and-magenta seat glow, eight-spoke alloy wheels creeping fast onto glowing drums.',
      colors: ['#2be8ff', '#1b2d5c', '#ff3b9a', '#f2feff'],
      speed: 1.2,
      params: { rampSpeed: 1.45, wheelSeatGlow: 1.65, spokes: 8, sparks: 24 },
    },
    heavyTrack: {
      about: 'Heavy track-day dyno bay: oversized golden-amber rollers, slow careful ramp climb, deep groove rock and thick floor dust.',
      colors: ['#ffaa2b', '#4d2b14', '#ffe45c', '#fffbe6'],
      speed: 0.82,
      params: { wheelSize: 1.28, rampSpeed: 0.68, rockAmount: 1.35, bayRadius: 2.3, dust: 24, sparks: 18 },
      shake: 1.5,
    },
    pitCheck: {
      about: 'Clean diagnostic pit check: compact emerald-lit bay rollers settling briskly with gentle dust and no metal sparks.',
      colors: ['#34d996', '#164d42', '#9eff5c', '#edfff6'],
      scale: 0.78,
      speed: 1.15,
      params: { wheelSize: 0.72, wheelSeatGlow: 0.65, dust: 10 },
      parts: { sparks: { off: true } },
    },
    redlinePrep: {
      about: 'Drag-strip redline dyno prep: crimson-steel drums, five-spoke drag wheels, blazing groove arcs and heavy sparks with no floor dust.',
      colors: ['#ff4a3d', '#5c141c', '#ffb833', '#fff4eb'],
      params: { spokes: 5, wheelSeatGlow: 1.75, bayRadius: 2.4, sparks: 32 },
      parts: { dust: { off: true } },
      shake: 1.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
