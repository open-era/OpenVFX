import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glassPane, scourVeil } from '../../shapes/glass-scour.ts';

type Controls = 'count' | 'span' | 'height' | 'grit' | 'width' | 'bow' | 'gust' | 'haze' | 'windDir';

const DURATION = 2.5;
// Scratches finish their sweep and close up before the play ends, so no ribbon is left at the final frame.
const SCORE_DUR = 2.25;

/** Shared builder for full and reduced motion; `calm` slows the gust and stretches the scoring. */
function compose(fx: Fx<Controls>, calm: boolean): void {
  const { count, span, height, grit, width, bow, gust, haze, windDir } = fx.p;
  const hw = span / 2;
  const hh = height / 2;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const drift = calm ? 0.3 : 1;
  const n = Math.round(count);
  const phase = fx.rand.next() * TAU;
  // Scratch grooves show as they are cut, hold a moment, then close up before the play ends.
  const env = (u: number): number => 1 - ease.smooth(clamp01((u - 0.6) / 0.3));

  // 1. The glass pane (object): a thin framed sheet with diagonal sheen bands, beneath the scoring.
  const paneScale = keys([0, 1], [0.82, 1], [0.9, 0]);
  fx.shape(glassPane, {
    name: 'pane', dur: DURATION, pos: [0, 0],
    size: [(u) => hw * paneScale(u), (u) => hh * paneScale(u)],
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.18 : 0,
    p: { border: 0.032, sheen: 0.032, glint: 0.014, corner: 0.11 },
  });

  // 2. The sandstorm body: a ray-marched volume of blowing dust with the veil shape as its ordinary fallback.
  const pulse = (u: number): number => ease.smooth(clamp01(u / 0.12)) * (1 - ease.smooth(clamp01((u - 0.64) / 0.24)));
  fx.volume({
    name: 'haze', material: 'smoke', color: 'secondary', color2: 'primary', color3: 'accent',
    fallback: scourVeil,
    dur: DURATION, pos: (u) => [(u - 0.5) * hw * 0.16, 0], size: [hw * 0.95, hh * 1.0],
    thickness: 0.55,
    density: (u) => (0.14 + 0.32 * haze) * pulse(u),
    turbulence: 0.5 + 0.35 * drift,
    flow: 0.32 + 0.16 * gust * (0.5 + 0.5 * drift),
    alpha: pulse, glow: soft ? 0.08 : 0,
    p: { density: 0.3 + 0.6 * haze, streak: 0.55, drift: 0.4 + 0.5 * gust * drift, phase },
  });

  // 3. Driving grit: thousands of sand grains swept left to right across the face of the pane, a deep 3D cloud
  //    that loses speed as it scrubs the glass and fades as it reaches the far side.
  const gritDrag = (calm ? 1.5 : 2.4) * gust;
  const gritTravel = span * (calm ? 0.42 : 1);
  const gritF = Math.max(0.3, 1 - Math.exp(-gritDrag * 0.72));
  const gritV = gritDrag * gritTravel / gritF;
  fx.field({
    name: 'grit', sprite: 'spark',
    count: Math.round(grit * fx.intensity * (soft ? 1 : 0.45)), at: 0, emit: calm ? 1.3 : 0.9, life: [0.62, 0.82],
    from3d: { shape: 'box', at: [-hw * 1.0, 0, 0], w: hw * 0.16, h: height * 0.84, d: 0.55 },
    dir: windDir, spread: 0.14, tilt: 0.06,
    speed: [gritV * 0.9, gritV * 1.06], gravity: -0.7, drag: gritDrag, dragZ: 1.0, gravityZ: 0,
    flow: { strength: 0.55 * gust * drift, scale: 0.55, scroll: 1.3, z: 0.16 * drift },
    rot: 'velocity', aspect: [2.2, 4.8], size: [0.02, 0.042],
    sizeOver: keys([0, 0.35], [0.22, 1], [0.78, 0.85], [1, 0]),
    alpha: soft ? 0.6 : 1,
    alphaOver: keys([0, 0], [0.08, 1], [0.68, 0.9], [1, 0]),
    color: ['core', 'primary', 'secondary', 'primary'], glow: soft ? 0.3 : 0,
  });

  // 4. Dust torn off the pane: slow soft puffs curling in the wake of the gust, above and in front of the glass.
  const dustDrag = 1.6 * gust;
  const dustTravel = span * (calm ? 0.16 : 0.4);
  const dustF = Math.max(0.3, 1 - Math.exp(-dustDrag * 0.75));
  const dustV = dustDrag * dustTravel / dustF;
  fx.sprites({
    name: 'dust', sprite: 'puff',
    at: 0.08, dur: DURATION - 0.08, count: Math.round(14 * fx.intensity), emit: calm ? 1.05 : 0.78,
    life: [0.55, 0.95],
    from: { shape: 'box', at: [-hw * 0.35, 0], w: hw * 1.0, h: height * 0.84 },
    flight: { from3d: { shape: 'sphere', at: [-hw * 0.35, 0, -0.05], r: Math.min(hw * 0.42, hh * 0.5) },
      tilt: 0.08, dragZ: 2.0, flowZ: 0.1 * drift },
    dir: windDir, spread: 0.2, speed: [dustV * 0.88, dustV * 1.08],
    gravity: -0.14, drag: dustDrag,
    size: soft ? [0.07, 0.15] : [0.05, 0.1],
    sizeOver: keys([0, 0.35], [0.28, 0.9], [0.74, 1], [1, 0]),
    alpha: soft ? 0.26 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.68, 0.82], [1, 0]),
    color: ['primary', 'secondary', 'accent'], glow: soft ? 0.06 : 0,
  });

  // 5. The scoring itself: long scratches dragged across the pane in the wind direction, each cut left to right
  //    by the front of the gust. A darker groove, a fine bright sheen just above it and a faint parallel scuff
  //    below make the cut read as a gouge in glass rather than a pass of light.
  const xL = -hw * 0.94;
  const xR = hw * 0.94;
  const fat = flat ? 1.45 : 1;
  for (let i = 0; i < n; i++) {
    const tilt = windDir + (fx.rand.next() - 0.5) * 0.28;
    const rBow = fx.rand.next();
    const rSign = fx.rand.next() < 0.5 ? -1 : 1;
    const rY = fx.rand.next();
    const cut = width * (0.85 + 0.35 * fx.rand.next()) * (0.92 + 0.08 * k) * fat;
    const t0 = 0.05 + (i / Math.max(1, n)) * 0.42 + fx.rand.next() * 0.05;
    const cutTime = (0.48 + 0.18 * fx.rand.next()) / (calm ? 0.72 : 1);
    const slopeOff = Math.tan(tilt) * 0.55 * hw * 0.94;
    const arcAmp = bow * hh * (0.22 + 0.1 * rBow) * rSign;
    const room = Math.max(0, hh * 0.84 - Math.abs(slopeOff) - Math.abs(arcAmp) - cut * 2.1);
    const yMid = (rY * 2 - 1) * room;
    const rough = hh * 0.016 * (fx.rand.next() * 2 - 1);
    const rPhase = fx.rand.next() * TAU;
    const yLine = (s: number, off: number): [number, number] => [
      xL + (xR - xL) * s,
      yMid + (2 * s - 1) * slopeOff + arcAmp * Math.sin(Math.PI * s)
        + rough * Math.sin(s * TAU * 1.9 + rPhase) + off,
    ];
    fx.ribbon({
      name: 'scratches', dur: SCORE_DUR, segments: 12,
      path: (s) => yLine(s, 0),
      head: (u) => ease.outCubic(clamp01((u * SCORE_DUR - t0) / cutTime)), tail: 0,
      width: (u) => cut * env(u),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.35),
      color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
      alpha: flat ? 1 : keys([0, 1], [0.64, 1], [0.86, 0.45], [0.92, 0]),
      glow: soft ? 0.22 : 0,
    });
    fx.ribbon({
      name: 'scratches', dur: SCORE_DUR, segments: 10,
      path: (s) => yLine(s, cut * (1.2 + 0.5 * Math.sin(Math.PI * s))),
      head: (u) => ease.outCubic(clamp01((u * SCORE_DUR - t0 - 0.03) / cutTime)), tail: 0,
      width: (u) => cut * (flat ? 0.55 : 0.45) * env(u),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.45),
      color: ['accent', 'accent', 'core', 'accent', 'accent'],
      alpha: flat ? 1 : keys([0, 1], [0.68, 1], [0.88, 0.4], [0.93, 0]),
      glow: soft ? 0.7 : 0,
    });
    fx.ribbon({
      name: 'scratches', dur: SCORE_DUR, segments: 8,
      path: (s) => yLine(s, -cut * (1.7 + 0.35 * Math.sin(Math.PI * s))),
      head: (u) => ease.outCubic(clamp01((u * SCORE_DUR - t0 - 0.05) / (cutTime * 1.05))), tail: 0,
      width: (u) => cut * (flat ? 0.4 : 0.38) * env(u),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.5),
      color: ['secondary', 'primary', 'secondary'],
      alpha: flat ? 1 : keys([0, 1], [0.6, 1], [0.82, 0.4], [0.9, 0]),
      glow: soft ? 0.2 : 0,
    });
  }

  // 6. Bright flecks: grit that strikes the glass and rebounds as a spark, catching the light along the cut.
  const glintDrag = 1.2 * gust;
  const glintTravel = span * (calm ? 0.24 : 0.5);
  const glintF = Math.max(0.3, 1 - Math.exp(-glintDrag * 0.26));
  const glintV = glintDrag * glintTravel / glintF;
  fx.sprites({
    name: 'glints', sprite: 'spark',
    at: 0.05, dur: DURATION - 0.05, count: Math.round(36 * fx.intensity), emit: calm ? 1.05 : 0.85,
    life: [0.18, 0.34],
    from: { shape: 'box', at: [-hw * 0.72, 0], w: hw * 0.75, h: height * 0.84 },
    flight: { from3d: { shape: 'sphere', at: [-hw * 0.72, 0, 0.06], r: Math.min(hw * 0.36, hh * 0.42) },
      tilt: 0.07, dragZ: 1.4 },
    dir: windDir, spread: 0.22, speed: [glintV * 0.85, glintV * 1.1],
    gravity: -0.6, drag: glintDrag,
    rot: 'velocity', aspect: [1.5, 3.2], size: [0.022, 0.048],
    sizeOver: keys([0, 0.35], [0.25, 1], [0.72, 0.8], [1, 0]),
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0,
  });

  fx.sound('wind', { volume: 0.42, pitch: 0.84 });
  fx.sound('hiss', { at: 0.06, volume: 0.3, pitch: 1.04 });
  fx.sound('sparkle', { at: 1.05, volume: 0.14, pitch: 1.5 });
}

