import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { impactStarRays, rubberBall } from '../../shapes/impact-squash-stretch-bounce-gag.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'squashDepth'
  | 'recoilSpeed'
  | 'ballSize'
  | 'bounceHeight'
  | 'rays'
  | 'ringRadius'
  | 'dust'
  | 'sparks';

// Total duration is 1.0 s: 15 exact frames in toon (15 fps) and 12 exact frames in pixel (12 fps).
const DURATION = 1.0;
// Moment the falling ball strikes the table and begins its pancake squash, in seconds.
const HIT = 0.14;
// Moment the squashed pancake snaps upward into a tall rebound stretch, in seconds.
const LAUNCH = 0.27;
// Extra quad headroom for soft shockwave rings so their glow never clips into flat quad edges.
const ROOM = 1.16;
const UP = Math.PI / 2;

/** Volume-conserving squash-and-stretch factors (sx, sy) and floor-flattening over the ball's lifetime. */
function ballPose(
  t: number,
  squashDepth: number,
  recoilSpeed: number,
  calm: boolean,
): { sx: number; sy: number; flat: number } {
  const depth = calm ? squashDepth * 0.68 : squashDepth;
  const snap = calm ? 0.85 : recoilSpeed;

  if (t < HIT) {
    // Falling smear: vertically stretched teardrop accelerating toward the table.
    const f = ease.in(clamp01(t / HIT));
    const sy = 1.08 + (0.58 * Math.min(1.4, snap)) * f;
    return { sx: 1 / Math.sqrt(sy), sy, flat: 0 };
  }
  if (t < LAUNCH) {
    // Pancake squash: flattens sharply into a ridiculously wide, thin rubber disc with a flat bottom.
    const s = clamp01((t - HIT) / (LAUNCH - HIT));
    const bell = Math.sin(s * Math.PI);
    const peak = ease.outCubic(clamp01(s / 0.38)) * (1 - 0.15 * ease.in(clamp01((s - 0.58) / 0.42)));
    const p = Math.max(bell * 0.88, peak);
    const sx = 1 + 1.18 * depth * p;
    const sy = Math.max(0.24, 1 / (1 + 2.35 * depth * p));
    return { sx, sy, flat: p };
  }
  // Elastic rebound: snaps tall immediately off the table, then jelly-wobbles wide -> tall -> round.
  const r = Math.max(0, t - LAUNCH);
  const decay = Math.exp(-r * (3.6 + 1.4 * snap));
  const freq = (calm ? 1.2 : 1.95) * snap;
  const osc = Math.cos(r * TAU * freq) * decay;
  const stretchAmt = (0.76 + 0.26 * depth) * (calm ? 0.62 : 1);
  const sy = Math.max(0.52, Math.min(1.96, 1 + stretchAmt * osc));
  const sx = Math.max(0.50, Math.min(1.85, 1 / Math.sqrt(sy)));
  return { sx, sy, flat: 0 };
}

