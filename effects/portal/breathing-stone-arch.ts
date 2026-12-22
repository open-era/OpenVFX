import { bump, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Paint, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { archDistortion, archWarp, breathWave, stoneArchway } from '../../shapes/portal-breathing-stone-arch.ts';

type Params =
  | 'archWidth'
  | 'archHeight'
  | 'breathAmp'
  | 'breathRate'
  | 'warpStrength'
  | 'waveBands'
  | 'stoneDust'
  | 'riftMotes';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
/** Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps). */
const PERIOD = 2;
/** Opening rise time for the stone archway and spatial distortion to awaken cleanly. */
const OPEN = 0.28;
/** Release duration after stop() so every standing layer and particle collapses with zero ghosts. */
const RELEASE = 0.52;
/** Share of the release by which standing shapes reach zero. */
const GONE = 0.72;

/** Smooth exhale collapse curve over the release. */
function exhaleOut(e: number): number {
  const x = Math.min(1, e / GONE);
  return 1 - ease.inCubic(x);
}

/** Point along the exact inner soffit of the breathing stone archway, s in 0..1 from left base over crown to right base. */
function archContour(s: number, u: number, W: number, H: number, amp: number, rate: number, calm: boolean): Vec2 {
  const b = calm ? 0.3 * Math.sin(u * TAU * rate) : Math.sin(u * TAU * rate);
  const quadW = 1.38 * W;
  const quadH = 1.38 * H;
  const archY = 0.06 * H;
  const rIn = 0.43;
  const springY = 0.08;
  const hBot = 0.76;

  // Unwarped inner arch path in normalized shape uv space, matching stoneArchway exactly.
  let px = 0;
  let py = 0;
  if (s < 0.27) {
    const t = s / 0.27;
    px = -rIn;
    py = -hBot + hBot * t;
  } else if (s <= 0.73) {
    const t = (s - 0.27) / 0.46;
    const ang = Math.PI * (1 - t);
    px = Math.cos(ang) * rIn;
    py = Math.sin(ang) * rIn;
  } else {
    const t = (s - 0.73) / 0.27;
    px = rIn;
    py = -hBot * t;
  }

  const belly = Math.exp(-(((py + 0.14) * 1.55) ** 2));
  const scaleX = 1 + b * amp * (0.82 * belly + 0.3);
  const scaleY = 1 + b * amp * 0.42;
  const uvX = px * scaleX;
  const uvY = springY + py * scaleY + b * amp * 0.1;
  return [uvX * quadW, archY + uvY * quadH];
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.archWidth;
  const H = fx.p.archHeight;
  const amp = (calm ? 0.3 : 1) * fx.p.breathAmp;
  const rate = Math.max(1, Math.min(3, Math.round(fx.p.breathRate)));
  const warp = (calm ? 0.35 : 1) * fx.p.warpStrength;
  const bands = Math.round(fx.p.waveBands);
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const quadW = 1.38 * W;
  const quadH = 1.38 * H;
  const archY = 0.06 * H;

  const breathCycle = (u: number): number => Math.sin(u * TAU * rate);
  const inhale01 = (u: number): number => 0.5 + 0.5 * breathCycle(u);
  const flatCloseSize = (e: number): number => (exhaleOut(e) < 0.34 ? 0 : exhaleOut(e));
  const flatCloseAlpha = (e: number): number => (exhaleOut(e) < 0.34 ? 0 : 1);
  const shrinkOut = { size: keys([0, 1], [0.3, 0]) };

  const dustSize = pix
    ? keys([0, 0.55], [0.22, 1], [0.74, 0.8], [1, 0])
    : keys([0, 0.4], [0.22, 1], [0.76, 0.82], [1, 0.15]);
  const moteSize = pix
    ? keys([0, 0.5], [0.26, 1], [0.74, 0.82], [1, 0])
    : bump(0.45);
  const dustPaint: Paint = 'secondary';
  const motePaint: Paint = ['accent', 'primary', 'core'];

  // ---- 1. Optical scene-image warp bending the backdrop through the breathing arch (`distortion`)
  if (!calm) {
    fx.post(archWarp, {
      name: 'distortion',
      anchored: true,
      at: OPEN,
      fallback: 'none',
      p: {
        width: W,
        height: H,
        strength: 0.062 * warp,
        breath: breathCycle,
        rate,
      },
      close: { alpha: exhaleOut },
    });
  }

  // ---- 2. Soft luminous backdrop aura behind the warped aperture (soft themes only, `distortion`)
  if (soft) {
    fx.shape(glow, {
      name: 'distortion',
      loop: false,
      dur: OPEN,
      pos: [0, archY],
      size: [(u) => W * (0.58 + 0.62 * ease.outCubic(u)), (u) => H * (0.62 + 0.68 * ease.outCubic(u))],
      color: 'secondary',
      color2: 'primary',
      glow: 0.76,
      alpha: (u) => (u < 1 ? 0.26 * Math.min(warp, 1.2) * ease.out(u) : 0),
      p: { power: 1.85 },
    });
    fx.shape(glow, {
      name: 'distortion',
      at: OPEN,
      pos: [0, archY],
      size: [
        (u) => W * (1.16 + 0.16 * amp * breathCycle(u)),
        (u) => H * (1.26 + 0.16 * amp * breathCycle(u)),
      ],
      color: 'secondary',
      color2: 'primary',
      glow: 0.76,
      alpha: (u) => (0.2 + 0.1 * inhale01(u)) * Math.min(warp, 1.25),
      p: { power: 1.85 },
      close: { size: exhaleOut, alpha: exhaleOut },
    });
  }

  // ---- 3. Undulating concentric refraction distortion field inside the arch opening (`distortion`)
  const distBase = { amp, warp, bands, rate, archR: 0.43, bloom: 0.95 };
  fx.shape(archDistortion, {
    name: 'distortion',
    loop: false,
    dur: OPEN,
    pos: [0, archY],
    size: [(u) => quadW * (0.55 + 0.45 * ease.outCubic(u)), (u) => quadH * (0.45 + 0.55 * ease.outCubic(u))],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.74,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...distBase, breath: ramp(-0.6, 0, ease.out) },
  });
  fx.shape(archDistortion, {
    name: 'distortion',
    at: OPEN,
    pos: [0, archY],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.74,
    p: { ...distBase, breath: breathCycle },
    close: flat ? { size: flatCloseSize } : { size: exhaleOut, alpha: exhaleOut },
  });

  // Breathing aperture light paired with `distortion`.
  fx.light({
    name: 'distortion',
    loop: false,
    dur: OPEN,
    pos: [0, archY],
    color: 'primary',
    intensity: ramp(0.15, 0.95 * Math.min(warp, 1.3), ease.out),
    radius: 2.2 * Math.max(W, H) + 0.8,
  });
  fx.light({
    name: 'distortion',
    at: OPEN,
    pos: [0, archY],
    color: 'primary',
    intensity: (u) => (0.72 + 0.42 * inhale01(u)) * Math.min(warp, 1.3),
    radius: 2.2 * Math.max(W, H) + 0.8,
    close: { alpha: exhaleOut },
  });

  // ---- 4. Carved breathing stone archway masonry object (`archway`, listed in `objects`)
  const stoneBase = { amp, warp, archR: 0.43, thickness: 0.24, bloom: 0.9 };
  fx.shape(stoneArchway, {
    name: 'archway',
    loop: false,
    dur: OPEN,
    pos: [0, archY],
    size: [(u) => quadW * (0.74 + 0.26 * ease.outBack(u)), (u) => quadH * (0.68 + 0.32 * ease.outBack(u))],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.34,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...stoneBase, breath: ramp(-0.5, 0, ease.out) },
  });
  fx.shape(stoneArchway, {
    name: 'archway',
    at: OPEN,
    pos: [0, archY],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.34,
    p: { ...stoneBase, breath: breathCycle },
    close: flat ? { size: flatCloseSize } : { size: exhaleOut, alpha: exhaleOut },
  });

  // ---- 5. Luminous breathing arch seam contour tracing the inner doorway (`seamGlow`)
  const seamBaseW = (0.075 + 0.032 * Math.min(warp, 1.3)) * (0.72 + 0.28 * Math.min(chunk, 1.35));
  fx.ribbon({
    name: 'seamGlow',
    loop: false,
    dur: OPEN,
    path: (s, u) => archContour(s, 0, W, H, amp, rate, calm),
    head: ramp(0.5, 1, ease.outCubic),
    tail: ramp(0.5, 0, ease.outCubic),
    width: (u) => (u < 1 ? seamBaseW * ease.out(u) : 0),
    taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary'],
    alpha: 1,
    glow: 0.94,
    segments: 28,
  });
  fx.ribbon({
    name: 'seamGlow',
    at: OPEN,
    path: (s, u) => archContour(s, u, W, H, amp, rate, calm),
    width: (u) => seamBaseW * (0.72 + 0.46 * inhale01(u)),
    taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary'],
    alpha: 1,
    glow: 0.94,
    segments: 28,
    close: { size: flat ? flatCloseSize : exhaleOut, alpha: flat ? flatCloseAlpha : exhaleOut },
  });

  // ---- 6. Expanding arch-shaped breath distortion waves pulsing around the rim (`breathWaves`)
  const waveQuadW = 1.62 * W;
  const waveQuadH = 1.58 * H;
  const waveW = Math.max(0.092 * Math.min(chunk, 1.32), pix ? 0.118 : 0);
  const waveCount = calm ? 1 : 2;
  for (let i = 0; i < waveCount; i += 1) {
    const offset = i / waveCount;
    const waveU = (u: number): number => (u * rate + offset) % 1;
    fx.shape(breathWave, {
      name: 'breathWaves',
      at: OPEN,
      pos: [0, archY],
      size: [waveQuadW, waveQuadH],
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: 0.94,
      alpha: flat ? 1 : (u) => fade(0.14, 0.34)(waveU(u)) * (0.68 + 0.28 * Math.min(warp, 1.2)),
      p: {
        radius: (u) => 0.48 + (0.31 + 0.22 * amp) * ease.out(waveU(u)),
        width: (u) => {
          const t = waveU(u);
          const env = flat ? keys([0, 0], [0.16, 1], [0.7, 0.85], [0.94, 0], [1, 0])(t) : keys([0, 0.4], [0.22, 1], [1, 0.15])(t);
          return waveW * env * (0.8 + 0.24 * Math.min(warp, 1.3));
        },
        warp,
        phase: waveU,
        bloom: 0.92,
      },
      close: flat
        ? {
            size: flatCloseSize,
            p: { width: (e) => 1 / Math.max(exhaleOut(e), 0.34) },
          }
        : { size: exhaleOut, alpha: exhaleOut },
    });
  }

  // Final exhale distortion ring on stop() — finishes cleanly well inside RELEASE.
  fx.shape(breathWave, {
    name: 'breathWaves',
    when: 'stop',
    dur: 0.34,
    pos: [0, archY],
    size: [waveQuadW, waveQuadH],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.95,
    alpha: flat ? 1 : keys([0, 0.85], [0.55, 0.65], [1, 0]),
    p: {
      radius: ramp(0.56, 0.78, ease.outCubic),
      width: keys([0, waveW * 1.1], [0.45, waveW * 0.7], [0.92, 0], [1, 0]),
      warp,
      phase: ramp(0, 0.5),
      bloom: 0.95,
    },
  });

  // ---- 7. Crumbling stone dust tumbling downward off the breathing keystone & soffit under gravity (`stoneDust`)
  if (fx.p.stoneDust > 0) {
    fx.sprites({
      name: 'stoneDust',
      loop: false,
      at: 0.04,
      sprite: 'shard',
      count: Math.max(3, fx.p.stoneDust * 0.45 * k),
      emit: 0.16,
      life: [0.35, 0.6],
      from: { shape: 'arc', r: 0.66 * Math.min(W, H), a0: Math.PI * 0.15, a1: Math.PI * 0.85, at: [0, 0.18 * H] },
      dir: DOWN,
      spread: 0.8,
      speed: [0.16, 0.48],
      gravity: 2.35,
      drag: 0.85,
      size: [0.075, 0.125],
      sizeOver: dustSize,
      spin: calm ? 0 : [-3.2, 3.2],
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      color: dustPaint,
      glow: 0.32,
    });
    // Sustained stone grit falling from the breathing crown (max life 1 s divides PERIOD = 2 s).
    fx.sprites({
      name: 'stoneDust',
      sprite: 'shard',
      rate: fx.p.stoneDust * n,
      life: [0.5, 1],
      from: { shape: 'arc', r: 0.66 * Math.min(W, H), a0: Math.PI * 0.15, a1: Math.PI * 0.85, at: [0, 0.18 * H] },
      dir: DOWN,
      spread: 0.72,
      speed: [0.14, 0.42],
      gravity: 2.25,
      drag: 0.88,
      wobble: calm ? undefined : { amp: 0.08 * W, freq: 1.5 },
      size: [0.072, 0.122],
      sizeOver: dustSize,
      spin: calm ? 0 : [-2.8, 2.8],
      alphaOver: pix ? undefined : fade(0.1, 0.32),
      color: dustPaint,
      glow: 0.32,
      close: shrinkOut,
    });
  }

  // ---- 8. Buoyant distortion motes drifting upward through the warped doorway (`riftMotes`)
  if (fx.p.riftMotes > 0) {
    fx.sprites({
      name: 'riftMotes',
      sprite: 'mote',
      rate: fx.p.riftMotes * n,
      life: [0.55, 1],
      from: { shape: 'box', w: 0.92 * W, h: 1.15 * H, at: [0, -0.06 * H] },
      dir: UP,
      spread: 1.1,
      speed: [0.2, 0.5],
      gravity: -1.2,
      drag: 0.92,
      wobble: calm ? undefined : { amp: 0.14 * W, freq: 1.7 },
      size: [0.076, 0.138],
      sizeOver: moteSize,
      alphaOver: pix ? undefined : bump(0.42),
      color: motePaint,
      glow: 0.95,
      close: shrinkOut,
    });
    // Crisp final burst of motes exhaled on stop() — finishes cleanly inside RELEASE.
    fx.sprites({
      name: 'riftMotes',
      when: 'stop',
      sprite: 'flare',
      count: Math.max(3, fx.p.riftMotes * 0.4 * k),
      emit: 0.05,
      life: [0.16, 0.26],
      from: { shape: 'ring', r: 0.52 * Math.min(W, H), at: [0, archY] },
      speed: [0.55, 1.25],
      gravity: -0.9,
      drag: 2.2,
      size: [0.072, 0.128],
      sizeOver: keys([0, 1], [0.58, 0.8], [1, 0]),
      spin: calm ? 0 : [-2.5, 2.5],
      alphaOver: pix ? undefined : fade(0.05, 0.26),
      color: motePaint,
      glow: 1,
    });
  }

  // ---- Audio and subtle breathing camera feel
  fx.sound('portal', { volume: 0.45, pitch: 0.78 });
  fx.sound('charge', { loop: true, volume: 0.18, pitch: 0.56 });
  fx.sound('whoosh', { when: 'stop', volume: 0.38, pitch: 0.65 });
  if (!calm) {
    fx.feel({ zoom: 0.01 });
    fx.feel({ when: 'stop', zoom: 0.008 });
  }
}

