import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { doodleStar, feltMarker, plasterBandage } from '../../shapes/ambient-cast-signing-doodles.ts';

// Turned 3D plaster cast cylinder with ribbed gauze seams and padded cuffs (centered on Z, tilted horizontally).
const CAST_BODY_LATHE = {
  kind: 'lathe' as const,
  segments: 16,
  profile: [
    [0.195, -0.54],
    [0.2, -0.36],
    [0.188, -0.22],
    [0.193, -0.06],
    [0.18, 0.08],
    [0.183, 0.24],
    [0.17, 0.38],
    [0.166, 0.54],
  ] as const,
};
const CAST_CUFF_L_LATHE = {
  kind: 'lathe' as const,
  segments: 16,
  profile: [
    [0.182, -0.6],
    [0.214, -0.585],
    [0.218, -0.525],
    [0.194, -0.505],
  ] as const,
};
const CAST_CUFF_R_LATHE = {
  kind: 'lathe' as const,
  segments: 16,
  profile: [
    [0.165, 0.505],
    [0.19, 0.525],
    [0.186, 0.585],
    [0.156, 0.6],
  ] as const,
};

type Param =
  | 'loopWidth'
  | 'inkOpacity'
  | 'trailFade'
  | 'loopCount'
  | 'loopHeight'
  | 'castLength'
  | 'penScale'
  | 'inkSpecks';

const DURATION = 1.8;
const s = (sec: number): number => sec / DURATION;

/**
 * Shared builder for normal and reduced-motion plays.
 * In `calm`, the marker draws steadily without jitter or zoom punch while keeping every part and sound.
 */