/** Vertical height of the ball's contact bottom above the table (y = 0) over time t. */
function ballLift(t: number, bounceHeight: number, recoilSpeed: number, calm: boolean): number {
  if (t < HIT) {
    const f = clamp01(t / HIT);
    return bounceHeight * 0.96 * (1 - ease.in(f));
  }
  if (t < LAUNCH) return 0;
  // Rise smoothly into a high buoyant apex where the ball jelly-wobbles and pops out cleanly without an awkward mid-shrink drop.
  const r = clamp01((t - LAUNCH) / 0.52);
  const climb = ease.outCubic(clamp01(r / (0.68 / Math.max(0.75, Math.min(1.35, recoilSpeed)))));
  const settleDip = 0.14 * Math.sin(clamp01((r - 0.52) / 0.48) * Math.PI * 0.65) * (r > 0.52 ? 1 : 0);
  const peakH = bounceHeight * (0.72 + 0.14 * recoilSpeed) * (calm ? 0.78 : 1);
  return Math.max(0, peakH * (climb - settleDip));
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const depth = fx.p.squashDepth;
  const recoil = fx.p.recoilSpeed;
  const B = fx.p.ballSize;
  const H = fx.p.bounceHeight;
  const rays = Math.round(fx.p.rays);
  const ringR = fx.p.ringRadius;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const puffScale = 1 / Math.sqrt(chunk);

  // ---- 1. Ground impact shockwave rings racing across the table grain at pancake impact HIT
  const waveSize = ringR * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'dustRing',
      space: 'ground',
      at: HIT,
      dur: 0.42,
      size: waveSize,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.24, 0.94, ease.outCubic),
        width: keys([0, 0.14 * Math.sqrt(chunk)], [0.22, 0.115 * Math.sqrt(chunk)], [0.84, 0]),
      },
    });
    fx.shape(solidRing, {
      name: 'dustRing',
      space: 'ground',
      at: HIT + 0.05,
      dur: 0.34,
      size: waveSize * 0.72,
      color: 'secondary',
      color2: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.2, 0.88, ease.outCubic),
        width: keys([0, 0.1 * Math.sqrt(chunk)], [0.86, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'dustRing',
      space: 'ground',
      at: HIT,
      dur: 0.44,
      size: waveSize * ROOM,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.85,
      alpha: fall(0.22, ease.out),
      p: {
        radius: ramp(0.22 / ROOM, 0.94 / ROOM, ease.outCubic),
        width: ramp(0.15 / ROOM, 0.024 / ROOM, ease.out),
        bloom: 0.8,
      },
    });
    fx.shape(ring, {
      name: 'dustRing',
      space: 'ground',
      at: HIT + 0.05,
      dur: 0.36,
      size: waveSize * 0.72 * ROOM,
      color: 'secondary',
      color2: 'primary',
      glow: 0.55,
      alpha: keys([0, 0.72], [0.24, 0.62], [1, 0]),
      p: {
        radius: ramp(0.18 / ROOM, 0.86 / ROOM, ease.outCubic),
        width: ramp(0.11 / ROOM, 0.02 / ROOM, ease.out),
        bloom: 0.55,
      },
    });
  }

  // ---- 2. Comic radial impact star-lines framing the flattened pancake rim
  const starSize = (0.95 * B + 0.65 * ringR) * k;
  fx.shape(impactStarRays, {
    name: 'starLines',
    at: HIT,
    dur: calm ? 0.34 : 0.28,
    pos: [0, 0.16 * B * k],
    size: starSize,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: flat ? 1 : fall(0.35, ease.out),
    glow: soft ? 0.85 : 0,
    p: {
      rays,
      rot: fx.rand.angle(),
      inner: ramp(0.34, 0.74, ease.outCubic),
      outer: ramp(0.58, 0.96, ease.outExpo),
      width: keys([0, 0.072 * Math.min(1.2, Math.sqrt(chunk))], [0.22, 0.082 * Math.min(1.2, Math.sqrt(chunk))], [0.9, 0]),
    },
  });

  // ---- 3. Cartoon motion smear ribbons: twin downward drop speed lines + twin upward "boing" rebound arcs
  const smearW = (0.18 + 0.09 * B) * k * (pix ? 1.0 : Math.min(1.2, Math.sqrt(chunk)));
  for (const side of [-1, 1] as const) {
    // Crisp cartoon drop speed lines trailing vertically above the falling ball once it picks up speed.
    fx.ribbon({
      name: 'smear',
      at: 0.03,
      dur: HIT + 0.03,
      segments: 14,
      path: (s, u) => {
        const drop = ease.in(u);
        const x = side * (0.34 * B + 0.06 * (1 - s)) * k;
        const yBot = Math.max(0.18, (H * 0.96 - 0.86 * H * drop) * k + 0.25 * B * k);
        const yTop = yBot + (0.62 * H + 0.42 * B) * (0.55 + 0.45 * drop) * k;
        return [x, yTop + (yBot - yTop) * s];
      },
      head: ramp(0.24, 1, ease.out),
      tail: ramp(0, 1, ease.inCubic),
      width: keys([0, smearW * 0.35], [0.35, smearW * 0.72], [0.84, smearW * 0.25], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.7,
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      glow: soft ? 0.8 : 0,
    });
  }

  // Twin symmetrical upward boing-arc ribbons snapping off the wide pancake edges on rebound.
  const arcSpan = (0.66 * B + 0.52 * depth) * k;
  const arcH = (0.58 + 0.82 * H) * k;
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'smear',
      at: LAUNCH - 0.02,
      dur: calm ? 0.36 : 0.30,
      segments: 18,
      path: (s, u) => {
        const lift = ease.outCubic(u);
        const curve = Math.sin(s * Math.PI) * (0.38 + 0.26 * depth) * arcSpan;
        const x = side * (0.70 * arcSpan + curve * (0.68 + 0.45 * lift) - s * 0.36 * arcSpan);
        const y = 0.06 + s * arcH * (0.42 + 0.58 * lift);
        return [x, y];
      },
      head: ramp(0.18, 1, ease.outCubic),
      tail: ramp(0, 1, ease.inCubic),
      width: keys([0, smearW * 0.45], [0.22, smearW * 0.95], [0.74, smearW * 0.36], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.65,
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      glow: soft ? 0.85 : 0,
    });
  }

  // ---- 4. The bouncing, squashing, stretching glossy rubber ball (centerpiece)
  const ballDur = 0.76;
  const ballQuad = (1.68 * B) * k;
  const ballR = 0.39 * ballQuad;

  if (soft) {
    fx.shape(glow, {
      name: 'ball',
      at: HIT - 0.02,
      dur: 0.30,
      pos: [0, 0.22 * B * k],
      size: [(1.2 * B + 0.52 * depth) * k, (0.65 * B + 0.25) * k],
      color: 'primary',
      color2: 'core',
      alpha: keys([0, 0], [0.18, calm ? 0.36 : 0.62], [1, 0]),
      glow: 1,
      p: { power: 1.8 },
    });
  }

  fx.shape(rubberBall, {
    name: 'ball',
    dur: ballDur,
    pos: (u) => {
      const t = u * ballDur;
      const pose = ballPose(t, depth, recoil, calm);
      const lift = ballLift(t, H, recoil, calm) * k;
      // Keep the ball's bottom tangent sitting cleanly at y = lift (dead flat on y = 0 during pancake squash!).
      const halfH = ballR * pose.sy * (1 - 0.24 * pose.flat);
      return [0, lift + halfH];
    },
    size: ballQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.42 : 0,
    alpha: flat ? 1 : keys([0, 0.4], [0.06, 1], [0.80, 0.95], [1, 0]),
    p: {
      sx: (u) => ballPose(u * ballDur, depth, recoil, calm).sx,
      sy: (u) => ballPose(u * ballDur, depth, recoil, calm).sy,
      flat: (u) => ballPose(u * ballDur, depth, recoil, calm).flat,
      stripe: 0.24,
      gloss: 0.92,
      open: (u) => {
        if (u < 0.05) return 0.5 + 0.5 * ease.out(u / 0.05);
        if (u < 0.78) return 1;
        // Brief cheerful pop-up before vanishing cleanly to 0 so flat themes never leave a lone dot.
        const e = clamp01((u - 0.78) / 0.20);
        if (e < 0.25) return 1 + 0.14 * ease.out(e / 0.25);
        return Math.max(0, 1.14 * (1 - ease.in((e - 0.25) / 0.75)));
      },
    },
  });

  // ---- 5. Ring of tabletop dust puffs lifting off the wood grain around the pancake perimeter
  if (fx.p.dust >= 1) {
    const dustSpeed = (1.5 + 0.85 * ringR) * k;
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      at: HIT + 0.01,
      emit: 0.06,
      count: fx.p.dust * n,
      life: [0.3, 0.48],
      from: { shape: 'ring', r: (0.68 + 0.32 * depth) * B * k, at: [0, 0.08 * k] },
      speed: calm ? [dustSpeed * 0.42, dustSpeed * 0.68] : [dustSpeed * 0.56, dustSpeed],
      drag: 3.2,
      gravity: (calm ? 1.4 : 2.6) * k,
      size: [0.22 * puffScale * k, 0.36 * puffScale * k],
      sizeOver: pix
        ? keys([0, 0.5], [0.22, 1], [0.72, 0.84], [1, 0])
        : keys([0, 0.48], [0.26, 1.12], [1, 0.48]),
      rot: [0, TAU],
      spin: [-1.1, 1.1],
      color: ['secondary', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.82,
      alphaOver: pix ? undefined : fade(0.12, 0.44),
      glow: 0.1,
    });
  }

  // ---- 6. Playful cartoon bounce sparks popping outward from the pancake rim with real gravity
  if (fx.p.sparks >= 1) {
    const sparkTop = (4.4 + 1.8 * recoil) * k;
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: HIT + 0.01,
      emit: calm ? 0.06 : 0.03,
      count: fx.p.sparks * n,
      life: [0.2, 0.38],
      from: { shape: 'ring', r: (0.72 + 0.36 * depth) * B * k, at: [0, 0.14 * k] },
      dir: UP,
      spread: 2.65,
      speed: calm ? [sparkTop * 0.36, sparkTop * 0.62] : [sparkTop * 0.58, sparkTop],
      drag: calm ? 2.5 : 2.8,
      gravity: (calm ? 4.8 : 8.8) * k,
      size: [0.072, 0.12],
      aspect: [2.2, 4.0],
      sizeOver: pix ? keys([0, 0.6], [0.16, 1], [0.72, 0.75], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 1,
    });
  }

  // ---- 7. Bounce light, comic feel, and boing audio
  fx.light({
    name: 'light',
    dur: 0.68,
    pos: [0, 0.35 * k],
    color: 'primary',
    radius: (2.6 + ringR) * k,
    intensity: keys([0, 0.2], [HIT / 0.68, calm ? 1.15 : 1.85], [LAUNCH / 0.68, 1.1], [1, 0]),
  });

  fx.feel(calm ? { at: HIT, hitstop: 25 } : { at: HIT, shake: 0.22, hitstop: 35, zoom: 0.04 });
  fx.sound('whoosh', { at: 0.0, volume: 0.45, pitch: 1.35 });
  fx.sound('pop', { at: HIT, volume: 0.85, pitch: 0.78 });
  fx.sound('rise', { at: LAUNCH - 0.02, volume: 0.72, pitch: 1.18 });
}

