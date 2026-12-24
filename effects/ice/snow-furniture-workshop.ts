import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  snowCrystalHeapGeometry,
  snowSawGeometries,
  snowSlabGeometry,
  snowStrataGeometry,
} from '../../shapes/ice-snow-furniture-workshop.ts';

type Params =
  | 'cutDepth'
  | 'blockGrain'
  | 'blockWidth'
  | 'blockHeight'
  | 'sawSpeed'
  | 'partGap'
  | 'crystalCount'
  | 'seamGlints';

const DURATION = 1.65;
const ACTIVE_DUR = 1.48;
const EXIT_U = 0.74;

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  const {
    cutDepth: depth,
    blockGrain: grain,
    blockWidth: bW,
    blockHeight: bH,
    sawSpeed: speed,
    partGap: part,
    crystalCount,
    seamGlints,
  } = fx.p as Record<Params, number>;

  // Seeded workshop variation so every play feels freshly carved.
  const heapShift = fx.rand.range(-0.04, 0.04);
  const seamBow = fx.rand.range(-0.025, 0.025);

  // Block quad sizing: pressed snow block occupies [-0.52, +0.52] x [-0.28, +0.46] inside quad.
  // Seat the block bottom right on y = 0 (the lit floor/bench plane) in both 2D and 3D.
  const blockQuadW = bW / 1.04;
  const blockQuadH = bH / 0.74;
  const halfDepth = Math.min(0.46, Math.max(0.28, bW * 0.28));

  // World-space cut seam coordinates aligned exactly with cutX = 0.08 in pressedSnowBlock.
  const cutWorldX = 0.08 * blockQuadW;
  const seamTopWorldY = bH;
  const seamLenWorld = (0.74 * (0.28 + 0.68 * depth)) * blockQuadH;
  const seamBotWorldY = seamTopWorldY - seamLenWorld;

  // Saw pass timing driven by sawSpeed.
  const cutStart = 0.1;
  const cutDur = Math.min(0.88, Math.max(0.38, 0.68 / speed));
  const cutEnd = cutStart + cutDur;
  const splitTime = cutStart + cutDur * 0.65;
  const postSplitDur = Math.max(0.1, ACTIVE_DUR - splitTime);
  const splitDist = part * 0.52 * blockQuadW;

  const cutProgress = (u: number): number => {
    const t = u * ACTIVE_DUR;
    if (t <= cutStart) return 0;
    if (t >= cutEnd) return 1;
    return ease.inOut((t - cutStart) / cutDur);
  };

  // Smooth entry and exit curves: flat themes collapse crisply to 0 at full alpha; soft themes fade cleanly.
  const exitScale = (u: number): number => {
    if (u < 0.07) return 0.82 + 0.18 * ease.outCubic(u / 0.07);
    if (flat && u > EXIT_U) {
      const s = 1 - ease.in((u - EXIT_U) / (1 - EXIT_U));
      return s < 0.34 ? 0 : s;
    }
    return 1;
  };
  const softAlpha = keys([0, 0.3], [0.07, 1], [EXIT_U, 1], [1, 0]);
  const layerAlpha = (u: number): number => (flat ? 1 : softAlpha(u));

  // ---- 1. Pressed drift-snow block: 3D left & right slabs + compaction strata bands + growing crystal heap
  const kerfHalf = 0.014;
  const leftX0 = -0.52 * blockQuadW;
  const leftX1 = cutWorldX - kerfHalf;
  const rightX0 = cutWorldX + kerfHalf;
  const rightX1 = 0.52 * blockQuadW;
  const leftSlab = snowSlabGeometry(leftX0, leftX1, halfDepth, bH, grain, 'right');
  const rightSlab = snowSlabGeometry(rightX0, rightX1, halfDepth, bH, grain, 'left');
  const leftStrata = snowStrataGeometry(leftX0, leftX1, halfDepth, bH, grain, 'right');
  const rightStrata = snowStrataGeometry(rightX0, rightX1, halfDepth, bH, grain, 'left');
  const grainT = Math.max(0, Math.min(1, (grain - 0.2) / 1.8));
  const strataRim = soft ? 0.34 + 0.42 * grainT : 0.22 + 0.32 * grainT;
  const strataEmissive = soft ? 0.08 + 0.16 * grainT : 0.03 + 0.08 * grainT;
  fx.mesh({
    name: 'snowBlock',
    at: 0,
    dur: ACTIVE_DUR,
    geometry: leftSlab,
    pos: [0, 0, 0],
    size: exitScale,
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: soft ? 0.68 : 0.45,
    emissive: soft ? 0.24 : 0.08,
    alpha: layerAlpha,
    fallback: 'none',
  });
  fx.mesh({
    name: 'snowBlock',
    at: 0,
    dur: ACTIVE_DUR,
    geometry: leftStrata,
    pos: [0, 0, 0],
    size: exitScale,
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: strataRim,
    emissive: strataEmissive,
    alpha: layerAlpha,
    fallback: 'none',
  });

  if (splitDist > 0.002) {
    const splitDrag = 5;
    const splitTravel = (1 - Math.exp(-splitDrag * postSplitDur)) / splitDrag;
    const splitSpeed = splitDist / splitTravel;
    const preSize = (u: number): number => exitScale((u * splitTime) / ACTIVE_DUR);
    const preAlpha = (u: number): number => layerAlpha((u * splitTime) / ACTIVE_DUR);
    const postSize = (u: number): number => exitScale((splitTime + u * postSplitDur) / ACTIVE_DUR);
    const postAlpha = (u: number): number => layerAlpha((splitTime + u * postSplitDur) / ACTIVE_DUR);
    fx.mesh({
      name: 'snowBlock',
      at: 0,
      dur: splitTime,
      geometry: rightSlab,
      pos: [0, 0, 0],
      size: preSize,
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: soft ? 0.68 : 0.45,
      emissive: soft ? 0.24 : 0.08,
      alpha: preAlpha,
      fallback: 'none',
    });
    fx.mesh({
      name: 'snowBlock',
      at: 0,
      dur: splitTime,
      geometry: rightStrata,
      pos: [0, 0, 0],
      size: preSize,
      variation: 0,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: strataRim,
      emissive: strataEmissive,
      alpha: preAlpha,
      fallback: 'none',
    });
    fx.mesh({
      name: 'snowBlock',
      at: splitTime,
      dur: postSplitDur,
      geometry: rightSlab,
      pos: [0, 0, 0],
      rot: 0,
      speed: splitSpeed,
      drag: splitDrag,
      gravity: 0,
      size: postSize,
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: soft ? 0.68 : 0.45,
      emissive: soft ? 0.24 : 0.08,
      alpha: postAlpha,
      fallback: 'none',
    });
    fx.mesh({
      name: 'snowBlock',
      at: splitTime,
      dur: postSplitDur,
      geometry: rightStrata,
      pos: [0, 0, 0],
      rot: 0,
      speed: splitSpeed,
      drag: splitDrag,
      gravity: 0,
      size: postSize,
      variation: 0,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: strataRim,
      emissive: strataEmissive,
      alpha: postAlpha,
      fallback: 'none',
    });
  } else {
    fx.mesh({
      name: 'snowBlock',
      at: 0,
      dur: ACTIVE_DUR,
      geometry: rightSlab,
      pos: [0, 0, 0],
      size: exitScale,
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: soft ? 0.68 : 0.45,
      emissive: soft ? 0.24 : 0.08,
      alpha: layerAlpha,
      fallback: 'none',
    });
    fx.mesh({
      name: 'snowBlock',
      at: 0,
      dur: ACTIVE_DUR,
      geometry: rightStrata,
      pos: [0, 0, 0],
      size: exitScale,
      variation: 0,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: strataRim,
      emissive: strataEmissive,
      alpha: layerAlpha,
      fallback: 'none',
    });
  }

  fx.mesh({
    name: 'snowBlock',
    at: 0,
    dur: ACTIVE_DUR,
    geometry: snowCrystalHeapGeometry,
    pos: [cutWorldX + 0.02 + heapShift, -halfDepth * 0.68, 0],
    size: (u) => {
      const h = ease.out(cutProgress(u)) * exitScale(u) * (0.76 + 0.44 * (bW / 1.65));
      return h < 0.03 ? 0 : h;
    },
    variation: 0,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    rim: soft ? 0.6 : 0.35,
    emissive: soft ? 0.3 : 0.08,
    alpha: layerAlpha,
    fallback: 'none',
  });

  // ---- 2. Luminous pale ice-seam ribbon tracing across the top face and down the front cut line
  const seamRibbonDur = Math.max(0.55, ACTIVE_DUR - cutStart - 0.16);
  const seamRibbonW = (u: number): number => {
    const base = pix ? 0.095 : 0.068;
    const env = flat
      ? keys([0, 0.45], [0.16, 1], [0.76, 0.9], [0.88, 0], [1, 0])(u)
      : keys([0, 0.2], [0.18, 1], [0.72, 0.82], [1, 0])(u);
    const w = base * env;
    return flat && w < 0.02 ? 0 : w;
  };
  fx.ribbon({
    name: 'cutSeamArc',
    at: cutStart,
    dur: seamRibbonDur,
    segments: 24,
    path: (s, u) => {
      const t = cutStart + u * seamRibbonDur;
      const p = t >= cutEnd ? 1 : ease.inOut(Math.max(0, (t - cutStart) / cutDur));
      const xShift = part * 0.25 * Math.max(0, (p - 0.68) / 0.32) * blockQuadW;
      const frontZ = halfDepth + 0.035;
      if (s < 0.28) {
        const kTop = s / 0.28;
        const z = -halfDepth * 0.92 + (frontZ + halfDepth * 0.92) * kTop;
        return [cutWorldX + xShift, seamTopWorldY + 0.025, z];
      }
      const kFront = (s - 0.28) / 0.72;
      const y = seamTopWorldY + 0.025 - (seamLenWorld + 0.025) * p * kFront;
      const z = frontZ + Math.sin(kFront * Math.PI) * (0.025 + Math.abs(seamBow));
      return [cutWorldX + xShift + seamBow * Math.sin(kFront * Math.PI), y, z];
    },
    width: seamRibbonW,
    taper: (s) => Math.sin(s * Math.PI),
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alpha: flat ? (u) => (seamRibbonW(u) > 0 ? 1 : 0) : fade(0.08, 0.28),
    glow: soft ? 0.9 : 0,
  });

  // ---- 3. Long toothed snow saw: 3D extruded blade & bevelled handle slicing down the front kerf
  const sawDur = Math.min(ACTIVE_DUR - 0.12, cutEnd + 0.18);
  const sawQuadW = Math.max(0.95, bW * 0.58);
  const sawQuadH = Math.max(0.46, bH * 0.38);
  const sawScale = (u: number): number => {
    if (u < 0.1) return 0.5 + 0.5 * ease.outCubic(u / 0.1);
    if (flat && u > 0.78) {
      const s = 1 - ease.in((u - 0.78) / 0.22);
      return s < 0.34 ? 0 : s;
    }
    return 1;
  };
  const { blade: sawBladeMesh, handle: sawHandleMesh } = snowSawGeometries(sawQuadW, sawQuadH);
  const sawStartZ = seamTopWorldY + 0.18;
  const sawEndZ = Math.max(0.28, seamBotWorldY + 0.2);
  const sawLift = -Math.max(0.15, sawStartZ - sawEndZ) / sawDur;
  const sawPitch = (u: number): number => {
    const t = 0.04 + u * sawDur;
    const p = t <= cutStart ? 0 : t >= cutEnd ? 1 : ease.inOut((t - cutStart) / cutDur);
    return 0.22 - (calm ? 0 : Math.sin(p * Math.PI * 5) * 0.045);
  };
  const sawAlpha = flat ? 1 : keys([0, 0.2], [0.1, 1], [0.8, 1], [1, 0]);
  const sawPos: [number, number, number] = [cutWorldX + 0.24 * sawQuadW, -(halfDepth + 0.08), sawStartZ];

  fx.mesh({
    name: 'sawBlade',
    at: 0.04,
    dur: sawDur,
    geometry: sawBladeMesh,
    pos: sawPos,
    lift: sawLift,
    gravity: 0,
    drag: 0,
    rot: 0,
    tilt: sawPitch,
    size: sawScale,
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: soft ? 0.72 : 0.45,
    emissive: soft ? 0.34 : 0.1,
    alpha: sawAlpha,
    fallback: 'none',
  });

  fx.mesh({
    name: 'sawBlade',
    at: 0.04,
    dur: sawDur,
    geometry: sawHandleMesh,
    pos: sawPos,
    lift: sawLift,
    gravity: 0,
    drag: 0,
    rot: 0,
    tilt: sawPitch,
    size: sawScale,
    variation: 0,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: soft ? 0.58 : 0.35,
    emissive: soft ? 0.22 : 0.08,
    alpha: sawAlpha,
    fallback: 'none',
  });

  // ---- 4. Crisp icy completion ring popping right on the front face as the saw finishes slicing
  const flashDur = Math.min(0.32, Math.max(0.22, DURATION - cutEnd - 0.16));
  const flashPos: [number, number, number] = [cutWorldX, seamBotWorldY + seamLenWorld * 0.2, halfDepth + 0.07];
  if (flat) {
    fx.shape(solidRing, {
      name: 'cutFlash',
      at: cutEnd,
      dur: flashDur,
      pos: flashPos,
      facing: 'upright',
      size: Math.max(0.55, bH * 0.65),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.24, 0.84, ease.outCubic),
        width: keys([0, 0.18], [0.64, 0.11], [0.8, 0.06], [0.82, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'cutFlash',
      at: cutEnd,
      dur: flashDur,
      pos: flashPos,
      facing: 'upright',
      size: Math.max(0.62, bH * 0.72),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.88,
      alpha: keys([0, 0.86], [0.24, 0.88], [1, 0]),
      p: {
        radius: ramp(0.22, 0.82, ease.outCubic),
        width: ramp(0.11, 0.025, ease.out),
        bloom: 0.75,
      },
    });
  }

  // ---- 5. Thin fan of fine carved snow crystals sprayed from the kerf and dropping to the bench under real gravity
  const crystalTotal = crystalCount * k * (calm ? 0.45 : 1) * (pix ? 0.72 : 1);
  const crystalSizeOver = flat
    ? keys([0, 0.35], [0.16, 1], [0.74, 0.82], [0.88, 0.42], [0.881, 0])
    : keys([0, 0.3], [0.18, 1], [0.76, 0.85], [1, 0.2]);
  fx.sprites({
    name: 'crystalFan',
    at: cutStart + 0.04,
    sprite: 'shard',
    count: crystalTotal,
    emit: Math.min(0.68, cutDur),
    life: [0.42, 0.66],
    from: { shape: 'line', from: [cutWorldX, seamTopWorldY], to: [cutWorldX, seamBotWorldY] },
    dir: -Math.PI * 0.16,
    spread: calm ? 0.55 : 1.05,
    speed: calm ? [0.45, 0.9] : [0.85, 1.8],
    drag: 1.4,
    gravity: calm ? 1.8 : 3.6,
    size: pix ? [0.055, 0.09] : [0.064, 0.11],
    aspect: [1.3, 2.0],
    sizeOver: crystalSizeOver,
    rot: [0, Math.PI],
    spin: calm ? [-2, 2] : [-7, 7],
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? undefined : fade(0.06, 0.32),
    glow: soft ? 0.65 : 0,
    depthOffset: (p) => halfDepth + 0.04 + (p.r[3] - 0.5) * (halfDepth * 1.9 + 0.45) * (0.35 + 0.65 * p.u),
  });

  // ---- 6. Cold lamplight frost glints sparkling along the fresh-cut pale seam
  const glintTotal = seamGlints * k * (calm ? 0.45 : 1) * (pix ? 0.72 : 1);
  const glintSizeOver = flat
    ? keys([0, 0.25], [0.28, 1], [0.7, 0.55], [0.701, 0])
    : bump(0.32);
  fx.sprites({
    name: 'frostGlints',
    at: cutStart + 0.1,
    sprite: 'flare',
    count: glintTotal,
    emit: Math.min(0.75, cutDur + 0.12),
    life: [0.3, 0.52],
    from: { shape: 'line', from: [cutWorldX, seamTopWorldY], to: [cutWorldX, seamBotWorldY] },
    dir: Math.PI * 0.5,
    spread: 1.6,
    speed: calm ? [0.18, 0.4] : [0.32, 0.76],
    drag: 2.4,
    gravity: -0.45,
    size: pix ? [0.072, 0.115] : [0.095, 0.165],
    sizeOver: glintSizeOver,
    rot: pix ? 0 : [0, 1.5],
    spin: pix ? 0 : [-2.4, 2.4],
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? undefined : fade(0.08, 0.34),
    glow: soft ? 0.92 : 0,
    depthOffset: (p) => halfDepth + 0.08 + (p.r[3] - 0.5) * (halfDepth * 1.6 + 0.28),
  });

  // ---- 7. Winter workshop lamplight brightening across the fresh snow seam as the block parts
  fx.light({
    name: 'light',
    at: 0,
    dur: ACTIVE_DUR,
    pos: [cutWorldX, bH * 0.52],
    color: 'accent',
    intensity: keys([0, 0.3], [cutEnd / ACTIVE_DUR, 1.35], [EXIT_U, 0.82], [1, 0]),
    radius: Math.max(2.2, bW * 1.35 + 0.8),
  });

  // Tactile snap right as the saw finishes slicing through the pressed snow block.
  fx.feel({ at: cutEnd, shake: 0.045, zoom: 0.01 });

  // Layered winter workshop audio: crisp saw-rasp sweeps + frosty seam completion chime.
  fx.sound('slash', { at: cutStart + 0.06, volume: 0.52, pitch: 0.92 * Math.sqrt(speed) });
  fx.sound('whoosh', { at: cutStart + cutDur * 0.5, volume: 0.45, pitch: 1.08 * Math.sqrt(speed) });
  fx.sound('sparkle', { at: cutEnd, volume: 0.65, pitch: 1.28 });
}

