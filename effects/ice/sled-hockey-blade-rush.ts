import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { formingJig, seatRailWeld } from '../../shapes/ice-sled-hockey-blade-rush.ts';

type Params =
  | 'bendRadius'
  | 'metalSheen'
  | 'frameLength'
  | 'tubeWidth'
  | 'bendSpeed'
  | 'joinRing'
  | 'sparks'
  | 'frostMotes';

const DURATION = 1.55;
const UP = Math.PI / 2;

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { bendRadius: R, metalSheen: sheen, frameLength: L, tubeWidth: W, joinRing: joinR,
    bendSpeed, sparks, frostMotes } = fx.p as Record<Params, number>;
  const railHeight = W * k * 0.66;
  const camber = fx.rand.range(0.12, 0.22) * R * k;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const own = (part: string): boolean => fx.recoloured(part, true);

  // Bend completes at bendEnd (0.34..0.82 s), leaving ample hold for the seat-rail join gleam and clean exit before 1.55 s.
  const bendStart = 0.04;
  const bendDur = Math.min(0.76, 0.52 / bendSpeed);
  const bendEnd = bendStart + bendDur;
  const joinX = -L * 0.44;
  const noseCenterX = L * 0.26;
  const exitStart = 1.18;
  const exitEnd = 1.38;

  /** Wall-clock open/close envelope (0 at start, 1 across bend & hold, cleanly 0 by exitEnd). */
  const envAt = (t: number): number => {
    if (t < 0.08) return ease.outCubic(t / 0.08);
    if (t < exitStart) return 1;
    if (t >= exitEnd) return 0;
    const s = 1 - ease.in((t - exitStart) / (exitEnd - exitStart));
    return flat && s < 0.2 ? 0 : Math.max(0, s);
  };

  /** Bend progress (0 = straight stock on bench, 1 = fully bent U-shaped sled frame joined at seat rail). */
  const bendAt = (t: number): number => {
    if (t <= bendStart) return 0;
    if (t >= bendEnd) return 1;
    const p = (t - bendStart) / bendDur;
    return calm ? ease.smooth(p) : ease.outCubic(p);
  };

  /** Join lock progress (0 before bendEnd, snaps to 1 right after the two halves meet at the seat rail). */
  const joinAt = (t: number): number => {
    if (t < bendEnd) return 0;
    return ease.outBack(clamp01((t - bendEnd) / 0.14));
  };

  // ---- 1. Forming jig die, alignment pins and twin skate-blade runners.
  const jigDur = exitEnd;
  const jigHalf = Math.max(L * 0.62, R * 1.65);
  fx.shape(formingJig, {
    name: 'jig', space: 'ground', pos: [0, 0, railHeight * 0.38], dur: jigDur, size: (u) => jigHalf * k * (0.25 + 0.75 * envAt(u * jigDur)),
    color: 'secondary', color2: 'accent', color3: own('jig') ? 'primary' : 'core',
    glow: soft ? 0.68 : 0,
    p: {
      open: (u) => envAt(u * jigDur),
      rad: Math.min(0.44, Math.max(0.14, R / Math.max(jigHalf, 0.5))),
      join: (u) => clamp01(joinAt(u * jigDur)),
      sheen,
    },
  });

  // ---- 2. Twin aluminium tubing halves bending smoothly tangent around the nose jig and meeting at the rear seat rail.
  const frameDur = exitEnd;
  const tubePath = (side: -1 | 1) => (s: number, u: number): [number, number, number] => {
    const t = u * frameDur;
    const b = bendAt(t);
    const maxAng = lerp(0.12, Math.PI / 2, b);
    const rad = lerp(R * 1.12, R, b);
    // Arc section (s in 0..0.38) wraps cleanly around the circular nose forming die of radius R.
    if (s < 0.38) {
      const a = (s / 0.38) * maxAng;
      return [noseCenterX + Math.cos(a) * rad, side * Math.sin(a) * rad,
        railHeight + camber * b * (1 + Math.cos(Math.PI * s / 0.38))];
    }
    // Straight rail section leaves the exact geometric tangent of the nose curve with zero kink on either side.
    const rNorm = (s - 0.38) / 0.62;
    const startX = noseCenterX + Math.cos(maxAng) * rad;
    const startY = side * Math.sin(maxAng) * rad;
    const railLen = noseCenterX - joinX;
    const tx = -Math.sin(maxAng);
    const ty = side * Math.cos(maxAng);
    const x = startX + tx * railLen * rNorm;
    const yRaw = startY + ty * railLen * rNorm;
    // Close both frame halves cleanly together at the rear seat rail once the bend completes.
    const tuck = rNorm > 0.8 ? ease.inOut((rNorm - 0.8) / 0.2) * b : 0;
    return [x, yRaw * (1 - 0.96 * tuck), railHeight];
  };

  const frameWidth = (u: number): number => {
    const t = u * frameDur;
    return W * k * envAt(t);
  };
  const frameAlpha = (u: number): number => (envAt(u * frameDur) <= 0.02 ? 0 : 1);

  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'frame', space: 'ground', dur: frameDur,
      path: tubePath(side),
      width: frameWidth,
      taper: (s) => (s < 0.04 ? 0.75 + 0.25 * (s / 0.04) : 1),
      color: soft ? ['core', 'primary', 'primary'] : 'primary',
      alpha: frameAlpha,
      glow: soft ? 0.72 : 0, segments: 24,
    });

    // ---- 3. Sliding metallic highlight racing along the curve as it bends, then settling into a steady gleam.
    const sheenHead = (u: number): number => {
      const t = u * frameDur;
      if (t < bendEnd) return clamp01(0.18 + 0.82 * bendAt(t));
      // After join, expands across the finished frame in a steady gleam.
      return 1;
    };
    const sheenTail = (u: number): number => {
      const t = u * frameDur;
      if (t < bendEnd) return Math.max(0, sheenHead(u) - 0.34);
      // After join, settles back smoothly over the whole curve.
      const after = clamp01((t - bendEnd) / 0.28);
      return lerp(0.66, 0.04, ease.outCubic(after));
    };
    fx.ribbon({
      name: 'sheen', space: 'ground', dur: frameDur,
      path: tubePath(side),
      head: sheenHead,
      tail: sheenTail,
      width: (u) => W * (0.34 + 0.22 * sheen) * k * envAt(u * frameDur),
      taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
      color: own('sheen') ? ['primary', 'accent'] : soft ? ['accent', 'core', 'accent'] : 'accent',
      alpha: frameAlpha,
      glow: soft ? 0.95 : 0, segments: 22,
    });
  }

  // ---- 4. Seat-rail join confirmation ring and metallic weld-lock gleam star.
  const ringDur = Math.min(0.56, exitEnd - bendEnd);
  const ringEdge: Role = own('joinFlash') ? 'primary' : 'core';
  if (flat) {
    fx.shape(solidRing, {
      name: 'joinFlash', at: bendEnd, dur: ringDur, space: 'ground', pos: [joinX, 0, railHeight], size: joinR * k,
      color: 'accent', color2: ringEdge, glow: 0,
      p: { radius: ramp(0.14, 0.86, ease.outCubic), width: ramp(0.14 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'joinFlash', at: bendEnd, dur: ringDur, space: 'ground', pos: [joinX, 0, railHeight], size: joinR * k,
      color: 'accent', color2: ringEdge, alpha: fall(0.18, ease.out), glow: 0.9,
      p: { radius: ramp(0.14, 0.84, ease.outCubic), width: ramp(0.14, 0.02, ease.out) },
    });
  }

  const starDur = Math.min(0.6, exitEnd - bendEnd);
  const starOpen = (u: number): number => {
    if (u < 0.16) return Math.min(1.12, ease.outBack(u / 0.16));
    if (u < 0.72) return 1;
    return Math.max(0, 1 - ease.in((u - 0.72) / 0.25));
  };
  fx.shape(seatRailWeld, {
    name: 'joinFlash', at: bendEnd, dur: starDur, space: 'ground', pos: [joinX, 0, railHeight + W * 0.1],
    size: Math.min(0.75, 0.42 + 0.18 * sheen) * k,
    rot: calm ? 0 : (u) => (1 - ease.outCubic(clamp01(u / 0.3))) * 0.55,
    color: 'accent', color2: 'primary', color3: ringEdge,
    glow: soft ? 0.92 : 0,
    p: { open: starOpen, flash: fall(0.2, ease.out) },
  });

  // ---- 5. Honing & join sparks fanning off the nose curve and seat-rail joint under real gravity.
  const totalSparks = sparks * fx.intensity;
  if (sparks >= 0.5) {
    const sparkColor: Role[] = own('sparks')
      ? ['primary', 'accent']
      : soft ? ['core', 'primary', 'accent'] : ['accent', 'primary'];
    const sparkSizeOver = flat
      ? keys([0, 0.45], [0.16, 1], [0.74, 0.58], [0.78, 0])
      : keys([0, 0.4], [0.16, 1], [0.74, 0.76], [1, 0]);
    const sparkAlpha = flat ? fade(0, 0) : fade(0.05, 0.34);

    // Bending-curve friction sparks fanning off the jig nose during the bend.
    const bendSparkMax = Math.min(0.4, Math.max(0.18, exitEnd - bendStart - 0.1));
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: bendStart + 0.06, emit: bendDur * 0.72,
      count: Math.max(2, Math.round(totalSparks * 0.45)),
      life: [bendSparkMax * 0.55, bendSparkMax],
      from: { shape: 'ring', r: R, at: [noseCenterX, 0] },
      speed: calm ? [1.2, 2.2] : [2.2, 4.2], gravity: 5.2, drag: 2.0,
      size: pixel ? [0.075, 0.12] : [0.065, 0.11], aspect: pixel ? 1 : [2.0, 3.6],
      sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
      space: 'ground', depthOffset: p => railHeight + (0.28 + p.r[3]! * 0.68) * R * Math.sin(Math.PI * p.u),
      color: sparkColor, glow: 0.95,
    });

    // Crisp seat-rail join lock spark burst arcing outward and downward under gravity.
    const joinSparkMax = Math.min(0.52, Math.max(0.22, exitEnd - bendEnd - 0.04));
    fx.sprites({
      name: 'sparks', sprite: 'flare', at: bendEnd, emit: 0.04,
      count: Math.max(3, Math.round(totalSparks * 0.55)),
      life: [joinSparkMax * 0.55, joinSparkMax],
      from: { shape: 'line', from: [joinX, -R * 0.8], to: [joinX, R * 0.8] },
      dir: Math.PI, spread: 2.4, speed: calm ? [1.4, 2.4] : [2.4, 4.5], gravity: 5.8, drag: 1.7,
      size: pixel ? [0.085, 0.135] : [0.09, 0.155],
      rot: pixel ? 0 : [0, 1.5], spin: calm || pixel ? 0 : [-4, 4],
      sizeOver: sparkSizeOver, alphaOver: sparkAlpha,
      space: 'ground', depthOffset: p => railHeight + (0.28 + p.r[3]! * 0.68) * R * Math.sin(Math.PI * p.u),
      color: sparkColor, glow: 0.95,
    });
  }

  // ---- 6. Buoyant frosty metal-polish motes lifting off the gleaming sled frame (negative gravity).
  const moteTotal = frostMotes * fx.intensity;
  if (frostMotes >= 0.5) {
    const moteColor: Role[] = own('frostMotes') ? ['primary', 'accent'] : ['primary', 'secondary'];
    const moteSizeOver = flat
      ? keys([0, 0.45], [0.2, 1], [0.74, 0.6], [0.78, 0])
      : keys([0, 0.35], [0.2, 1], [0.76, 0.78], [1, 0]);
    const moteAlpha = flat ? fade(0, 0) : fade(0.1, 0.34);
    const moteMax = Math.min(0.58, Math.max(0.24, exitEnd - bendEnd - 0.04));

    fx.sprites({
      name: 'frostMotes', sprite: 'mote', at: bendEnd - 0.06, emit: 0.14, count: Math.max(2, Math.round(moteTotal)),
      life: [moteMax * 0.55, moteMax],
      from: { shape: 'box', w: L * 0.95, h: R * 1.6 },
      dir: UP, spread: 1.5, speed: calm ? [0.5, 1.0] : [0.9, 1.8],
      gravity: -2.0, drag: 1.7, wobble: { amp: calm ? 0.04 : 0.16, freq: 1.8 },
      size: pixel ? [0.075, 0.115] : [0.07, 0.115],
      sizeOver: moteSizeOver, alphaOver: moteAlpha,
      space: 'ground', depthOffset: p => railHeight + R * (0.5 + p.r[3]!) * p.u * (calm ? 0.45 : 1),
      color: moteColor, glow: soft ? 0.85 : 0,
    });
  }

  // ---- 7. Workshop reflection light, tactile lock-in feel and layered metal-bend audio.
  fx.light({
    name: 'light', at: bendStart, dur: bendDur, pos: [noseCenterX, 0], color: 'primary',
    intensity: keys([0, 0], [0.5, 1.0], [1, 0.4]), radius: L * 1.8 * k,
  });
  fx.light({
    name: 'light', at: bendEnd, dur: Math.min(0.6, exitEnd - bendEnd), pos: [joinX, 0], color: 'accent',
    intensity: keys([0, 0], [0.16, 1.5], [1, 0]), radius: joinR * 2.4 * k,
  });

  fx.feel({ at: bendEnd, shake: 0.12, zoom: 0.03 });

  fx.sound('sweep', { at: bendStart, pitch: 0.88 + 0.15 * bendSpeed, volume: 0.65 });
  fx.sound('hit', { at: bendEnd, pitch: 1.25, volume: 0.72 });
  fx.sound('sparkle', { at: bendEnd + 0.03, pitch: 1.12, volume: 0.78 });
}