export default defineEffect({
  id: 'impact.squash-stretch-bounce-gag',
  title: 'Squash Stretch Bounce Gag',
  category: 'impact',
  kind: 'jolt',
  objects: ['ball'],
  source: 'squash-stretch-bounce-gag/pancake-rubber-ball-landing',
  use: 'A cute slapstick landing or comic bounce: a glossy rubber ball drops onto a surface, flattens into a wide pancake disc, and springs back into a tall stretched oval with tabletop dust and impact lines. Place at the landing point.',
  find: {
    en: [
      'squash and stretch',
      'bounce gag',
      'rubber ball',
      'pancake squash',
      'cartoon bounce',
      'boing',
      'slapstick landing',
      'comic impact',
      'smear frame',
    ],
    zh: ['挤压拉伸', '弹性弹跳', '橡皮球落地', '卡通拍扁', '喜剧弹跳', '速度线'],
  },
  events: ['land', 'land.heavy', 'jump'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  // At ringRadius 2.8 with ROOM 1.16 the ground ring reaches 3.25 below origin (3.75 below center y = 0.5),
  // and at ballSize 1.3 + bounceHeight 2.3 + recoilSpeed 1.8 the stretched rebounding ball reaches ~4.0 above center.
  extentMax: 4.5,
  center: [0, 0.5],
  elemental: true,
  params: {
    squashDepth: {
      default: 0.82,
      min: 0.3,
      max: 1.0,
      about: 'How flat and wide the rubber ball pancakes on impact: 0.3 is a firm tap, 1 flattens into a wide comic disc.',
    },
    recoilSpeed: {
      default: 1.15,
      min: 0.65,
      max: 1.8,
      about: 'How briskly and elastically the flattened ball snaps upward into a stretched oval and wobbles.',
    },
    ballSize: {
      default: 0.88,
      min: 0.45,
      max: 1.3,
      about: 'Radius scale of the rubber ball and its squash-stretch silhouette in units.',
    },
    bounceHeight: {
      default: 1.45,
      min: 0.7,
      max: 2.3,
      about: 'How high the rubber ball drops from and rebounds into the air, in units.',
    },
    rays: {
      default: 10,
      min: 5,
      max: 16,
      about: 'Number of comic impact star-lines snapping outward around the landing; rounded to a whole number.',
    },
    ringRadius: {
      default: 1.85,
      min: 0.9,
      max: 2.8,
      about: 'Radius the ground impact shock ring and dust spread reach across the surface, in units.',
    },
    dust: {
      default: 16,
      min: 0,
      max: 32,
      about: 'How many soft tabletop dust puffs lift off the surface around the pancake rim; 0 for none.',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 34,
      about: 'How many playful bounce sparks pop outward from the landing rim; 0 for none.',
    },
  },
  variants: {
    jellySplat: {
      about: 'A heavy lime-gelatin splat: extra-flat pancake squash, slow elastic jelly wobble and a thick puff of dust.',
      colors: ['#63e657', '#1f7a38', '#ffe047', '#f0ffdb'],
      speed: 0.82,
      params: { squashDepth: 1.0, recoilSpeed: 0.75, ballSize: 1.05, dust: 26, sparks: 8 },
    },
    superball: {
      about: 'A hyper-bouncy neon superball: small, fast, sky-high stretched rebound bursting with bright star sparks and no floor dust.',
      colors: ['#ff3b8d', '#7314a8', '#38e8ff', '#ffffff'],
      speed: 1.3,
      params: { ballSize: 0.58, bounceHeight: 2.2, recoilSpeed: 1.75, rays: 14, sparks: 30 },
      parts: { dust: { off: true } },
      shake: 1.4,
    },
    slapstick: {
      about: 'Big golden-orange slapstick impact: oversized rubber ball flattening wide with maximum comic rays, wide ring and dense dust.',
      colors: ['#ff9c24', '#b83c14', '#ffe84d', '#fff9d9'],
      params: { squashDepth: 0.96, ballSize: 1.15, rays: 16, ringRadius: 2.6, dust: 24, sparks: 22 },
      shake: 1.7,
    },
    softPlop: {
      about: 'A gentle miniature plop: compact ball with shallow squash, low hop, subtle dust and no comic star-lines.',
      scale: 0.75,
      speed: 0.9,
      params: { squashDepth: 0.4, bounceHeight: 0.85, recoilSpeed: 0.85, ringRadius: 1.1, dust: 10, sparks: 6 },
      parts: { starLines: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
