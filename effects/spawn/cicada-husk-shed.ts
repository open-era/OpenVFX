import { bump, defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Paint } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { cicadaHusk, dorsalSeam, rootBreach } from '../../shapes/spawn-cicada-husk-shed.ts';

type Params = 'climbHeight' | 'huskWidth' | 'seamSplit' | 'soilSpill' | 'flakes' | 'pollen' | 'duskGlow' | 'swirl';

const UP = Math.PI / 2;
/** Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps). */
const PERIOD = 2;
/** Seconds the opening root breach and initial dorsal split take before the sustained loop begins. */
const OPEN = 0.35;
/** Seconds the finishing moult shed and collapse take after stop(). */
const RELEASE = 0.6;
/** Share of the release at which standing shapes finish closing cleanly to zero. */
const GONE = 0.72;

/** Closing size curve over the release: swells slightly on the final shed pop, then collapses smoothly to zero. */
function closeShell(e: number): number {
  if (e < 0.16) return 1 + 0.1 * ease.out(e / 0.16);
  const x = Math.min(1, (e - 0.16) / (GONE - 0.16));
  return 1.1 * (1 - ease.inCubic(x));
}

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.climbHeight;
  const W = fx.p.huskWidth;
  const split = fx.p.seamSplit;
  const dusk = fx.p.duskGlow;
  const swirl = calm ? 0 : fx.p.swirl;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  const breathe = pulse(1);
  // Husk vertical center and quad sizing so the shell stands cleanly above the cracked root breach at [0, 0].
  const huskY = 0.56 * H;
  const huskW = 0.88 * W + 0.14 * split;
  const huskH = 0.62 * H;
  const ringSize = 1.24 * W;

  // Flat themes have no see-through pool or faded sprites; shapes leave by shrinking/thinning and sprites by size.
  const ringPool = flat ? 0 : 0.22 * Math.min(dusk, 1.3);
  const ringW = Math.max(0.095 * chunk, pix ? 0.115 / Math.max(ringSize, 0.5) : 0);
  const seamW = (0.105 + 0.072 * split) * (0.72 + 0.28 * dusk) * (flat ? Math.min(chunk, 1.45) : 1);
  const huskSplit = 0.08 + 0.095 * split;
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };
  const riseSize = pix ? keys([0, 0.35], [0.16, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.28], [0.16, 1], [0.78, 0.86], [1, 0.18]);
  const riseAlpha = pix ? undefined : fade(0.1, 0.3);
  const fallSize = pix ? keys([0, 0.6], [0.15, 1], [0.72, 0.82], [1, 0]) : keys([0, 0.45], [0.15, 1], [0.74, 0.78], [1, 0.15]);
  const fallAlpha = pix ? undefined : fade(0.08, 0.32);

  // Over light backgrounds, avoid blending dark core into contrasting roles (which turns mid-life particles muddy);
  // keep each particle stream crisp in its own role on light while preserving bright core birth glints on dark.
  const flakePaint: Paint = lightBg ? 'primary' : ['core', 'primary', 'primary'];
  const pollenPaint: Paint = lightBg ? 'accent' : ['core', 'accent', 'accent'];
  const glintPaint: Paint = lightBg ? 'accent' : ['core', 'accent'];
  const soilPaint: Paint = 'secondary';

  // ---- 1. Ground root breach ring (`rootRing`): cracked clay & thornwake roots at [0, 0]
  const breachBase = {
    radius: 0.72,
    width: ringW,
    cracks: 7,
    fill: ringPool,
    turn: calm ? 0 : 1,
    bloom: 0.75 * dusk,
  };
  fx.shape(rootBreach, {
    name: 'rootRing',
    loop: false,
    dur: OPEN,
    space: 'ground',
    size: (u) => ringSize * (0.28 + 0.72 * ease.outBack(u)),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.78,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...breachBase, turn: 0 },
  });
  fx.shape(rootBreach, {
    name: 'rootRing',
    at: OPEN,
    space: 'ground',
    size: ringSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.78,
    p: {
      ...breachBase,
      radius: (u) => 0.72 + (calm ? 0.01 : 0.028) * breathe(u),
    },
    close: flat
      ? {
          size: (e) => (closeShell(e) < 0.32 ? 0 : closeShell(e)),
          p: { width: (e) => 1 / Math.max(closeShell(e), 0.32) },
        }
      : { size: closeShell, p: { bloom: keys([0, 1], [0.18, 1.3], [GONE, 0]) } },
  });

  // ---- 2. Warm dusk aura glow (`seam`) behind the carapace on soft themes
  if (soft) {
    fx.shape(glow, {
      name: 'seam',
      loop: false,
      dur: OPEN,
      pos: [0, huskY * 1.1],
      size: [
        (u) => huskW * (0.6 + 0.72 * ease.outCubic(u)),
        (u) => huskH * (0.7 + 0.85 * ease.outCubic(u)),
      ],
      color: 'secondary',
      color2: 'accent',
      glow: 0.85,
      alpha: (u) => (u < 1 ? 0.28 * dusk * ease.out(u) : 0),
      p: { power: 1.8 },
    });
    fx.shape(glow, {
      name: 'seam',
      at: OPEN,
      pos: [0, huskY * 1.1],
      size: [huskW * 1.35, huskH * 1.55],
      color: 'secondary',
      color2: 'accent',
      glow: 0.85,
      alpha: (u) => (0.26 + 0.14 * breathe(u)) * Math.min(dusk, 1.45),
      p: { power: 1.8 },
      close: { size: closeShell, alpha: keys([0, 1], [0.18, 1.25], [GONE, 0]) },
    });
  }

  // ---- 3. Splitting cicada carapace shell (`husk`)
  const shellParams = {
    width: 0.42,
    height: 0.84,
    ribs: 6,
    bloom: 0.6 * dusk,
    rim: 0.12 + 0.035 * dusk,
  };
  fx.shape(cicadaHusk, {
    name: 'husk',
    loop: false,
    dur: OPEN,
    pos: (u) => [0, huskY * (0.38 + 0.62 * ease.outCubic(u))],
    size: [
      (u) => huskW * (0.45 + 0.55 * ease.outBack(u)),
      (u) => huskH * (0.32 + 0.68 * ease.outCubic(u)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.55,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...shellParams, split: (u) => 0.03 + (huskSplit - 0.03) * ease.outCubic(u) },
  });
  fx.shape(cicadaHusk, {
    name: 'husk',
    at: OPEN,
    pos: (u) => [0, huskY + (calm ? 0 : 0.042 * H * Math.sin(u * TAU))],
    size: [huskW, huskH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.55,
    p: {
      ...shellParams,
      split: (u) => huskSplit + (calm ? 0.01 : 0.032 * split) * breathe(u),
    },
    close: flat
      ? {
          size: (e) => (closeShell(e) < 0.34 ? 0 : closeShell(e)),
          p: { split: keys([0, 1], [0.22, 1.18], [GONE, 1.1]) },
        }
      : {
          size: closeShell,
          p: { split: keys([0, 1], [0.22, 1.25], [GONE, 1.2]) },
        },
  });

  // ---- 4. Luminous dorsal fissure and gossamer emergence veins (`seam`)
  const seamParams = {
    width: seamW,
    height: 0.8,
    veins: 0.5 + 0.55 * dusk,
    flow: calm ? 0 : 2,
    bloom: 0.85 * dusk,
  };
  fx.shape(dorsalSeam, {
    name: 'seam',
    loop: false,
    dur: OPEN,
    pos: (u) => [0, huskY * (0.38 + 0.62 * ease.outCubic(u))],
    size: [
      (u) => huskW * (0.42 + 0.58 * ease.outCubic(u)),
      (u) => huskH * (0.32 + 0.68 * ease.outCubic(u)),
    ],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.85,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...seamParams, width: (u) => seamW * (0.25 + 0.75 * ease.outCubic(u)) },
  });
  fx.shape(dorsalSeam, {
    name: 'seam',
    at: OPEN,
    pos: (u) => [0, huskY + (calm ? 0 : 0.042 * H * Math.sin(u * TAU))],
    size: [huskW, huskH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.85,
    p: {
      ...seamParams,
      width: (u) => seamW * (0.9 + (calm ? 0.06 : 0.22) * breathe(u)),
    },
    close: flat
      ? {
          size: (e) => (closeShell(e) < 0.34 ? 0 : closeShell(e)),
          p: { width: keys([0, 1], [0.18, 1.3], [0.62, 0.25], [GONE, 0]) },
        }
      : {
          size: closeShell,
          p: { width: keys([0, 1], [0.18, 1.4], [GONE, 0]) },
        },
  });

  // Lighting paired with the luminous seam.
  fx.light({
    name: 'seam',
    loop: false,
    dur: OPEN,
    pos: [0, huskY],
    color: 'accent',
    intensity: ramp(0.2, 0.85 * dusk, ease.out),
    radius: 2.2 * W + 1.1,
  });
  fx.light({
    name: 'seam',
    at: OPEN,
    pos: [0, huskY],
    color: 'accent',
    intensity: (u) => (0.75 + 0.25 * breathe(u)) * dusk,
    radius: 2.2 * W + 1.1,
    close: { alpha: keys([0, 1], [0.18, 1.4], [GONE, 0]) },
  });

  // ---- 5. Pale moulted husk flakes (`flakes`) peeling symmetrically upward above the carapace
  const flakeRate = fx.p.flakes * n;
  const riseScale = H / 1.5;
  if (fx.p.flakes > 0) {
    // Opening peel burst lifting off both halves of the newly split carapace.
    fx.sprites({
      name: 'flakes',
      loop: false,
      at: 0.06,
      sprite: 'shard',
      count: Math.max(3, fx.p.flakes * 0.5 * k),
      emit: 0.16,
      life: [0.55, 0.85],
      from: { shape: 'box', w: 0.95 * W, h: 0.55 * H, at: [0, huskY * 1.05] },
      dir: UP,
      spread: 0.9,
      speed: [0.85 * riseScale, 1.5 * riseScale],
      gravity: -1.45 * riseScale,
      drag: 0.55,
      size: [0.075, 0.13],
      aspect: pix ? [1.25, 1.75] : [1.55, 2.5],
      rot: [0, TAU],
      spin: calm ? 0 : [-4.5, 4.5],
      sizeOver: bump(0.25),
      alphaOver: riseAlpha,
      color: flakePaint,
      glow: 0.6,
    });
    // Sustained moulted flakes drifting symmetrically above the husk (max life 1 s divides PERIOD = 2 s).
    // Bilateral orbit (-/+ swirl) fans particles gracefully left AND right instead of pulling to one side.
    fx.sprites({
      name: 'flakes',
      sprite: 'shard',
      rate: flakeRate,
      life: [0.7, 1],
      from: { shape: 'box', w: (1.0 + 0.25 * split) * W, h: 0.65 * H, at: [0, huskY * 1.1] },
      dir: UP,
      spread: 0.55 + 0.16 * swirl,
      speed: [0.72 * riseScale, 1.3 * riseScale],
      gravity: -1.55 * riseScale,
      drag: 0.35,
      orbit: swirl > 0 ? [-swirl * 0.45, swirl * 0.45] : 0,
      wobble: calm ? undefined : { amp: 0.14 * W + 0.14 * swirl, freq: 1.2 + 0.35 * swirl },
      size: [0.075, 0.135],
      aspect: pix ? [1.25, 1.75] : [1.55, 2.5],
      rot: [0, TAU],
      spin: calm ? 0 : [-3.8, 3.8],
      sizeOver: riseSize,
      alphaOver: riseAlpha,
      color: flakePaint,
      glow: 0.55,
      close: shrinkOut,
    });
    // Finishing moult burst on stop(): crisp symmetrical peel of flakes lifting free before release ends.
    fx.sprites({
      name: 'flakes',
      when: 'stop',
      sprite: 'shard',
      count: Math.max(4, fx.p.flakes * 0.75 * k),
      emit: 0.1,
      life: [0.26, 0.42],
      from: { shape: 'box', w: 1.05 * W, h: 0.72 * H, at: [0, huskY * 1.08] },
      dir: UP,
      spread: 1.1,
      speed: [1.35 * riseScale, 2.35 * riseScale],
      gravity: -1.6 * riseScale,
      drag: 1.15,
      size: [0.08, 0.14],
      aspect: pix ? [1.25, 1.75] : [1.55, 2.5],
      rot: [0, TAU],
      spin: calm ? 0 : [-6, 6],
      sizeOver: keys([0, 1], [0.68, 0.9], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: flakePaint,
      glow: 0.65,
    });
  }

  // ---- 6. Grainy soil spills (`soil`) arching off both sides of the rising shell and tumbling downward under gravity
  if (fx.p.soilSpill > 0) {
    // Opening breach kick-up of loose clay crumbs arching outward past the root ring.
    fx.sprites({
      name: 'soil',
      loop: false,
      sprite: 'shard',
      count: Math.max(3, fx.p.soilSpill * 0.6 * k),
      emit: 0.14,
      life: [0.34, 0.5],
      from: { shape: 'ring', r: 0.76 * W, at: [0, 0.22 * H] },
      dir: UP,
      spread: 1.95,
      speed: [1.15 * W, 2.15 * W],
      gravity: 5.4,
      drag: 0.5,
      size: [0.07, 0.115],
      aspect: [1, 1.4],
      rot: [0, TAU],
      spin: calm ? 0 : [-5, 5],
      sizeOver: fallSize,
      alphaOver: fallAlpha,
      color: soilPaint,
      glow: 0.62,
    });
    // Sustained grainy soil spills tumbling off the climbing carapace (max life 0.5 s divides PERIOD = 2 s).
    fx.sprites({
      name: 'soil',
      sprite: 'shard',
      rate: fx.p.soilSpill * 0.72 * n,
      life: [0.36, 0.5],
      from: { shape: 'ring', r: 0.8 * W, at: [0, 0.36 * H] },
      dir: UP,
      spread: 2.35,
      speed: [0.95 * W, 1.85 * W],
      gravity: 5.2,
      drag: 0.38,
      size: [0.068, 0.112],
      aspect: [1, 1.38],
      rot: [0, TAU],
      spin: calm ? 0 : [-4.5, 4.5],
      sizeOver: fallSize,
      alphaOver: fallAlpha,
      color: soilPaint,
      glow: 0.58,
      close: shrinkOut,
    });
    // Companion fine soil dust grains spilling around the cracked root rim.
    fx.sprites({
      name: 'soil',
      sprite: 'puff',
      rate: fx.p.soilSpill * 0.35 * n,
      life: [0.36, 0.5],
      from: { shape: 'ring', r: 0.86 * W, at: [0, 0.18 * H] },
      dir: UP,
      spread: 2.2,
      speed: [0.6 * W, 1.25 * W],
      gravity: 3.8,
      drag: 1.0,
      size: [0.078, 0.13],
      sizeOver: fallSize,
      alphaOver: fallAlpha,
      color: soilPaint,
      glow: 0.52,
      close: shrinkOut,
    });
    // Closing crumble of soil when the husk finishes shedding.
    fx.sprites({
      name: 'soil',
      when: 'stop',
      sprite: 'shard',
      count: Math.max(3, fx.p.soilSpill * 0.45 * k),
      emit: 0.08,
      life: [0.24, 0.36],
      from: { shape: 'ring', r: 0.82 * W, at: [0, 0.32 * H] },
      dir: UP,
      spread: 2.3,
      speed: [0.95 * W, 1.85 * W],
      gravity: 5.4,
      drag: 0.5,
      size: [0.07, 0.11],
      aspect: [1, 1.35],
      rot: [0, TAU],
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.2),
      color: soilPaint,
      glow: 0.6,
    });
  }

  // ---- 7. Drifting dusk pollen flecks (`pollen`) rising in a balanced luminous canopy around and above the husk
  if (fx.p.pollen > 0) {
    // Opening dusk lift.
    fx.sprites({
      name: 'pollen',
      loop: false,
      at: 0.04,
      sprite: 'mote',
      count: Math.max(3, fx.p.pollen * 0.5 * k),
      emit: 0.18,
      life: [0.55, 0.85],
      from: { shape: 'box', w: 1.55 * W, h: 0.5 * H, at: [0, 0.45 * H] },
      dir: UP,
      spread: 0.65,
      speed: [0.8 * riseScale, 1.45 * riseScale],
      gravity: -1.5 * riseScale,
      drag: 0.42,
      size: [0.068, 0.118],
      sizeOver: bump(0.25),
      alphaOver: riseAlpha,
      color: pollenPaint,
      glow: 0.95,
    });
    // Sustained drifting pollen flecks lifting symmetrically into the dusk air (max life 1 s divides PERIOD = 2 s).
    fx.sprites({
      name: 'pollen',
      sprite: 'mote',
      rate: fx.p.pollen * 0.78 * n,
      life: [0.7, 1],
      from: { shape: 'box', w: (1.5 + 0.32 * swirl) * W, h: 0.7 * H, at: [0, 0.55 * H] },
      dir: UP,
      spread: 0.42 + 0.24 * swirl,
      speed: [0.8 * riseScale, 1.42 * riseScale],
      gravity: -1.65 * riseScale,
      drag: 0.28,
      orbit: swirl > 0 ? [-swirl * 0.72, swirl * 0.72] : 0,
      wobble: calm ? undefined : { amp: 0.15 * W + 0.16 * swirl, freq: 1.15 + 0.4 * swirl },
      size: [0.068, 0.122],
      sizeOver: riseSize,
      alphaOver: riseAlpha,
      color: pollenPaint,
      glow: 0.95,
      close: shrinkOut,
    });
    // Bright dusk pollen glints twinkling across the ascending veil.
    fx.sprites({
      name: 'pollen',
      sprite: 'flare',
      rate: fx.p.pollen * 0.28 * n,
      life: [0.55, 1],
      from: { shape: 'box', w: (1.5 + 0.25 * swirl) * W, h: 0.85 * H, at: [0, 0.82 * H] },
      dir: UP,
      spread: 0.38 + 0.18 * swirl,
      speed: [0.6 * riseScale, 1.15 * riseScale],
      gravity: -1.4 * riseScale,
      drag: 0.3,
      orbit: swirl > 0 ? [-swirl * 0.55, swirl * 0.55] : 0,
      wobble: calm ? undefined : { amp: 0.12 * W + 0.12 * swirl, freq: 1.1 + 0.35 * swirl },
      size: [0.095, 0.16],
      sizeOver: pix ? keys([0, 0.4], [0.25, 1], [0.75, 0.85], [1, 0]) : bump(0.4),
      alphaOver: pix ? undefined : bump(0.4),
      spin: calm ? 0 : [-2.5, 2.5],
      color: glintPaint,
      glow: 1,
      close: shrinkOut,
    });
    // Closing pollen flare on stop() lifting away cleanly before release ends.
    fx.sprites({
      name: 'pollen',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, fx.p.pollen * 0.6 * k),
      emit: 0.1,
      life: [0.26, 0.4],
      from: { shape: 'box', w: 1.4 * W, h: 0.72 * H, at: [0, 0.7 * H] },
      dir: UP,
      spread: 0.95,
      speed: [1.45 * riseScale, 2.45 * riseScale],
      gravity: -1.7 * riseScale,
      drag: 1.0,
      size: [0.072, 0.122],
      sizeOver: keys([0, 1], [0.68, 0.9], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.2),
      color: pollenPaint,
      glow: 1,
    });
  }

  // ---- 8. Finishing dorsal emergence pulse on stop()
  if (soft) {
    fx.shape(glow, {
      name: 'seam',
      when: 'stop',
      dur: 0.34,
      pos: (u) => [0, huskY + 0.5 * H * ease.outCubic(u)],
      size: [
        (u) => huskW * (0.95 + 0.45 * ease.out(u)),
        (u) => huskH * (0.95 + 0.38 * ease.out(u)),
      ],
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.42 * Math.min(dusk, 1.4) * bump(0.25)(u),
      p: { power: 1.55 },
    });
  }

  // ---- Audio & camera feel
  fx.sound('rise', { volume: 0.72 });
  fx.sound('charge', { loop: true, volume: 0.25 });
  fx.sound('sparkle', { when: 'stop', volume: 0.6 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.012 });
    fx.feel({ when: 'stop', shake: 0.06, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'spawn.cicada-husk-shed',
  title: 'Cicada Husk Shed',
  source: 'cicada-husk-shed/thornwake-root-climb',
  category: 'spawn',
  kind: 'peel',
  objects: ['husk', 'rootRing'],
  use: 'A creature or shapeshifter emerges from an old form: place at their feet while the husk splits and lifts flakes, soil spills, and dusk pollen until the transformation completes on stop.',
  find: {
    en: [
      'cicada husk shed',
      'husk shed',
      'molt',
      'moult',
      'shapeshift',
      'metamorphosis',
      'shell split',
      'emerge',
      'nymph climb',
      'pollen aura',
      'spawn transformation',
    ],
    zh: ['蝉蜕', '蜕壳', '变形', '羽化', '破壳', '化形', '花粉光环', '新生'],
  },
  events: ['spawn.portal', 'charge.gather', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.3,
  center: [0, 1.05],
  extentMax: 4.3,
  elemental: true,
  params: {
    climbHeight: {
      default: 1.5,
      min: 0.9,
      max: 2.4,
      about: 'Height the splitting husk and rising pollen column climb above the root breach, in units.',
    },
    huskWidth: {
      default: 0.9,
      min: 0.55,
      max: 1.45,
      about: 'Width of the cicada carapace shell and cracked ground ring, in units.',
    },
    seamSplit: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'How wide the dorsal seam parts open between the two carapace halves.',
    },
    soilSpill: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Grainy soil crumbs spilling downward per second from the climbing shell; 0 for none.',
    },
    flakes: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Pale moulted husk flakes peeling off and rising per second; 0 for none.',
    },
    pollen: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Drifting dusk pollen flecks rising around the husk per second; 0 for none.',
    },
    duskGlow: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Strength of the warm dusk aura, glowing dorsal fissure and emergence wing-veins.',
    },
    swirl: {
      default: 1,
      min: 0,
      max: 2.5,
      about: 'How fast the dusk pollen and flakes sway and swirl outward around the climbing husk; 0 lifts straight up.',
    },
  },
  variants: {
    amberDusk: {
      about: 'A warm evening moult bathed in amber light, dense golden pollen and a wide glowing seam.',
      colors: ['#f5b841', '#8f4a1c', '#ffe27a'],
      params: { seamSplit: 1.45, pollen: 30, duskGlow: 1.5, swirl: 1.8 },
    },
    gildedWings: {
      about: 'A golden cicada sheds tiny sparks between its outspread wings.',
      colors: ['#ffbc20', '#994907', '#ffe363'],
      params: {
        climbHeight: 1.45, huskWidth: 1.4, seamSplit: 1.05, soilSpill: 0,
        flakes: 0, pollen: 36, duskGlow: 0.82, swirl: 0.75,
      },
      parts: { rootRing: { off: true }, seam: { size: 1.2 }, pollen: { size: 1.25 } },
      glow: 0.48,
    },
    paleGhost: {
      about: 'An eerie moonlit shell shedding silver flakes in quiet stillness, with no falling soil.',
      colors: ['#9ec8e8', '#3c506b', '#d9f2ff'],
      params: { soilSpill: 0, flakes: 24, swirl: 0.25, duskGlow: 0.85 },
      parts: { soil: { off: true } },
      speed: 0.75,
    },
    thornBurst: {
      about: 'A tall, forceful root emergence throwing heavy clay spills and wide parting carapace shells.',
      colors: ['#74d94c', '#6b4222', '#d6ff6b'],
      params: { climbHeight: 2.1, huskWidth: 1.3, seamSplit: 1.6, soilSpill: 28, flakes: 22 },
      shake: 1.6,
    },
    compact: {
      about: 'A small, brisk shedding aura sized for a swift critter or minion, with tight pollen drift.',
      params: { climbHeight: 1.0, huskWidth: 0.6, soilSpill: 8, flakes: 8, pollen: 10 },
      speed: 1.35,
      volume: 0.7,
    },
    emberMolt: {
      about: 'A fiery carapace split glowing crimson and gold with heavy rising flakes and intense seam flare.',
      colors: ['#ff5a24', '#8c190a', '#ffd24c'],
      params: { seamSplit: 1.55, duskGlow: 1.65, flakes: 26, pollen: 24, soilSpill: 10 },
    },
    barkBeetle: {
      about: 'A low brown tree-bark split weeping glowing amber sap as a beetle chews its way out of the wood.',
      colors: ['#7a4e24', '#2f1d0f', '#f2a52a'],
      params: {
        climbHeight: 1.0, huskWidth: 0.82, seamSplit: 1.6, soilSpill: 28,
        flakes: 9, pollen: 0, duskGlow: 1.2, swirl: 0.35,
      },
      parts: { pollen: { off: true }, rootRing: { size: 1.15 }, soil: { size: 1.1 } },
      glow: 0.8,
      speed: 0.85,
    },
    dragonflyMolt: {
      about: 'An iridescent teal moult whose wide-parted husk reveals glowing gossamer wing-veins amid shimmering turquoise pollen.',
      colors: ['#2fd6c0', '#0b4654', '#b6fff2'],
      params: {
        climbHeight: 1.6, huskWidth: 1.35, seamSplit: 1.55, soilSpill: 8,
        flakes: 16, pollen: 30, duskGlow: 1.3, swirl: 1.85,
      },
      parts: { husk: { size: 1.2 }, seam: { size: 1 }, pollen: { size: 1.15 } },
      glow: 0.78,
      speed: 1.05,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
