import { bump, clamp01, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { acousticRing, matEcho, practiceMat, stethoscopeBell } from '../../shapes/energy-stethoscope-sound-ripples.ts';

const DURATION = 1.5;
const TOUCH_T = 0.16;

type Params =
  | 'ringCount'
  | 'ringSpacing'
  | 'ringReach'
  | 'ringWidth'
  | 'bellSize'
  | 'matSize'
  | 'echoGlow'
  | 'glints';

function buildStethoscope(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  const count = calm ? Math.min(2, Math.max(1, Math.round(fx.p.ringCount))) : Math.max(1, Math.min(4, Math.round(fx.p.ringCount)));
  const spacing = fx.p.ringSpacing;
  const reach = fx.p.ringReach;
  const ringW = fx.p.ringWidth;
  const bellSize = fx.p.bellSize;
  const matW = fx.p.matSize;
  const matH = matW * 0.72;
  const glow = fx.p.echoGlow;

  // Bell lowers lightly onto the practice mat over 0 .. TOUCH_T, then rests calmly on the mat.
  const bellY = (t: number): number => {
    if (calm || t >= TOUCH_T) return 0;
    const k = ease.outCubic(clamp01(t / TOUCH_T));
    return lerp(0.32, 0, k);
  };
  const bellZ = (t: number): number => {
    if (calm || t >= TOUCH_T) return 0.12;
    const k = ease.outCubic(clamp01(t / TOUCH_T));
    return lerp(0.32, 0.12, k);
  };

  // Compute start & duration of each successive sound ring so Ring 1 widens, thins and fades before Ring 2 starts!
  const endLimit = flat ? DURATION - 0.14 : DURATION - 0.06;
  const rings: { at: number; dur: number; amp: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const at = TOUCH_T + 0.02 + i * spacing;
    const avail = endLimit - at;
    if (avail > 0.16) {
      const dur = Math.min(0.52, avail);
      // First ring is clearest; each following ring starts from the same spot noticeably fainter.
      const amp = 0.62 ** i;
      rings.push({ at, dur, amp });
    }
  }
  if (rings.length === 0) {
    rings.push({ at: TOUCH_T + 0.02, dur: Math.max(0.3, endLimit - TOUCH_T - 0.02), amp: 1 });
  }

  // Helper: evaluate the currently strongest ring radius & intensity at time t for mat/bell sheen catch-light.
  const activeRingAt = (t: number): { r: number; a: number } => {
    let bestR = 0;
    let bestA = 0;
    for (let i = 0; i < rings.length; i += 1) {
      const rg = rings[i];
      if (rg && t >= rg.at && t <= rg.at + rg.dur) {
        const u = clamp01((t - rg.at) / rg.dur);
        const a = rg.amp * Math.sin(u * Math.PI);
        if (a > bestA) {
          bestA = a;
          bestR = lerp(0.08, reach, ease.outCubic(u));
        }
      }
    }
    return { r: bestR, a: bestA };
  };

  // 1. Rounded classroom practice mat resting beneath the stethoscope bell.
  const matDur = flat ? DURATION - 0.1 : DURATION - 0.05;
  const matHw = matW + 0.24;
  const matHh = matH + 0.22;
  const matOpen = flat
    ? keys([0, 0.58], [0.06, 1], [0.84, 1], [0.92, 0.48], [0.925, 0])
    : keys([0, 0.88], [0.06, 1], [0.88, 1], [1, 0.9]);

  if (!flat) {
    fx.shape(practiceMat, {
      name: 'mat',
      at: 0,
      dur: matDur,
      facing: 'upright',
      pos: [0, -0.02, -0.26],
      size: [matHw, matHh],
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: (u) => 0.45 * fade(0.03, 0.16)(u),
      glow: soft ? 0.16 * Math.min(1.4, glow) : 0.02,
      p: {
        hw: matHw,
        hh: matHh,
        matW,
        matH,
        pulseR: (u) => activeRingAt(u * matDur).r,
        pulseA: (u) => activeRingAt(u * matDur).a * glow,
        open: matOpen,
      },
    });
  }
  fx.shape(practiceMat, {
    name: 'mat',
    at: 0,
    dur: matDur,
    facing: 'upright',
    pos: [0, -0.02, -0.18],
    size: [matHw, matHh],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : fade(0.03, 0.16),
    glow: soft ? 0.25 * Math.min(1.4, glow) : 0.04,
    p: {
      hw: matHw,
      hh: matHh,
      matW,
      matH,
      pulseR: (u) => activeRingAt(u * matDur).r,
      pulseA: (u) => activeRingAt(u * matDur).a * glow,
      open: matOpen,
    },
  });

  // 2. Curved flexible stethoscope tubing with a classic draped clinic U-curve and Y-branch off the stem lug.
  const tubeDur = flat ? DURATION - 0.12 : DURATION - 0.06;
  const tubeColor: readonly Role[] = own('tubing')
    ? ['secondary', 'primary']
    : soft
      ? ['secondary', 'accent', 'primary']
      : ['secondary', 'accent'];
  const tubeW = (flat ? 0.15 : 0.135) * (0.76 + 0.36 * bellSize);
  const tubeHead = flat ? keys([0, 0.6], [0.08, 1], [0.8, 1], [0.9, 0]) : keys([0, 0.8], [0.08, 1], [0.84, 1], [1, 0.2]);
  const tubeWidthCurve = flat
    ? keys([0, tubeW * 0.75], [0.08, tubeW], [0.8, tubeW], [0.89, tubeW * 0.5], [0.9, 0])
    : keys([0, tubeW * 0.8], [0.08, tubeW], [0.84, tubeW], [1, 0]);

  // Main flexible tubing curving smoothly up-right to the Y-junction, then continuing into the left binaural arm.
  const stemEnd = (t: number): [number, number] => {
    const by = bellY(t);
    const sx = bellSize * 0.56;
    const sy = by + bellSize * 0.48;
    return [sx + 0.48 + bellSize * 0.16, sy + 0.44 + bellSize * 0.16];
  };

  fx.ribbon({
    name: 'tubing',
    at: 0,
    dur: tubeDur,
    head: tubeHead,
    tail: 0,
    width: tubeWidthCurve,
    taper: (s) => lerp(0.96, 0.78, s),
    path: (s, u): Vec3 => {
      const t = u * tubeDur;
      const by = bellY(t);
      const bz = bellZ(t);
      const sx = bellSize * 0.56;
      const sy = by + bellSize * 0.48;
      const [jx, jy] = stemEnd(t);
      if (s <= 0.65) {
        const k = s / 0.65;
        return [
          lerp(sx, jx, k) + Math.sin(k * Math.PI) * 0.08,
          lerp(sy, jy, k) - Math.sin(k * Math.PI) * 0.06,
          lerp(bz + 0.06, 0.46, k) + Math.sin(k * Math.PI) * 0.14,
        ];
      }
      const b = (s - 0.65) / 0.35;
      return [jx - b * 0.24 - b * b * 0.08, jy + b * 0.26 + Math.sin(b * Math.PI) * 0.05, lerp(0.46, 0.32, b)];
    },
    color: tubeColor,
    alpha: flat ? 1 : fade(0.04, 0.18),
    glow: soft ? 0.34 : 0.06,
    segments: 18,
  });

  // Symmetrical right binaural arm curving gracefully upward-right from the Y-junction.
  fx.ribbon({
    name: 'tubing',
    at: 0,
    dur: tubeDur,
    head: tubeHead,
    tail: 0,
    width: (u) => tubeWidthCurve(u) * 0.8,
    taper: (s) => lerp(0.95, 0.72, s),
    path: (s, u): Vec3 => {
      const [jx, jy] = stemEnd(u * tubeDur);
      return [jx + s * 0.3 + s * s * 0.04, jy + s * 0.22 + Math.sin(s * Math.PI) * 0.04, lerp(0.46, 0.64, s)];
    },
    color: own('tubing') ? ['secondary', 'primary'] : ['accent', 'primary'],
    alpha: flat ? 1 : fade(0.04, 0.18),
    glow: soft ? 0.34 : 0.06,
    segments: 10,
  });

  // 3. The polished brushed-metal stethoscope chest-piece bell set down lightly on the practice mat.
  const bellDur = flat ? DURATION - 0.1 : DURATION - 0.05;
  const bellQuad = bellSize * (soft ? 1.28 : 1.18);
  const bellScale = flat
    ? keys([0, 0.65], [0.07, 1], [0.83, 1], [0.91, 0.52], [0.915, 0])
    : keys([0, 0.85], [0.08, 1], [0.88, 1], [1, 0.86]);

  fx.shape(stethoscopeBell, {
    name: 'bell',
    at: 0,
    dur: bellDur,
    facing: 'upright',
    pos: (u) => [0, bellY(u * bellDur), bellZ(u * bellDur)],
    size: bellQuad,
    color: 'primary',
    color2: 'secondary',
    color3: own('bell') ? 'primary' : 'core',
    alpha: flat ? 1 : fade(0.03, 0.16),
    glow: soft ? 0.45 * Math.min(1.4, glow) : 0.06,
    p: {
      scale: bellScale,
      facePulse: (u) => {
        const st = activeRingAt(u * bellDur);
        const onFace = clamp01(1 - st.r / Math.max(0.3, bellSize * 1.15));
        return st.a * onFace * glow;
      },
      pulseR: (u) => {
        const st = activeRingAt(u * bellDur);
        return clamp01(st.r / Math.max(0.25, bellSize * 1.1)) * 0.65;
      },
      glow,
    },
  });

  // Soft calm listening light sharing the bell part name for lit hosts.
  fx.light({
    name: 'bell',
    at: TOUCH_T,
    dur: bellDur - TOUCH_T,
    pos: [0, 0],
    color: 'primary',
    radius: reach * 1.35,
    intensity: (u) => 0.72 * glow * fade(0.1, 0.35)(u),
  });

  // 4. Concentric pale acoustic rings spreading across the bell's metal face, widening, thinning and fading!
  const ringQuad = reach * (soft ? 1.18 : 1.12);
  for (let i = 0; i < rings.length; i += 1) {
    const rg = rings[i];
    if (rg) {
      const isFirst = i === 0;
      const wStart = ringW * (isFirst ? 1 : 0.84 * 0.88 ** (i - 1));
      const wEnd = flat ? 0 : ringW * 0.14;
      const rColor: Role = isFirst ? 'primary' : 'accent';
      const rCore: Role = own('faceRipples') ? 'primary' : 'core';
      const rBloom: Role = isFirst ? 'accent' : 'primary';

      fx.shape(acousticRing, {
        name: 'faceRipples',
        at: rg.at,
        dur: rg.dur,
        facing: 'upright',
        pos: [0, 0, 0.22 + i * 0.09],
        size: ringQuad,
        color: rColor,
        color2: rCore,
        color3: rBloom,
        alpha: flat ? 1 : fade(0.05, 0.25),
        glow: soft ? 0.88 * Math.min(1.4, glow) : 0.12,
        p: {
          radius: ramp(0.08, 0.86, ease.outCubic),
          width: ramp(wStart, wEnd, ease.out),
          strength: (u) => rg.amp * glow * (flat ? keys([0, 1], [0.76, 0.75], [0.92, 0])(u) : keys([0, 0.35], [0.14, 1], [0.7, 0.55], [1, 0])(u)),
          glow,
        },
      });
    }
  }

  // 5. Outer harmonic acoustic echo arcs pulsing gently across the practice mat behind the sound rings.
  const firstRing = rings[0];
  if (firstRing) {
    const echoAt = firstRing.at + 0.06;
    const echoDur = Math.max(0.28, Math.min(0.82, (flat ? DURATION - 0.34 : endLimit) - echoAt));
    fx.shape(matEcho, {
      name: 'echoWave',
      at: echoAt,
      dur: echoDur,
      facing: 'upright',
      pos: [0, 0, -0.06],
      size: ringQuad * 1.04,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      alpha: flat ? 1 : fade(0.08, 0.28),
      glow: soft ? 0.58 * Math.min(1.4, glow) : 0.1,
      p: {
        radius: ramp(0.32, 0.88, ease.outCubic),
        width: ramp(ringW * 0.62, flat ? 0 : ringW * 0.14, ease.out),
        strength: (u) => glow * (flat ? keys([0, 0.92], [0.7, 0.72], [0.88, 0])(u) : keys([0, 0], [0.22, 0.85], [0.72, 0.4], [1, 0])(u)),
        rot: calm ? 0.4 : ramp(0.2, 0.9, ease.out),
      },
    });
  }

  // 6. Delicate acoustic shimmer glints lifting softly off the bell rim as the sound rings pass (real buoyant gravity!).
  const totalGlints = Math.max(3, Math.round(fx.p.glints * fx.intensity * (pixel ? 0.7 : 1) * (calm ? 0.55 : 1)));
  const gMain = Math.max(2, Math.round(totalGlints * 0.65));
  const gAcc = Math.max(1, totalGlints - gMain);
  const gAt = TOUCH_T + 0.04;
  const gEmit = Math.min(0.42, Math.max(0.16, (rings.length - 1) * spacing + 0.18));
  const gRemain = Math.max(0.2, endLimit - gAt - gEmit);
  const gSizeOver = flat
    ? keys([0, 0.35], [0.26, 1], [0.7, 0.52], [0.72, 0])
    : bump(0.3);
  const gAlphaOver = flat ? fade(0, 0) : fade(0.12, 0.38);

  fx.sprites({
    name: 'glints',
    sprite: 'mote',
    count: gMain,
    at: gAt,
    emit: gEmit,
    life: [Math.min(0.24, gRemain * 0.65), Math.min(0.46, gRemain)],
    from: { shape: 'ring', r: bellSize * 0.62 },
    depthOffset: (pt) => 0.16 + pt.r[3] * 0.34,
    spread: 0.9,
    speed: [0.35, 0.95],
    drag: 2.8,
    gravity: calm ? -0.55 : -1.35,
    size: pixel ? [0.05, 0.08] : [0.055, 0.095],
    sizeOver: gSizeOver,
    color: own('glints') ? ['primary', 'secondary'] : soft ? ['core', 'primary', 'accent'] : ['primary', 'accent'],
    alpha: soft ? 0.9 : 1,
    alphaOver: gAlphaOver,
    glow: soft ? 0.88 : 0.12,
  });

  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    count: gAcc,
    at: gAt + 0.04,
    emit: gEmit,
    life: [Math.min(0.22, gRemain * 0.6), Math.min(0.42, gRemain)],
    from: { shape: 'ring', r: bellSize * 0.82 },
    depthOffset: (pt) => 0.16 + pt.r[3] * 0.34,
    spread: 1.0,
    speed: [0.28, 0.78],
    drag: 3.0,
    gravity: calm ? -0.45 : -1.15,
    size: pixel ? [0.055, 0.088] : [0.068, 0.118],
    sizeOver: gSizeOver,
    rot: pixel ? 0 : [0, 1.5],
    spin: pixel || calm ? 0 : [-2.2, 2.2],
    color: own('glints') ? ['primary', 'secondary'] : ['accent', 'secondary'],
    alpha: soft ? 0.88 : 1,
    alphaOver: gAlphaOver,
    glow: soft ? 0.85 : 0.12,
  });

  // Gentle clinic acoustic audio & feather-light touchdown feel.
  fx.sound('pop', { at: TOUCH_T, pitch: 0.78, volume: 0.36 });
  fx.sound('heal', { at: TOUCH_T + 0.03, pitch: 1.12, volume: 0.28 });
  for (let i = 0; i < rings.length; i += 1) {
    const rg = rings[i];
    if (rg) {
      fx.sound('sparkle', { at: rg.at, pitch: 1.05 + i * 0.14, volume: 0.42 * rg.amp });
    }
  }
  fx.feel({ at: TOUCH_T, shake: 0.025, zoom: 0.01 });
}

