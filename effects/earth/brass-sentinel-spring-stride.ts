import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { mainspringCoils, ratchetGear } from '../../shapes/earth-brass-sentinel-spring-stride.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'coils'
  | 'coilTightness'
  | 'squatDepth'
  | 'releaseSnap'
  | 'springWidth'
  | 'shockRadius'
  | 'sparks'
  | 'dust';

// Total duration is 1.0 s: 15 exact frames in toon (15 fps) and 12 exact frames in pixel (12 fps).
const DURATION = 1.0;
// Moment the compressed mainspring snaps open and launches upward, in seconds.
const SNAP = 0.35;
// Extra quad headroom for soft shockwave rings so their glow never clips into flat quad edges.
const ROOM = 1.18;
const UP = Math.PI / 2;

/** Stepped ratchet click angle during wind-up: 4 crisp mechanical detents, or smooth turn in reduced motion. */
function ratchetAngle(u: number, snapU: number, calm: boolean): number {
  if (u < snapU) {
    const t = u / snapU;
    if (calm) return t * 1.1;
    const steps = 4;
    const s = t * steps;
    const idx = Math.floor(s);
    const frac = s - idx;
    const click = idx + ease.outCubic(clamp01(frac / 0.52));
    return (click / steps) * 1.55;
  }
  const r = (u - snapU) / Math.max(1e-4, 1 - snapU);
  return (calm ? 1.1 : 1.55) - (calm ? 0.9 : 2.35) * ease.outCubic(r);
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const coils = Math.round(fx.p.coils);
  const tight = fx.p.coilTightness;
  const depth = fx.p.squatDepth;
  const snap = fx.p.releaseSnap;
  const W = fx.p.springWidth;
  const shockR = fx.p.shockRadius;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  // Keep dust puffs well-proportioned in flat themes where chunk enlarges marks.
  const puffScale = 1 / Math.sqrt(chunk);

  // ---- 1. Clockwork ratchet collar at the sentinel's stance (ground plane)
  // Winds clockwise in discrete ratchet clicks while the spring squats, then unlocks and flares at SNAP.
  const ratchetDur = 0.72;
  const ratchetSnapU = SNAP / ratchetDur;
  const ratchetSize = (0.98 * W + 0.36) * k;
  const ratchetTeeth = Math.round(8 + coils);
  fx.shape(ratchetGear, {
    name: 'ratchet',
    space: 'ground',
    dur: ratchetDur,
    size: ratchetSize,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.72 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.07, 1], [0.76, 0.9], [1, 0]),
    p: {
      teeth: ratchetTeeth,
      toothH: (u) => {
        if (u < ratchetSnapU) return 0.125;
        const r = (u - ratchetSnapU) / (1 - ratchetSnapU);
        return 0.125 * (1 - ease.in(clamp01((r - 0.32) / 0.62)));
      },
      rot: (u) => ratchetAngle(u, ratchetSnapU, calm),
      radius: (u) => {
        if (u < ratchetSnapU) {
          const t = ease.inOut(u / ratchetSnapU);
          return 0.72 - (0.12 + 0.11 * tight) * t;
        }
        const r = (u - ratchetSnapU) / (1 - ratchetSnapU);
        const pop = (0.72 - (0.12 + 0.11 * tight)) + (0.28 + 0.14 * tight) * ease.outCubic(clamp01(r / 0.35));
        return Math.min(0.84, pop);
      },
      width: (u) => {
        const baseW = Math.max(0.118 * Math.sqrt(chunk), pix ? 0.088 : 0);
        if (u < 0.06) return baseW * (0.45 + 0.55 * (u / 0.06));
        if (u < ratchetSnapU) return baseW * (1 + 0.18 * tight * (u / ratchetSnapU));
        const r = (u - ratchetSnapU) / (1 - ratchetSnapU);
        if (r < 0.32) return baseW * (1.22 - 0.14 * (r / 0.32));
        return baseW * 1.08 * (1 - ease.in(clamp01((r - 0.32) / 0.62)));
      },
      glint: (u) => {
        if (u < ratchetSnapU) return 0.22 + 0.75 * ease.in(u / ratchetSnapU) * tight;
        const r = (u - ratchetSnapU) / (1 - ratchetSnapU);
        return Math.max(0.1, 1 - ease.out(r));
      },
    },
  });

  // ---- 2. Flagstone shockwave rings racing outward along the ground at release SNAP
  const waveSize = shockR * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'shockwave',
      space: 'ground',
      at: SNAP,
      dur: 0.38,
      size: waveSize,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.94, ease.outCubic),
        width: keys([0, 0.14 * Math.sqrt(chunk)], [0.24, 0.12 * Math.sqrt(chunk)], [0.9, 0]),
      },
    });
    fx.shape(solidRing, {
      name: 'shockwave',
      space: 'ground',
      at: SNAP + 0.04,
      dur: 0.32,
      size: waveSize * 0.76,
      color: 'secondary',
      color2: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.15, 0.9, ease.outCubic),
        width: keys([0, 0.1 * Math.sqrt(chunk)], [0.86, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'shockwave',
      space: 'ground',
      at: SNAP,
      dur: 0.4,
      size: waveSize * ROOM,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.85,
      alpha: fall(0.22, ease.out),
      p: {
        radius: ramp(0.16 / ROOM, 0.94 / ROOM, ease.outCubic),
        width: ramp(0.15 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.85,
      },
    });
    fx.shape(ring, {
      name: 'shockwave',
      space: 'ground',
      at: SNAP + 0.04,
      dur: 0.34,
      size: waveSize * 0.76 * ROOM,
      color: 'secondary',
      color2: 'primary',
      glow: 0.55,
      alpha: keys([0, 0.75], [0.25, 0.65], [1, 0]),
      p: {
        radius: ramp(0.14 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: ramp(0.11 / ROOM, 0.02 / ROOM, ease.out),
        bloom: 0.6,
      },
    });
  }

  // ---- 3. Stacked helical brass mainspring coils (the centerpiece)
  // Base collar stays seated at y = 0; top compresses into a tight gleaming stack then snaps tall on launch.
  const coilDur = 0.76;
  const coilSnapU = SNAP / coilDur;
  const coilHalfW = (0.86 * W + 0.34) * k;
  const coilHalfH = (0.54 + 0.56 * snap) * k;
  // Anchor the spring's bottom collar (yBase = -0.86 inside the quad) right onto the flagstones at y = 0.
  const coilPosY = 0.86 * coilHalfH;
  const extendStart = clamp01(0.58 + 0.14 * depth);
  const extendSquat = clamp01(0.55 - (0.18 * depth + 0.07 * tight));
  const extendPeak = 0.95;
  // Keep wires crisp so individual rings stay clearly separated even in chunky pixel art.
  const baseWire = Math.max(0.038, 0.068 - 0.0046 * (coils - 3));

  fx.shape(mainspringCoils, {
    name: 'coils',
    dur: coilDur,
    pos: [0, coilPosY],
    size: [coilHalfW, coilHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.55 : 0,
    alpha: flat ? 1 : keys([0, 0.15], [0.07, 1], [0.78, 0.95], [1, 0]),
    p: {
      coils,
      tilt: 0.10 + 0.05 * tight,
      extend: (u) => {
        if (u < coilSnapU) {
          const t = ease.inOut(u / coilSnapU);
          return extendStart + (extendSquat - extendStart) * t;
        }
        const r = (u - coilSnapU) / (1 - coilSnapU);
        if (calm) {
          return extendSquat + (extendPeak * 0.86 - extendSquat) * ease.outCubic(clamp01(r / 0.45));
        }
        // Explosive snap upward with damped mechanical spring recoil.
        const lift = ease.outExpo(clamp01(r / 0.28));
        const ringOsc = Math.sin(r * TAU * 1.8) * Math.exp(-r * 4.4) * 0.10 * tight;
        return clamp01(extendSquat + (extendPeak - extendSquat) * lift + ringOsc);
      },
      bulge: (u) => {
        if (u < coilSnapU) {
          const t = ease.inOut(u / coilSnapU);
          return 0.05 + (0.34 * tight + 0.06 * depth) * t;
        }
        const r = (u - coilSnapU) / (1 - coilSnapU);
        return (0.34 * tight) * Math.max(0, 1 - ease.outCubic(clamp01(r / 0.24)));
      },
      wire: (u) => {
        const pack = u < coilSnapU ? 1 + 0.12 * tight * ease.in(u / coilSnapU) : 1 + 0.08 * Math.max(0, 1 - (u - coilSnapU) / 0.24);
        // Do not bloat coil wire in pixel art; keep sharp ring gaps.
        const themeScale = pix ? 0.90 : flat ? 1.06 : 1.0;
        return baseWire * pack * themeScale;
      },
      tension: (u) => {
        if (u < coilSnapU) return 0.18 + (0.62 + 0.2 * tight) * ease.in(u / coilSnapU);
        const r = (u - coilSnapU) / (1 - coilSnapU);
        return Math.max(0.1, 1 - ease.out(clamp01(r / 0.72)));
      },
      open: (u) => {
        if (u < 0.06) return 0.45 + 0.55 * ease.out(u / 0.06);
        if (u < 0.80) return 1;
        // Retract briskly to 0 before the layer ends so flat themes leave zero ghost or sliver.
        return Math.max(0, 1 - ease.in(clamp01((u - 0.80) / 0.18)));
      },
    },
  });

  // Brief snap-release mechanical starburst & soft glow at the launch collar.
  if (!calm) {
    fx.shape(burst, {
      name: 'ratchet',
      at: SNAP - 0.01,
      dur: 0.16,
      pos: [0, 0.24 * k],
      size: ramp(0.4 * W * k, (1.05 * W + 0.42 * snap * 0.45) * k, ease.outExpo),
      rot: fx.rand.angle(),
      color: 'accent',
      color2: 'core',
      alpha: flat ? 1 : fall(0.35),
      glow: 0.9,
      p: {
        spikes: Math.min(12, coils + 4),
        sharp: 2.0,
        inner: ramp(0.36, 0.06),
        radius: flat ? keys([0, 0.86], [0.64, 0.92], [1, 0]) : 0.9,
        jitter: 0.3,
      },
    });
  }
  if (soft) {
    fx.shape(glow, {
      name: 'coils',
      at: SNAP - 0.02,
      dur: 0.26,
      pos: [0, 0.55 * k],
      size: [(1.05 * W + 0.45) * k, (0.75 + 0.45 * snap) * k],
      color: 'primary',
      color2: 'core',
      alpha: keys([0, 0], [0.16, calm ? 0.42 : 0.72], [1, 0]),
      glow: 1,
      p: { power: 1.8 },
    });
  }

  // ---- 4. Bold symmetrical spring-launch recoil ribbons whipping upward and outward on release
  const recoilH = (0.95 + 0.88 * snap) * k;
  const recoilSpan = (0.72 * W + 0.42) * k;
  const recoilWidth = (0.2 + 0.06 * snap) * k * (pix ? 1.0 : Math.min(1.22, Math.sqrt(chunk)));
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'recoil',
      at: SNAP,
      dur: calm ? 0.38 : 0.34,
      segments: 20,
      path: (s, u) => {
        const lift = ease.outCubic(u);
        const sweep = Math.sin(s * Math.PI) * (0.38 + 0.24 * tight) * recoilSpan;
        const x = side * (0.56 * recoilSpan + sweep * (0.7 + 0.55 * lift) + s * 0.42 * recoilSpan);
        const y = 0.06 + s * recoilH * (0.48 + 0.52 * lift);
        return [x, y];
      },
      head: ramp(0.16, 1, ease.outCubic),
      tail: ramp(0, 1, ease.inCubic),
      width: keys([0, recoilWidth * 0.45], [0.22, recoilWidth], [0.74, recoilWidth * 0.42], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.65,
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      glow: soft ? 0.85 : 0,
    });
  }

  // ---- 5. Brass gear sparks: ratchet ticks during squat + bright launch fan arcing under real gravity
  if (fx.p.sparks >= 1) {
    const sparkTop = (5.0 + 2.2 * snap) * k;
    // Compression ratchet-tick sparks spitting sideways off the tightening teeth.
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: 0.08,
      emit: 0.22,
      count: Math.max(2, Math.round(fx.p.sparks * 0.28 * n)),
      life: [0.16, 0.25],
      from: { shape: 'ring', r: 0.62 * W * k, at: [0, 0.16 * k] },
      speed: calm ? [1.6 * k, 3.0 * k] : [2.8 * k, 5.2 * k],
      drag: 3.0,
      gravity: 6.5 * k,
      size: [0.065, 0.105],
      aspect: [2.4, 4.0],
      sizeOver: pix ? keys([0, 0.6], [0.18, 1], [0.72, 0.72], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });

    // Main spring-release gear spark fan bursting outward & upward past the shockwave rim, falling under gravity.
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: SNAP,
      emit: calm ? 0.06 : 0.03,
      count: Math.max(3, Math.round(fx.p.sparks * 0.72 * n)),
      life: [0.22, 0.39],
      from: { shape: 'ring', r: 0.72 * W * k, at: [0, 0.28 * k] },
      dir: UP,
      spread: 2.6,
      speed: calm ? [sparkTop * 0.38, sparkTop * 0.64] : [sparkTop * 0.62, sparkTop * 1.08],
      drag: calm ? 2.4 : 2.7,
      gravity: (calm ? 5.2 : 9.6) * k,
      size: [0.075, 0.125],
      aspect: [2.7, 4.8],
      sizeOver: pix ? keys([0, 0.65], [0.14, 1], [0.7, 0.72], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 1,
    });
  }

  // ---- 6. Flagstone shock dust billowing cleanly outward to left & right across the stones
  if (fx.p.dust >= 1) {
    const dustSpeed = (2.15 + 1.05 * shockR) * k;
    const halfDust = Math.max(1, Math.round(fx.p.dust * 0.5 * n));
    for (const side of [-1, 1] as const) {
      fx.sprites({
        name: 'dust',
        sprite: 'puff',
        at: SNAP + 0.01,
        emit: 0.06,
        count: halfDust,
        life: [0.28, 0.45],
        from: { shape: 'box', w: 0.42 * W * k, h: 0.16 * k, at: [side * 0.62 * W * k, 0.06 * k] },
        dir: side > 0 ? 0.38 : Math.PI - 0.38,
        spread: 0.72,
        speed: calm ? [dustSpeed * 0.45, dustSpeed * 0.72] : [dustSpeed * 0.62, dustSpeed],
        drag: 3.4,
        gravity: (calm ? 1.6 : 3.2) * k,
        size: [0.2 * puffScale * k, 0.34 * puffScale * k],
        sizeOver: pix
          ? keys([0, 0.48], [0.22, 1], [0.72, 0.82], [1, 0])
          : keys([0, 0.45], [0.24, 1.08], [1, 0.52]),
        rot: [0, TAU],
        spin: [-1.2, 1.2],
        color: ['secondary', 'primary', 'secondary'],
        alpha: flat ? 1 : 0.85,
        alphaOver: pix ? undefined : fade(0.12, 0.42),
        glow: 0.12,
      });
    }
  }

  // ---- 7. Light, feel, and mechanical audio
  fx.light({
    name: 'light',
    dur: 0.78,
    pos: [0, 0.55 * k],
    color: 'primary',
    radius: (2.8 + shockR) * k,
    intensity: keys([0, 0.25], [SNAP / 0.78 - 0.04, 0.95], [SNAP / 0.78 + 0.03, calm ? 1.35 : 2.1], [1, 0]),
  });

  fx.feel(calm ? { at: SNAP, hitstop: 25 } : { at: SNAP, shake: 0.28, hitstop: 35, zoom: 0.045 });
  fx.sound('charge', { at: 0.02, volume: 0.45, pitch: 0.92 });
  fx.sound('pop', { at: 0.12, volume: 0.28, pitch: 1.48 });
  fx.sound('pop', { at: 0.24, volume: 0.36, pitch: 1.82 });
  fx.sound('heavy', { at: SNAP, volume: 0.85, pitch: 1.14 });
  fx.sound('whoosh', { at: SNAP + 0.02, volume: 0.72, pitch: 1.22 });
}

