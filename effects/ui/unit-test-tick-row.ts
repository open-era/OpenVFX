import { bump, clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { assertionTiles, passGlow, runnerLance, tickBench } from '../../shapes/ui-unit-test-tick-row.ts';

type Params =
  | 'tileCount'
  | 'spreadSpeed'
  | 'greenGlow'
  | 'rowWidth'
  | 'tileGap'
  | 'runnerWidth'
  | 'tickSparks';

const DURATION = 1.25;

function compose(fx: Fx<Params>, reduced: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light' ? 1 : 0;
  const k = Math.sqrt(fx.intensity);

  const count = Math.max(3, Math.min(8, Math.round(fx.p.tileCount)));
  const rowW = fx.p.rowWidth * k;
  const glowAmt = fx.p.greenGlow;
  const runnerW = fx.p.runnerWidth;

  // Compute exact isotropic tile geometry so bench sockets, tiles, runner and glow lock together.
  const innerSpan = rowW * 1.76;
  const slotW = innerSpan / count;
  const tileSide = Math.min(slotW * (1 - fx.p.tileGap), 0.78 * k);
  const halfSpan = 0.5 * count * slotW;
  const benchW = Math.max(rowW, halfSpan + 0.22 * k);
  const benchH = Math.max(0.46 * k, tileSide * 0.82);

  // Timing phases inside the 1.25 s one-shot window:
  // 0.00..0.08: bench & unlit tiles snap open
  // 0.08..sweepEnd: thin light runs across the row, lighting tiles left-to-right
  // sweepEnd..0.94: all-pass confirmation sheen & settle
  // 0.94..1.12: clean collapse to zero so flat & pixel themes leave no ghosts or micro-dots
  const sweepStart = 0.08;
  const sweepDur = 0.78 / (0.64 + fx.p.spreadSpeed);
  const sweepEnd = Math.min(0.88, sweepStart + sweepDur);
  const activeDur = 1.06;

  const uToTime = (u: number): number => u * activeDur;
  const sweepProgress = (t: number): number => {
    const raw = clamp01((t - sweepStart) / Math.max(0.08, sweepEnd - sweepStart));
    return reduced ? raw : ease.inOut(raw);
  };
  const openEnvelope = (u: number): number => {
    const t = uToTime(u);
    if (t < 0.08) return ease.outCubic(t / 0.08);
    if (t > 0.90) return Math.max(0, 1 - ease.in((t - 0.90) / (activeDur - 0.90)));
    return 1;
  };
  const shimmerProgress = (u: number): number => {
    const t = uToTime(u);
    if (t <= sweepEnd || t >= 0.91) return 0;
    return clamp01((t - sweepEnd) / Math.max(0.12, Math.min(0.28, 0.90 - sweepEnd)));
  };
  const confirmPulse = (u: number): number => {
    const t = uToTime(u);
    if (t < sweepEnd) return 0;
    const p = clamp01((t - sweepEnd) / 0.24);
    return Math.sin(p * Math.PI) * (1 - 0.3 * p);
  };

  // Colour roles: clean pass green ('good') + dark neutral bench unrecoloured;
  // full 3-colour separation (good, secondary, accent) when recoloured, on dark and light backdrops.
  const benchRecol = fx.recoloured('bench');
  const tilesRecol = fx.recoloured('tiles');
  const runnerRecol = fx.recoloured('runner');
  const glowRecol = fx.recoloured('glow');
  const ticksRecol = fx.recoloured('ticks');

  const hot: Role = lightBg > 0.5 ? 'good' : 'core';
  const benchColor: Role = benchRecol ? 'secondary' : 'good';
  const tileBevel: Role = tilesRecol ? 'secondary' : 'good';
  const tileTick: Role = tilesRecol ? 'accent' : hot;
  const runnerMain: Role = runnerRecol ? 'accent' : 'good';
  const runnerTip: Role = runnerRecol ? 'core' : hot;
  const glowSecond: Role = glowRecol ? 'secondary' : 'good';

  // Quad sizes (half-width, half-height) with generous room so glow/brackets never clip quad borders.
  const glowQuadH = benchH + (0.64 + 0.28 * glowAmt) * k;
  const glowQuadW = benchW + (0.62 + 0.24 * glowAmt) * k;
  const benchQuadH = benchH * 1.25;
  const benchQuadW = benchW * 1.12;
  const tileQuadH = Math.max(benchH * 1.38, tileSide * (1.02 + 0.30 * glowAmt));
  const tileQuadW = Math.max(benchW * 1.20, halfSpan + tileSide * (0.62 + 0.26 * glowAmt));

  // 1. Expanding pass glow hovered behind the 3D bench chassis.
  fx.shape(passGlow, {
    name: 'glow',
    facing: 'upright',
    pos: [0, 0, -0.38],
    at: 0,
    dur: activeDur,
    size: [glowQuadW, glowQuadH],
    color: 'good',
    color2: glowSecond,
    color3: 'accent',
    alpha: flat ? 1 : fade(0.08, 0.14),
    glow: flat ? 0 : 0.85,
    p: {
      bw: benchW / glowQuadH,
      bh: benchH / glowQuadH,
      progress: (u) => sweepProgress(uToTime(u)),
      glowAmt,
      open: openEnvelope,
      pulse: confirmPulse,
      recol: glowRecol ? 1 : 0,
    },
  });

  // 2. Extruded recessed assertion bench: front socket face and rear chassis plate in Z.
  const benchP = {
    count,
    slot: slotW / benchQuadH,
    side: tileSide / benchQuadH,
    bw: benchW / benchQuadH,
    bh: benchH / benchQuadH,
    open: openEnvelope,
    progress: (u: number) => sweepProgress(uToTime(u)),
    tint: benchRecol ? 0.88 : 0.12,
    lightBg,
  };
  fx.shape(tickBench, {
    name: 'bench',
    facing: 'upright',
    pos: [0, 0, -0.26],
    at: 0,
    dur: activeDur,
    size: [benchQuadW, benchQuadH],
    color: benchColor,
    color2: benchRecol ? 'accent' : 'good',
    color3: 'secondary',
    alpha: flat ? 1 : fade(0.05, 0.1),
    glow: 0,
    p: benchP,
  });
  fx.shape(tickBench, {
    name: 'bench',
    facing: 'upright',
    pos: [0, 0, -0.08],
    at: 0,
    dur: activeDur,
    size: [benchQuadW, benchQuadH],
    color: benchColor,
    color2: benchRecol ? 'accent' : 'good',
    color3: 'secondary',
    alpha: flat ? 1 : fade(0.05, 0.1),
    glow: 0,
    p: benchP,
  });

  // 3. Raised square assertion tiles standing proud of the bench with rear bevel depth.
  const tileP = {
    count,
    slot: slotW / tileQuadH,
    side: tileSide / tileQuadH,
    sweep: (u: number) => sweepProgress(uToTime(u)) * (count + 0.85),
    open: openEnvelope,
    glowAmt,
    shimmer: reduced ? 0 : shimmerProgress,
    popAmt: reduced ? 0 : 1,
    tint: tilesRecol ? 0.82 : 0.12,
    bevelMix: tilesRecol ? 0.42 : 0.22,
    lightBg,
    recol: tilesRecol ? 1 : 0,
  };
  fx.shape(assertionTiles, {
    name: 'tiles',
    facing: 'upright',
    pos: [0, 0, 0.04],
    at: 0,
    dur: activeDur,
    size: [tileQuadW, tileQuadH],
    color: tileBevel,
    color2: 'good',
    color3: tileTick,
    alpha: flat ? 1 : fade(0.05, 0.1),
    glow: flat ? 0 : 0.35,
    p: tileP,
  });
  fx.shape(assertionTiles, {
    name: 'tiles',
    facing: 'upright',
    pos: [0, 0, 0.16],
    at: 0,
    dur: activeDur,
    size: [tileQuadW, tileQuadH],
    color: 'good',
    color2: tileBevel,
    color3: tileTick,
    alpha: flat ? 1 : fade(0.05, 0.1),
    glow: flat ? 0 : 0.55,
    p: tileP,
  });

  // 4. Thin scanning light ribbon & leading optical lance sweeping in front of the raised tiles.
  const railY = benchH * 0.58;
  const runDur = Math.max(0.18, sweepEnd - sweepStart + 0.08);
  const runLineHalf = halfSpan + tileSide * 0.2;
  const ribbonBaseW = (0.08 + 0.055 * runnerW) * k * (flat ? 1.25 : 1);

  fx.ribbon({
    name: 'runner',
    at: sweepStart,
    dur: runDur,
    segments: 23,
    path: (s) => [lerp(-runLineHalf, runLineHalf, s), railY, 0.28 + 0.08 * Math.sin(s * Math.PI)],
    head: (u) => ease.inOut(clamp01(u / 0.86)),
    tail: (u) => ease.inOut(clamp01((u - 0.18) / 0.82)),
    width: (u) => ribbonBaseW * bump(0.45)(u),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: runnerRecol ? ['accent', 'accent', 'core'] : (lightBg > 0.5 ? ['good', 'good', 'good'] : ['good', 'core', 'core']),
    alpha: flat ? 1 : fade(0.08, 0.2),
    glow: flat ? 0.15 : 0.98,
  });

  const lanceH = (0.58 + 0.16 * runnerW) * k;
  const lanceW = (0.50 + 0.14 * runnerW) * k;
  fx.shape(runnerLance, {
    name: 'runner',
    facing: 'upright',
    at: sweepStart,
    dur: runDur,
    pos: (u) => [lerp(-runLineHalf, runLineHalf, ease.inOut(clamp01(u / 0.88))), 0.025, 0.34],
    size: [lanceW, lanceH],
    color: runnerMain,
    color2: runnerTip,
    color3: 'accent',
    alpha: flat ? 1 : fade(0.06, 0.18),
    glow: flat ? 0 : 0.98,
    p: {
      width: runnerW,
      open: (u) => {
        if (u < 0.1) return ease.out(u / 0.1);
        if (u > 0.8) return Math.max(0, 1 - ease.in((u - 0.8) / 0.2));
        return 1;
      },
      lightBg,
      recol: runnerRecol ? 1 : 0,
    },
  });

  // 5. Confirmation sparks hopping up from each tile at the exact moment it flushes green (real gravity).
  const totalSparks = Math.round(fx.p.tickSparks * fx.intensity * (reduced ? 0.45 : 1));
  if (totalSparks > 0) {
    const sparkSize = pixel ? [0.075 * k, 0.11 * k] as const : [0.07 * k, 0.12 * k] as const;
    const sparkColor: readonly Role[] = ticksRecol
      ? ['core', 'accent', 'secondary']
      : (lightBg > 0.5 ? ['good', 'good', 'good'] : ['core', 'good', 'good']);

    // Distribute sparks per tile so each tile pops right when the wavefront reaches it, with a slight finale boost.
    for (let i = 0; i < count; i += 1) {
      const share = (i === count - 1 ? 1.35 : 0.93) / count;
      const tileCountSparks = Math.max(1, Math.round(totalSparks * share));
      const frac = count > 1 ? (i + 0.35) / count : 0.5;
      const tileAt = sweepStart + frac * (sweepEnd - sweepStart);
      const maxLife = Math.max(0.16, Math.min(0.36, 1.14 - tileAt));
      const minLife = maxLife * 0.62;
      const cx = -halfSpan + (i + 0.5) * slotW;
      const spreadX = tileSide * 0.32;

      fx.sprites({
        name: 'ticks',
        at: tileAt,
        count: tileCountSparks,
        sprite: 'spark',
        life: [minLife, maxLife],
        from: { shape: 'line', from: [cx - spreadX, benchH * 0.44], to: [cx + spreadX, benchH * 0.44] },
        depthOffset: (pt) => 0.16 + (pt.r[0] - 0.5) * 0.44,
        dir: Math.PI / 2,
        spread: reduced ? 0.45 : 0.95,
        speed: reduced ? [0.9 * k, 1.6 * k] : [2.1 * k, 3.8 * k],
        gravity: 6.4,
        drag: 1.6,
        size: sparkSize,
        aspect: pixel ? 1 : [1.3, 2.3],
        sizeOver: flat ? keys([0, 0.35], [0.2, 1], [0.72, 0.55], [0.721, 0]) : bump(0.22),
        color: sparkColor,
        alphaOver: flat ? fade(0, 0) : fade(0.04, 0.35),
        glow: flat ? 0.1 : 0.95,
      });
    }
  }

  // Host light riding the pass glow.
  fx.light({
    name: 'glow',
    at: sweepStart,
    dur: activeDur - sweepStart,
    color: 'good',
    intensity: (u) => (0.6 + 0.5 * glowAmt) * fade(0.15, 0.25)(u),
    radius: benchW * 1.45,
  });

  // Subtle tactile confirmation feel when the last tile locks in.
  fx.feel({ at: sweepEnd, shake: 0.05, zoom: 0.02 });

  // Rhythmic sweep & ascending assertion tick audio.
  fx.sound('sweep', { at: sweepStart, volume: 0.42, pitch: 1.05 + 0.12 * fx.p.spreadSpeed });
  const tickAudioCount = Math.min(count, 4);
  for (let i = 0; i < tickAudioCount; i += 1) {
    const frac = tickAudioCount > 1 ? i / (tickAudioCount - 1) : 0;
    fx.sound('pop', {
      at: sweepStart + frac * (sweepEnd - sweepStart) * 0.85,
      volume: 0.3,
      pitch: 0.9 + frac * 0.45,
    });
  }
  fx.sound('sparkle', { at: sweepEnd, volume: 0.58, pitch: 1.12 });
}

export default defineEffect({
  id: 'ui.unit-test-tick-row',
  title: 'Unit test tick row',
  category: 'ui',
  kind: 'lamprow',
  objects: ['bench'],
  use: 'A row of square assertion tiles flushes green left-to-right as a thin scanner light runs across the bench. Play for multi-step check passes, test suites or HUD confirmation sequences.',
  find: {
    en: ['unit test', 'tick row', 'assertion tiles', 'check pass', 'green sweep', 'progress ticks', 'ui confirm', 'verification bar'],
    zh: ['单元测试', '通过条', '断言方块', '逐格点亮', '校验通过', '确认光扫'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 4.3,
  source: 'unit-test-tick-row/assertion-tile-green-spread',
  params: {
    tileCount: { default: 5, min: 3, max: 8, about: 'How many square assertion tiles sit along the bench. Rounded to a whole number.' },
    spreadSpeed: { default: 1, min: 0.45, max: 2.2, about: 'How fast the pass sweep runs left-to-right across the tiles; 2 is brisker.' },
    greenGlow: { default: 1, min: 0.2, max: 2.2, about: 'Strength of the pass glow around lit tiles and the confirmation aura behind the bench.' },
    rowWidth: { default: 2, min: 1.3, max: 2.8, about: 'Half-width of the assertion bench in units; 2.8 makes a wide suite bar.' },
    tileGap: { default: 0.2, min: 0.08, max: 0.34, about: 'Gap between neighbouring tiles as a share of each tile slot.' },
    runnerWidth: { default: 1, min: 0.4, max: 2.2, about: 'Thickness of the thin scanning light and optical lance running along the row.' },
    tickSparks: { default: 16, min: 0, max: 36, about: 'How many confirmation sparks hop up as tiles pass; 0 for none.' },
  },
  variants: {
    amberHold: {
      about: 'A warm amber pending sweep with a slower pace and softer glow, for checks held in warning state.',
      colors: ['#ffb833', '#d97706', '#ffe999'],
      params: { spreadSpeed: 0.65, greenGlow: 0.85, tickSparks: 8 },
      speed: 0.88,
    },
    failRed: {
      about: 'An urgent crimson sweep across seven tiles with thick scanner light and heavier spark bursts, for suite failure alerts.',
      colors: ['#ff3b5c', '#9e1938', '#ffd166'],
      params: { tileCount: 7, spreadSpeed: 1.45, runnerWidth: 1.8, tickSparks: 28, greenGlow: 1.5 },
      shake: 1.8,
    },
    compact: {
      about: 'A short, brisk three-tile micro-check with tight spacing and no sparks, for inline HUD badges.',
      scale: 0.82,
      params: { tileCount: 3, rowWidth: 1.35, tileGap: 0.14, spreadSpeed: 1.7, tickSparks: 0 },
      parts: { ticks: { off: true } },
    },
    fullSuite: {
      about: 'A wide eight-tile full-suite celebration in cyan-mint with vivid glow and abundant confirmation sparks.',
      colors: ['#2ef2c4', '#0ea5e9', '#fff48f'],
      params: { tileCount: 8, rowWidth: 2.55, greenGlow: 1.8, tickSparks: 32, runnerWidth: 1.45 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
