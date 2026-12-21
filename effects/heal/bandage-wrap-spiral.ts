import { bump, clamp01, defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { coilHalo, tablePool } from '../../shapes/heal-bandage-wrap-spiral.ts';

type Param =
  | 'spiralPitch'
  | 'unrollSpeed'
  | 'stripWidth'
  | 'coilTurns'
  | 'spoolSize'
  | 'sealGlow'
  | 'fibreCount'
  | 'seamDetail';

const DURATION = 1.5;
const CLEAN_END = 1.4;

// Turned wooden bobbin with flared end flanges, slim barrel core and top spindle peg (12 segments -> 264 tris).
const SPOOL_WOOD_LATHE = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0, 0],
    [0.40, 0],
    [0.42, 0.08],
    [0.39, 0.17],
    [0.18, 0.20],
    [0.18, 0.73],
    [0.39, 0.76],
    [0.41, 0.84],
    [0.38, 0.91],
    [0.11, 0.92],
    [0.09, 1],
    [0, 1],
  ] as [number, number][],
};

// Inner wound cotton cylinder that remains once the strip unrolls (12 segments -> 120 tris).
const SPOOL_COTTON_INNER = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0, 0.20],
    [0.21, 0.20],
    [0.225, 0.36],
    [0.215, 0.56],
    [0.21, 0.73],
    [0, 0.73],
  ] as [number, number][],
};

// Outer wound cotton wrap that dissolves away as the strip unrolls off the spool (12 segments -> 120 tris).
const SPOOL_COTTON_OUTER = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0, 0.21],
    [0.33, 0.21],
    [0.345, 0.37],
    [0.335, 0.56],
    [0.325, 0.72],
    [0, 0.72],
  ] as [number, number][],
};

/**
 * Bandage Wrap Spiral: a narrow cotton strip slides off an upright turned wooden spool and unrolls
 * in a loose spiral flat across a worktable, settling into a calm coil with a gentle healing glow.
 */
