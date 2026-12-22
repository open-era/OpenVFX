import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { buildFootprint, buildFrame, buildPlane } from '../../shapes/build-box.ts';

type Params = 'boxSize' | 'boxHeight' | 'buildTime' | 'depth' | 'lineWidth' | 'ribs' | 'sparks' | 'dust';

// Total clip length in seconds. Even at max buildTime (1.22 s), START + buildTime + FINISH = 1.58 s < 1.60 s.
const DURATION = 1.6;
// Footprint lights up at 0; the rising print plane launches a beat later so the base reads first.
const START = 0.06;
// Time for the top completion flash and clean wireframe wipe-out after the plane reaches boxHeight.
const FINISH = 0.30;
// Horizontal bands of spark emitters placed along the rising plane's path.
const SPARK_BANDS = 6;
const DOWN = -Math.PI / 2;

/** Precision printer rise curve: crisp launch, steady mechanical climb, smooth lock-in at top. */
const riseEase = (u: number): number => 0.15 * ease.outCubic(u) + 0.85 * ease.inOut(u);

/** Holds full through the completion flash, then powers down cleanly to zero before the layer ends. */
const settleFade = (v: number): number => (v < 0.34 ? 1 : Math.max(0, 1 - ease.in(Math.min(1, (v - 0.34) / 0.56))));

