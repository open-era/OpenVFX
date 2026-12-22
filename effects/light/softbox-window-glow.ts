import { clamp01, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { sashWindowGrid, windowLightShafts } from '../../shapes/light-softbox-window-glow.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'barCount'
  | 'shadowSoftness'
  | 'lightWarmth'
  | 'windowSize'
  | 'beamSlant'
  | 'driftAmount'
  | 'moteRate'
  | 'glintRate';

/** One full slow morning-sun breath: 2 s is 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel). */
const PERIOD = 2;
/** Seconds the opening reveal takes before handing off seamlessly to the standing loop. */
const OPEN = 0.3;
/** Seconds the sustained light takes to draw shut after stop(). */
const RELEASE = 0.65;
/** Window scale fraction inside sashWindowGrid's quad so softbox halos never clip the quad border. */
const WIN_SCALE = 0.68;
/** Quad margin for soft-theme ground pool ring so outer glow never clips the border. */
const RING_ROOM = 1.35;

/** Smoothly draws the window light shut over the release (0 at stop, 1 at end), reaching 0 well before the end. */
function closeShut(flat: boolean): (e: number) => number {
  return (e) => {
    const v = 1 - ease.in(clamp01(e / 0.76));
    return flat && v < 0.25 ? 0 : v;
  };
}

/**
 * Shared builder for normal and reduced-motion plays.
 * In `calm` (reduced motion) mode, the sash slide, beam breath and dust wobble hold still
 * while keeping the sunlit sash grid, soft diagonal shafts, gentle motes, catchlights and sounds.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { shadowSoftness, lightWarmth, windowSize, beamSlant, driftAmount, moteRate, glintRate } = fx.p;
  const barCount = Math.max(1, Math.round(fx.p.barCount));
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const activeDrift = calm ? 0 : driftAmount;
  const breathe = pulse(1);
  const shut = closeShut(flat);
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };

  // Shared parameters for opening and standing window shapes so the hand-off at OPEN is invisible.
  const winQuad = (windowSize / WIN_SCALE) * k;
  const winY = 0.1 * windowSize;
  const winBase = {
    scale: WIN_SCALE,
    bars: barCount,
    softness: shadowSoftness,
    warmth: lightWarmth,
    slant: beamSlant,
    drift: activeDrift,
  };
  const winMain: Role = 'primary';
  const winWarm: Role = own('windowPanes') ? 'secondary' : 'accent';

  const shaftW = windowSize * 1.38 * k;
  const shaftH = windowSize * 1.56 * k;
  const shaftPos: readonly [number, number] = [beamSlant * 0.3 * windowSize, -0.2 * windowSize];
  const shaftBase = {
    bars: barCount,
    slant: beamSlant,
    softness: shadowSoftness,
    warmth: lightWarmth,
    drift: activeDrift,
  };
  const shaftMain: Role = own('lightShafts') ? 'primary' : 'secondary';
  const shaftWarm: Role = own('lightShafts') ? 'secondary' : 'accent';

  // ---- 1. Diagonal volumetric sunbeam shafts pouring through the sash panes toward the floor pool.
  fx.shape(windowLightShafts, {
    name: 'lightShafts',
    loop: false,
    dur: OPEN,
    pos: shaftPos,
    size: [shaftW, shaftH],
    color: shaftMain,
    color2: hot('lightShafts'),
    color3: shaftWarm,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.25 + 0.75 * ease.out(u)) : 0),
    glow: soft ? 0.68 : 0.05,
    p: { ...shaftBase, width: ramp(0.24, 1, ease.outCubic), phase: 0 },
  });
  fx.shape(windowLightShafts, {
    name: 'lightShafts',
    at: OPEN,
    pos: shaftPos,
    size: [shaftW, shaftH],
    color: shaftMain,
    color2: hot('lightShafts'),
    color3: shaftWarm,
    alpha: flat ? 1 : (u) => 0.86 + 0.14 * breathe(u),
    glow: soft ? 0.65 : 0.05,
    p: { ...shaftBase, width: 1, phase: calm ? 0 : ramp(0, 1) },
    close: { size: shut, p: { width: shut } },
  });

  // ---- 2. Ground sunlit floor / cheek bounce pool below the window projection.
  const poolX = beamSlant * 0.34 * windowSize;
  const poolY = -0.92 * windowSize;
  const poolRx = windowSize * 0.96 * k;
  const poolRy = windowSize * 0.42 * k;
  const poolMain: Role = own('floorPool') ? 'primary' : 'secondary';
  const poolEdge: Role = own('floorPool') ? 'secondary' : 'accent';

  if (flat) {
    fx.shape(solidRing, {
      name: 'floorPool',
      loop: false,
      dur: OPEN,
      space: 'ground',
      pos: [poolX, poolY],
      size: [(u) => poolRx * (0.25 + 0.75 * ease.outCubic(u)), (u) => poolRy * (0.25 + 0.75 * ease.outCubic(u))],
      color: poolMain,
      color2: poolEdge,
      glow: 0,
      alpha: (u) => (u < 1 ? 1 : 0),
      p: { radius: 0.78, width: 0.11 * chunk },
    });
    fx.shape(solidRing, {
      name: 'floorPool',
      at: OPEN,
      space: 'ground',
      pos: [poolX, poolY],
      size: [poolRx, poolRy],
      color: poolMain,
      color2: poolEdge,
      glow: 0,
      p: {
        radius: (u) => 0.78 + 0.03 * activeDrift * breathe(u),
        width: 0.11 * chunk,
      },
      close: { size: shut, p: { width: (e) => Math.max(0.25, shut(e)) } },
    });
  } else {
    fx.shape(ring, {
      name: 'floorPool',
      loop: false,
      dur: OPEN,
      space: 'ground',
      pos: [poolX, poolY],
      size: [
        (u) => poolRx * RING_ROOM * (0.25 + 0.75 * ease.outCubic(u)),
        (u) => poolRy * RING_ROOM * (0.25 + 0.75 * ease.outCubic(u)),
      ],
      color: poolMain,
      color2: poolEdge,
      glow: 0.72,
      alpha: (u) => (u < 1 ? 0.72 * ease.out(u) : 0),
      p: { radius: 0.74 / RING_ROOM, width: (0.18 + 0.08 * shadowSoftness) / RING_ROOM, bloom: 0.9 },
    });
    fx.shape(ring, {
      name: 'floorPool',
      at: OPEN,
      space: 'ground',
      pos: [poolX, poolY],
      size: [poolRx * RING_ROOM, poolRy * RING_ROOM],
      color: poolMain,
      color2: poolEdge,
      glow: 0.72,
      alpha: (u) => 0.72 + 0.14 * breathe(u),
      p: {
        radius: (u) => (0.74 + 0.03 * activeDrift * breathe(u)) / RING_ROOM,
        width: (0.18 + 0.08 * shadowSoftness) / RING_ROOM,
        bloom: 0.9,
      },
      close: { size: shut, alpha: shut },
    });
  }

  // ---- 3. Six-pane (or barCount-pane) slanted studio sash window light grid & warm bounce lighting.
  fx.shape(sashWindowGrid, {
    name: 'windowPanes',
    loop: false,
    dur: OPEN,
    pos: [0, winY],
    size: (u) => winQuad * (0.35 + 0.65 * ease.outBack(u)),
    color: winMain,
    color2: hot('windowPanes'),
    color3: winWarm,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.25 + 0.75 * ease.out(u)) : 0),
    glow: soft ? 0.78 : 0.1,
    p: { ...winBase, phase: 0 },
  });
  fx.shape(sashWindowGrid, {
    name: 'windowPanes',
    at: OPEN,
    pos: [0, winY],
    size: winQuad,
    color: winMain,
    color2: hot('windowPanes'),
    color3: winWarm,
    alpha: flat ? 1 : (u) => 0.88 + 0.12 * breathe(u),
    glow: soft ? 0.78 : 0.1,
    p: { ...winBase, phase: calm ? 0 : ramp(0, 1) },
    close: flat ? { size: shut } : { size: shut, alpha: keys([0, 1], [0.7, 0]) },
  });

  fx.light({
    name: 'windowPanes',
    at: OPEN,
    pos: [0, winY],
    color: 'primary',
    intensity: (u) => (0.9 + 0.35 * lightWarmth) * (0.88 + 0.12 * breathe(u)),
    radius: windowSize * 2.6 * k,
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  // ---- 4. Slanted architectural sill-bounce light rays framing the left & right edges of the window beam.
  const rimW = (0.068 + 0.042 * shadowSoftness) * (flat ? Math.sqrt(chunk) : 1) * k;
  const rimSpanX = windowSize * 0.86 * k;
  const rimSpanY = windowSize * 1.02 * k;
  const rimClose = keys([0, 1], [0.42, 0]);
  for (let side = -1; side <= 1; side += 2) {
    const col: Role | readonly Role[] = own('rimSheen')
      ? ['primary', 'secondary']
      : soft
        ? ['secondary', 'accent', hot('rimSheen')]
        : side > 0
          ? 'accent'
          : 'secondary';
    fx.ribbon({
      name: 'rimSheen',
      at: OPEN,
      path: (s, u) => {
        const y = (0.5 - s) * 2 * rimSpanY + winY * 0.35;
        const shift = 0.045 * activeDrift * Math.sin(u * TAU);
        // Parallel slanted edge rays that widen gently as the sunbeam falls toward the floor.
        const fan = 0.9 + 0.2 * s;
        const x = side * rimSpanX * fan + y * beamSlant * 0.42 + shift;
        return [x, y];
      },
      head: 1,
      tail: 0,
      width: (u) => rimW * (0.82 + 0.18 * Math.cos(u * TAU)),
      taper: (s) => Math.sin(s * Math.PI),
      color: col,
      alpha: flat ? 1 : 0.65,
      glow: soft ? 0.78 : 0.08,
      segments: 14,
      close: { size: rimClose, alpha: rimClose },
    });
  }

  // ---- 5. Sunlit studio dust motes drifting lazily through the window shafts (buoyant + settling gravity).
  // Longest life is 1.0 s, dividing PERIOD (2 s) cleanly for exact seamless loops.
  if (moteRate > 0.05) {
    const moteSizeOver = pix
      ? keys([0, 0.35], [0.16, 1], [0.76, 0.8], [1, 0])
      : keys([0, 0.22], [0.16, 1], [0.78, 0.72], [1, 0]);
    const moteAlpha = pix ? undefined : fade(0.14, 0.32);

    // Buoyant warm sunlit dust motes floating gently upward in the window beam.
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: moteRate * 0.62 * n,
      life: [0.65, 1.0],
      from: { shape: 'box', w: windowSize * 1.45, h: windowSize * 1.5, at: [beamSlant * 0.12 * windowSize, 0] },
      dir: Math.PI * 0.5 - beamSlant * 0.35,
      spread: 0.9,
      speed: [0.22, 0.65],
      gravity: -0.85,
      drag: 1.4,
      wobble: calm ? undefined : { amp: 0.12 * (0.5 + 0.5 * activeDrift), freq: 1.5 },
      size: [0.055 * k, 0.108 * k],
      sizeOver: moteSizeOver,
      alphaOver: moteAlpha,
      color: own('motes') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'],
      glow: soft ? 0.88 : 0.15,
      close: shrinkOut,
    });

    // Fine powder/lint specks gently settling downward across the light shafts (positive gravity -> floor bounce).
    fx.sprites({
      name: 'motes',
      sprite: 'shard',
      rate: moteRate * 0.38 * n,
      life: [0.65, 1.0],
      from: { shape: 'box', w: windowSize * 1.35, h: windowSize * 1.2, at: [beamSlant * 0.15 * windowSize, 0.2 * windowSize] },
      dir: -Math.PI * 0.5 + beamSlant * 0.35,
      spread: 0.85,
      speed: [0.2, 0.55],
      gravity: 1.35,
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.08 * (0.5 + 0.5 * activeDrift), freq: 1.2 },
      size: [0.052 * k, 0.095 * k],
      aspect: [1.0, 1.45],
      sizeOver: moteSizeOver,
      alphaOver: moteAlpha,
      color: own('motes') ? ['secondary', 'primary'] : ['secondary', 'accent'],
      glow: soft ? 0.62 : 0.1,
      close: shrinkOut,
    });

    // Gentle closing scatter of last sunlit motes when the window light draws shut.
    fx.sprites({
      name: 'motes',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(3, Math.round(moteRate * 0.45)) * n,
      emit: 0.12,
      life: [0.18, 0.28],
      from: { shape: 'box', w: windowSize * 1.2, h: windowSize * 1.2, at: [0, 0] },
      dir: Math.PI * 0.5,
      spread: 1.6,
      speed: [0.4, 1.1],
      gravity: -0.6,
      drag: 2.2,
      size: [0.055 * k, 0.1 * k],
      sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: own('motes') ? ['primary', 'secondary'] : ['accent', 'primary'],
      glow: soft ? 0.85 : 0.15,
    });
  }

  // ---- 6. Crisp specular catchlight glints twinkling softly across the bright glass panes.
  if (glintRate > 0.05) {
    const glintScale = (soft ? 1.3 : 1) * k;
    const glintAlpha = pix ? undefined : fade(0.18, 0.35);
    fx.sprites({
      name: 'catchlights',
      sprite: 'flare',
      rate: glintRate * n,
      life: [0.5, 1.0],
      from: { shape: 'box', w: windowSize * 1.25, h: windowSize * 1.3, at: [0, winY] },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: [0.08, 0.28],
      gravity: -0.45,
      drag: 2.0,
      size: [0.072 * glintScale, 0.145 * glintScale],
      sizeOver: keys([0, 0.2], [0.3, 1], [0.7, 0.78], [1, 0]),
      alphaOver: glintAlpha,
      color: own('catchlights') ? ['primary', 'secondary'] : [hot('catchlights'), 'accent', 'primary'],
      glow: soft ? 0.95 : 0.25,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- Gentle studio ambience audio.
  fx.sound('rise', { at: 0, pitch: 1.05 + 0.15 * lightWarmth, volume: 0.35 });
  fx.sound('sparkle', { at: OPEN * 0.8, pitch: 1.2, volume: 0.28 });
  fx.sound('sweep', { when: 'stop', pitch: 0.9, volume: 0.32 });
}

export default defineEffect({
  id: 'light.softbox-window-glow',
  title: 'Softbox Window Glow',
  category: 'light',
  kind: 'lightcast',
  objects: [],
  use: 'Morning daylight or a studio softbox casts a slanted multi-pane window grid with soft volumetric shafts, drifting sunlit dust motes and warm catchlights; hold over a character or room and stop when the light closes.',
  find: {
    en: [
      'softbox window glow',
      'window light',
      'sash window',
      'morning daylight',
      'studio softbox',
      'window panes',
      'sunbeams',
      'light shafts',
      'portrait lighting',
      'sunlit dust motes',
    ],
    zh: ['柔光箱窗光', '窗户日光', '格窗光影', '晨光光束', '棚拍柔光', '窗格光斑', '阳光微尘'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  center: [0, 0],
  extentMax: 3.85,
  elemental: true,
  source: 'softbox-window-glow/sash-bars-cast-on-cheek',
  params: {
    barCount: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of sash mullion bar divisions across the window: 1 is a four-pane frame, 2 a six-pane sash, 4 a fine softbox grid. Rounded to a whole number.',
    },
    shadowSoftness: {
      default: 0.45,
      min: 0.08,
      max: 1.0,
      about: 'How softly the sash bar shadows and window edges feather: 0.08 is crisp morning glass, 1.0 a dreamy diffused silk softbox.',
    },
    lightWarmth: {
      default: 0.55,
      min: 0.05,
      max: 1.0,
      about: 'Share of warm wall-bounce accent shade blended into the softened pane edges, sash shadows and sunbeam spill.',
    },
    windowSize: {
      default: 1.3,
      min: 0.7,
      max: 2.1,
      about: 'Half-size of the projected window light patch and volumetric shafts in units.',
    },
    beamSlant: {
      default: 0.35,
      min: -0.75,
      max: 0.75,
      about: 'Perspective slant angle of the daylight sash and sunbeams; positive slants from the left, negative from the right.',
    },
    driftAmount: {
      default: 1.0,
      min: 0,
      max: 2.2,
      about: 'How far the sash bars slide and the glow breathes over each 2 s cycle; 0 holds the window light still.',
    },
    moteRate: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Sunlit studio dust motes and settling flecks drifting through the window beam per second; 0 for none.',
    },
    glintRate: {
      default: 6,
      min: 0,
      max: 18,
      about: 'Specular catchlight glints twinkling softly across the bright glass panes per second; 0 for none.',
    },
  },
  variants: {
    northMorning: {
      about: 'Crisp north-facing morning light: cool silver-blue six-pane sash with sharp mullion shadows and sparse dust.',
      colors: ['#c9ebff', '#5d8bb8', '#ffe7bd', '#ffffff'],
      params: { barCount: 2, shadowSoftness: 0.14, lightWarmth: 0.25, moteRate: 8, glintRate: 4 },
    },
    goldenHour: {
      about: 'Late afternoon amber spill: deeply slanted warm gold beams, softened sash bars and a rich drift of glowing motes.',
      colors: ['#ffbe55', '#c75b28', '#ffe484', '#fff7db'],
      params: { barCount: 2, shadowSoftness: 0.72, lightWarmth: 0.95, beamSlant: 0.68, windowSize: 1.6, moteRate: 28, glintRate: 12 },
    },
    silkSoftbox: {
      about: 'A studio portrait diffuser: heavily softened egg-crate grid with zero slant, quiet stillness and no floor pool.',
      colors: ['#fff2dc', '#8fa3bf', '#ffd29e', '#ffffff'],
      params: { barCount: 4, shadowSoftness: 0.95, beamSlant: 0, driftAmount: 0.2, moteRate: 4 },
      parts: { floorPool: { off: true } },
    },
    moonlitBlinds: {
      about: 'Cool indigo night window: sharp narrow panes angled from the right with icy catchlights and slow hushed drift.',
      colors: ['#7aa4ff', '#2a3d8f', '#b5f0ff', '#eef6ff'],
      speed: 0.7,
      params: { barCount: 3, shadowSoftness: 0.16, lightWarmth: 0.4, beamSlant: -0.58, moteRate: 10, glintRate: 10 },
    },
    neonSignSpill: {
      about: 'A city shopfront glow through studio glass: vivid magenta-cyan sash panes with lively shimmering motes and catchlights.',
      colors: ['#ff47b6', '#4a26c9', '#3cf0ff', '#ffffff'],
      params: { barCount: 3, shadowSoftness: 0.42, lightWarmth: 0.85, driftAmount: 1.8, moteRate: 24, glintRate: 14 },
    },
    paleWindowRim: {
      about: 'A pale pearly light rim edging a quiet four-pane sash window with subdued misty glass and a soft luminous border.',
      colors: ['#e6eef7', '#68798c', '#f5f9ff', '#ffffff'],
      glow: 1.25,
      params: { barCount: 1, shadowSoftness: 0.34, lightWarmth: 0.52, beamSlant: 0.08, driftAmount: 0.35, moteRate: 4, glintRate: 3 },
      parts: {
        windowPanes: { colors: ['#6c7d91', '#f2f7fc'], brightness: 0.72 },
        rimSheen: { colors: ['#ffffff', '#eef6ff'], size: 1.7, brightness: 1.75 },
        lightShafts: { colors: ['#aebfcf', '#e8f1fa'], brightness: 0.45 },
        floorPool: { off: true },
      },
    },
    paperScreen: {
      about: 'Soft noon sunlight diffused through a warm paper screen: heavily feathered fine lattice panes flooded with creamy ivory-gold glow, a warm floor pool and faint drifting dust.',
      colors: ['#ffe6b2', '#e9c084', '#b58355', '#fffbf0'],
      glow: 1.25,
      intensity: 0.8,
      params: { barCount: 4, shadowSoftness: 0.98, lightWarmth: 0.85, windowSize: 1.65, beamSlant: 0.2, driftAmount: 0.45, moteRate: 9, glintRate: 3 },
      parts: {
        windowPanes: { glow: 1.22, brightness: 0.96, size: 1.06 },
        lightShafts: { glow: 1.4, opacity: 0.85, size: 1.04 },
        floorPool: { glow: 1.15, size: 1.1 },
        rimSheen: { glow: 1.15, opacity: 0.45 },
        motes: { glow: 1.2 },
        catchlights: { glow: 0.5, density: 0.5 },
      },
    },
    blueSidelight: {
      about: 'Cool blue light spills from both side rays and feathers wide across the window grid so its mullion shadows read soft and washed.',
      colors: ['#0080ff', '#0a4a9e', '#7fd2ff', '#eaf6ff'],
      glow: 1.2,
      params: { barCount: 2, shadowSoftness: 1.0, lightWarmth: 0.12, windowSize: 1.5, beamSlant: 0.18, driftAmount: 0.9, moteRate: 10, glintRate: 4 },
      parts: {
        windowPanes: { brightness: 0.78, glow: 1.25 },
        rimSheen: { colors: ['#0080ff', '#d4f0ff'], size: 2.05, brightness: 1.65, glow: 1.35 },
        lightShafts: { brightness: 0.68, glow: 1.18, size: 1.04 },
        floorPool: { colors: ['#0080ff', '#aee6ff'], size: 1.1, glow: 1.2 },
        motes: { density: 0.7 },
        catchlights: { density: 0.5 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