export default defineEffect({
  id: 'weather.sandstorm-glass-scour',
  title: 'Sandstorm scratches across glass',
  category: 'weather',
  use: 'Play over a glass pane or window during a sandstorm gust to show windblown grit dragging long fresh scratches across it.',
  find: {
    en: ['sandstorm scratches across glass', 'sand scouring a glass pane', 'windblown grit scoring glass', 'sandstorm scratching a window', 'desert gusts rake scratches across glass'],
    zh: ['沙尘暴刮擦玻璃', '风沙在玻璃上划出划痕', '沙粒磨花窗玻璃', '风沙磨蚀玻璃划痕', '沙漠大风刮出划痕'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 2.55,
  kind: 'trace',
  objects: ['pane'],
  elemental: true,
  params: {
    count: { default: 7, min: 3, max: 12, about: 'Scoring scratches dragged across the pane.' },
    span: { default: 2.9, min: 2.2, max: 3.8, about: 'Width of the glass pane the gust crosses.' },
    height: { default: 2, min: 1.5, max: 2.8, about: 'Height of the glass pane.' },
    grit: { default: 320, min: 120, max: 900, about: 'Sand grains blown across the pane.' },
    width: { default: 0.052, min: 0.03, max: 0.075, about: 'Thickness of each scratch groove.' },
    bow: { default: 0.36, min: 0.1, max: 0.65, about: 'Sideways bow of each scratch across its length.' },
    gust: { default: 1, min: 0.65, max: 1.45, about: 'Strength of the driving gust.' },
    haze: { default: 0.6, min: 0.2, max: 1, about: 'Density of the scouring dust cloud.' },
    windDir: { default: -0.1, min: -0.22, max: 0.18, about: 'Angle of the wind across the pane, in radians.' },
  },
  variants: {
    suddenGust: {
      about: 'A short sharp gust that cuts a few bright fresh scratches through thin dust.',
      params: { count: 4, gust: 1.35, bow: 0.24, haze: 0.34 }, speed: 1.18,
    },
    sandblast: {
      about: 'A dense warm sandblast that covers the pane in many fine close scratches.',
      colors: ['#ffd76b', '#c1772e', '#fff0b4', '#fffbe8'],
      params: { count: 12, grit: 880, haze: 0.95, width: 0.031, gust: 1.12 },
    },
    deepGouges: {
      about: 'Three slow heavy grooves hold their cold shine as thick haze rolls past.',
      colors: ['#bfe8ff', '#3a6a99', '#d8f8ff', '#ffffff'],
      params: { count: 3, width: 0.074, bow: 0.61, gust: 0.68, height: 1.7 }, speed: 0.82,
    },
    dryHaze: {
      about: 'A thick rolling wall of pale dust crosses the pane with only a few light scores.',
      colors: ['#ffe1a8', '#b07b3b', '#fff5d8', '#fffdf5'],
      params: { count: 5, haze: 1, grit: 240, gust: 0.9 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
