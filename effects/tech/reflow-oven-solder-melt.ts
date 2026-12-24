import { defineEffect, ease, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { reflowBoard, reflowTunnelMouth } from '../../shapes/tech-reflow-oven-solder-melt.ts';

type Param =
  | 'entrySpeed'
  | 'glowRamp'
  | 'boardSize'
  | 'padCols'
  | 'waveWidth'
  | 'meltPulse'
  | 'fluxVapour'
  | 'meltGlints'
  | 'sparks';

const DURATION = 1.28;
// All layers close cleanly before this share so stepped themes (12 fps pixel, 15 fps toon) end completely empty.
const END_SHARE = 0.86;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function buildReflow(fx: Fx<Param>, calm: boolean): void {
  const { entrySpeed, glowRamp, boardSize, waveWidth, meltPulse } = fx.p;
  const padCols = Math.round(fx.p.padCols);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const endTime = DURATION * END_SHARE;
  const entryEnd = DURATION * entrySpeed;
  const meltEnd = Math.max(entryEnd + 0.42, DURATION * 0.72);
  const scale = boardSize * (0.88 + 0.12 * k);

  // 1. Twin steel conveyor guide rails and glowing reflow oven tunnel mouth on the leading (+x) side.
  const railDur = endTime;
  const uRailClose = Math.min(0.84, meltEnd / railDur);
  const railOpen = (u: number): number => {
    if (u < 0.06) return calm ? 1 : 0.85 + 0.15 * ease.outCubic(u / 0.06);
    if (u < uRailClose) return 1;
    const p = Math.min(1, (u - uRailClose) / Math.max(0.01, 0.94 - uRailClose));
    const s = 1 - ease.in(p);
    return flat && s < 0.34 ? 0 : Math.max(0, s);
  };
  const chamberHeat = keys([0, 0.2], [entrySpeed, 0.65 * glowRamp], [uRailClose * 0.85, glowRamp], [0.95, 0]);

  fx.shape(reflowTunnelMouth, {
    name: 'rails',
    dur: railDur,
    size: [scale * 1.32, scale * 0.94],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.75 : 0.1,
    alpha: flat ? 1 : keys([0, 0.8], [0.08, 1], [uRailClose, 1], [0.96, 0]),
    p: {
      open: railOpen,
      heat: chamberHeat,
      px,
    },
  });

  // 2. Circuit board sliding along the steel rails into the oven tunnel as heat creeps backward from the leading edge.
  const boardDur = endTime - 0.02;
  const uEntry = Math.min(0.55, entryEnd / boardDur);
  const uMeltEnd = Math.min(0.82, meltEnd / boardDur);
  const slideStartX = -scale * 0.45;
  const slideEndX = scale * 0.14;
  const boardPos = (u: number): [number, number] => {
    if (calm) return [0, 0];
    if (u < uEntry) return [lerp(slideStartX, 0, ease.outCubic(u / Math.max(0.01, uEntry))), 0];
    const glide = Math.min(1, (u - uEntry) / Math.max(0.01, uMeltEnd - uEntry));
    return [lerp(0, slideEndX, ease.smooth(glide)), 0];
  };
  // Thermal chamber front creeps from leading edge (+0.9) backward across all pads to trailing edge (-0.95).
  const frontCurve = (u: number): number => {
    if (u < uEntry * 0.5) return 0.92;
    const p = Math.min(1, (u - uEntry * 0.5) / Math.max(0.01, uMeltEnd - uEntry * 0.5));
    return lerp(0.92, -0.95, ease.inOut(p));
  };
  const boardShrink = (u: number): number => {
    if (u < uMeltEnd) return 1;
    const p = Math.min(1, (u - uMeltEnd) / Math.max(0.01, 0.94 - uMeltEnd));
    const s = 1 - ease.in(p);
    return flat && s < 0.36 ? 0 : Math.max(0, s);
  };

  fx.shape(reflowBoard, {
    name: 'board',
    dur: boardDur,
    pos: boardPos,
    size: [scale, scale * 0.92],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.72 : 0.1,
    alpha: flat ? 1 : keys([0, 0.85], [0.08, 1], [uMeltEnd, 1], [0.96, 0]),
    p: {
      front: frontCurve,
      glow: (u) => glowRamp * keys([0, 0.25], [uEntry, 0.8], [uMeltEnd * 0.88, 1.15], [1, 0.4])(u),
      cols: padCols,
      melt: meltPulse,
      shrink: boardShrink,
      px,
    },
  });

  // 3. Sweeping thermal heat-wave curtain creeping backward from the oven mouth across the circuit board.
  const waveAt = Math.max(0.04, entryEnd * 0.55);
  const waveDur = Math.max(0.35, meltEnd - waveAt + 0.06);
  const waveH = scale * 0.54;
  const wavePath = (s: number, u: number): [number, number] => {
    const xSweep = lerp(scale * 0.76, -scale * 0.62, ease.inOut(u));
    const curve = Math.sin(s * Math.PI) * scale * 0.08;
    return [xSweep + curve, lerp(-waveH, waveH, s)];
  };
  const wOuter = waveWidth * (0.88 + 0.12 * k);
  const waveWCurve = keys([0, 0], [0.12, wOuter], [0.76, wOuter * 0.88], [0.94, 0]);
  const waveTaper = (s: number): number => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.45;

  fx.ribbon({
    name: 'heatWave',
    at: waveAt,
    dur: waveDur,
    path: wavePath,
    width: waveWCurve,
    taper: waveTaper,
    color: own('heatWave') ? ['secondary', 'primary', 'primary'] : soft ? ['secondary', 'accent', hot('heatWave')] : 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.12, Math.min(0.88, 0.52 * glowRamp)], [0.78, Math.min(0.8, 0.48 * glowRamp)], [0.96, 0]),
    glow: soft ? 0.92 : 0.15,
    segments: 16,
  });

  // 4. Buoyant curls of heated flux vapour rising clearly above the top steel rail off the melting pads.
  if (fx.p.fluxVapour >= 1) {
    fx.sprites({
      name: 'fluxVapour',
      sprite: 'puff',
      at: waveAt + 0.03,
      count: fx.p.fluxVapour * n,
      emit: Math.max(0.16, waveDur * 0.48),
      life: [0.22, 0.38],
      from: { shape: 'box', w: scale * 1.1, h: scale * 0.35, at: [0.05, scale * 0.2] },
      dir: Math.PI / 2,
      spread: 0.72,
      speed: [0.85 * k, 1.85 * k],
      drag: 1.8,
      gravity: -3.2,
      size: [0.13, 0.24],
      sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.38], [0.25, 1], [0.74, 0.82], [1, 0.12]),
      alphaOver: pix ? undefined : fall(0.45),
      color: own('fluxVapour') ? ['primary', 'secondary'] : ['secondary', 'primary'],
      glow: soft ? 0.55 : 0,
    });
  }

  // 5. Specular metallic glints popping across the pads as solder paste liquefies into shiny domes.
  if (fx.p.meltGlints >= 1) {
    fx.sprites({
      name: 'meltGlints',
      sprite: 'flare',
      at: waveAt + 0.05,
      count: fx.p.meltGlints * n,
      emit: Math.max(0.16, waveDur * 0.5),
      life: [0.16, 0.3],
      from: { shape: 'box', w: scale * 1.25, h: scale * 0.62 },
      spread: 6.28,
      speed: [0.25 * k, 0.85 * k],
      drag: 2.5,
      gravity: -0.9,
      size: [0.1, 0.17],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.7, 0.8], [1, 0]) : keys([0, 0.25], [0.22, 1], [0.68, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fall(0.5),
      color: own('meltGlints') ? ['primary', 'accent'] : soft ? ['core', 'accent'] : ['accent', 'primary'],
      glow: soft ? 0.95 : 0.15,
    });
  }

  // 6. Fine hot contact sparks flicking from the oven tunnel mouth under real downward gravity.
  if (fx.p.sparks >= 1) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: Math.max(0.05, entryEnd * 0.72),
      count: fx.p.sparks * n,
      emit: 0.14,
      life: [0.18, 0.34],
      from: { shape: 'line', from: [scale * 0.72, -scale * 0.45], to: [scale * 0.72, scale * 0.45] },
      dir: Math.PI + fx.rand.range(-0.2, 0.2),
      spread: 1.4,
      speed: [1.6 * k, 3.8 * k],
      drag: 3.2,
      gravity: 7.5,
      size: pix ? [0.06, 0.095] : [0.065, 0.105],
      aspect: pix ? [1, 1.2] : [2.4, 4.2],
      sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.7, 0.78], [1, 0]) : fall(0.3),
      alphaOver: pix ? undefined : fall(0.45),
      color: own('sparks') ? ['primary', 'secondary', 'accent'] : ['accent', 'primary', 'secondary'],
      glow: 1,
    });
  }

  // 7. Warm oven chamber light ramping up as the board enters and cooling down cleanly.
  fx.light({
    name: 'light',
    dur: endTime - 0.04,
    pos: [scale * 0.45, 0],
    color: 'accent',
    intensity: keys([0, 0.3], [entrySpeed, 1.4 * glowRamp * k], [uRailClose * 0.85, 2.0 * glowRamp * k], [1, 0]),
    radius: Math.max(3.6, scale * 3.2),
  });

  if (!calm) {
    fx.feel({ at: entryEnd, shake: 0.08, zoom: 0.02 });
  }
  fx.sound('whoosh', { at: 0, pitch: 0.95, volume: 0.55 });
  fx.sound('charge', { at: entryEnd * 0.7, pitch: 1.05, volume: 0.65 });
  fx.sound('sparkle', { at: (waveAt + meltEnd) * 0.5, pitch: 1.3, volume: 0.7 });
}