function buildCastDoodle(fx: Fx<Param>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const own = (part: string): boolean => fx.recoloured(part, true);

  const castLen = fx.p.castLength * k;
  const loops = Math.round(fx.p.loopCount);
  const loopH = fx.p.loopHeight * k;
  const strokeMul = fx.p.loopWidth;
  const inkOp = fx.p.inkOpacity;
  const trailFade = fx.p.trailFade;
  const penSz = fx.p.penScale * k;

  // Per-play variation: drawing direction (+1 left-to-right, -1 right-to-left) and gentle cast angle.
  const wobbleSeed = fx.rand.next() * TAU;
  const dirSign = fx.rand.sign();
  const castTilt = fx.rand.range(-0.18, 0.18);

  const cosT = Math.cos(castTilt);
  const sinT = Math.sin(castTilt);
  // Aligns 2D elevated mesh silhouette (0.5*y + sqrt(0.75)*z) with ground-space ribbon/shape y exactly.
  const castAxisZ = 0.195 * castLen;
  const castMidY = castAxisZ * Math.sqrt(3);

  // Convert local cast coordinates (lx along cast, ly across cast) into world units.
  const toWorld = (lx: number, ly: number): Vec2 => [
    lx * cosT - ly * sinT,
    castMidY + lx * sinT + ly * cosT,
  ];

  // Cursive looping path tucked cleanly inside the plaster cast between both cotton cuffs.
  const spanHalf = castLen * 0.38;
  const loopLocal = (sPos: number): Vec2 => {
    const t = clamp01(sPos);
    // Progressively neater: early loops have loose amplitude wobble; final loop closes cleanly & symmetrically.
    const neat = ease.out(t);
    const maxLoopH = Math.min(loopH, castLen * 0.42);
    const looseWobble = (calm ? 0 : 1 - neat) * 0.16 * maxLoopH * Math.sin(t * loops * TAU * 1.7 + wobbleSeed);
    const loopRadX = (castLen * 0.145) / Math.max(0.75, loops * 0.28) * lerp(1.18, 0.88, neat);
    const loopRadY = maxLoopH * 0.50 * lerp(1.16, 0.88, neat);
    const baseLx = lerp(-spanHalf, spanHalf, t) * dirSign;
    const phase = t * loops * TAU;
    // Cursive e-loop motion: loops backward at top crest, crosses neatly at baseline.
    const lx = baseLx - Math.sin(phase) * loopRadX * dirSign;
    const ly = -0.04 + (0.5 - 0.5 * Math.cos(phase)) * loopRadY * 1.50 - 0.24 * maxLoopH + looseWobble;
    return [lx, ly];
  };
  const loopPath = (sPos: number): Vec2 => {
    const [lx, ly] = loopLocal(sPos);
    return toWorld(lx, ly);
  };
  // Surface height over the curved top crown of the horizontal plaster cast cylinder resting on the floor.
  const castRadiusAt = (lx: number): number =>
    lerp(0.198, 0.17, clamp01((lx / Math.max(castLen * 0.54, 0.01) + 1) * 0.5)) * castLen;
  const surfZAt = (lx: number, ly: number, lift = 0.065): number => {
    const r = castRadiusAt(lx);
    const f = Math.max(-0.92, Math.min(0.92, ly / Math.max(r, 0.05)));
    return castAxisZ + Math.sqrt(Math.max(0.06, 1 - f * f)) * r + lift;
  };
  const loopPath3 = (sPos: number, lift = 0.065, dyOff = 0): Vec3 => {
    const [lx, ly] = loopLocal(sPos);
    const [wx, wy] = toWorld(lx, ly);
    return [wx, wy + dyOff, surfZAt(lx, ly, lift)];
  };

  // Drawing timeline: marker glides across 0.10s -> 0.96s, ink & star finish cleanly before cast closes.
  const drawStart = 0.10;
  const drawDur = 0.86;
  const penProgress = (t: number): number => ease.inOut(clamp01((t - drawStart) / drawDur));

  // 1. Curved gauze-wrapped plaster cast segment (holds full width until ink & star settle).
  const castDur = 1.56;
  const castReveal = flat
    ? keys([0, 0.38], [0.08, 1], [0.84, 1], [0.90, 0.44], [0.91, 0], [1, 0])
    : keys([0, 0.24], [0.08, 1], [0.85, 1], [0.97, 0], [1, 0]);
  const castAlpha = flat ? 1 : keys([0, 0.55], [0.08, 1], [0.84, 1], [0.97, 0], [1, 0]);
  fx.mesh({
    name: 'plasterCast',
    at: 0,
    dur: castDur,
    pos: [0, castMidY, castAxisZ],
    tilt: Math.PI / 2,
    rot: castTilt,
    geometry: CAST_BODY_LATHE,
    size: (u) => castLen * castReveal(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: castAlpha,
    rim: 0.55,
    emissive: soft ? 0.14 : 0,
    fallback: {
      shape: plasterBandage,
      spec: {
        at: 0,
        dur: castDur,
        pos: [0, castMidY],
        size: [castLen * 0.80, castLen * 0.64],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        alpha: castAlpha,
        glow: soft ? 0.22 : 0,
        p: {
          reveal: castReveal,
          tilt: castTilt,
          sheen: (u) => ease.inOut(clamp01((u * castDur - 0.82) / 0.50)),
        },
      },
    },
  });
  fx.mesh({
    name: 'plasterCast',
    at: 0,
    dur: castDur,
    pos: [0, castMidY, castAxisZ],
    tilt: Math.PI / 2,
    rot: castTilt,
    geometry: CAST_CUFF_L_LATHE,
    size: (u) => castLen * castReveal(u),
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: castAlpha,
    rim: 0.65,
    emissive: soft ? 0.2 : 0,
    fallback: 'none',
  });
  fx.mesh({
    name: 'plasterCast',
    at: 0,
    dur: castDur,
    pos: [0, castMidY, castAxisZ],
    tilt: Math.PI / 2,
    rot: castTilt,
    geometry: CAST_CUFF_R_LATHE,
    size: (u) => castLen * castReveal(u),
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: castAlpha,
    rim: 0.65,
    emissive: soft ? 0.2 : 0,
    fallback: 'none',
  });

  // 2. Main felt-tip marker looping ink trail (bold contrasting secondary ink settling to a crisp matte line).
  const inkDur = 1.28;
  const inkW = (0.145 + 0.028 * (castLen / 2.75)) * strokeMul * (0.66 + 0.34 * inkOp) * (pixel ? 1.15 : 1);
  // Higher trailFade dries/recedes the tail earlier.
  const recedeStart = lerp(0.82, 0.58, clamp01((trailFade - 0.45) / 1.3));
  const inkHead = (u: number): number => penProgress(drawStart + u * inkDur);
  const inkTail = (u: number): number => ease.in(clamp01((u - recedeStart) / Math.max(0.14, 0.92 - recedeStart)));
  const inkColor: Role[] = own('inkLoop')
    ? ['primary', 'secondary', 'accent']
    : ['secondary', 'secondary', 'primary'];

  fx.ribbon({
    name: 'inkLoop',
    space: 'ground',
    at: drawStart,
    dur: inkDur,
    path: (sPos) => loopPath3(sPos, 0.065),
    head: inkHead,
    tail: inkTail,
    width: flat
      ? keys([0, inkW], [0.80, inkW * 0.92], [0.88, inkW * 0.55], [0.89, 0], [1, 0])
      : keys([0, inkW], [0.78, inkW * 0.92], [0.96, 0], [1, 0]),
    taper: (sPos) => 0.76 + 0.24 * Math.sin(sPos * Math.PI),
    color: inkColor,
    alpha: flat ? 1 : keys([0, inkOp], [0.76, inkOp * 0.92], [0.96, 0], [1, 0]),
    glow: soft ? 0.30 : 0,
    segments: 56,
  });

  // 3. Glossy wet-ink highlight riding right behind the felt nib and drying into matte ink (paced by trailFade).
  const wetLag = clamp01(0.40 / Math.pow(trailFade, 0.85));
  const wetDur = 1.10;
  const wetW = inkW * 0.56;
  const wetHead = (u: number): number => penProgress(drawStart + u * wetDur);
  const wetTail = (u: number): number => {
    const h = wetHead(u);
    const dryCatchup = ease.in(clamp01((u - 0.68) / 0.24));
    return Math.min(h, lerp(Math.max(0, h - wetLag), h, dryCatchup));
  };
  const wetColor: Role[] = own('wetSheen')
    ? ['primary', 'accent', 'secondary']
    : soft
      ? ['core', 'accent', 'accent']
      : ['accent', 'accent'];

  fx.ribbon({
    name: 'wetSheen',
    space: 'ground',
    at: drawStart,
    dur: wetDur,
    path: (sPos) => loopPath3(sPos, 0.09, inkW * 0.12),
    head: wetHead,
    tail: wetTail,
    width: flat
      ? keys([0, wetW], [0.76, wetW * 0.85], [0.86, 0], [1, 0])
      : keys([0, wetW], [0.76, wetW * 0.82], [0.95, 0], [1, 0]),
    taper: (sPos) => 0.70 + 0.30 * Math.sin(sPos * Math.PI),
    color: wetColor,
    alpha: flat ? 1 : keys([0, 0.95 * inkOp], [0.72, 0.88 * inkOp], [0.95, 0], [1, 0]),
    glow: soft ? 0.82 : 0,
    segments: 48,
  });

  // 4. Chunky tilted felt-tip marker pen whose nib rides exactly on the leading head of the ink loop, then lifts off.
  const penDur = 1.20;
  const penQuad = 1.12 * penSz;
  const penAngle = dirSign > 0 ? -0.50 : 0.50;
  // Offset from nib (0, -0.57) in rotated local space to quad center (0, 0).
  const nibOffX = -Math.sin(penAngle) * (0.57 * penQuad);
  const nibOffY = Math.cos(penAngle) * (0.57 * penQuad);

  fx.shape(feltMarker, {
    name: 'markerPen',
    space: 'ground',
    facing: [0, -0.6, 0.8],
    at: 0.04,
    dur: penDur,
    pos: (u) => {
      const t = 0.04 + u * penDur;
      const p = penProgress(t);
      const [nx, ny, nz] = loopPath3(p, 0.06);
      const touchDown = 1 - ease.outCubic(clamp01(t / 0.10));
      const liftOff = ease.inCubic(clamp01((t - 1.00) / 0.20));
      const liftY = (touchDown * 0.26 + liftOff * 0.56) * penSz;
      const liftX = liftOff * 0.20 * dirSign * penSz;
      return [nx + nibOffX + liftX, ny + nibOffY * 0.8 + liftY * 0.4, nz + nibOffY * 0.6 + liftY * 0.8];
    },
    size: penQuad,
    rot: (u) => {
      const t = 0.04 + u * penDur;
      const tiltNudge = calm ? 0 : Math.sin(t * 9.0) * 0.04 * (1 - clamp01((t - 0.98) / 0.2));
      return penAngle + tiltNudge;
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.4], [0.09, 1], [0.80, 1], [0.96, 0], [1, 0]),
    glow: soft ? 0.35 : 0,
    p: {
      reveal: flat
        ? keys([0, 0.40], [0.09, 1], [0.82, 1], [0.89, 0.42], [0.90, 0], [1, 0])
        : keys([0, 0.3], [0.09, 1], [0.82, 1], [0.96, 0], [1, 0]),
      press: (u) => 1 - clamp01((0.04 + u * penDur - 0.96) / 0.14),
    },
  });

  // 5. Cheerful marker doodle star popping neatly above the final closed loop before the cast closes.
  const [endX, endY, endZ] = loopPath3(1, 0.10);
  const starSize = 0.46 * Math.sqrt(castLen / 2.75) * (0.76 + 0.24 * strokeMul);
  fx.shape(doodleStar, {
    name: 'doodlePop',
    space: 'ground',
    facing: 'upright',
    at: 0.88,
    dur: 0.46,
    pos: [endX - 0.14 * dirSign, endY + 0.36, endZ + 0.28],
    size: starSize,
    color: own('doodlePop') ? 'primary' : 'accent',
    color2: own('doodlePop') ? 'secondary' : 'core',
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.5], [0.18, 1], [0.72, 0.92], [0.96, 0], [1, 0]),
    glow: soft ? 0.65 : 0,
    p: {
      radius: flat
        ? keys([0, 0.26], [0.22, 0.64], [0.72, 0.58], [0.82, 0.30], [0.83, 0], [1, 0])
        : keys([0, 0.14], [0.22, 0.64], [0.76, 0.58], [0.96, 0], [1, 0]),
      width: 0.12,
      rot: calm ? 0.2 : ramp(-0.35, 0.28, ease.outBack),
    },
  });

  // 6. Tiny ink flecks & chalk specks shed by the marker nib along the loop turns, falling under real gravity.
  const speckCount = fx.p.inkSpecks * fx.intensity;
  if (speckCount >= 1) {
    const speckColor: Role[] = own('inkSpecks')
      ? ['primary', 'accent', 'secondary']
      : ['accent', 'primary', 'secondary'];
    const speckSizeOver = flat
      ? keys([0, 0.5], [0.16, 1], [0.70, 0.58], [0.701, 0])
      : keys([0, 0.45], [0.16, 1], [0.70, 0.75], [1, 0]);

    const emitSpecks = (sFrac: number, atTime: number, shareFrac: number): void => {
      const [sx, sy] = loopPath(sFrac);
      fx.sprites({
        name: 'inkSpecks',
        sprite: 'spark',
        at: atTime,
        emit: 0.08,
        count: Math.max(1, Math.round(speckCount * shareFrac)),
        life: [0.26, 0.48],
        from: { shape: 'disc', r: 0.08, at: [sx, sy] },
        dir: Math.PI * 0.5,
        spread: calm ? 1.6 : 2.8,
        speed: calm ? [0.6, 1.3] : [1.1, 2.5],
        drag: 2.0,
        gravity: 6.2,
        size: pixel ? [0.055, 0.085] : [0.055, 0.095],
        aspect: pixel ? 1 : [1.4, 2.4],
        sizeOver: speckSizeOver,
        depthOffset: (p) => -sy + (p.r[3] - 0.5) * 0.55 * p.u,
        color: speckColor,
        alphaOver: flat ? fade(0, 0) : fall(0.45),
        glow: soft ? 0.65 : 0,
      });
    };

    emitSpecks(0.22, 0.30, 0.34);
    emitSpecks(0.58, 0.62, 0.33);
    emitSpecks(0.95, 0.96, 0.33);
  }

  // 7. Soft chalky plaster dust motes drifting lazily upward in the afternoon ward light (buoyant negative gravity).
  const moteCount = Math.max(6, Math.round((7 + 3 * (castLen / 2.75)) * fx.intensity));
  const moteSizeOver = flat
    ? keys([0, 0.48], [0.22, 1], [0.70, 0.58], [0.701, 0])
    : keys([0, 0.38], [0.24, 1], [0.72, 0.80], [1, 0]);
  fx.sprites({
    name: 'plasterMotes',
    sprite: 'mote',
    at: 0.14,
    emit: 0.84,
    count: moteCount,
    life: [0.40, 0.64],
    from: { shape: 'line', from: toWorld(-spanHalf * 0.9, 0.18), to: toWorld(spanHalf * 0.9, 0.18) },
    dir: Math.PI * 0.5,
    spread: calm ? 0.8 : 1.4,
    speed: calm ? [0.3, 0.7] : [0.45, 1.1],
    drag: 2.0,
    gravity: -1.4,
    size: pixel ? [0.065, 0.095] : [0.065, 0.115],
    sizeOver: moteSizeOver,
    depthOffset: (p) => -castMidY + (p.r[3] - 0.5) * 1.1,
    color: own('plasterMotes') ? ['primary', 'secondary'] : ['primary', 'accent', 'secondary'],
    alphaOver: flat ? fade(0, 0) : fade(0.14, 0.42),
    glow: soft ? 0.5 : 0,
  });

  // Gentle warm ward light over the plaster cast.
  fx.light({
    name: 'plasterCast',
    at: 0.04,
    dur: 1.54,
    pos: [0, castMidY + 0.1],
    color: 'primary',
    intensity: keys([0, 0.25], [s(0.25), 0.75], [s(0.98), 1.05], [s(1.36), 0.65], [1, 0]),
    radius: 3.4,
  });

  if (!calm) {
    fx.feel({ at: 1.00, zoom: 0.02 });
  }

  // Cheerful pen-on-plaster audio cues.
  fx.sound('pop', { at: 0.06, pitch: 1.25, volume: 0.42 });
  fx.sound('sweep', { at: 0.16, pitch: 1.15, volume: 0.40 });
  fx.sound('sweep', { at: 0.56, pitch: 1.30, volume: 0.38 });
  fx.sound('sparkle', { at: 1.00, pitch: 1.25, volume: 0.50 });
}

