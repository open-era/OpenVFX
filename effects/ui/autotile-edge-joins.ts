import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { autotileCornerCaps, autotileStitchSeam, autotileWallPair } from '../../shapes/ui-autotile-edge-joins.ts';

type Param =
  | 'seamWidth'
  | 'redrawSpeed'
  | 'stitchGlow'
  | 'tileSize'
  | 'bevelRadius'
  | 'stitchCount'
  | 'sparks'
  | 'glints';

/** Total play duration in seconds (exact whole frames in both 15 fps toon and 12 fps pixel). */
const DURATION = 1.0;
/** Pieces along the vertical shared edge for emitting sparks right behind the zipping stitch needle. */
const PIECES = 5;

/**
 * Autotile edge joins: when a level editor places a new wall tile beside an existing one, a bright stitch line
 * zips corner-to-corner along their shared edge, thickens briefly into a glowing weld, and dissolves the inner
 * partition so both tiles settle into one unified rounded border with crisp corner caps.
 * `calm` is the reduced-motion version: smooth border merge and calm seam highlight with no shake or spark spray.
 */
function buildAutotileJoin(fx: Fx<Param>, calm: boolean): void {
  const { seamWidth, redrawSpeed, stitchGlow, tileSize, bevelRadius, stitchCount, sparks, glints } = fx.p;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = Math.sqrt(fx.look.chunk);

  // Quad half-extents with exact isotropic padding: in the shader's q = vec2(uv.x * ASPECT, uv.y) space,
  // ASPECT = 1.25 / 0.75 = 1.6667, halfY = 0.6667 (= tileSize/2 world units), halfX = 1.3333 (= tileSize world units).
  const quadHalfW = tileSize * 1.25;
  const quadHalfH = tileSize * 0.75;
  const edgeHalfH = tileSize * 0.5;

  // Timing breakdown inside DURATION = 1.0 s (active visual body finishes by 0.94 s for clean stepped exits).
  const bodyDur = 0.94;
  const zipStart = 0.06;
  const zipDur = Math.min(0.46, Math.max(0.16, (calm ? 0.36 : 0.30) / redrawSpeed));
  const zipEnd = zipStart + zipDur;
  const swellPeak = Math.min(0.68, zipEnd + 0.10);

  const zipAt = (u: number): number => {
    const t = u * bodyDur;
    const f = clamp01((t - zipStart) / Math.max(zipDur, 0.05));
    return calm ? ease.smooth(f) : ease.outCubic(f);
  };

  const mergeAt = (u: number): number => {
    const t = u * bodyDur;
    const f = clamp01((t - (zipStart + zipDur * 0.22)) / Math.max(zipDur * 0.95, 0.08));
    return ease.smooth(f);
  };

  const snapAt = (u: number): number => {
    const t = u * bodyDur;
    const f = clamp01(t / 0.14);
    return calm ? ease.smooth(f) : ease.outCubic(f);
  };

  const visAt = (u: number): number => {
    const fadeStart = Math.max(swellPeak + 0.10, 0.74);
    const t = u * bodyDur;
    if (t <= fadeStart) return 1;
    return 1 - ease.smooth(clamp01((t - fadeStart) / (bodyDur - 0.04 - fadeStart)));
  };

  const seamVisAt = (u: number): number => {
    const t = u * bodyDur;
    if (t < zipStart) return 0;
    const settleStart = Math.min(0.66, swellPeak + 0.04);
    const settleEnd = Math.min(0.86, settleStart + 0.20);
    if (t <= settleStart) return 1;
    return 1 - ease.smooth(clamp01((t - settleStart) / Math.max(0.08, settleEnd - settleStart)));
  };

  const swellAt = (u: number): number => {
    const t = u * bodyDur;
    if (t < zipStart) return 0;
    if (t <= swellPeak) return ease.outCubic(clamp01((t - zipStart) / Math.max(0.08, swellPeak - zipStart)));
    return 1 - ease.smooth(clamp01((t - swellPeak) / Math.max(0.10, 0.78 - swellPeak)));
  };

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // 1. Adjacent wall tiles morphing into one unified autotile border shape (base slab + raised face on the floor).
  const bodyP = {
    zip: zipAt,
    merge: mergeAt,
    snap: snapAt,
    bevel: bevelRadius,
    borderW: seamWidth,
    vis: visAt,
    solid: flat ? 1 : 0,
    line: chunk,
  };
  fx.shape(autotileWallPair, {
    name: 'tileBodies',
    space: 'ground',
    pos: [0, 0, 0.01],
    dur: bodyDur,
    size: [quadHalfW, quadHalfH],
    color: 'secondary',
    color2: 'secondary',
    color3: 'primary',
    glow: 0,
    p: bodyP,
  });
  fx.shape(autotileWallPair, {
    name: 'tileBodies',
    space: 'ground',
    pos: [0, 0, 0.09],
    dur: bodyDur,
    size: [quadHalfW, quadHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.16 : 0,
    p: bodyP,
  });

  // 2. Editor corner cap brackets and top/bottom seam junction nodes raised above the tile surface.
  fx.shape(autotileCornerCaps, {
    name: 'cornerCaps',
    space: 'ground',
    pos: [0, 0, 0.12],
    dur: bodyDur,
    size: [quadHalfW, quadHalfH],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: soft ? Math.min(0.45, 0.20 * stitchGlow) : 0,
    p: {
      outerPop: (u) => {
        const t = u * bodyDur;
        const enter = ease.outCubic(clamp01(t / 0.14));
        return enter * visAt(u);
      },
      botLock: (u) => {
        const t = u * bodyDur;
        const enter = ease.outCubic(clamp01((t - (zipEnd - 0.05)) / 0.12));
        return enter * visAt(u);
      },
      capScale: stitchGlow,
      bevel: bevelRadius,
      solid: flat ? 1 : 0,
      line: chunk,
    },
  });

  // 3. Shared-edge stitch line and cross-stitch weld rungs swelling briefly before settling into the border.
  fx.shape(autotileStitchSeam, {
    name: 'stitchSeam',
    space: 'ground',
    pos: [0, 0, 0.14],
    dur: bodyDur,
    size: [quadHalfW, quadHalfH],
    color: 'primary',
    color2: 'accent',
    color3: hot('stitchSeam'),
    glow: soft ? Math.min(0.85, 0.42 * stitchGlow) : 0,
    p: {
      zip: zipAt,
      swell: swellAt,
      seamW: seamWidth,
      glowAmt: stitchGlow,
      stitches: stitchCount,
      vis: seamVisAt,
      solid: flat ? 1 : 0,
      line: chunk,
    },
  });

  // Shared seam light under the stitchSeam part.
  fx.light({
    name: 'stitchSeam',
    at: zipStart,
    dur: Math.min(0.76, zipDur + 0.34),
    color: 'primary',
    intensity: keys([0, 0], [0.22, 1.0 * stitchGlow], [0.68, 0.85 * stitchGlow], [1, 0]),
    radius: (1.5 + 0.65 * tileSize) * (0.75 + 0.25 * stitchGlow),
  });

  // 4. Kinetic stitch needle ribbon zipping from the far corner to the near corner, arching above the seam.
  const needleWidth = (0.045 + 0.045 * seamWidth) * (0.75 + 0.25 * stitchGlow) * (flat ? chunk : 1);
  const needleDur = zipDur + 0.12;
  const waveAmp = calm ? 0 : (0.025 + 0.022 * seamWidth) * tileSize;
  const cycles = Math.max(2, Math.round(stitchCount));
  const phaseJitter = (fx.rand.next() - 0.5) * 0.25;
  fx.ribbon({
    name: 'stitchNeedle',
    space: 'ground',
    at: zipStart,
    dur: needleDur,
    path: (s, u) => {
      const y = lerp(edgeHalfH, -edgeHalfH, s);
      const zig = Math.sin(s * Math.PI * cycles + phaseJitter) * waveAmp * (1 - 0.65 * u);
      const lift = 0.16 + 0.1 * Math.sin(s * Math.PI);
      return [zig, y, lift];
    },
    head: (u) => {
      const f = clamp01((u * needleDur) / Math.max(zipDur, 0.05));
      return calm ? ease.smooth(f) : ease.outCubic(f);
    },
    tail: (u) => {
      const f = clamp01((u * needleDur - zipDur * 0.32) / Math.max(needleDur - zipDur * 0.32, 0.05));
      return ease.in(f);
    },
    width: keys([0, needleWidth * 0.55], [0.25, needleWidth], [0.76, needleWidth * 0.85], [0.96, 0]),
    taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
    color: own('stitchNeedle') ? ['primary', 'secondary'] : ['accent', 'primary', hot('stitchNeedle')],
    alpha: flat ? 1 : fall(0.85),
    glow: soft ? Math.min(1, 0.65 * stitchGlow) : 0.15,
    segments: 18,
  });

  // Helper to split particle counts cleanly across the vertical seam segments without `continue`.
  const share = (total: number, i: number): number =>
    Math.round((total * (i + 1)) / PIECES) - Math.round((total * i) / PIECES);

  const timeAtFrac = (f: number): number => {
    const c = clamp01(f);
    const inv = calm ? c : 1 - Math.cbrt(1 - c);
    return zipStart + zipDur * inv;
  };

  // 5. Crisp weld sparks flicked off the zipping stitch line and falling with real gravity.
  const sparkTotal = calm ? Math.round(sparks * 0.35) : Math.round(sparks);
  if (sparkTotal >= 1) {
    const sparkLifeMax = calm ? 0.24 : 0.34;
    for (let i = 0; i < PIECES; i += 1) {
      const count = share(sparkTotal, i);
      if (count > 0) {
        const s0 = i / PIECES;
        const s1 = (i + 1) / PIECES;
        const at = timeAtFrac(s0);
        const emit = Math.max(0.02, timeAtFrac(s1) - at);
        const maxLife = Math.max(0.14, Math.min(sparkLifeMax, bodyDur - at - emit - 0.04));
        const y0 = lerp(edgeHalfH, -edgeHalfH, s0);
        const y1 = lerp(edgeHalfH, -edgeHalfH, s1);
        fx.sprites({
          name: 'weldSparks',
          space: 'ground',
          sprite: 'spark',
          count: count * n,
          at,
          emit,
          life: [maxLife * 0.58, maxLife],
          from: { shape: 'line', from: [0, y0], to: [0, y1] },
          dir: Math.PI * 0.5,
          spread: Math.PI * 0.95,
          speed: calm ? [0.45, 1.0] : [1.3, 2.7],
          drag: 1.8,
          gravity: calm ? 3.5 : 8.2,
          depthOffset: (pt) => 0.14 + (0.28 + 0.55 * pt.r[3]) * Math.sin(Math.PI * pt.u),
          size: pix ? [0.055, 0.085] : [0.055, 0.095],
          aspect: pix ? [1, 1.2] : [1.4, 2.4],
          sizeOver: keys([0, 0.5], [0.18, 1], [0.75, 0.75], [1, 0]),
          rot: 'velocity',
          color: own('weldSparks') ? ['primary', 'secondary'] : [hot('weldSparks'), 'primary', 'accent'],
          alphaOver: pix ? undefined : fall(0.65),
          glow: soft ? 0.75 : 0.15,
        });
      }
    }
  }

  // 6. Corner lock-in glints popping at the top and bottom join junctions and floating lightly upward.
  const glintTotal = calm ? Math.round(glints * 0.5) : Math.round(glints);
  if (glintTotal >= 1) {
    const topCount = Math.max(1, Math.round(glintTotal * 0.5));
    const botCount = Math.max(1, glintTotal - topCount);
    const gs = (0.78 + 0.30 * stitchGlow) * (soft ? 1.25 : 1);

    const topAt = zipStart + 0.02;
    const topLife = Math.max(0.16, Math.min(0.32, bodyDur - topAt - 0.08));
    fx.sprites({
      name: 'snapGlints',
      space: 'ground',
      sprite: 'flare',
      count: topCount * n,
      at: topAt,
      emit: 0.05,
      life: [topLife * 0.6, topLife],
      from: { shape: 'box', w: 0.36 * tileSize, h: 0.16 * tileSize, at: [0, edgeHalfH] },
      speed: [0.15, 0.45],
      drag: 2.8,
      gravity: -1.4,
      depthOffset: (pt) => 0.15 + (0.25 + 0.35 * pt.r[3]) * pt.u,
      size: [0.06 * gs, 0.105 * gs],
      sizeOver: keys([0, 0.25], [0.28, 1], [0.72, 0.75], [1, 0]),
      color: own('snapGlints') ? ['primary', 'secondary'] : [hot('snapGlints'), 'accent'],
      alphaOver: pix ? undefined : bump(0.35),
      glow: soft ? 0.85 : 0.2,
    });

    const botAt = Math.min(0.56, zipEnd - 0.03);
    const botLife = Math.max(0.16, Math.min(0.30, bodyDur - botAt - 0.06));
    fx.sprites({
      name: 'snapGlints',
      space: 'ground',
      sprite: 'flare',
      count: botCount * n,
      at: botAt,
      emit: 0.05,
      life: [botLife * 0.6, botLife],
      from: { shape: 'box', w: 0.36 * tileSize, h: 0.16 * tileSize, at: [0, -edgeHalfH] },
      speed: [0.15, 0.45],
      drag: 2.8,
      gravity: -1.4,
      depthOffset: (pt) => 0.15 + (0.25 + 0.35 * pt.r[3]) * pt.u,
      size: [0.06 * gs, 0.105 * gs],
      sizeOver: keys([0, 0.25], [0.28, 1], [0.72, 0.75], [1, 0]),
      color: own('snapGlints') ? ['primary', 'secondary'] : [hot('snapGlints'), 'accent'],
      alphaOver: pix ? undefined : bump(0.35),
      glow: soft ? 0.85 : 0.2,
    });
  }

  if (!calm) {
    fx.feel({ at: zipEnd, shake: 0.09 });
  }
  fx.sound('sweep', { at: zipStart, pitch: 0.92 + 0.26 * redrawSpeed, volume: 0.65 });
  fx.sound('pop', { at: Math.min(0.62, zipEnd), pitch: 1.12, volume: 0.72 });
  fx.sound('sparkle', { at: Math.min(0.68, zipEnd + 0.04), pitch: 1.08, volume: 0.52 });
}

export default defineEffect({
  id: 'ui.autotile-edge-joins',
  title: 'Autotile edge joins',
  category: 'ui',
  kind: 'trace',
  objects: ['tileBodies', 'cornerCaps'],
  use: 'Play on the shared edge when a level editor places a new wall tile beside an existing one so the seam stitches corner-to-corner and settles into one unified border.',
  find: {
    en: [
      'autotile', 'tile join', 'edge join', 'seam stitch', 'level editor', 'wall snap',
      'tile merge', 'blob tile', 'border redraw', 'grid snap',
    ],
    zh: ['自动瓦片拼接', '瓦片边缘连接', '地图编辑器拼接', '接缝缝合', '墙体合并', '边框重绘'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  // At tileSize 2.0 (quadHalfW 2.5) + falling weld sparks (~0.6), everything stays inside 3.2 units.
  extentMax: 3.2,
  elemental: true,
  params: {
    seamWidth: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'Thickness of the shared seam stitch line, weld swell and unified wall border.',
    },
    redrawSpeed: {
      default: 1,
      min: 0.55,
      max: 1.85,
      about: 'How fast the stitch line zips from corner to corner and redraws the merged border.',
    },
    stitchGlow: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Prominence of the stitching glow, cross-stitch weld bars and corner cap brackets.',
    },
    tileSize: {
      default: 1.45,
      min: 0.95,
      max: 2.0,
      about: 'Width and height of each adjacent wall tile square, in units.',
    },
    bevelRadius: {
      default: 0.24,
      min: 0.06,
      max: 0.42,
      about: 'Corner rounding of the autotiled wall border: 0.06 crisp masonry blocks, 0.42 soft blob tiles.',
    },
    stitchCount: {
      default: 5,
      min: 2,
      max: 9,
      about: 'Number of cross-stitch weld bars flashing along the shared edge; rounded to a whole number.',
    },
    sparks: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Crisp snap sparks flicked off the zipping stitch line and falling with gravity; 0 for none.',
    },
    glints: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Corner lock-in glints popping at the top and bottom join vertices; 0 for none.',
    },
  },
  variants: {
    blueprintSnap: {
      about: 'Sharp CAD blueprint cyan snap with square corners, brisk redraw and fine dense stitch bars.',
      colors: ['#47e8ff', '#1c4d7a', '#d4fbff', '#ffffff'],
      params: { bevelRadius: 0.07, redrawSpeed: 1.55, stitchCount: 8, seamWidth: 0.85 },
    },
    blobOrganic: {
      about: 'Soft rounded terrain-blob join in fresh emerald and moss tones with a plump glowing seam swell.',
      colors: ['#63e67c', '#256b44', '#e3ff70', '#f4ffe0'],
      params: { bevelRadius: 0.40, tileSize: 1.55, seamWidth: 1.45, stitchGlow: 1.35 },
    },
    forgeWeld: {
      about: 'Heavy amber-orange stone and iron weld with thick seam swell, slower redraw and heavy spark spray.',
      colors: ['#ff9c3b', '#7a3319', '#ffe875', '#fff8d6'],
      speed: 0.85,
      params: { seamWidth: 1.65, redrawSpeed: 0.72, stitchGlow: 1.55, sparks: 32 },
    },
    shiftingStitch: {
      about: 'A glowing gold thread crosses from side to side as it stitches down a violet seam.',
      colors: ['#743be1', '#372267', '#b783ff', '#ede3ff'],
      speed: 0.68,
      scale: 1.4,
      params: { tileSize: 2, seamWidth: 1.35, stitchCount: 5, redrawSpeed: 0.65, stitchGlow: 1.18, sparks: 3, glints: 0 },
      parts: {
        tileBodies: { off: true },
        cornerCaps: { off: true },
        stitchSeam: { colors: ['#412077', '#7544ae', '#5a31a1'] },
        stitchNeedle: { colors: ['#ffde68', '#ff9f1c'] },
      },
    },
    minimalGrid: {
      about: 'Compact, quiet violet-and-gold editor join with slim borders and no sparks or corner glints.',
      colors: ['#a77dff', '#3f2978', '#ffd859'],
      params: { tileSize: 1.0, seamWidth: 0.55, stitchCount: 3, sparks: 0, glints: 0 },
      parts: { weldSparks: { off: true }, snapGlints: { off: true } },
    },
  },
  source: 'autotile-edge-joins/blob-seam-stitch-line',
  build(fx) {
    buildAutotileJoin(fx, false);
  },
  reduced(fx) {
    buildAutotileJoin(fx, true);
  },
});
