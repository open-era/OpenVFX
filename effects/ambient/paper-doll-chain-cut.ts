import { defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { dollTabletopBase, foldedPaperSheet, paperDollChain } from '../../shapes/ambient-paper-doll-chain-cut.ts';

type Params =
  | 'chainLength'
  | 'foldSpeed'
  | 'figureGap'
  | 'dollHeight'
  | 'creaseGlow'
  | 'snapBounce'
  | 'scraps'
  | 'matWidth';

const DURATION = 1.6;

/** Builds both normal and reduced-motion (calm) versions from one shared choreography. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.chainLength);
  const spd = fx.p.foldSpeed;
  const gap = fx.p.figureGap;
  const dollH = fx.p.dollHeight;
  const glowAmt = fx.p.creaseGlow;
  const bounce = calm ? 0 : fx.p.snapBounce;
  const scrapCount = Math.round(fx.p.scraps);
  const matScale = fx.p.matWidth;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Part-specific recolour helper: when a part is recoloured alone, swap hot core to primary so the colour reads true.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Chain geometry in world units, centered cleanly round the origin.
  const stepW = 0.50 * dollH * gap * k;
  const fullChainW = count * stepW;
  const halfSpan = fullChainW * 0.5;
  const baseY = -0.48 * dollH * k;
  const handY = baseY + 0.60 * dollH * k;

  // Choreography timestamps in seconds, scaled by foldSpeed and always finishing cleanly before DURATION.
  const tSheetEnd = Math.min(0.32, 0.22 / Math.pow(spd, 0.62));
  const tChainAt = Math.min(0.14, tSheetEnd * 0.58);
  const tWaveEnd = Math.min(1.06, tChainAt + 0.66 / Math.pow(spd, 0.68));
  const tEnd = Math.min(1.42, tWaveEnd + 0.54 / Math.pow(spd, 0.35));

  // Subtle per-play angle & wave variation so consecutive plays feel hand-crafted.
  const sheetTilt = fx.rand.range(-0.07, 0.07);
  const creaseWaveOffset = fx.rand.range(-0.04, 0.04);

  // ---- 1. Craft tabletop base & ruled mat beneath the standing paper doll chain
  const matDur = tEnd;
  const matHalfW = (halfSpan * 1.15 + 0.26) * matScale;
  const matHalfH = (0.26 + 0.14 * dollH) * k * Math.sqrt(matScale);
  const matOpenU = Math.min(0.48, tWaveEnd / matDur);
  const matCloseU = Math.max(0.82, (matDur - 0.18) / matDur);
  const matSizeX = (u: number): number => {
    if (u < matOpenU) return matHalfW * (0.26 + 0.74 * ease.outCubic(u / Math.max(1e-4, matOpenU)));
    if (u > matCloseU) return matHalfW * Math.max(0, 1 - ease.in((u - matCloseU) / Math.max(1e-4, 1 - matCloseU)));
    return matHalfW;
  };
  const matSizeY = (u: number): number => {
    if (u < matOpenU * 0.45) return matHalfH * (0.3 + 0.7 * ease.out(u / Math.max(1e-4, matOpenU * 0.45)));
    if (u > matCloseU) return matHalfH * Math.max(0, 1 - ease.in((u - matCloseU) / Math.max(1e-4, 1 - matCloseU)));
    return matHalfH;
  };

  // Placed slightly below the dolls' feet baseline so every figure stands crisply on top of the mat.
  fx.shape(dollTabletopBase, {
    name: 'tabletop', space: 'ground', dur: matDur, pos: [0, baseY - 0.08 * dollH * k],
    size: [matSizeX, matSizeY],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.35 : 0,
    p: { span: 0.72, depth: 0.52, ticks: count * 2, sheen: 0.35 + 0.18 * glowAmt },
  });

  // ---- 2. Single folded craft sheet at center that opens from its crease
  const sheetHalfW = (0.50 + 0.28 * dollH) * k;
  const sheetHalfH = (0.68 * dollH + 0.12) * k;
  const sheetSizeX = (u: number): number => {
    if (u < 0.20) return sheetHalfW * (0.25 + 0.75 * ease.outBack(u / 0.20));
    if (u > 0.70) return sheetHalfW * Math.max(0, 1 - ease.in((u - 0.70) / 0.30));
    return sheetHalfW * (1 + 0.20 * ease.out((u - 0.20) / 0.50));
  };
  const sheetSizeY = (u: number): number => {
    if (u < 0.20) return sheetHalfH * (0.25 + 0.75 * ease.outBack(u / 0.20));
    if (u > 0.70) return sheetHalfH * Math.max(0, 1 - ease.in((u - 0.70) / 0.30));
    return sheetHalfH;
  };
  fx.shape(foldedPaperSheet, {
    name: 'sheet', dur: tSheetEnd, pos: [0, baseY + 0.50 * dollH * k],
    size: [sheetSizeX, sheetSizeY],
    rot: calm ? 0 : sheetTilt,
    color: 'secondary', color2: 'primary', color3: hot('sheet'),
    glow: soft ? 0.65 : 0.1,
    p: {
      open: ramp(0, 1, ease.inOut),
      crease: glowAmt,
      glow: soft ? 0.75 : 0,
    },
  });

  // ---- 3. Row of linked paper dolls unfolding and snapping upright in turn
  // Generous quad margins around the full chain ensure soft halos and bounce overshoot never clip quad borders.
  const chainDur = Math.max(0.45, tEnd - tChainAt);
  const unfoldU = Math.min(0.42, ((tWaveEnd - tChainAt) * 0.62) / chainDur);
  const waveEndU = Math.min(0.68, (tWaveEnd - tChainAt) / chainDur);
  const closeU = Math.max(0.84, (chainDur - 0.18) / chainDur);
  const chainQuadW = halfSpan * 1.24 + 0.26;
  const chainQuadH = dollH * k * 0.90 + 0.22;

  const closeFactor = (u: number): number =>
    u > closeU ? Math.max(0, 1 - ease.in((u - closeU) / Math.max(1e-4, 1 - closeU))) : 1;
  const chainOpen = (u: number): number => {
    if (u < unfoldU) return 0.16 + 0.84 * ease.outCubic(u / Math.max(1e-4, unfoldU));
    if (u > closeU) return Math.max(0.16, 1 - 0.84 * ease.in((u - closeU) / Math.max(1e-4, 1 - closeU)));
    return 1;
  };
  const chainWave = (u: number): number => {
    if (u > closeU) return 1.05;
    // Normal mode: smooth domino wave across 0..waveEndU so each figure visibly snaps upright in turn!
    // Calm mode: all figures rise gently together without snap-wave jitter.
    const tNorm = Math.min(1, u / Math.max(1e-4, waveEndU));
    return calm ? 0.35 + 0.70 * ease.out(tNorm) : 1.05 * ease.smooth(tNorm);
  };
  const chainScaleY = (u: number): number => chainQuadH * closeFactor(u);
  const chainScaleX = (u: number): number => chainQuadW * closeFactor(u);

  fx.shape(paperDollChain, {
    name: 'dolls', at: tChainAt, dur: chainDur,
    pos: [0, baseY + 0.50 * dollH * k],
    size: [chainScaleX, chainScaleY],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.72 : 0.1,
    p: {
      count,
      open: chainOpen,
      wave: chainWave,
      bounce,
      dollH: (u) => dollH * k * closeFactor(u),
      step: (u) => stepW * closeFactor(u),
      baseY: (u) => -0.50 * dollH * k * closeFactor(u),
      crease: glowAmt,
      glow: soft ? 0.78 : 0,
    },
  });

  // ---- 4. Luminous fold-crease & hand-link sweep ribbons tracing the chain as figures snap upright
  const creaseAt = tChainAt + 0.04;
  const creaseDur = Math.max(0.36, Math.min(tEnd - creaseAt - 0.14, (tWaveEnd - creaseAt) * 1.12));
  const creaseW = (0.048 + 0.048 * glowAmt) * (flat ? Math.min(chunk, 1.35) : 1) * k;
  const creaseHead = ramp(0, 1, ease.smooth);
  const creaseTail = keys([0, 0], [0.34, 0], [1, 1]);
  const creaseWidth = keys([0, creaseW], [0.58, creaseW * 0.85], [0.92, creaseW * 0.18], [1, 0]);

  // Upper hand-link gleam ribbon racing left-to-right across the linked hands in time with the domino snap wave.
  fx.ribbon({
    name: 'creaseLine', at: creaseAt, dur: creaseDur,
    path: (s, u): Vec2 => {
      const span = halfSpan * (0.35 + 0.65 * ease.outCubic(Math.min(1, u * 1.55)));
      const x = lerp(-span, span, s);
      const y = handY + (calm ? 0 : Math.sin(s * Math.PI * count + creaseWaveOffset * 12) * 0.032 * dollH);
      return [x, y];
    },
    head: creaseHead, tail: creaseTail,
    width: creaseWidth,
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: own('creaseLine') ? ['primary', 'secondary', 'primary'] : ['accent', 'core', 'accent'],
    alpha: flat ? 1 : keys([0, 0.92], [0.84, 0.88], [1, 0]),
    glow: soft ? 0.95 : 0.25,
    segments: 24,
  });

  // Lower tabletop fold-hinge underline sweeping along the dolls' feet.
  fx.ribbon({
    name: 'creaseLine', at: creaseAt + 0.05, dur: creaseDur * 0.90,
    path: (s, u): Vec2 => {
      const span = halfSpan * (0.4 + 0.6 * ease.outCubic(Math.min(1, u * 1.45)));
      return [lerp(-span, span, s), baseY + 0.02];
    },
    head: creaseHead, tail: creaseTail,
    width: keys([0, creaseW * 0.72], [0.6, creaseW * 0.58], [0.92, creaseW * 0.12], [1, 0]),
    taper: (s) => 0.4 + 0.6 * Math.sin(s * Math.PI),
    color: own('creaseLine') ? ['primary', 'secondary'] : ['primary', 'accent', 'core'],
    alpha: flat ? 1 : keys([0, 0.86], [0.82, 0.8], [1, 0]),
    glow: soft ? 0.85 : 0.2,
    segments: 20,
  });

  // ---- 5. Freshly snipped paper offcut scraps fluttering down under real gravity
  if (scrapCount > 0) {
    const scrapAt = tChainAt + 0.02;
    const scrapEmit = Math.max(0.16, Math.min(0.46, tWaveEnd - scrapAt));
    const scrapMaxLife = Math.max(0.22, Math.min(0.44, tEnd - scrapAt - scrapEmit));
    const scrapMinLife = Math.max(0.15, scrapMaxLife * 0.58);
    const scrapSize = (0.068 + 0.030 * dollH) * k * (flat ? 1.08 : 1);
    // Start above the tabletop baseline along the unfolding chain so gravity pulls them cleanly downward.
    const spawnY = baseY + 0.74 * dollH * k;

    fx.sprites({
      name: 'scraps', sprite: 'shard',
      at: scrapAt, emit: scrapEmit, count: scrapCount * n,
      life: [scrapMinLife, scrapMaxLife],
      from: { shape: 'line', from: [-halfSpan * 0.82, spawnY], to: [halfSpan * 0.82, spawnY] },
      dir: Math.PI / 2, spread: 2.2,
      speed: [0.45, 1.45],
      gravity: 6.4,
      drag: 1.4,
      size: [scrapSize * 0.72, scrapSize * 1.28],
      aspect: pix ? [1, 1.25] : [1.15, 1.75],
      rot: [0, Math.PI * 2],
      spin: calm ? [-1.2, 1.2] : [-5.5, 5.5],
      wobble: calm ? undefined : { amp: 0.14, freq: 3.2 },
      sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.4], [0.16, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.28),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.55 : 0.1,
    });
  }

  // ---- 6. Floating paper-dust glints & lamp sparkles rising off the freshly opened creases
  const glintCount = Math.max(4, Math.round((calm ? 5 : 12) * (0.55 + 0.45 * glowAmt) * n));
  const glintAt = tChainAt + 0.06;
  const glintEmit = Math.max(0.18, Math.min(0.48, tWaveEnd - glintAt + 0.06));
  const glintMaxLife = Math.max(0.16, Math.min(0.34, tEnd - glintAt - glintEmit));
  const glintMinLife = Math.max(0.11, glintMaxLife * 0.58);
  const glintSize = (0.068 + 0.052 * glowAmt) * (soft ? 1.28 : 0.96) * k;

  fx.sprites({
    name: 'glints', sprite: 'flare',
    at: glintAt, emit: glintEmit, count: glintCount,
    life: [glintMinLife, glintMaxLife],
    from: { shape: 'line', from: [-halfSpan * 0.88, handY], to: [halfSpan * 0.88, handY] },
    dir: Math.PI / 2, spread: 1.5,
    speed: calm ? [0.08, 0.20] : [0.22, 0.65],
    gravity: -0.75,
    drag: 2.2,
    size: [glintSize * 0.78, glintSize * 1.35],
    sizeOver: pix ? keys([0, 0.35], [0.24, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.2], [0.24, 1], [0.72, 0.78], [1, 0]),
    alphaOver: pix ? undefined : fade(0.12, 0.32),
    rot: [-0.4, 0.4],
    spin: calm ? 0 : [-1.8, 1.8],
    color: own('glints') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
    glow: soft ? 1 : 0.35,
  });

  // ---- Tabletop light, crisp paper-snap feel, and timed sounds
  fx.light({
    name: 'light', dur: tEnd, pos: [0, 0.1],
    color: 'primary',
    intensity: keys([0, 0.4], [tWaveEnd / tEnd, 0.95 * glowAmt], [0.84, 0.45], [1, 0]),
    radius: halfSpan * 1.9 + 1.2,
  });

  if (!calm) {
    fx.feel({ at: tChainAt + 0.06, shake: 0.05, zoom: 0.014 });
  }
  fx.sound('whoosh', { at: 0.02, pitch: 1.3 * Math.pow(spd, 0.2), volume: 0.5 });
  fx.sound('pop', { at: Math.min(tEnd - 0.18, tChainAt + (tWaveEnd - tChainAt) * 0.52), pitch: 1.15, volume: 0.55 });
  fx.sound('sparkle', { at: Math.min(tEnd - 0.12, tWaveEnd), pitch: 1.3, volume: 0.42 });
}

export default defineEffect({
  id: 'ambient.paper-doll-chain-cut',
  title: 'Paper Doll Chain Cut',
  category: 'ambient',
  kind: 'peel',
  objects: ['tabletop', 'sheet', 'dolls'],
  use: 'A folded craft sheet opens along its crease and pops out a row of linked paper dolls holding hands that snap upright in turn on the tabletop. Play it where the craft reveal happens.',
  find: {
    en: ['paper dolls', 'paper doll chain', 'paper cut', 'accordion fold', 'origami chain', 'craft cutout', 'linked figures', 'unfold'],
    zh: ['纸娃娃', '剪纸娃娃', '连体纸人', '折纸链', '剪纸链', '手拉手纸人', '手工剪纸'],
  },
  events: ['spawn', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 5.5,
  elemental: true,
  source: 'paper-doll-chain-cut/tabbed-chain-doll-row',
  params: {
    chainLength: {
      default: 5, min: 3, max: 7,
      about: 'Number of linked paper dolls holding hands in the unfolding row; rounded to a whole number.',
    },
    foldSpeed: {
      default: 1, min: 0.55, max: 1.8,
      about: 'How quickly the folded sheet opens and the upright snap wave sweeps down the line of dolls.',
    },
    figureGap: {
      default: 1, min: 0.75, max: 1.28,
      about: 'Horizontal spacing between neighbouring dolls along the chain, widening their outstretched paper hands.',
    },
    dollHeight: {
      default: 1.45, min: 0.95, max: 1.85,
      about: 'Standing height of the paper dolls in units.',
    },
    creaseGlow: {
      default: 1, min: 0.3, max: 2,
      about: 'Brightness and weight of the fold-crease gleam, tabletop sheen and paper-dust glints.',
    },
    snapBounce: {
      default: 0.28, min: 0, max: 0.65,
      about: 'How briskly each figure overshoots and rocks as it snaps upright on its hinge; 0 stands straight without bounce.',
    },
    scraps: {
      default: 14, min: 0, max: 36,
      about: 'Freshly snipped paper offcuts fluttering down from the unfolding sheet under gravity; 0 for none.',
    },
    matWidth: {
      default: 1, min: 0.6, max: 1.35,
      about: 'Breadth of the craft tabletop mat and shadow base beneath the standing chain.',
    },
  },
  variants: {
    origamiGold: {
      about: 'Gilded golden craft-paper dolls on a warm terracotta mat with brisk bouncy snaps and bright creases.',
      colors: ['#f5c242', '#a84a1e', '#fff0a8'],
      params: { snapBounce: 0.55, creaseGlow: 1.55, dollHeight: 1.58 },
    },
    pastelGarland: {
      about: 'Seven festive pastel paper dolls spaced wide in a lively garland shedding a shower of confetti scraps.',
      colors: ['#ff85c0', '#7a5cff', '#66e6ff'],
      params: { chainLength: 7, figureGap: 1.18, scraps: 32, dollHeight: 1.32 },
    },
    blueprintCut: {
      about: 'Crisp architectural cyanotype cutout: three tall figures unfolding slowly with bold crease lines and no loose scraps.',
      colors: ['#29b6f6', '#0d3b66', '#d8f6ff'],
      speed: 0.82,
      params: { chainLength: 3, dollHeight: 1.75, creaseGlow: 1.8, scraps: 0 },
      parts: { scraps: { off: true } },
    },
    silhouetteShadow: {
      about: 'Emerald-and-indigo shadow-puppet doll chain popping upright straight onto a wide mat, without cover sheet or glints.',
      colors: ['#38d996', '#16384c', '#b8ff6b'],
      params: { chainLength: 6, foldSpeed: 1.4, matWidth: 1.28 },
      parts: { sheet: { off: true }, glints: { off: true } },
    },
    miniPaper: {
      about: 'A quick miniature trio of tiny paper dolls snapping upright on a narrow craft strip.',
      scale: 0.65,
      speed: 1.3,
      params: { chainLength: 3, figureGap: 0.82, dollHeight: 1.05, matWidth: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
