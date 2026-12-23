import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { chalkGridBox, positionSlate } from '../../shapes/ambient-grid-position-board.ts';

type Params =
  | 'dustDensity'
  | 'settleSpeed'
  | 'boxWidth'
  | 'gridRows'
  | 'lineThickness'
  | 'hazeLift'
  | 'boardScale'
  | 'glintCount';

const DURATION = 1.2;
const UP = Math.PI / 2;

/** Crisp stamp-in and solid shrink-out curve over a once layer's lifetime, ending cleanly before duration ends. */
function cleanWindow(flat: boolean): (u: number) => number {
  return (u) => {
    const s = u < 0.1
      ? 0.35 + 0.65 * ease.outBack(u / 0.1)
      : u < 0.73
        ? 1
        : 1 - ease.in(Math.min(1, (u - 0.73) / 0.17));
    const cutoff = flat ? 0.28 : 0.08;
    return s < cutoff ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const dust = fx.p.dustDensity;
  const settle = fx.p.settleSpeed;
  const boxW = fx.p.boxWidth;
  const rows = Math.round(fx.p.gridRows);
  const lineW = 0.088 * fx.p.lineThickness;
  const lift = fx.p.hazeLift;
  const boardS = fx.p.boardScale;
  const k = fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  const hot: Role = onDark ? 'core' : 'accent';
  const win = cleanWindow(flat);

  const gridDur = DURATION * 0.92;
  const padX = -0.26 * boxW;
  const padY = -0.22;
  const boardX = padX + boxW * 0.96;
  const boardY = padY + 0.56 * boardS;

  // 1. Freshly chalked starting-grid U-boxes stamped directly onto the road with settling crack infill (ground plane).
  fx.shape(chalkGridBox, {
    name: 'gridBoxes',
    space: 'ground',
    dur: gridDur,
    pos: [padX, padY],
    size: [
      (u) => boxW * 1.12 * win(u),
      (u) => boxW * 0.9 * win(u),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.52,
    p: {
      boxes: rows,
      lineW,
      press: (u) => ease.outCubic(clamp01(u / 0.16)),
      settle: (u) => ease.inOut(clamp01((u * settle - 0.12) / 0.6)),
      bloom: 0.7,
    },
  });

  // 2. Upright trackside P1 grid-position slate board flanking the front stop bar.
  fx.shape(positionSlate, {
    name: 'positionBoard',
    at: 0.03,
    dur: gridDur - 0.03,
    pos: [boardX, boardY],
    size: (u) => 0.84 * boardS * win(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.42,
    p: {
      sheen: (u) => clamp01((u - 0.2) / 0.46),
      bloom: 0.65,
    },
  });

  // 3. Chalk press sweep ribbons racing along the freshly painted starting-box rails + subtle line light.
  const sweepDur = Math.min(0.46, 0.38 / Math.sqrt(settle));
  const sweepWidth = (0.1 + 0.055 * fx.p.lineThickness) * (0.75 + 0.25 * boxW);
  const railYs = rows > 1 ? [padY + 0.42 * boxW, padY - 0.34 * boxW] : [padY + 0.22 * boxW, padY - 0.22 * boxW];
  for (let i = 0; i < railYs.length; i++) {
    const ry = railYs[i]!;
    fx.ribbon({
      name: 'chalkPress',
      at: 0.02 + i * 0.05,
      dur: sweepDur,
      head: (u) => ease.outCubic(Math.min(1, u / 0.65)),
      tail: (u) => ease.in(clamp01((u - 0.22) / 0.7)),
      width: (u) => sweepWidth * keys([0, 0.35], [0.22, 1], [0.78, 0.55], [0.92, 0], [1, 0])(u),
      taper: (s) => Math.sin(Math.PI * Math.min(1, s)),
      color: onDark ? ['core', 'primary', 'accent'] : ['accent', 'primary', 'secondary'],
      alpha: flat ? keys([0, 1], [0.88, 1], [0.93, 0]) : keys([0, 0.85], [0.72, 0.75], [0.94, 0]),
      glow: 0.72,
      segments: 16,
      path: (s) => [padX - boxW * 0.68 + boxW * 1.38 * s, ry],
    });
  }

  fx.light({
    name: 'chalkPress',
    dur: 0.52,
    pos: [padX + 0.2 * boxW, padY + 0.1],
    color: 'primary',
    intensity: keys([0, 1.1], [0.35, 0.85], [1, 0]),
    radius: boxW * 2.5,
  });

  // 4. Airy chalk powder haze lifting off the front stop line & side rails and drifting slowly down under real gravity.
  const hazeCount = Math.max(6, Math.round((flat ? 12 : 18) * dust * k));
  const hazeLifeMax = Math.min(0.76, Math.max(0.42, 0.68 / Math.sqrt(settle)));
  fx.sprites({
    name: 'chalkHaze',
    at: 0.04,
    sprite: 'puff',
    count: hazeCount,
    emit: 0.2,
    life: [hazeLifeMax * 0.62, hazeLifeMax],
    from: { shape: 'line', from: [padX - boxW * 0.55, padY + 0.12], to: [padX + boxW * 0.65, padY + 0.22] },
    dir: UP,
    spread: 0.72,
    speed: [0.85 * lift, 1.65 * lift],
    gravity: 2.0 * settle,
    drag: 1.25,
    size: [0.11 + 0.03 * dust, 0.2 + 0.05 * dust],
    sizeOver: pix
      ? keys([0, 0.45], [0.24, 1], [0.72, 0.85], [0.94, 0], [1, 0])
      : keys([0, 0.35], [0.25, 1], [0.75, 1.08], [0.96, 0], [1, 0]),
    rot: [-3.14, 3.14],
    spin: calm ? [-0.4, 0.4] : [-1.4, 1.4],
    alpha: flat ? 1 : 0.6,
    alphaOver: pix ? undefined : fade(0.12, 0.45),
    color: ['primary', 'secondary'],
    glow: 0.25,
  });

  // 5. Crisp chalk powder grains & flakes hopping off the painted box lines and settling into the asphalt cracks.
  const flakeCount = Math.max(8, Math.round(20 * dust * k));
  fx.sprites({
    name: 'powderFlakes',
    at: 0.05,
    sprite: 'shard',
    count: flakeCount,
    emit: 0.18,
    life: [hazeLifeMax * 0.58, hazeLifeMax * 0.92],
    from: { shape: 'box', w: boxW * 1.25, h: boxW * 0.7, at: [padX, padY + 0.12] },
    dir: UP,
    spread: 1.05,
    speed: [0.9 * lift, 1.85 * lift],
    gravity: 3.1 * settle,
    drag: 1.15,
    size: [0.072, 0.12],
    aspect: [1.35, 2.1],
    sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.74, 0.85], [0.94, 0], [1, 0]) : keys([0, 0.45], [0.2, 1], [0.95, 0], [1, 0]),
    rot: [-3.14, 3.14],
    spin: calm ? [-0.8, 0.8] : [-3.8, 3.8],
    wobble: { amp: calm ? 0.03 : 0.13, freq: 1.9 },
    alphaOver: pix ? undefined : fade(0.08, 0.32),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.45,
  });

  // 6. Sunlit chalk dust glints hovering softly above the newly crisp starting line.
  const glints = Math.round(fx.p.glintCount * k);
  if (glints > 0) {
    fx.sprites({
      name: 'chalkGlints',
      at: 0.12,
      sprite: 'mote',
      count: glints,
      emit: 0.26,
      life: [0.3, 0.52],
      from: { shape: 'box', w: boxW * 1.4, h: boxW * 0.85, at: [padX + 0.18 * boxW, padY + 0.22] },
      dir: UP,
      spread: 1.35,
      speed: [0.35 * lift, 0.95 * lift],
      gravity: -1.0,
      drag: 1.55,
      size: [0.07, 0.115],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.72, 0.85], [0.94, 0], [1, 0]) : keys([0, 0.35], [0.22, 1], [0.95, 0], [1, 0]),
      wobble: { amp: calm ? 0.02 : 0.09, freq: 1.5 },
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      color: onDark ? [hot, 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
      glow: 0.85,
    });
  }

  // ---- Audio and subtle tactile stamp feel.
  fx.sound('sweep', { at: 0.03, volume: 0.45, pitch: 0.88 + 0.12 * settle });
  fx.sound('hit', { at: 0.12, volume: 0.3, pitch: 0.82 });
  fx.sound('whoosh', { at: 0.34, volume: 0.25, pitch: 1.08 });
  fx.feel({ at: 0.04, shake: 0.05 });
}