export default defineEffect({
  id: 'ambient.cast-signing-doodles',
  title: 'Cast Signing Doodles',
  category: 'ambient',
  objects: ['plasterCast', 'markerPen'],
  use: 'A felt-tip marker draws looping cursive doodles across a pale plaster cast, leaving a glossy wet trail that dries to a matte finish; place it for friendly sign-offs, recovery or whimsical notes.',
  find: {
    en: [
      'cast signing doodles', 'plaster cast', 'felt tip pen', 'marker doodle', 'cursive loop',
      'signature trail', 'wet ink dry', 'get well cast', 'pen flourish', 'doodle star',
    ],
    zh: ['石膏涂鸦签名', '石膏绷带', '马克笔涂鸦', '水彩笔圆环', '签名线条', '祝早日康复'],
  },
  events: ['ui.confirm', 'checkpoint', 'debuff.clear'],
  kind: 'trace',
  timing: 'once',
  duration: DURATION,
  extent: 2.75,
  extentMax: 4.0,
  center: [0, 0.20],
  source: 'cast-signing-doodles/doodle-loop-plaster-trail',
  params: {
    loopWidth: { default: 1.0, min: 0.50, max: 1.75, about: 'Stroke thickness and boldness of the felt-tip marker loop line.' },
    inkOpacity: { default: 0.92, min: 0.45, max: 1.0, about: 'Richness and opacity of the marker ink stroke against the plaster cast.' },
    trailFade: { default: 1.0, min: 0.45, max: 1.75, about: 'How briskly the glossy wet ink trail dries to matte and recedes behind the nib.' },
    loopCount: { default: 4, min: 2, max: 6, about: 'Number of cursive loops drawn across the plaster, each closing neater than the last.' },
    loopHeight: { default: 0.80, min: 0.44, max: 1.15, about: 'Vertical height of the cursive doodle loops, in units.' },
    castLength: { default: 2.85, min: 1.95, max: 3.65, about: 'Length of the plaster cast segment across which the loops are drawn, in units.' },
    penScale: { default: 1.0, min: 0.60, max: 1.55, about: 'Size of the felt-tip marker pen gliding over the plaster.' },
    inkSpecks: { default: 14, min: 0, max: 30, about: 'Number of tiny ink flecks and chalk specks shed along the loop turns; 0 for none.' },
  },
  variants: {
    cobaltMarker: {
      about: 'Classic thick royal-blue felt marker drawing bold, glossy loops across warm cream plaster.',
      colors: ['#3c7eff', '#18347a', '#ffcf4d', '#eef6ff'],
      params: { loopWidth: 1.55, inkOpacity: 1.0, loopCount: 3, penScale: 1.25 },
    },
    fineGelPen: {
      about: 'A fine-tip rose-magenta pen sketching many tall, tidy loops quickly with quick-drying matte ink.',
      colors: ['#ff4d8d', '#7a1942', '#70f0ff', '#fff0f6'],
      speed: 1.25,
      params: { loopWidth: 0.60, loopCount: 6, loopHeight: 1.05, trailFade: 1.65 },
    },
    pastelDoodle: {
      about: 'A soft mint-and-lavender marker leaving a slow-drying glossy trail and extra chalky flecks.',
      colors: ['#5ee3b8', '#2a5f6e', '#d68cff', '#f2fffb'],
      speed: 0.85,
      params: { trailFade: 0.52, inkOpacity: 0.72, inkSpecks: 26, castLength: 3.25 },
    },
    quickSign: {
      about: 'A compact, brisk two-loop sign-off on a short cast cuff with no loose ink specks.',
      scale: 0.78,
      speed: 1.3,
      params: { loopCount: 2, castLength: 2.0, penScale: 0.80, inkSpecks: 0 },
      parts: { inkSpecks: { off: true } },
    },
    breezyDryCast: {
      about: 'A pale chalky plaster arm drying in a steady side breeze, ink setting matte quickly while dust and specks stream sideways.',
      colors: ['#e6edf2', '#4a7696', '#9bd9ee', '#ffffff'],
      wind: 15,
      speed: 1.1,
      intensity: 1.25,
      params: { trailFade: 1.75, inkOpacity: 0.82, inkSpecks: 24, loopWidth: 0.9, castLength: 3.05 },
    },
  },
  build(fx) {
    buildCastDoodle(fx, false);
  },
  reduced(fx) {
    buildCastDoodle(fx, true);
  },
});