function bandageWrapSpiral(fx: Fx<Param>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const {
    spiralPitch: pitch,
    unrollSpeed: speed,
    stripWidth: stripW,
    coilTurns: turns,
    spoolSize: spoolK,
    sealGlow: sealK,
    fibreCount: fibres,
    seamDetail: seamK,
  } = fx.p as Record<Param, number>;
  const fibreSpread = fx.rand.range(0.85, 1.2);

  // Unroll window shrinks with faster unrollSpeed so the strip lays down briskly and rests longer.
  const unrollDur = clamp01(0.68 / speed) * 0.92;
  const unrollEndU = clamp01(unrollDur / CLEAN_END);
  const settleAt = unrollDur * 0.92;

  // Key layout anchors on the worktable floor (x = right, y = away, z = height).
  // Kept on y = 0 so the upright spool mesh aligns identically with the mat in both 2D and 3D views.
  const spoolPos: Vec2 = [-0.82 - 0.12 * pitch, 0];
  const coilCenter: Vec2 = [0.28 + 0.12 * pitch, 0];
  const rOuter = (0.44 + 0.34 * pitch) * k;
  const rInner = 0.09 * k;
  const theta0 = -Math.PI * 0.62;

  // Tangent connection from the right side of the wound cotton spool down onto the worktable spiral.
  const p0x = spoolPos[0] + 0.22 * spoolK;
  const p0y = spoolPos[1] + 0.14 * spoolK;
  const p0z = 0.24 * spoolK;
  const p3x = coilCenter[0] + Math.cos(theta0) * rOuter;
  const p3y = coilCenter[1] + Math.sin(theta0) * rOuter;
  const tableZ = 0.045;
  // Control point curves gently along the worktable into the outer turn.
  const cpx = lerp(p0x, p3x, 0.52);
  const cpy = Math.min(p0y, p3y) - 0.16;

  // Continuous 3D path s in 0..1 on the worktable: [0..0.20] feed lead from spool, [0.20..1] flat spiral.
  const spiralPath = (s: number, u: number): Vec3 => {
    const headPos = ease.outCubic(clamp01(u / Math.max(0.18, unrollEndU)));
    // Subtle soft lift in height right at the moving head as each turn lays itself onto the table.
    const distHead = Math.max(0, headPos - s);
    const wave = calm ? 0 : Math.exp(-distHead * 9) * 0.08 * Math.abs(Math.sin(u * 26)) * (1 - clamp01((u - unrollEndU) / 0.12));

    if (s <= 0.2) {
      const t = s / 0.2;
      const it = 1 - t;
      const x = it * it * p0x + 2 * it * t * cpx + t * t * p3x;
      const y = it * it * p0y + 2 * it * t * cpy + t * t * p3y;
      const z = lerp(p0z, tableZ, ease.out(t)) + wave;
      return [x, y, z];
    }
    const t = (s - 0.2) / 0.8;
    const ang = theta0 + t * turns * TAU;
    const rad = lerp(rOuter, rInner, Math.pow(t, 0.92));
    const x = coilCenter[0] + Math.cos(ang) * rad;
    const y = coilCenter[1] + Math.sin(ang) * rad;
    return [x, y, tableZ + wave];
  };

  // Clean flat-theme open/close envelope: ribbons vanish cleanly BEFORE the table & spool retract,
  // while soft themes hold their full footprint and dissolve smoothly by alpha.
  const shapeOpen = flat
    ? keys([0, 0.68], [0.06, 1], [0.84, 1], [0.94, 0.30], [0.95, 0])
    : keys([0, 0.72], [0.08, 1], [1, 1]);

  // 1. Rounded wooden worktable mat grounding the spool and spiral on the floor plane.
  fx.shape(tablePool, {
    name: 'tableMat',
    space: 'ground',
    at: 0,
    dur: CLEAN_END,
    pos: [lerp(spoolPos[0], coilCenter[0], 0.55), 0],
    size: [(1.18 + 0.40 * pitch) * k, (1.28 + 0.52 * pitch) * k],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.90], [0.82, 0.84], [1, 0]),
    glow: 0,
    p: { open: shapeOpen, gleam: 0.55 },
  });

  // 2. Unrolling cotton bandage strip (shadow underlay + soft woven linen strip).
  const headCurve = (u: number): number => ease.outCubic(clamp01(u / Math.max(0.18, unrollEndU)));
  const stripWidthCurve = (scaleMult: number) => (u: number): number => {
    const base = 0.165 * stripW * scaleMult * (pixel ? 1.12 : 1);
    if (flat) {
      const shrink = keys([0, 1], [0.74, 1], [0.83, 0.26], [0.84, 0])(u);
      return base * shrink;
    }
    const softShrink = keys([0, 0.85], [0.08, 1], [0.78, 1], [0.96, 0.20], [1, 0])(u);
    return base * softShrink;
  };
  const ribbonAlpha = flat
    ? keys([0, 1], [0.83, 1], [0.85, 0])
    : keys([0, 0.85], [0.08, 0.96], [0.76, 0.94], [0.96, 0], [1, 0]);

  // Subtle folded-edge shadow ribbon lying beneath the cotton strip so spiral turns read with depth.
  fx.ribbon({
    name: 'bandageStrip',
    space: 'ground',
    at: 0,
    dur: CLEAN_END,
    path: (s, u) => {
      const pt = spiralPath(s, u);
      return [pt[0], pt[1] - 0.036 * stripW, Math.max(0.012, pt[2] - 0.032)];
    },
    head: headCurve,
    tail: 0,
    width: stripWidthCurve(1.18),
    taper: (s) => 0.78 + 0.22 * Math.sin(s * Math.PI),
    color: ['secondary', 'secondary'],
    alpha: flat ? keys([0, 1], [0.83, 1], [0.85, 0]) : keys([0, 0.45], [0.1, 0.54], [0.76, 0.48], [0.96, 0], [1, 0]),
    glow: 0,
    segments: 48,
  });

  // Main pale woven cotton strip sliding across the table.
  fx.ribbon({
    name: 'bandageStrip',
    space: 'ground',
    at: 0,
    dur: CLEAN_END,
    path: spiralPath,
    head: headCurve,
    tail: 0,
    width: stripWidthCurve(1.0),
    taper: (s) => 0.82 + 0.18 * Math.sin(s * Math.PI),
    color: ['primary', 'core', 'primary', 'core'],
    alpha: ribbonAlpha,
    glow: flat ? 0 : 0.34,
    segments: 48,
  });

  // 3. Delicate woven selvedge healing thread running neatly down the centre of the cotton strip.
  if (seamK > 0.01) {
    fx.ribbon({
      name: 'selvedgeSeam',
      space: 'ground',
      at: 0,
      dur: CLEAN_END,
      path: (s, u) => {
        const pt = spiralPath(s, u);
        return [pt[0], pt[1], pt[2] + 0.012];
      },
      head: headCurve,
      tail: 0,
      width: (u) => stripWidthCurve(0.48 * seamK)(u),
      taper: (s) => 0.85 + 0.15 * Math.sin(s * Math.PI),
      color: ['accent', 'accent', 'core', 'accent'],
      alpha: ribbonAlpha,
      glow: flat ? 0 : 0.68,
      segments: 48,
    });
  }

  // 4. Turned wooden spool standing on the worktable; its outer cotton wrap erodes as the strip unrolls.
  const spoolScale = (u: number): number => 0.88 * spoolK * shapeOpen(u);
  const spoolRot = (u: number): number => (calm ? 0 : ease.outCubic(clamp01(u / Math.max(0.18, unrollEndU))) * turns * TAU * 0.7);
  const spoolAlpha = flat ? 1 : keys([0, 0.72], [0.06, 0.98], [0.82, 0.94], [1, 0]);
  const spoolBase: Vec3 = [spoolPos[0], spoolPos[1], 0.015];
  fx.mesh({
    name: 'woodenSpool',
    geometry: SPOOL_WOOD_LATHE,
    at: 0,
    dur: CLEAN_END,
    pos: spoolBase,
    size: spoolScale,
    rot: spoolRot,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: spoolAlpha,
    rim: 0.45,
    emissive: flat ? 0 : 0.14,
    fallback: 'none',
  });
  fx.mesh({
    name: 'woodenSpool',
    geometry: SPOOL_COTTON_INNER,
    at: 0,
    dur: CLEAN_END,
    pos: spoolBase,
    size: spoolScale,
    rot: spoolRot,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: spoolAlpha,
    rim: 0.35,
    emissive: flat ? 0 : 0.38,
    fallback: 'none',
  });
  fx.mesh({
    name: 'woodenSpool',
    geometry: SPOOL_COTTON_OUTER,
    at: 0,
    dur: CLEAN_END,
    pos: spoolBase,
    size: spoolScale,
    rot: spoolRot,
    erode: (u) => ease.outCubic(clamp01(u / Math.max(0.18, unrollEndU))) * 0.92,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: spoolAlpha,
    rim: 0.4,
    emissive: flat ? 0 : 0.46,
    fallback: 'none',
  });

  // 5. Warm healing seal halo & delicate plus-star blooming over the settled coil on the table.
  if (sealK > 0.01) {
    const haloAt = Math.min(0.75, settleAt * 0.54);
    const haloDur = Math.max(0.32, CLEAN_END - haloAt);
    const haloOpen = flat
      ? keys([0, 0.32], [0.20, 1], [0.64, 1], [0.76, 0.32], [0.77, 0])
      : keys([0, 0.30], [0.24, 1], [0.74, 1.05], [1, 0.92]);
    const haloSz = (0.52 + 0.22 * sealK) * (0.75 + 0.25 * pitch) * k;

    fx.shape(coilHalo, {
      name: 'coilSeal',
      space: 'ground',
      at: haloAt,
      dur: haloDur,
      pos: [coilCenter[0], coilCenter[1], 0.085],
      size: [haloSz, haloSz],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      alpha: flat ? 1 : keys([0, 0], [0.20, clamp01(0.78 * sealK)], [0.66, clamp01(0.72 * sealK)], [1, 0]),
      glow: flat ? 0 : 0.78,
      p: {
        radius: ramp(0.46, 0.82, ease.outCubic),
        width: flat ? keys([0, 0.15], [0.64, 0.13], [0.85, 0.04], [0.86, 0]) : ramp(0.14, 0.05, ease.out),
        cross: 0.36 * clamp01(0.55 + 0.45 * sealK),
        open: haloOpen,
      },
    });

    fx.light({
      name: 'coilSeal',
      at: haloAt,
      dur: haloDur,
      pos: coilCenter,
      color: 'accent',
      radius: 2.8 * (0.7 + 0.3 * pitch),
      intensity: keys([0, 0], [0.28, (calm ? 0.85 : 1.35) * sealK], [0.7, (calm ? 0.55 : 0.85) * sealK], [1, 0]),
    });
  }

  // 6. Loose cotton fibres drifting softly down under real positive gravity + buoyant healing sparkles.
  if (fibres >= 1) {
    const emitWin = Math.min(0.62, unrollDur);
    const maxLife = Math.max(0.32, CLEAN_END - emitWin - 0.06);
    const minLife = Math.max(0.24, maxLife * 0.65);
    const moteSz = pixel ? 0.06 : 0.072;
    const sizeCurve = flat
      ? keys([0, 0.38], [0.2, 1], [0.74, 0.82], [0.88, 0.46], [0.881, 0])
      : keys([0, 0.32], [0.18, 1], [0.72, 0.84], [1, 0]);

    // Soft cotton lint motes drifting gently down onto the worktable under real positive gravity.
    fx.sprites({
      name: 'cottonFibres',
      sprite: 'mote',
      at: 0.04,
      count: fibres * 0.6 * n,
      emit: emitWin,
      life: [minLife, maxLife],
      depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * fibreSpread * (0.25 + p.u),
      from: { shape: 'line', from: [spoolPos[0] + 0.15, spoolPos[1] + 0.28], to: [coilCenter[0] + rOuter * 0.5, coilCenter[1] + 0.35] },
      dir: 0.25,
      spread: 2.2,
      speed: calm ? [0.25, 0.55] : [0.45, 1.05],
      drag: 2.4,
      gravity: 1.55,
      size: [moteSz * 0.78, moteSz * 1.3],
      sizeOver: sizeCurve,
      alphaOver: flat ? fade(0, 0) : fade(0.14, 0.38),
      wobble: { amp: calm ? 0.03 : 0.09, freq: 2.0 },
      color: ['core', 'primary', 'secondary'],
      glow: flat ? 0 : 0.65,
    });

    // Warm healing sparkles lifting buoyantly off the settled coil under real negative gravity.
    const sparkAt = Math.min(0.75, settleAt * 0.68);
    const sparkEmit = 0.22;
    const sparkMax = Math.max(0.26, CLEAN_END - sparkAt - sparkEmit - 0.04);
    fx.sprites({
      name: 'cottonFibres',
      sprite: 'flare',
      at: sparkAt,
      count: Math.max(2, fibres * 0.4 * n),
      emit: sparkEmit,
      life: [sparkMax * 0.65, sparkMax],
      depthOffset: (p) => (p.r[3] - 0.5) * rOuter * fibreSpread * (0.3 + p.u),
      from: { shape: 'disc', r: rOuter * 0.58, at: [coilCenter[0], coilCenter[1] + 0.2] },
      dir: Math.PI / 2,
      spread: 1.3,
      speed: calm ? [0.25, 0.6] : [0.55, 1.15],
      drag: 2.2,
      gravity: -1.15,
      size: [pixel ? 0.07 : 0.082, pixel ? 0.11 : 0.14],
      sizeOver: flat ? keys([0, 0.25], [0.28, 1], [0.76, 0.5], [0.761, 0]) : bump(0.32),
      rot: pixel ? 0 : [0, 1.57],
      spin: calm || pixel ? 0 : [-2.2, 2.2],
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.35),
      color: ['accent', 'core', 'accent'],
      glow: flat ? 0 : 0.92,
    });
  }

  // Calm tactile audio: soft cloth unroll rustle, warm heal chime on coil settle, subtle sparkle.
  fx.sound('whoosh', { at: 0.02, pitch: 1.24, volume: 0.36 });
  fx.sound('heal', { at: settleAt * 0.85, pitch: 1.06, volume: 0.54 });
  if (fibres >= 1) {
    fx.sound('sparkle', { at: settleAt * 0.95, pitch: 1.26, volume: 0.30 });
  }
  if (!calm) {
    fx.feel({ at: settleAt * 0.9, zoom: 0.014 });
  }
}