function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.boxSize;
  const H = fx.p.boxHeight;
  const buildTime = fx.p.buildTime;
  const depth = fx.p.depth;
  const lineScale = fx.p.lineWidth;
  const ribs = Math.round(fx.p.ribs);
  const k = Math.sqrt(fx.intensity);

  const buildEnd = START + buildTime;
  const totalEnd = buildEnd + FINISH;
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0 ? 1 : 0;
  // Flat themes need bolder bars so the coloured centre reads clearly inside the ink outline and pixel grid.
  const weight = soft ? 1 : 0.72 + 0.42 * fx.look.chunk;

  // Shared 3D perspective box geometry so footprint, frame and rising plane align identically at every size.
  const dYWorld = W * 0.28 * depth;
  const quadW = (W * 0.5) / 0.72;
  const wF = 0.72;
  const wB = wF * (1 - 0.46 * depth);
  const spanY = H * 0.5 + dYWorld;
  const quadH = spanY / 0.76;
  const yBotP = -(H * 0.5) / quadW;
  const yTopP = (H * 0.5) / quadW;
  const dYP = dYWorld / quadW;

  // ---- 1. Floor footprint outline (ground space): snaps on at t = 0, hugs the box base, flashes at completion.
  const footSplit = buildEnd / totalEnd;
  const footDur = totalEnd;
  fx.shape(buildFootprint, {
    name: 'footprint',
    space: 'ground',
    at: 0,
    dur: footDur,
    size: [W * 0.80, W * 0.44],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.75,
    p: {
      halfX: 0.64,
      halfY: 0.60,
      width: 0.03 * lineScale * weight,
      fade: (u) => {
        if (u < 0.04) return ease.out(u / 0.04);
        // Settle slightly quieter once the box rises above it, then surge back for the completion flash.
        if (u < footSplit) return 0.92 - 0.24 * ease.out(Math.min(1, (u - 0.04) / 0.14));
        const v = (u - footSplit) / Math.max(1e-4, 1 - footSplit);
        return v < 0.3 ? 1.05 : settleFade(v);
      },
      flash: (u) => {
        if (u < footSplit) return 0;
        const v = (u - footSplit) / Math.max(1e-4, 1 - footSplit);
        return (calm ? 0.4 : 1) * bump(0.24)(v);
      },
      pad: soft ? 0.28 : 0,
      solid,
    },
  });

  // ---- 2. 3D wireframe box frame: fills in upward behind the rising plane, flashes bright, wipes cleanly away.
  const frameDur = buildTime + FINISH;
  const frameSplit = buildTime / frameDur;
  const baseLineW = (0.024 * lineScale * weight) / Math.max(0.75, Math.sqrt(W / 1.2));
  fx.shape(buildFrame, {
    name: 'frame',
    at: START,
    dur: frameDur,
    pos: [0, H * 0.5],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.85,
    p: {
      wF,
      wB,
      yBot: yBotP,
      yTop: yTopP,
      dY: dYP,
      prog: (u) => (u < frameSplit ? riseEase(u / frameSplit) : 1),
      width: baseLineW,
      fade: (u) => {
        if (u < frameSplit) return Math.min(1, u / Math.max(1e-4, frameSplit * 0.08));
        return settleFade((u - frameSplit) / Math.max(1e-4, 1 - frameSplit));
      },
      flash: (u) => {
        if (u < frameSplit) return 0;
        const v = (u - frameSplit) / Math.max(1e-4, 1 - frameSplit);
        return (calm ? 0.4 : 1) * keys([0, 0.2], [0.22, 1], [0.55, 0.25], [1, 0])(v);
      },
      ribs,
      solid,
    },
  });

  // ---- 3. Bright rising print plane: glides from base to boxHeight with a sweeping laser bar.
  const planeExtra = 0.18;
  const planeDur = buildTime + planeExtra;
  const planeSplit = buildTime / planeDur;
  const quadPlaneH = Math.max(dYWorld / 0.48, W * 0.26);
  fx.shape(buildPlane, {
    name: 'plane',
    at: START,
    dur: planeDur,
    pos: (u) => [0, H * (u < planeSplit ? riseEase(u / planeSplit) : 1)],
    size: [quadW, quadPlaneH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 1 : 0.7,
    p: {
      wF,
      wB,
      dY: dYP,
      width: baseLineW * 1.4,
      fade: (u) => {
        if (u < planeSplit) return Math.min(1, u / Math.max(1e-4, planeSplit * 0.08));
        const v = (u - planeSplit) / Math.max(1e-4, 1 - planeSplit);
        return v < 0.24 ? 1 + (calm ? 0 : 0.14 * ease.out(v / 0.24)) : Math.max(0, 1.14 * (1 - ease.in(Math.min(1, (v - 0.24) / 0.68))));
      },
      flash: (u) => {
        if (u < planeSplit) return 0;
        const v = (u - planeSplit) / Math.max(1e-4, 1 - planeSplit);
        return (calm ? 0.35 : 1) * bump(0.28)(v);
      },
      scan: (u) => u * (calm ? 0.5 : 2.5),
      solid,
    },
  });

  // ---- 4. Sparks dripping off the rising plane's edges, curving outward and falling under real gravity.
  const totalSparks = fx.p.sparks * fx.intensity * (calm ? 0.4 : 1);
  if (totalSparks >= 1) {
    const perBand = Math.max(1, totalSparks / SPARK_BANDS);
    const bandDur = buildTime / SPARK_BANDS;
    for (let b = 0; b < SPARK_BANDS; b += 1) {
      const frac = (b + 0.5) / SPARK_BANDS;
      const yBand = H * riseEase(frac) - dYWorld * 0.55;
      fx.sprites({
        name: 'sparks',
        sprite: 'spark',
        at: START + b * bandDur,
        count: perBand,
        emit: bandDur * 0.92,
        life: [0.16, 0.28],
        from: { shape: 'line', from: [-W * 0.54, yBand], to: [W * 0.54, yBand] },
        dir: DOWN,
        spread: calm ? 0.8 : 1.55,
        speed: [0.55, 1.65],
        gravity: 7.5,
        drag: 0.75,
        size: [0.05, 0.08],
        aspect: [2.4, 4.0],
        rot: 'velocity',
        sizeOver: keys([0, 1], [0.65, 0.75], [1, 0]),
        alphaOver: soft ? fade(0.04, 0.25) : 1,
        color: ['core', 'accent', 'primary'],
        glow: soft ? 1 : 0.7,
      });
    }
    // Crisp top-edge spark pop right as construction locks in.
    if (!calm) {
      fx.sprites({
        name: 'sparks',
        sprite: 'spark',
        at: buildEnd,
        count: Math.max(3, totalSparks * 0.28),
        emit: 0.025,
        life: [0.12, 0.20],
        from: { shape: 'line', from: [-W * 0.54, H - dYWorld * 0.35], to: [W * 0.54, H - dYWorld * 0.35] },
        dir: DOWN,
        spread: 2.2,
        speed: [1.2, 2.5],
        gravity: 7.5,
        drag: 2.0,
        size: [0.052, 0.082],
        aspect: [2.5, 4.2],
        rot: 'velocity',
        sizeOver: keys([0, 1], [0.65, 0.75], [1, 0]),
        alphaOver: soft ? fade(0.04, 0.25) : 1,
        color: ['core', 'accent', 'primary'],
        glow: soft ? 1 : 0.7,
      });
    }
  }

  // ---- 5. Completion flash at the top when construction finishes.
  fx.shape(ring, {
    name: 'flash',
    at: buildEnd,
    dur: 0.22,
    pos: [0, H + dYWorld * 0.15],
    size: [W * 0.90 * k, Math.max(W * 0.40, dYWorld * 2.2) * k],
    color: 'accent',
    color2: 'core',
    glow: soft ? 1 : 0.7,
    alpha: soft ? (u) => (calm ? 0.5 : 1) * keys([0, 0.9], [0.35, 1], [0.85, 0], [1, 0])(u) : 1,
    p: {
      radius: ramp(0.24, 0.78, ease.outCubic),
      width: ramp(0.20 * Math.min(1.4, weight) * (calm && !soft ? 0.65 : 1), 0, ease.out),
      bloom: soft ? 0.85 : 0,
    },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash',
      at: buildEnd,
      dur: 0.26,
      pos: [0, H * 0.58],
      size: [W * 0.96 * k, H * 0.68 * k],
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: (u) => (calm ? 0.35 : 0.82) * keys([0, 0], [0.22, 1], [1, 0])(u),
      p: { radius: 0.92, power: 2.1 },
    });
  }

  // ---- 6. Dust puffs billowing gently outward from both sides of the base.
  const totalDust = fx.p.dust * fx.intensity * (calm ? 0.45 : 1);
  if (totalDust >= 1) {
    const sideCount = Math.max(1, totalDust * 0.24);
    const finishCount = Math.max(1, totalDust * 0.28);
    for (const side of [-1, 1] as const) {
      const dir = side > 0 ? 0.34 : Math.PI - 0.34;
      const baseX = side * W * 0.48;
      // Opening settle puffs as the footprint hits the floor.
      fx.sprites({
        name: 'dust',
        sprite: 'puff',
        at: 0.03,
        count: sideCount,
        emit: 0.08,
        life: [0.32, 0.58],
        from: { shape: 'box', w: W * 0.22, h: 0.10, at: [baseX, 0.02] },
        dir,
        spread: 0.85,
        speed: [0.95, 1.85],
        gravity: -0.5,
        drag: 3.4,
        size: [0.11, 0.19],
        sizeOver: keys([0, 0.35], [0.24, 1], [0.75, 0.7], [1, 0]),
        alpha: soft ? 0.72 : 1,
        alphaOver: soft ? fade(0.08, 0.48) : 1,
        color: ['secondary', 'primary'],
        glow: 0.1,
      });
      // Finishing settle puffs right as the completed object locks onto the ground.
      fx.sprites({
        name: 'dust',
        sprite: 'puff',
        at: Math.max(0.05, buildEnd - 0.01),
        count: finishCount,
        emit: 0.03,
        life: [0.15, 0.22],
        from: { shape: 'box', w: W * 0.24, h: 0.10, at: [baseX, 0.02] },
        dir,
        spread: 0.85,
        speed: [1.15, 2.25],
        gravity: -0.55,
        drag: 3.8,
        size: [0.12, 0.21],
        sizeOver: keys([0, 0.4], [0.24, 1], [0.75, 0.75], [1, 0]),
        alpha: soft ? 0.76 : 1,
        alphaOver: soft ? fade(0.06, 0.3) : 1,
        color: ['secondary', 'primary'],
        glow: 0.1,
      });
    }
  }

  // ---- 7. Dynamic lighting, camera feel, and timed sounds.
  fx.light({
    name: 'light',
    at: 0,
    dur: totalEnd,
    pos: [0, H * 0.45],
    color: 'primary',
    intensity: (u) => {
      if (u < footSplit) return 0.65 + 0.55 * ease.out(u / footSplit);
      const v = (u - footSplit) / Math.max(1e-4, 1 - footSplit);
      return (calm ? 1.0 : 2.1) * keys([0, 0.75], [0.2, 1], [0.85, 0], [1, 0])(v);
    },
    radius: Math.max(W, H) * 2.6,
  });

  fx.feel({ at: 0.02, shake: 0.05 });
  fx.feel({ at: buildEnd, shake: 0.15, zoom: 0.025 });

  fx.sound('charge', { at: 0.02, volume: 0.55, pitch: 0.9 });
  fx.sound('rise', { at: START, volume: 0.45, pitch: 1.0 });
  fx.sound('sparkle', { at: buildEnd, volume: 0.78, pitch: 1.15 });
}