export default defineEffect({
  id: 'earth.brass-sentinel-spring-stride',
  title: 'Brass Sentinel Spring Stride',
  category: 'earth',
  kind: 'jolt',
  objects: ['ratchet', 'coils'],
  source: 'brass-sentinel-spring-stride/brass-sentinel-mainspring-squat',
  use: 'A clockwork golem or spring-legged automaton compresses its coiled mainspring legs and launches off flagstones in a powerful stride. Place at the character\'s feet.',
  find: {
    en: [
      'brass sentinel',
      'spring stride',
      'mainspring squat',
      'clockwork jump',
      'coil spring',
      'golem launch',
      'ratchet leap',
      'automaton step',
      'flagstone dust',
    ],
    zh: ['黄铜哨兵', '弹簧跨步', '发条蓄力', '齿轮起跳', '傀儡跃起', '石板冲击尘'],
  },
  events: ['jump', 'dash', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  // At shockRadius 3 with ROOM 1.18 the ground shockwave reaches 3.54 below origin (center y = 0.45 -> 3.99),
  // and at releaseSnap 2.4 the top coils, recoil arcs and launched sparks reach about 4.4 above center.
  extentMax: 4.6,
  center: [0, 0.45],
  elemental: true,
  params: {
    coils: {
      default: 5,
      min: 3,
      max: 8,
      about: 'Number of stacked mainspring coil rings in the spring leg; rounded to a whole number.',
    },
    coilTightness: {
      default: 0.72,
      min: 0.25,
      max: 1.0,
      about: 'How tightly the mainspring coils compress, barrel-bulge and gleam at the bottom of the squat.',
    },
    squatDepth: {
      default: 0.7,
      min: 0.25,
      max: 1.1,
      about: 'How deeply the coiled spring squats before releasing; 0.25 is a light crouch, 1.1 compresses near the flagstones.',
    },
    releaseSnap: {
      default: 1.5,
      min: 0.7,
      max: 2.4,
      about: 'Strength and upward reach of the spring-stride launch, scaling coil extension, recoil arcs and spark speed.',
    },
    springWidth: {
      default: 0.75,
      min: 0.45,
      max: 1.2,
      about: 'Width of the clockwork spring stack and toothed ratchet collar in units.',
    },
    shockRadius: {
      default: 1.9,
      min: 0.9,
      max: 3.0,
      about: 'Radius of the flagstone shockwave ring and shock dust spread on release, in units.',
    },
    sparks: {
      default: 18,
      min: 0,
      max: 42,
      about: 'How many brass gear sparks spit during wind-up and burst on launch; 0 for none.',
    },
    dust: {
      default: 14,
      min: 0,
      max: 32,
      about: 'How many flagstone shock dust puffs billow out from the push-off; 0 for none.',
    },
  },
  variants: {
    verdigris: {
      about: 'Oxidised verdigris brass: teal-green patina coils and warm amber gear accents with a dense seven-coil squat and heavy stone dust.',
      colors: ['#45c49e', '#1f5c52', '#e0a943', '#e8fff5'],
      speed: 0.85,
      params: { coils: 7, coilTightness: 0.9, dust: 26, sparks: 14 },
    },
    overclock: {
      about: 'Overclocked mainspring: blazing amber coils snapping high at brisk speed with intense spark spray and no floor dust.',
      colors: ['#ff8c1a', '#a32800', '#ffe359', '#fffbe6'],
      speed: 1.25,
      params: { releaseSnap: 2.2, sparks: 36, shockRadius: 2.5 },
      parts: { dust: { off: true } },
      shake: 1.6,
    },
    quickHop: {
      about: 'A compact scout-automaton hop: a narrow three-coil spring with a quick, short launch and a modest spark pop.',
      scale: 0.72,
      speed: 1.3,
      params: { coils: 3, squatDepth: 0.4, releaseSnap: 1.0, springWidth: 0.55, shockRadius: 1.2, sparks: 10, dust: 6 },
    },
    colossus: {
      about: 'A towering siege-sentinel launch: broad iron-blue coils compressing deep before throwing a wide shockwave and heavy dust.',
      colors: ['#7aa4d6', '#283d59', '#ff9b42', '#eef6ff'],
      speed: 0.78,
      params: { coils: 8, coilTightness: 0.95, squatDepth: 1.05, releaseSnap: 2.0, springWidth: 1.1, shockRadius: 2.8, dust: 28, sparks: 28 },
      shake: 1.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