export default defineEffect({
  id: 'heal.bandage-wrap-spiral',
  title: 'Bandage Wrap Spiral',
  kind: 'cord',
  category: 'heal',
  objects: ['tableMat', 'woodenSpool', 'bandageStrip'],
  source: 'bandage-wrap-spiral/linen-spool-spiral-unroll',
  use: 'A cotton strip slides off a wooden spool and unrolls in a loose spiral across a worktable, settling into a calm coil with a healing glow. Play it where a bandage, mend or gentle heal takes effect.',
  find: {
    en: ['bandage wrap spiral', 'cotton bandage', 'linen spool', 'healing wrap', 'mend', 'first aid', 'ribbon spiral', 'cloth coil'],
    zh: ['绷带缠绕', '亚麻卷轴', '螺旋绷带', '治疗包扎', '棉布卷', '温和治愈'],
  },
  events: ['pickup.health', 'debuff.clear'],
  timing: 'once',
  duration: DURATION,
  extent: 1.72,
  // At spiralPitch 1.65 and spoolSize 1.45, the table mat, wooden spool and settled spiral reach about 2.65 units.
  extentMax: 2.65,
  center: [-0.04, 0.02],
  elemental: true,
  params: {
    spiralPitch: {
      default: 1,
      min: 0.45,
      max: 1.65,
      about: 'Spacing and outer radius of the loose cotton spiral laid across the worktable: low is snug, high is wide and airy.',
    },
    unrollSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How briskly the cotton strip slides off the wooden spool and settles into its still coil at the far end.',
    },
    stripWidth: {
      default: 1,
      min: 0.5,
      max: 1.75,
      about: 'Width of the unrolling cotton strip: 0.5 is a narrow ribbon, 1.75 is a broad linen bandage.',
    },
    coilTurns: {
      default: 2.25,
      min: 1.25,
      max: 3.25,
      about: 'How many spiral turns the unrolling cotton strip lays across the worktable before resting.',
    },
    spoolSize: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'Size of the turned wooden spool and its wound cotton roll.',
    },
    sealGlow: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Strength and reach of the warm healing halo blooming over the settled coil; 0 for none.',
    },
    fibreCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'How many loose cotton fibres and gentle care sparkles drift off the unrolling turns; 0 for none.',
    },
    seamDetail: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Width and clarity of the woven healing selvedge thread running down the centre of the cotton strip; 0 for none.',
    },
  },
  variants: {
    apothecary: {
      about: 'Warm unbleached linen and herbal sage healing light unrolling gently from a walnut spool.',
      colors: ['#e8dec8', '#7d5636', '#5ad68d', '#fffdf5'],
      params: { spiralPitch: 1.15, stripWidth: 1.15, sealGlow: 1.4, fibreCount: 22 },
    },
    fieldDressing: {
      about: 'A brisk, broad clinical bandage unrolling fast in tight protective turns with crisp mint sparkles.',
      colors: ['#4ee8a8', '#1d6e54', '#b8ffe0', '#f5fff9'],
      params: { unrollSpeed: 1.65, stripWidth: 1.55, coilTurns: 2.8, spiralPitch: 0.75, sealGlow: 1.3 },
      speed: 1.2,
    },
    silkRibbon: {
      about: 'A slender rose-silk ribbon laying wide airy spiral turns with bright gilded selvedge thread.',
      colors: ['#ff88b2', '#822b58', '#ffd978', '#fff2f7'],
      params: { stripWidth: 0.6, spiralPitch: 1.5, seamDetail: 1.65, fibreCount: 28, unrollSpeed: 0.85 },
    },
    icyBlueSilk: {
      about: 'A ribbon of icy blue silk curls inward in loose coils with a silvery sheen along each turn.',
      colors: ['#389dec', '#2e68ab', '#c9f6ff', '#87d7ff'],
      parts: { tableMat: { off: true }, woodenSpool: { off: true } },
      params: { spiralPitch: 1.58, coilTurns: 1.8, unrollSpeed: 0.68, stripWidth: 1.75, seamDetail: 0.68, fibreCount: 0, sealGlow: 0 },
      speed: 0.82,
      glow: 0.12,
      volume: 0,
    },
    plainLinen: {
      about: 'A quiet unadorned cotton wrap settling calmly with no woven seam stripe or floating fibres.',
      params: { seamDetail: 0, fibreCount: 0, sealGlow: 0.65, unrollSpeed: 0.8 },
      volume: 0.6,
    },
    grandCoil: {
      about: 'A generous multi-turn golden healing spiral unrolling from a large spool with a radiant finish.',
      colors: ['#ffd15c', '#995c1e', '#7dffb2', '#fffbe6'],
      params: { coilTurns: 3.1, spiralPitch: 1.4, spoolSize: 1.35, stripWidth: 1.3, sealGlow: 1.65, fibreCount: 30 },
    },
    spiralTrace: {
      about: 'A bright cyan line winds inward into a spiral, holds briefly and fades away.',
      colors: ['#26d5ff', '#1267bf', '#abfaff', '#f4ffff'],
      parts: { tableMat: { off: true }, woodenSpool: { off: true } },
      params: { spiralPitch: 1.55, coilTurns: 2.15, unrollSpeed: 0.7, stripWidth: 0.6, fibreCount: 0, sealGlow: 0 },
      glow: 1.8,
      volume: 0,
    },
  },
  build(fx) {
    bandageWrapSpiral(fx, false);
  },
  reduced(fx) {
    bandageWrapSpiral(fx, true);
  },
});