export default defineEffect({
  id: 'energy.stethoscope-sound-ripples',
  title: 'Stethoscope Sound Ripples',
  category: 'energy',
  kind: 'rings',
  objects: ['mat', 'tubing', 'bell'],
  use: 'A brushed-metal stethoscope bell sets down lightly on a practice mat and sends pale acoustic rings widening, thinning and fading across its face. Use for gentle check-ups, acoustic scans, rhythm listening or calm pings.',
  find: {
    en: [
      'stethoscope sound ripples', 'stethoscope bell', 'acoustic ring', 'listening ping',
      'clinic checkup', 'sound wave ripple', 'medical scan', 'soft echo ring',
    ],
    zh: ['听诊器声波', '声波涟漪', '听诊波纹', '柔和回响', '声学扫描', '诊室涟漪'],
  },
  events: ['ui.ready', 'ui.select', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  // At ringReach 2.35, matSize 2.1, bellSize 0.86, echoGlow 1.8.
  extentMax: 2.95,
  elemental: true,
  source: 'stethoscope-sound-ripples/bell-first-listen-ripple',
  params: {
    ringCount: {
      default: 2,
      min: 1,
      max: 4,
      about: 'How many pale acoustic rings spread from the stethoscope bell, each fainter than the one before (rounded to a whole number).',
    },
    ringSpacing: {
      default: 0.48,
      min: 0.2,
      max: 0.62,
      about: 'Time gap in seconds between consecutive sound rings starting from the bell face.',
    },
    ringReach: {
      default: 1.48,
      min: 0.85,
      max: 2.35,
      about: 'How far outward in units the acoustic rings widen across the bell and practice mat.',
    },
    ringWidth: {
      default: 0.11,
      min: 0.055,
      max: 0.2,
      about: 'Initial thickness of the first pale sound ring before it thins as it spreads.',
    },
    bellSize: {
      default: 0.62,
      min: 0.42,
      max: 0.86,
      about: 'Radius of the brushed-metal stethoscope bell in units.',
    },
    matSize: {
      default: 1.52,
      min: 1.05,
      max: 2.1,
      about: 'Half-width of the rounded classroom practice mat beneath the bell, in units.',
    },
    echoGlow: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Brightness of the sound rings, metal face pulse and outer harmonic echo.',
    },
    glints: {
      default: 14,
      min: 4,
      max: 36,
      about: 'Acoustic shimmer motes lifting gently off the bell rim as the rings spread.',
    },
  },
  variants: {
    tripleEcho: {
      about: 'Four tightly spaced pale rings cascading across a wide practice mat with bright harmonic shimmer.',
      params: { ringCount: 4, ringSpacing: 0.2, ringReach: 2.1, echoGlow: 1.55, glints: 28 },
    },
    brassClinic: {
      about: 'A warm antique-brass bell on a soft clinic mat with golden listening rings spreading slowly.',
      colors: ['#f5d27a', '#8c6b48', '#78d4c8', '#fffaf0'],
      params: { bellSize: 0.74, ringWidth: 0.14, echoGlow: 1.35 },
      speed: 0.82,
    },
    clinicalBlue: {
      about: 'A crisp hospital-blue acoustic ping with wide thin rings and no outer harmonic echo brackets.',
      colors: ['#6be0ff', '#2c5ca8', '#a8f8ff', '#ffffff'],
      params: { ringReach: 2.0, ringWidth: 0.075, ringSpacing: 0.46, glints: 20 },
      parts: { echoWave: { off: true } },
    },
    wallEcho: {
      about: 'Four pale sound rings spread across the wall behind them, each fainter than the last.',
      colors: ['#b9e4ee', '#47535f', '#85b6cf', '#eefaff'],
      speed: 0.8,
      params: { ringCount: 4, ringSpacing: 0.22, ringReach: 1.7, ringWidth: 0.115, echoGlow: 1.2 },
      parts: { mat: { off: true }, echoWave: { off: true }, tubing: { off: true }, bell: { off: true }, glints: { off: true } },
    },
    woodPanel: {
      about: 'Three soft honey-coloured ripples spread across a wood-toned panel and fade near its edges.',
      colors: ['#efc78b', '#a26332', '#d9a468', '#ffebbf'],
      speed: 0.72,
      glow: 0.25,
      params: { ringCount: 3, ringSpacing: 0.29, ringReach: 1.28, ringWidth: 0.135, matSize: 1.98, echoGlow: 0.94 },
      parts: {
        mat: { colors: ['#88502a', '#b0743b', '#874d27'] },
        echoWave: { off: true }, tubing: { off: true }, bell: { off: true }, glints: { off: true },
      },
    },
    pocketBell: {
      about: 'A compact paediatric stethoscope bell sending out a single quick, delicate sound ring.',
      scale: 0.78,
      speed: 1.25,
      params: { ringCount: 1, bellSize: 0.48, matSize: 1.15, ringReach: 1.05, glints: 8 },
    },
  },
  build(fx) {
    buildStethoscope(fx, false);
  },
  reduced(fx) {
    buildStethoscope(fx, true);
  },
});