export default defineEffect({
  id: 'tech.build',
  title: 'Construction',
  category: 'tech',
  kind: 'growth',
  objects: ['frame'],
  use: 'A turret, wall or building is fabricated in place: place it at the base on the floor as the object appears.',
  find: {
    en: ['construction', 'build', '3d print', 'fabricate', 'turret deploy', 'building place', 'wireframe build', 'construct'],
    zh: ['建造', '施工', '打印成型', '建筑部署', '炮塔部署', '线框建造', '合成建造'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  center: [0, 0.72],
  // At max boxSize (2.0), boxHeight (2.3), depth (0.6), the top flash and base dust stay inside 2.95 units from center [0, 0.72].
  extentMax: 2.95,
  elemental: true,
  params: {
    boxSize: { default: 1.2, min: 0.65, max: 2.0, about: 'Width of the wireframe box and floor footprint in units.' },
    boxHeight: { default: 1.5, min: 0.75, max: 2.3, about: 'Height the printing plane rises to in units.' },
    buildTime: { default: 1.0, min: 0.45, max: 1.22, about: 'Seconds the rising plane takes to print the box from base to top.' },
    depth: { default: 0.35, min: 0.15, max: 0.6, about: 'Perspective depth of the 3D box frame: 0.15 a thin slab, 0.6 a deep cube.' },
    lineWidth: { default: 1.0, min: 0.55, max: 2.0, about: 'Thickness of the box frame edges, scan plane rim and footprint outline.' },
    ribs: { default: 4, min: 0, max: 8, about: 'Horizontal scan ribs filling in along the box behind the plane; 0 leaves only the outer edges.' },
    sparks: { default: 24, min: 0, max: 54, about: 'Sparks dripping from the rising plane edge while the box prints; 0 for none.' },
    dust: { default: 10, min: 0, max: 26, about: 'Dust puffs settling out from the base of the box; 0 for none.' },
  },
  variants: {
    turret: {
      about: 'A heavy industrial turret print in amber gold: compact, fast, thick-framed and showered in weld sparks.',
      colors: ['#ffaa2b', '#b84200', '#fff1a8'],
      params: { boxSize: 1.0, boxHeight: 1.15, buildTime: 0.72, lineWidth: 1.35, sparks: 44, dust: 6 },
    },
    wall: {
      about: 'A wide defensive barrier printed in ice cyan: broad footprint, thin slab depth, dense scan ribs and extra base dust.',
      colors: ['#4ce8ff', '#16639e', '#d9fbff'],
      params: { boxSize: 1.9, boxHeight: 1.3, depth: 0.16, ribs: 7, dust: 20, sparks: 18 },
    },
    tower: {
      about: 'A tall emerald spire print: narrow base, full height, stately climb and clean laser lines with no sparks.',
      colors: ['#3dff9c', '#0b7a48', '#d6ffea'],
      params: { boxSize: 0.8, boxHeight: 2.2, buildTime: 1.18, ribs: 6, sparks: 0, dust: 8 },
      parts: { sparks: { off: true } },
    },
    darkPrint: {
      about: 'A shadow-tech violet construct with a hot magenta print plane and no base dust.',
      colors: ['#a84dff', '#3b0d7a', '#f0d6ff'],
      params: { depth: 0.52, lineWidth: 1.4, ribs: 2, dust: 0, sparks: 32 },
      parts: { dust: { off: true }, plane: { colors: '#ff3b9a' } },
    },
    bridgePiers: {
      about: 'Steel-blue uprights rise in pairs and a gold flash marks the bridge deck locking into place.',
      colors: ['#80b6d4', '#355071', '#ffba47'],
      glow: 0.28,
      intensity: 0.8,
      params: { boxSize: 1.8, boxHeight: 1.06, buildTime: 0.84, depth: 0.46, lineWidth: 1.65, ribs: 0, sparks: 14, dust: 10 },
      parts: { footprint: { off: true }, plane: { size: 1.25, colors: '#ffac38' }, flash: { colors: '#ffcf60' } },
    },
    quick: {
      about: 'A rapid tactical drop-in: fast playback, open wireframe with no scan ribs and a crisp burst of settling dust.',
      speed: 1.5,
      params: { buildTime: 0.55, ribs: 0, sparks: 12, dust: 16 },
    },
    scaffold: {
      about: 'A tall hollow skeleton of rusty red girders climbs slowly upward from its floor base, with bare open edges and no scan ribs.',
      colors: ['#ff6a4d', '#7a2a18', '#ffe4d1'],
      glow: 0.55,
      params: { boxSize: 1.1, boxHeight: 2.25, buildTime: 1.22, depth: 0.6, lineWidth: 1.35, ribs: 0, sparks: 14, dust: 6 },
      parts: { plane: { size: 0.85 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