export default defineEffect({
  id: 'ice.snow-furniture-workshop',
  title: 'Snow Furniture Workshop',
  category: 'ice',
  objects: ['snowBlock', 'sawBlade'],
  kind: 'trace',
  use: 'A long snow saw slips through a pressed drift-snow block on a winter workshop bench, leaving a clean pale seam and showering fine ice crystals into a soft heap below.',
  find: {
    en: [
      'snow block cut',
      'snow furniture',
      'ice carving',
      'snow saw',
      'pressed snow seam',
      'winter workshop',
      'snow crystals',
      'drift block',
    ],
    zh: ['雪块切割', '雪雕工坊', '冰雕木锯', '压雪缝线', '冬日作坊', '雪屑飞溅'],
  },
  events: ['attack.slash', 'break.wood', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  // Largest reach at max blockWidth, blockHeight and crystalCount is ~1.82 -> extentMax 2.4 stays tight and safe.
  extentMax: 2.4,
  source: 'snow-furniture-workshop/pressed-snow-block-cut-line',
  params: {
    cutDepth: {
      default: 0.72,
      min: 0.25,
      max: 1.0,
      about: 'How deeply the snow saw slices into the pressed drift block, as a share of block height.',
    },
    blockGrain: {
      default: 1.0,
      min: 0.2,
      max: 2.0,
      about: 'Density and contrast of the horizontal pressed-snow compaction layers across the block face.',
    },
    blockWidth: {
      default: 1.65,
      min: 1.1,
      max: 2.3,
      about: 'Width of the pressed snow block resting on the workshop bench, in units.',
    },
    blockHeight: {
      default: 1.15,
      min: 0.75,
      max: 1.65,
      about: 'Height of the pressed snow block, in units.',
    },
    sawSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.75,
      about: 'How briskly the long snow saw draws along the cut line across the snow block.',
    },
    partGap: {
      default: 0.14,
      min: 0,
      max: 0.34,
      about: 'How far the freshly cut snow slab parts along the pale seam as the pass finishes; 0 keeps the seam tight.',
    },
    crystalCount: {
      default: 26,
      min: 0,
      max: 56,
      about: 'Fine carved snow crystals sprayed from the saw kerf to drop to the bench under gravity; 0 for none.',
    },
    seamGlints: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Cold lamplight frost glints sparkling along the fresh-cut pale seam; 0 for none.',
    },
  },
  variants: {
    lamplightBench: {
      about: 'Warm winter-yard lantern glow over cobalt-shadowed snow: deep cut, amber-lit seam, and heavy falling crystals.',
      colors: ['#e8f4ff', '#2b4b7e', '#ffb347', '#fff8e0'],
      params: { cutDepth: 0.92, blockGrain: 1.55, crystalCount: 42, partGap: 0.24 },
    },
    glacierSlab: {
      about: 'Crisp Arctic ice-bench trim: wide cyan-and-indigo slab sliced briskly with bold compaction grain and bright glints.',
      colors: ['#80f2ff', '#1b355c', '#54b8ff', '#e8ffff'],
      speed: 1.25,
      params: { blockWidth: 2.15, blockHeight: 1.45, sawSpeed: 1.55, seamGlints: 24, blockGrain: 1.8 },
    },
    shallowScore: {
      about: 'Gentle layout score line: a shallow kerf across a compact snow block with minimal parting and light dust.',
      colors: ['#d4e8ff', '#3a4a6b', '#7be3ff', '#ffffff'],
      params: { cutDepth: 0.3, partGap: 0.04, blockWidth: 1.3, crystalCount: 14 },
      volume: 0.7,
    },
    handCarved: {
      about: 'Saw-free frost parting with the blade hidden: a mint-and-violet pressed block splits along a glowing seam.',
      colors: ['#63f5c8', '#222b4d', '#d46bff', '#ffffff'],
      params: { cutDepth: 0.85, partGap: 0.28, seamGlints: 22 },
      parts: { sawBlade: { off: true } },
    },
    cleanWorkshop: {
      about: 'Tidy bench preview with zero falling crystals or glints and no completion ring, showing only block, saw, and seam.',
      params: { crystalCount: 0, seamGlints: 0, cutDepth: 0.68 },
      parts: { cutFlash: { off: true } },
      volume: 0.65,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