export default defineEffect({
  id: 'portal.breathing-stone-arch',
  title: 'Breathing Stone Arch Distortion',
  category: 'portal',
  kind: 'shimmer',
  objects: ['archway'],
  use: 'An uncanny stone archway breathes and warps space inside its opening: place centred on an eldritch doorway, temple gate, or spatial anomaly while it pulses until closed.',
  find: {
    en: [
      'breathing stone arch distortion',
      'breathing stone arch',
      'stone arch distortion',
      'warping stone archway',
      'living stone portal',
      'eldritch archway shimmer',
      'breathing masonry warp',
      'stone gate refraction',
      'pulsing stone arch',
      'temple doorway mirage',
    ],
    zh: ['呼吸石拱门扭曲', '呼吸石拱门', '石拱门空间扭曲', '石门折射波纹', '活体石拱传送门', '古石拱幻象'],
  },
  events: ['portal.open', 'teleport.gate', 'spawn.portal', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  center: [0, 0.06],
  extentMax: 3.35,
  elemental: true,
  needs: ['scene-image'],
  params: {
    archWidth: {
      default: 1.05,
      min: 0.7,
      max: 1.45,
      about: 'Half-width of the breathing stone archway frame and distorted doorway opening, in units.',
    },
    archHeight: {
      default: 1.25,
      min: 0.85,
      max: 1.65,
      about: 'Half-height of the stone archway from its threshold plinths to its keystone crown, in units.',
    },
    breathAmp: {
      default: 0.18,
      min: 0.04,
      max: 0.3,
      about: 'How strongly the stone blocks swell outward on inhale and compress inward on exhale.',
    },
    breathRate: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Full breathing cycles per 2 s loop; rounded to a whole number so the loop closes cleanly.',
    },
    warpStrength: {
      default: 0.82,
      min: 0.25,
      max: 1.3,
      about: 'Intensity of the concentric refraction distortion ripples and optical lensing inside the arch.',
    },
    waveBands: {
      default: 4,
      min: 2,
      max: 7,
      about: 'Number of concentric distortion wave bands rippling across the stone arch aperture.',
    },
    stoneDust: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Falling stone grit particles shaken loose from the breathing keystone under gravity per second; 0 for none.',
    },
    riftMotes: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Buoyant distortion motes rising slowly through the warped arch aperture per second; 0 for none.',
    },
  },
  variants: {
    eldritchRift: {
      about: 'A haunted violet-magenta stone archway with deep spatial warping, rapid wave bands, and swirling motes.',
      colors: ['#b84dff', '#3c166b', '#ff6bd6', '#ffe6ff'],
      params: { breathAmp: 0.24, warpStrength: 1.18, waveBands: 6, riftMotes: 22 },
    },
    ancientRuin: {
      about: 'A weathered sandstone temple arch breathing heavily with amber mortar seams and heavy falling stone grit.',
      colors: ['#d4a46a', '#5c4028', '#78e6b8'],
      params: { archWidth: 1.2, archHeight: 1.38, breathAmp: 0.2, stoneDust: 28, riftMotes: 6 },
      speed: 0.8,
    },
    heatMirage: {
      about: 'A blistering desert stone archway shimmering with rapid golden mirage waves and no falling stone dust.',
      colors: ['#ffae38', '#8a3914', '#fff099'],
      params: { breathRate: 2, warpStrength: 1.15, waveBands: 5, stoneDust: 0, riftMotes: 18 },
      parts: { stoneDust: { off: true } },
    },
    frozenGate: {
      about: 'A tall glacial monolith arch with crisp cyan refraction bands, steady breathing, and drifting frost motes.',
      colors: ['#63dcff', '#21487a', '#d4f8ff'],
      params: { archWidth: 0.88, archHeight: 1.52, breathAmp: 0.1, waveBands: 3, stoneDust: 6, riftMotes: 18 },
    },
    subtleShift: {
      about: 'A narrow corridor stone arch with quiet, eerie breathing distortion and light dust for subtle background tension.',
      params: { archWidth: 0.78, archHeight: 1.0, breathAmp: 0.08, warpStrength: 0.45, waveBands: 3, stoneDust: 6, riftMotes: 5 },
      volume: 0.6,
    },
    templeShadow: {
      about: 'A quiet dark slate temple arch silhouette that swells and eases back like a subtle pulsing shadow.',
      colors: ['#454a66', '#1b1e31', '#6f7599'],
      params: {
        archWidth: 1.18,
        archHeight: 1.42,
        breathAmp: 0.1,
        breathRate: 1,
        warpStrength: 0.28,
        waveBands: 2,
        stoneDust: 0,
        riftMotes: 0,
      },
      parts: {
        distortion: { off: true },
        seamGlow: { off: true },
        breathWaves: { off: true },
        stoneDust: { off: true },
        riftMotes: { off: true },
      },
      speed: 0.55,
      scale: 1.12,
      edge: 0.06,
      glow: 0,
      saturation: 0.65,
      brightness: 0.92,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