export default defineEffect({
  id: 'ambient.grid-position-board',
  title: 'Grid Position Board',
  category: 'ambient',
  kind: 'grains',
  objects: ['gridBoxes', 'positionBoard'],
  source: 'grid-position-board/grid-chalk-box-powder-settle',
  use: 'Fresh chalk is pressed into painted motorsport starting-grid boxes beside a trackside position board, lifting a haze of powder that drifts down and settles into the asphalt cracks; play when a starting grid or checkpoint sets up.',
  find: {
    en: ['starting grid', 'grid box', 'chalk powder', 'position board', 'motorsport', 'race start', 'asphalt chalk', 'pole position', 'track grid'],
    zh: ['发车格', '粉笔线', '起跑格', '发车位牌', '赛道粉尘', '赛车起跑'],
  },
  events: ['level.start', 'checkpoint', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  center: [0.15, 0.12],
  // At boxWidth 2.0, boardScale 1.5, dustDensity 2.2, hazeLift 1.75.
  extentMax: 3.8,
  elemental: true,
  params: {
    dustDensity: {
      default: 1, min: 0.3, max: 2.2,
      about: 'Density and particle count of the chalk haze and powder grains lifting off the grid lines.',
    },
    settleSpeed: {
      default: 1, min: 0.55, max: 1.8,
      about: 'How briskly the chalk powder drifts back down and settles into the asphalt cracks.',
    },
    boxWidth: {
      default: 1.5, min: 0.95, max: 2.0,
      about: 'Width of the painted starting-grid chalk box layout, in units.',
    },
    gridRows: {
      default: 2, min: 1, max: 3,
      about: 'Number of staggered starting-grid chalk boxes drawn on the tarmac; rounded to a whole number.',
    },
    lineThickness: {
      default: 1, min: 0.55, max: 1.8,
      about: 'Boldness of the freshly pressed white chalk grid lines and crack infill.',
    },
    hazeLift: {
      default: 1, min: 0.4, max: 1.75,
      about: 'How high the chalk powder puffs lift off the grid lines before drifting down.',
    },
    boardScale: {
      default: 1, min: 0.55, max: 1.5,
      about: 'Size of the trackside numbered grid-position slate board.',
    },
    glintCount: {
      default: 16, min: 0, max: 38,
      about: 'Sunlit chalk dust motes twinkling above the crisp starting line; 0 for none.',
    },
  },
  variants: {
    polePosition: {
      about: 'Championship pole-position tarmac with bold golden stop bars, three staggered boxes and thick chalk mist.',
      colors: ['#e8b931', '#384659', '#ff6b35'],
      params: { gridRows: 3, lineThickness: 1.45, dustDensity: 1.6, boxWidth: 1.75 },
    },
    wetQualifying: {
      about: 'Cool slate-blue damp circuit tarmac where chalk settles briskly with tight low haze and no glints.',
      colors: ['#4ea3d9', '#22384f', '#9be2ff'],
      params: { settleSpeed: 1.65, hazeLift: 0.55, glintCount: 0, lineThickness: 1.2 },
    },
    vintageCircuit: {
      about: 'Sunlit ochre-and-olive historic racetrack grid with slow drifting chalk haze and a tall position board.',
      colors: ['#d49b4b', '#3e4f3c', '#f5d76e'],
      speed: 0.8,
      params: { settleSpeed: 0.65, dustDensity: 1.5, boardScale: 1.45, hazeLift: 1.45 },
    },
    cleanMark: {
      about: 'A single crisp starting box with light chalk dust and no trackside position board.',
      params: { gridRows: 1, dustDensity: 0.5, boxWidth: 1.25, glintCount: 8 },
      parts: { positionBoard: { off: true } },
    },
    nightSprint: {
      about: 'Floodlit night-race grid in electric cyan and magenta with thick billowing chalk powder and sparkling dust.',
      colors: ['#38d9ff', '#2c1f5c', '#ff47a3'],
      glow: 1.3,
      params: { dustDensity: 2.0, hazeLift: 1.6, glintCount: 34, gridRows: 3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
