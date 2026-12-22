import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { carveBlade, reedPipe } from '../../shapes/weather-whistle-spiral-gust.ts';

type Params =
  | 'shavingCurl'
  | 'shavingCount'
  | 'reedGloss'
  | 'reedLength'
  | 'gustRadius'
  | 'bladeScale'
  | 'chips'
  | 'glints';

// Total duration of one reed-shaving and whistle-spiral-gust play, in seconds.
const DURATION = 1.65;
const DOWN = -Math.PI / 2;

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const curl = fx.p.shavingCurl;
  const count = Math.round(fx.p.shavingCount);
  const gloss = fx.p.reedGloss;
  const reedLen = fx.p.reedLength;
  const gustR = fx.p.gustRadius * k;
  const bladeS = fx.p.bladeScale * k;
  const chipsCount = fx.p.chips;
  const glintsCount = fx.p.glints;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const chunkDiv = 1 / Math.sqrt(chunk);

  // Carved reed lies slightly left-of-center so the spiral gust spinning off its right mouthpiece fills the frame cleanly.
  const cx = -0.36 * k;
  const cy = -0.22 * k;
  const rx = reedLen * k;
  const reedQuad = rx / 0.76;
  const x0 = cx - rx;
  const y0 = cy - 0.2 * reedQuad;
  const x1 = cx + rx;
  const y1 = cy + 0.2 * reedQuad;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const segLen = Math.hypot(dx, dy);
  const nx = -dy / Math.max(segLen, 1e-4);
  const ny = dx / Math.max(segLen, 1e-4);

  const reedThickUv = Math.max(0.085, Math.min(0.145, 0.115 * Math.min(1.18, Math.sqrt(chunk))));
  const reedRWorld = reedThickUv * reedQuad;

  // ---- 1. Carved whistle reed with progressive beveled shave cut and sliding lamplight gloss
  const reedOpen = (u: number): number => {
    if (u < 0.1) return 0.32 + 0.68 * ease.outBack(u / 0.1);
    if (u > 0.76) {
      const s = 1 - ease.in(clamp01((u - 0.76) / 0.2));
      return flat && s < 0.36 ? 0 : Math.max(0, s);
    }
    return 1;
  };
  fx.shape(reedPipe, {
    name: 'reed',
    at: 0,
    dur: 1.44,
    pos: [cx, cy],
    size: reedQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : fade(0.08, 0.24),
    p: {
      cut: (u) => ease.inOut(clamp01((u - 0.04) / 0.42)),
      gloss,
      thick: reedThickUv,
      open: reedOpen,
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'reed',
      at: 0.04,
      dur: 1.28,
      pos: [cx + 0.15 * rx, cy + 0.12 * reedQuad],
      size: [1.15 * rx, 0.72 * rx],
      color: 'primary',
      color2: 'core',
      alpha: (u) => (0.14 + 0.16 * Math.min(1.6, gloss)) * fade(0.12, 0.35)(u),
      glow: 1,
      p: { power: 1.85 },
    });
  }

  // ---- 2. Curved craftsman's whittling blade dragging along the upper edge of the reed
  const bladeDur = 0.62;
  const bladeOpen = (u: number): number => {
    if (u < 0.14) return 0.32 + 0.68 * ease.outBack(u / 0.14);
    if (u > 0.78) {
      const s = 1 - ease.in((u - 0.78) / 0.22);
      return flat && s < 0.34 ? 0 : Math.max(0, s);
    }
    return 1;
  };
  fx.shape(carveBlade, {
    name: 'blade',
    at: 0.03,
    dur: bladeDur,
    pos: (u) => {
      const s = 0.06 + 0.9 * ease.inOut(u);
      const lift = 0.34 * bladeS * ease.in(clamp01((u - 0.78) / 0.22));
      return [
        x0 + dx * s + nx * (reedRWorld * 1.15 + 0.24 * bladeS + lift),
        y0 + dy * s + ny * (reedRWorld * 1.15 + 0.24 * bladeS + lift),
      ];
    },
    size: bladeS,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.62 : 0,
    alpha: flat ? 1 : fade(0.1, 0.22),
    p: {
      tilt: (u) => -0.42 + 0.36 * u,
      gloss,
      open: bladeOpen,
    },
  });

  // ---- 3. Pale curled reed shavings peeling sequentially off the moving blade and drifting toward the bench
  const shavingW = (0.068 + 0.024 * Math.min(1.6, gloss)) * k * (pix ? 0.94 : Math.min(1.12, Math.sqrt(chunk)));
  for (let i = 0; i < count; i++) {
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const sCut = 0.14 + 0.7 * frac;
    const startAt = 0.07 + 0.35 * frac;
    const dur = 0.92;
    const px0 = x0 + dx * sCut + nx * (reedRWorld * 0.95);
    const py0 = y0 + dy * sCut + ny * (reedRWorld * 0.95);
    const curlDir = i % 2 === 0 ? 1 : -1;
    const baseRadius = (0.35 - 0.095 * clamp01((curl - 0.3) / 1.2)) * k;

    fx.ribbon({
      name: 'shavings',
      at: startAt,
      dur,
      segments: 32,
      path: (s, u) => {
        const driftX = (0.14 + 0.22 * frac) * k * ease.outCubic(u);
        const driftY = (0.34 * Math.sin(u * Math.PI * 0.72) - 0.76 * ease.in(u)) * k;
        const turns = (0.68 + 1.15 * curl) * (calm ? 0.72 : 1.0) * (0.55 + 0.45 * ease.out(u));
        const theta = 1.15 + curlDir * (-s * turns * TAU - u * (calm ? 0.65 : 1.55));
        const r = baseRadius * (1 - 0.62 * s) * (0.48 + 0.52 * ease.outCubic(clamp01(u * 2.1)));
        const ox = px0 + driftX + nx * (0.18 * k * s);
        const oy = py0 + driftY + ny * (0.18 * k * s);
        return [ox + Math.cos(theta) * r, oy + Math.sin(theta) * r];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.34)),
      tail: (u) => ease.inCubic(clamp01((u - 0.36) / 0.64)),
      width: flat
        ? keys([0, shavingW * 0.48], [0.22, shavingW], [0.7, shavingW * 0.56], [0.85, 0], [1, 0])
        : keys([0, shavingW * 0.45], [0.22, shavingW], [0.74, shavingW * 0.52], [0.94, 0], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.6,
      color: i % 2 === 0 ? ['core', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
      alpha: flat ? keys([0, 1], [0.84, 1], [0.86, 0]) : fade(0.06, 0.24),
      glow: soft ? 0.84 : 0,
    });
  }

  // ---- 4. Whistle spiral gust spinning off the notched mouthpiece tip into a rising helical vortex
  const tipX = x1 + 0.04 * k;
  const tipY = y1 + 0.06 * k;
  const gustW = (0.102 + 0.034 * Math.min(1.6, gloss)) * k * (pix ? 0.92 : Math.min(1.12, Math.sqrt(chunk)));
  for (let arm = 0; arm < 3; arm++) {
    const inner = arm === 2;
    const armScale = inner ? 0.62 : 1.0;
    const armW = inner ? gustW * 0.7 : gustW;
    fx.ribbon({
      name: 'gust',
      at: 0.34 + arm * 0.04,
      dur: 1.04,
      segments: 56,
      path: (s, u) => {
        const openU = ease.outCubic(clamp01(u * 1.4));
        const turns = (1.1 + 0.9 * curl) * (calm ? 0.72 : 1.0) * (inner ? 1.25 : 1.0);
        const theta = arm * (TAU / 3) + s * turns * TAU - u * (calm ? 1.15 : 2.35) * TAU;
        const rad = (0.07 * k + gustR * armScale * s * (0.48 + 0.56 * openU)) * (1 - 0.1 * ease.in(u));
        const liftY = (0.24 * k + 0.76 * gustR) * s * (0.35 + 0.65 * ease.out(u));
        const sweepX = 0.22 * gustR * ease.out(u);
        return [tipX + sweepX + Math.cos(theta) * rad, tipY + liftY + Math.sin(theta) * rad * 0.6];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.32)),
      tail: (u) => ease.inCubic(clamp01((u - 0.32) / 0.68)),
      width: flat
        ? keys([0, armW * 0.42], [0.22, armW], [0.68, armW * 0.52], [0.85, 0], [1, 0])
        : keys([0, armW * 0.38], [0.22, armW], [0.72, armW * 0.48], [0.94, 0], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.68,
      color: inner ? ['core', 'accent', 'core'] : arm === 0 ? ['core', 'accent', 'primary'] : ['core', 'primary', 'secondary'],
      alpha: flat ? keys([0, 1], [0.84, 1], [0.86, 0]) : fade(0.08, 0.26),
      glow: soft ? 0.94 : 0,
    });
  }

  // Crisp whistling eddy ring expanding up from the mouthpiece as the spiral gust launches.
  fx.shape(ring, {
    name: 'gust',
    at: 0.38,
    dur: 0.72,
    pos: (u) => [tipX + 0.16 * gustR * u, tipY + (0.14 * k + 0.42 * gustR) * ease.outCubic(u)],
    size: (u) => {
      const s = 0.18 * gustR + 0.78 * gustR * ease.outCubic(u);
      return flat && u > 0.78 ? 0 : s;
    },
    color: 'accent',
    color2: 'core',
    alpha: flat ? keys([0, 1], [0.74, 1], [0.82, 0]) : fade(0.08, 0.42),
    glow: soft ? 0.85 : 0,
    p: { width: keys([0, 0.22], [0.32, 0.14], [0.74, 0.085], [0.86, 0]) },
  });

  // ---- 5. Fine shaved reed chips & dust flakes drifting down toward the bench (real downward gravity!)
  if (chipsCount >= 1) {
    fx.sprites({
      name: 'chips',
      at: 0.06,
      emit: 0.46,
      count: Math.max(3, Math.round(chipsCount * n)),
      sprite: 'mote',
      life: [0.44, 0.82],
      from: { shape: 'line', from: [x0 + dx * 0.1, y0 + dy * 0.1], to: [x1, y1] },
      dir: DOWN + 0.32,
      spread: 1.5,
      speed: calm ? [0.28 * k, 0.78 * k] : [0.42 * k, 1.32 * k],
      drag: 1.75,
      gravity: (calm ? 1.8 : 3.6) * k,
      size: [0.048 * chunkDiv, 0.09 * chunkDiv],
      aspect: [1.3, 2.2],
      sizeOver: pix
        ? keys([0, 0.65], [0.16, 1], [0.72, 0.76], [1, 0])
        : keys([0, 0.42], [0.18, 1], [0.76, 0.75], [1, 0.12]),
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      wobble: calm ? undefined : { amp: 0.1, freq: 2.0 },
      color: ['core', 'primary', 'secondary'],
      glow: 0.8,
    });
  }

  // ---- 6. Lamplight air motes & whistle sparkles lifting into the spiral gust (real negative gravity!)
  if (glintsCount >= 1) {
    fx.sprites({
      name: 'glints',
      at: 0.38,
      emit: 0.4,
      count: Math.max(3, Math.round(glintsCount * n)),
      sprite: 'spark',
      life: [0.4, 0.66],
      from: { shape: 'ring', r: 0.34 * gustR, at: [tipX + 0.12 * gustR, tipY + 0.2 * gustR] },
      dir: Math.PI * 0.44,
      spread: 2.1,
      speed: calm ? [0.65 * k, 1.35 * k] : [1.05 * k, 2.35 * k],
      drag: 2.3,
      gravity: (calm ? -1.1 : -2.2) * k,
      size: [0.038 * chunkDiv, 0.068 * chunkDiv],
      aspect: [1.8, 3.0],
      sizeOver: pix ? keys([0, 0.65], [0.15, 1], [0.72, 0.72], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fade(0.06, 0.38),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 7. Workshop lamplight glow, blade-shave & whistle-gust audio, and tactile release feel
  fx.light({
    name: 'light',
    at: 0.04,
    dur: 1.44,
    pos: [tipX * 0.45, tipY + 0.22 * gustR],
    color: 'accent',
    radius: (1.8 + reedLen + gustR) * k,
    intensity: keys([0, 0.2], [0.28, 0.85 * Math.min(1.5, gloss)], [0.48, 1.25], [1, 0]),
  });

  fx.feel(calm ? { at: 0.4, hitstop: 16 } : { at: 0.4, shake: 0.09, zoom: 0.018 });
  fx.sound('whoosh', { at: 0.06, volume: 0.4, pitch: 1.3 });
  fx.sound('sparkle', { at: 0.38, volume: 0.46, pitch: 1.25 });
  fx.sound('whoosh', { at: 0.42, volume: 0.52, pitch: 0.92 });
}

export default defineEffect({
  id: 'weather.whistle-spiral-gust',
  title: 'Whistle Spiral Gust',
  category: 'weather',
  kind: 'vortex',
  objects: ['reed', 'blade'],
  source: 'whistle-spiral-gust/quillpipe-reed-shaving',
  use: 'A curved blade drags down a green whistle reed, peeling pale lamplight curls that drift toward the bench while the final curl spins off the notched mouthpiece into a rising spiral gust.',
  find: {
    en: [
      'whistle spiral gust',
      'reed shaving',
      'quillpipe',
      'wind spiral',
      'wood curls',
      'whittling blade',
      'flute gust',
      'swirling wind',
      'workshop craft',
    ],
    zh: ['哨音旋风', '削芦苇', '木屑卷', '笛风螺旋', '刻刀削卷', '回旋阵风'],
  },
  events: ['spell.cast', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  // At reedLength 2.1 + gustRadius 1.45 + bladeScale 1.1 the spiral gust and reed span reach ~3.5 units.
  extentMax: 3.6,
  elemental: true,
  params: {
    shavingCurl: {
      default: 0.9,
      min: 0.3,
      max: 1.5,
      about: 'How tightly each peeled reed shaving and the final whistle gust coil into a spiral curl.',
    },
    shavingCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of curled pale reed shavings peeled away along the blade stroke; rounded to a whole number.',
    },
    reedGloss: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Brightness of the lamplight sheen gliding along the freshly shaved whistle reed and peeling curls.',
    },
    reedLength: {
      default: 1.45,
      min: 0.9,
      max: 2.1,
      about: 'Half-length of the carved whistle reed across the workshop bench, in units.',
    },
    gustRadius: {
      default: 0.88,
      min: 0.45,
      max: 1.45,
      about: 'Peak outer radius of the rising spiral wind gust spun off the reed mouthpiece tip, in units.',
    },
    bladeScale: {
      default: 0.84,
      min: 0.5,
      max: 1.25,
      about: 'Size of the curved whittling blade dragging down the reed, in units.',
    },
    chips: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Fine shaved reed chips and dust flakes drifting down toward the bench; 0 for none.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Lamplight air motes and whistle sparkles lifting into the spiral gust; 0 for none.',
    },
  },
  variants: {
    workshopLamp: {
      about: 'Warm amber-lit workshop carving: glossy green-gold reed, slow careful blade draw, tight deep curls and rich settling chips.',
      colors: ['#74d966', '#3d5c32', '#ffba49', '#fffbe6'],
      speed: 0.84,
      params: { shavingCurl: 1.32, shavingCount: 6, reedGloss: 1.55, chips: 38, glints: 10 },
    },
    galeWhistle: {
      about: 'Brisk emerald-cyan wind burst: rapid blade flick, wide sweeping spiral gust spinning high off a compact reed with bright air glints.',
      colors: ['#2be8c8', '#1a5266', '#92ff5e', '#f2ffff'],
      speed: 1.24,
      params: { reedLength: 1.1, gustRadius: 1.38, shavingCurl: 1.2, bladeScale: 0.85, glints: 28, chips: 12 },
    },
    ivoryFlute: {
      about: 'Pale moonlit bone-flute shave: high-gloss silver-ivory sheen, long slender reed, delicate loose curls and no stray dust chips.',
      colors: ['#d4e6ff', '#4b5a7d', '#98b4ff', '#ffffff'],
      params: { reedLength: 1.9, shavingCurl: 0.48, reedGloss: 1.72, gustRadius: 0.72, glints: 18 },
      parts: { chips: { off: true } },
    },
    fallingWoodCurl: {
      about: 'Two honey-colored wood shavings spin down one after the other with a few flecks of sawdust.',
      colors: ['#bd7034', '#673415', '#db9649', '#ffe1a3'],
      speed: 0.78,
      scale: 1.6,
      glow: 0,
      params: { shavingCount: 2, shavingCurl: 1.08, reedLength: 0.9, reedGloss: 1.6, chips: 5, glints: 0 },
      parts: {
        shavings: { size: 2.1 },
        reed: { off: true },
        blade: { off: true },
        gust: { off: true },
        light: { off: true },
      },
    },
    boneSettle: {
      about: 'Pale bone shavings swirl down and settle onto the bench while a shower of small bone chips drifts down with them.',
      colors: ['#e8d6ac', '#7d6743', '#f9ecc9', '#fff7e2'],
      speed: 0.68,
      scale: 1.12,
      glow: 0.3,
      params: { shavingCount: 6, shavingCurl: 0.62, reedGloss: 1.3, chips: 46, glints: 0 },
      parts: {
        reed: { off: true },
        blade: { off: true },
        gust: { off: true },
        light: { off: true },
        shavings: { size: 1.55 },
        chips: { size: 1.2 },
      },
    },
    pocketReed: {
      about: 'Quick compact field-whistle trim: small scale, brisk tempo, chunky two-curl shave and minimal glints.',
      scale: 0.76,
      speed: 1.15,
      params: { reedLength: 1.0, shavingCount: 2, bladeScale: 0.92, gustRadius: 0.62, chips: 14, glints: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