export default defineEffect({
  id: 'tech.reflow-oven-solder-melt',
  title: 'Reflow Oven Solder Melt',
  category: 'tech',
  kind: 'sweep',
  objects: ['rails', 'board'],
  use: 'Show electronics fabrication, crafting or tech upgrades: a circuit board slides along steel rails into a reflow tunnel as a warm heat wave melts its solder pads into gleaming domes.',
  find: {
    en: ['reflow oven', 'solder melt', 'circuit board', 'pcb craft', 'tech forge', 'solder paste', 'thermal wave'],
    zh: ['回流焊', '焊锡熔化', '电路板加工', '科技锻造', '热风焊接'],
  },
  events: ['ui.ready', 'ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.6,
  elemental: true,
  params: {
    entrySpeed: {
      default: 0.26,
      min: 0.14,
      max: 0.46,
      about: 'Share of the duration the circuit board takes to slide along the steel rail into the oven mouth: 0.14 snaps in briskly, 0.46 glides in slowly.',
    },
    glowRamp: {
      default: 1.15,
      min: 0.45,
      max: 2,
      about: 'Warmth and brightness ramp of the chamber heat wave and molten solder glow as the board enters.',
    },
    boardSize: {
      default: 1.58,
      min: 0.85,
      max: 2.2,
      about: 'Half-width of the circuit board and steel rail assembly in units.',
    },
    padCols: {
      default: 5,
      min: 3,
      max: 6,
      about: 'Columns of paired solder pads arranged across the circuit board; rounded to a whole number.',
    },
    waveWidth: {
      default: 0.36,
      min: 0.14,
      max: 0.62,
      about: 'Width of the luminous thermal chamber wave creeping backward across the board, in units.',
    },
    meltPulse: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'Swell and specular shine of each solder pad as the heat front liquefies it into a bright dome.',
    },
    fluxVapour: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Curls of heated flux vapour rising off the melting solder pads; 0 for none.',
    },
    meltGlints: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Metallic specular glints popping as solder paste melts into shiny domes; 0 for none.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Hot heater and rail contact sparks flicking from the oven tunnel mouth; 0 for none.',
    },
  },
  variants: {
    classicPcb: {
      about: 'An authentic workshop reflow pass: emerald PCB solder mask, deep jade rails and warm golden-amber molten solder domes.',
      colors: ['#1fd17a', '#0f5c40', '#ffb845'],
      params: { glowRamp: 1.4, padCols: 6, fluxVapour: 18, meltGlints: 18 },
    },
    leadFreePeak: {
      about: 'A high-temperature lead-free reflow spike: searing crimson-orange heat wave sweeping rapidly across dense pads with lively sparks.',
      colors: ['#ff5e2b', '#75180c', '#ffe26a'],
      speed: 1.25,
      params: { entrySpeed: 0.16, glowRamp: 1.9, waveWidth: 0.56, sparks: 24 },
    },
    nitrogenChamber: {
      about: 'An inert nitrogen reflow tunnel: cool cobalt-cyan board and icy chamber sweep with bright metallic glints and no flux vapour.',
      colors: ['#36b8ff', '#163c78', '#b8f4ff'],
      params: { glowRamp: 0.9, meltPulse: 1.75, fluxVapour: 0, meltGlints: 26 },
      parts: { fluxVapour: { off: true } },
    },
    slowSoak: {
      about: 'A gentle preheat soak zone glide: slow board entry, wide amber-violet chamber wave and steady rising flux haze with no sparks.',
      colors: ['#c46bff', '#4a1b73', '#ffd066'],
      speed: 0.8,
      params: { entrySpeed: 0.44, waveWidth: 0.58, fluxVapour: 28, sparks: 0 },
      parts: { sparks: { off: true } },
    },
    microBoard: {
      about: 'A compact sensor module pass: small three-column board snapping swiftly into the oven mouth with vapour and sparks switched off.',
      speed: 1.3,
      params: { boardSize: 0.95, padCols: 3, entrySpeed: 0.16, fluxVapour: 0, sparks: 0 },
      parts: { fluxVapour: { off: true }, sparks: { off: true } },
    },
  },
  source: 'reflow-oven-solder-melt/reflow-tunnel-board-entry',
  build(fx) {
    buildReflow(fx, false);
  },
  reduced(fx) {
    buildReflow(fx, true);
  },
});