export default defineEffect({
  id: 'ice.sled-hockey-blade-rush',
  title: 'Sled Hockey Blade Rush',
  category: 'ice',
  source: 'sled-hockey-blade-rush/tubing-bend-sled-frame',
  use: 'A gleaming aluminium sled hockey frame bends around its forming jig and locks together at the seat rail with a sliding metallic highlight, twin runner blades and honing sparks.',
  find: {
    en: [
      'sled hockey', 'blade rush', 'tubing bend', 'sled frame', 'ice sled',
      'metal sheen', 'aluminium frame', 'ice runner', 'workshop bend', 'blade gleam',
    ],
    zh: ['雪橇冰球', '冰刀冲刺', '弯管成型', '雪橇车架', '金属光泽', '冰刃锁定'],
  },
  kind: 'pathpulse', objects: ['frame', 'jig'],
  events: ['dash', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  // At max frameLength (2.4), bendRadius (0.85), joinRing (2.0), sparks (36), frostMotes (26).
  extentMax: 4.1,
  elemental: true,
  params: {
    bendRadius: {
      default: 0.58, min: 0.28, max: 0.85,
      about: 'Radius of the curved sled nose bend and circular forming jig die, in units.',
    },
    metalSheen: {
      default: 1, min: 0.3, max: 2.0,
      about: 'Brightness and thickness of the metallic highlight sliding along the curved tubing and finished frame.',
    },
    frameLength: {
      default: 1.95, min: 1.0, max: 2.4,
      about: 'Overall length of the sled frame rails from nose bend to rear seat rail, in units.',
    },
    tubeWidth: {
      default: 0.19, min: 0.08, max: 0.28,
      about: 'Thickness of the bent aluminium frame tubing in units.',
    },
    bendSpeed: {
      default: 1, min: 0.65, max: 1.7,
      about: 'How quickly the aluminium tubing bends around the jig before joining at the seat rail.',
    },
    joinRing: {
      default: 1.25, min: 0.55, max: 2.0,
      about: 'Radius of the bright confirmation ring flashing when both halves join at the seat rail, in units.',
    },
    sparks: {
      default: 16, min: 0, max: 36,
      about: 'Honing and join-lock sparks fanning off the bend curve and seat rail; 0 for none.',
    },
    frostMotes: {
      default: 10, min: 0, max: 26,
      about: 'Fine icy polish motes lifting off the finished sled frame; 0 for none.',
    },
  },
  variants: {
    rinkChrome: {
      about: 'Mirror-bright rink chrome: icy silver-cyan tubing, deep steel-blue jig and crisp frost sparks.',
      colors: ['#8ceeff', '#3a5888', '#e0faff'],
      params: { metalSheen: 1.65, bendRadius: 0.6, sparks: 22, frostMotes: 18 },
    },
    forgeSpark: {
      about: 'Hot workshop metalworking bend in blazing amber-gold and bronze with a heavy shower of sparks.',
      colors: ['#ffae38', '#704432', '#ffe966'],
      params: { metalSheen: 1.8, sparks: 34, joinRing: 1.75, tubeWidth: 0.22 },
      shake: 1.5,
    },
    sprintSled: {
      about: 'A narrow, streamlined racing sled frame: tight nose bend, long sleek rails and fast crisp lock-in.',
      speed: 1.35,
      params: { bendRadius: 0.32, frameLength: 2.25, tubeWidth: 0.11, bendSpeed: 1.6 },
    },
    heavyGuard: {
      about: 'A reinforced wide-nose defensive sled: broad bend radius, thick rails and a wide join ring.',
      params: { bendRadius: 0.8, tubeWidth: 0.26, joinRing: 1.85, sparks: 20 },
    },
    cleanBlueprint: {
      about: 'Just the bending tubing, sliding metallic highlight and jig die with sparks and frost motes switched off.',
      params: { metalSheen: 1.5, bendRadius: 0.56 },
      parts: { sparks: { off: true }, frostMotes: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
