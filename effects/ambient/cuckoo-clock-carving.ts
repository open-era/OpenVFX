import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { carvingWorkbench, lindenCarvingBlock, woodCarvingKnife } from '../../shapes/ambient-cuckoo-clock-carving.ts';

type Params =
  | 'chipCount'
  | 'cutDepth'
  | 'woodGlow'
  | 'blockWidth'
  | 'cutSpeed'
  | 'curlSize'
  | 'knifeSize'
  | 'grainDensity';

const DURATION = 2.0;
const UP = Math.PI / 2;

/** Both standard and reduced-motion versions share one builder so timing and parts never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const cutDepth = fx.p.cutDepth;
  const woodGlow = fx.p.woodGlow;
  const blockW = fx.p.blockWidth;
  const blockH = blockW * 0.72;
  const cSpeed = fx.p.cutSpeed;
  const curlSz = fx.p.curlSize;
  const knifeSz = fx.p.knifeSize;
  const grain = fx.p.grainDensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const bodyAt = 0.05;
  const bodyDur = 1.84;
  const blockY = blockH * 0.08;
  const benchY = -blockH * 0.72;

  const cutProgress = (u: number): number =>
    ease.inOut(clamp01((u - 0.05) / (0.64 / Math.max(0.55, Math.min(1.6, cSpeed)))));

  const cutWorld = (c: number): Vec2 => {
    const qx = lerp(-0.62, 0.64, c);
    const gx = (qx + 0.64) / 1.28;
    const qy = -0.02 + 0.14 * Math.sin(gx * Math.PI);
    return [qx * blockW, blockY + qy * blockH];
  };

  const shrinkCurve = flat
    ? calm
      ? keys([0, 0.55], [0.1, 1], [0.82, 1], [0.93, 0])
      : keys([0, 0.44], [0.1, 1.04], [0.18, 1], [0.82, 1], [0.93, 0])
    : calm
      ? keys([0, 0.9], [0.12, 1], [0.84, 1], [0.96, 0.78])
      : keys([0, 0.68], [0.1, 1.04], [0.18, 1], [0.84, 1], [0.96, 0.74]);

  const bodyAlpha = flat ? 1 : keys([0, 0], [0.08, 1], [0.84, 0.96], [0.96, 0]);

  // ---- Sturdy timber workbench plank beneath the linden carving blank
  fx.shape(carvingWorkbench, {
    name: 'workBench',
    space: 'ground',
    at: bodyAt,
    dur: bodyDur,
    pos: [0, benchY],
    size: [blockW * 1.18, blockH * 0.56],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: 0.34,
    alpha: bodyAlpha,
    p: {
      shrink: shrinkCurve,
    },
  });

  // ---- Pale linden cuckoo-clock carving blank with lengthening luminous cut groove
  fx.shape(lindenCarvingBlock, {
    name: 'lindenBlock',
    at: bodyAt,
    dur: bodyDur,
    pos: [0, blockY],
    size: [blockW, blockH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.56 + 0.22 * Math.min(1.5, woodGlow),
    alpha: bodyAlpha,
    p: {
      cut: cutProgress,
      depth: cutDepth,
      glow: woodGlow,
      grain,
      shrink: shrinkCurve,
    },
  });

  // ---- Springy curled wood shaving ribbon lifting upward off the biting knife edge
  const shavingPath = (scaleMul: number, angShift: number) => (s: number, u: number): Vec2 => {
    const grow = cutProgress(u);
    const [cx, cy] = cutWorld(grow);
    const len = 0.2 + 0.8 * grow;
    const t = s * len;
    const baseR = 0.44 * curlSz * scaleMul * (0.45 + 0.55 * grow);
    const centerX = cx + 0.26 * curlSz * scaleMul * (0.4 + 0.6 * grow);
    const centerY = cy + 0.42 * curlSz * scaleMul * (0.45 + 0.55 * grow);
    const turns = (calm ? 1.05 : 1.35) + 1.85 * grow;
    const ang = -Math.PI * 0.75 + angShift + t * turns * Math.PI;
    const rad = Math.max(0.05, baseR * (1 - 0.68 * t));
    const spX = centerX + Math.cos(ang) * rad;
    const spY = centerY + Math.sin(ang) * rad;
    const blend = ease.out(clamp01(s / 0.22));
    return [lerp(cx, spX, blend), lerp(cy, spY, blend)];
  };

  const curlHead = (u: number): number => ease.outCubic(clamp01((u - 0.07) / (0.56 / Math.max(0.55, Math.min(1.6, cSpeed)))));
  const curlTail = (u: number): number => (u < 0.7 ? 0 : ease.inOut(clamp01((u - 0.7) / 0.14)));
  const curlW = (u: number): number => (u > 0.76 ? clamp01((0.84 - u) / 0.08) : 1);

  fx.ribbon({
    name: 'woodCurl',
    at: bodyAt,
    dur: bodyDur,
    path: shavingPath(1.0, 0),
    head: curlHead,
    tail: curlTail,
    width: (u) => (0.14 + 0.06 * cutDepth) * (flat ? 1.18 : 1) * curlW(u),
    taper: (s) => 0.34 + 0.66 * Math.sin(s * Math.PI * 0.85 + 0.2),
    color: ['accent', 'accent', 'core'],
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.96], [0.74, 0.9], [0.86, 0]),
    glow: 0.76,
    segments: 30,
  });

  fx.ribbon({
    name: 'woodCurl',
    at: bodyAt,
    dur: bodyDur,
    path: shavingPath(0.76, 0.45),
    head: curlHead,
    tail: curlTail,
    width: (u) => (0.09 + 0.04 * cutDepth) * (flat ? 1.15 : 1) * curlW(u),
    taper: (s) => 0.3 + 0.7 * Math.sin(s * Math.PI * 0.85 + 0.2),
    color: ['core', 'accent', 'secondary'],
    alpha: flat ? 1 : keys([0, 0], [0.1, 0.92], [0.74, 0.86], [0.86, 0]),
    glow: 0.72,
    segments: 26,
  });

  // ---- Short angled sloyd woodcarving knife slicing smoothly along the cut line
  fx.shape(woodCarvingKnife, {
    name: 'carvingKnife',
    at: bodyAt,
    dur: bodyDur,
    pos: (u) => {
      const [cx, cy] = cutWorld(cutProgress(u));
      return [cx - 0.42 * knifeSz, cy + 0.24 * knifeSz];
    },
    rot: (u) => -0.46 + 0.14 * Math.cos(cutProgress(u) * Math.PI),
    size: [knifeSz * 1.15, knifeSz * 0.56],
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: 0.52,
    alpha: bodyAlpha,
    p: {
      shrink: shrinkCurve,
    },
  });

  // ---- Even spray of fine linden wood shavings & chips drifting down to the workbench under real gravity
  if (fx.p.chipCount > 0) {
    const count = Math.max(5, Math.round(fx.p.chipCount * fx.intensity * (calm ? 0.45 : 1)));
    const chipSize = pix ? keys([0, 0.4], [0.15, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.3], [0.15, 1], [0.78, 0.72], [1, 0]);
    const chipAlpha = pix ? undefined : fade(0.08, 0.34);

    fx.sprites({
      name: 'woodChips',
      sprite: calm ? 'mote' : 'shard',
      at: 0.18,
      count,
      emit: 0.78,
      life: [0.46, 0.74],
      from: { shape: 'line', from: cutWorld(0.08), to: cutWorld(0.96) },
      dir: UP - 0.38,
      spread: calm ? 0.4 : 0.95,
      speed: calm ? [0.5, 0.9] : [1.15, 2.0],
      gravity: calm ? 1.2 : 3.5,
      drag: 0.68,
      size: [0.072, 0.125],
      aspect: calm ? 1 : [1.2, 2.1],
      rot: [-0.8, 0.8],
      spin: calm ? 0 : [-4.5, 4.5],
      sizeOver: chipSize,
      alphaOver: chipAlpha,
      color: ['core', 'accent', 'primary'],
      glow: 0.82,
    });
  }

  // ---- Warm workshop lamp light illuminating the pale linden block and groove
  fx.light({
    name: 'benchLight',
    at: bodyAt,
    dur: bodyDur - 0.04,
    color: 'primary',
    intensity: keys([0, 0], [0.2, 0.75 * Math.min(1.5, woodGlow)], [0.74, 0.65 * Math.min(1.5, woodGlow)], [0.95, 0]),
    radius: blockW * 2.1 + 0.8,
  });

  // ---- Crisp wood-carving bite, blade slice, and soft chip settle sounds
  fx.sound('slash', { at: 0.14, pitch: 1.15, volume: 0.32 });
  fx.sound('whoosh', { at: 0.28, pitch: 0.95 + 0.14 * cSpeed, volume: 0.28 });
  fx.sound('pop', { at: 0.54, pitch: 1.08, volume: 0.26 });

  if (!calm) {
    fx.feel({ at: 0.16, shake: 0.04 });
  }
}

export default defineEffect({
  id: 'ambient.cuckoo-clock-carving',
  title: 'Cuckoo Clock Carving',
  category: 'ambient',
  kind: 'trace',
  objects: ['workBench', 'lindenBlock', 'carvingKnife'],
  source: 'cuckoo-clock-carving/linden-blank-first-cut',
  use: 'A woodcarving knife bites into a pale linden block on a workbench, opening a clean luminous groove as a springy curl of wood shavings lifts off the blade and fine chips drift down to the bench.',
  find: {
    en: ['cuckoo clock', 'wood carving', 'linden block', 'wood shavings', 'carving knife', 'workbench', 'wood chips', 'carpentry'],
    zh: ['布谷鸟钟雕刻', '木雕', '椴木坯料', '木屑卷', '刻刀', '木工台'],
  },
  events: ['break.wood', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 2.95,
  elemental: true,
  params: {
    chipCount: { default: 24, min: 0, max: 52, about: 'Number of fine wood chips and shavings drifting down to the bench; 0 for none.' },
    cutDepth: { default: 1.0, min: 0.4, max: 1.65, about: 'Width and depth of the clean carved groove opening across the pale linden block.' },
    woodGlow: { default: 1.0, min: 0.35, max: 1.65, about: 'Warm luminance of the freshly cut wood groove and workshop lamp glow.' },
    blockWidth: { default: 1.6, min: 1.1, max: 2.25, about: 'Half-width of the pale linden carving block and workbench surface, in units.' },
    cutSpeed: { default: 1.0, min: 0.55, max: 1.6, about: 'How briskly the sloyd carving knife travels across the linden grain.' },
    curlSize: { default: 1.0, min: 0.5, max: 1.55, about: 'Size of the springy curled wood shaving lifting off the blade.' },
    knifeSize: { default: 0.72, min: 0.45, max: 1.0, about: 'Scale of the woodcarving knife travelling along the cut line.' },
    grainDensity: { default: 8, min: 4, max: 14, about: 'Fineness of the linden woodgrain contours drawn across the block face.' },
  },
  variants: {
    fallingLinden: {
      about: 'A single pale linden shaving curls into a spiral as it drops.',
      colors: ['#f2d29d', '#b6783c', '#eac185'],
      params: { chipCount: 0, blockWidth: 1.8, curlSize: 1.5, cutDepth: 0.94, cutSpeed: 1 },
      glow: 0,
      shake: 0,
      volume: 0,
      parts: {
        workBench: { off: true },
        lindenBlock: { off: true },
        carvingKnife: { off: true },
        benchLight: { off: true },
        woodCurl: { rotation: -1.57, offset: [-0.6, 0.4] },
      },
    },
    lindenWarm: {
      about: 'Warm honey linden wood on a walnut workbench with a glowing amber fresh groove and lively chip spray.',
      colors: ['#e8c589', '#6b4226', '#f59e0b'],
      params: { woodGlow: 1.35, cutDepth: 1.25, chipCount: 34 },
    },
    pineChalet: {
      about: 'Bright golden pine clock-blank on a deep spruce bench carved briskly with a large springy curl and fine grain.',
      colors: ['#facc15', '#166534', '#ea580c'],
      speed: 1.25,
      params: { cutSpeed: 1.4, curlSize: 1.4, grainDensity: 12 },
    },
    deepGouge: {
      about: 'A wide heavy block carved slowly with a deep wide groove, bold slate knife and sparse drifting shavings.',
      colors: ['#fb923c', '#334155', '#06b6d4'],
      speed: 0.82,
      params: { blockWidth: 2.05, cutDepth: 1.55, knifeSize: 0.92, chipCount: 12 },
    },
    cleanScribe: {
      about: 'A compact fine-cut linden blank with a crisp shallow groove, dainty curl and no airborne chip spray.',
      colors: ['#a78bfa', '#3b0764', '#ec4899'],
      params: { blockWidth: 1.22, cutDepth: 0.55, curlSize: 0.65, chipCount: 0 },
    },
    softLightGrooves: {
      about: 'Soft warm light gently tracing a luminous groove across a dark grained wood panel.',
      colors: ['#8b5a34', '#4a2c18', '#ffd89b'],
      speed: 0.75,
      glow: 1.45,
      shake: 0,
      volume: 0,
      params: { chipCount: 0, blockWidth: 2.15, cutDepth: 0.62, woodGlow: 1.6, cutSpeed: 0.7, curlSize: 0.5, grainDensity: 14 },
      parts: {
        workBench: { off: true },
        woodCurl: { size: 0.2 },
        carvingKnife: { off: true },
      },
    },
    parchmentPeel: {
      about: 'A slim knife scrapes across a wide thin cream vellum sheet on a dark desk, peeling a slender pale parchment shaving with fine scraps drifting off.',
      colors: ['#f1e0b8', '#3d2c1e', '#b98a54', '#fff7e0'],
      stretch: [1.15, 0.55],
      glow: 0.72,
      params: { blockWidth: 1.9, cutDepth: 0.56, woodGlow: 0.75, cutSpeed: 1.15, curlSize: 1.05, knifeSize: 1.0, grainDensity: 4, chipCount: 14 },
      parts: {
        workBench: { colors: { secondary: '#3d2c1e', accent: '#5c3f28', core: '#7a5738' } },
        carvingKnife: { size: 1.12, colors: { secondary: '#8a5a32', accent: '#e0b45a', core: '#9fb2be' } },
        woodCurl: { size: 0.75, glow: 1.5, colors: { accent: '#e3c084', core: '#fffdf0' } },
        woodChips: { size: 0.85 },
      },
    },
    darkGrainReveal: {
      about: 'A pale linden blank carved open to expose dark walnut-toned grain in a shadowed groove with dark shavings curling off.',
      colors: ['#e9d3a8', '#3a2416', '#2b170c', '#24130a'],
      glow: 0,
      shake: 0,
      params: { woodGlow: 0.35, grainDensity: 14, cutDepth: 1.5, blockWidth: 1.8, cutSpeed: 0.9, chipCount: 14 },
      parts: {
        workBench: { colors: { secondary: '#3a2416', accent: '#2b170c', core: '#24130a' } },
        carvingKnife: { colors: { secondary: '#8a5a32', accent: '#d9a94e', core: '#dfe6ea' } },
        woodCurl: { colors: { accent: '#6b4526', core: '#9a6a3a' }, glow: 1.1 },
        woodChips: { colors: { primary: '#a06a38', accent: '#7a4e26', core: '#c08a50' } },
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
