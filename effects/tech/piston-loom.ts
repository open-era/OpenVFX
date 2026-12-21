import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { loomPads, pistonBody, wovenCloth } from '../../shapes/piston-loom.ts';

type Params = 'pistons' | 'span' | 'height' | 'stroke' | 'rows' | 'cols' | 'wave' | 'sparks';

/** One weaving period in seconds: a whole number of drawings in the stepped themes (36 in pixel, 45 in toon). */
const DURATION = 3;
/** Share of the period spent weaving rows; the finished cloth rolls away over the rest. */
const WEAVE = 0.86;
/** When the finished cloth starts rolling away. */
const ROLL_START = 0.88;
/** Half-depth of the woven cloth on the floor. */
const CLOTH_HALF_H = 0.62;
/** Floor pad quad half-depth around the piston row. */
const PAD_HALF_H = 0.46;
/** Fraction of a beat between the pumps of adjacent pistons. */
const STAGGER = 0.09;
/** Share of a beat the pump stroke lasts; the rest is rest. */
const PUMP = 0.62;
/** Peak of the pump bump, as a share of a beat. */
const PEAK = 0.31;
/** Maximum pistons, matching the five floor pads of the loomPads shape. */
const MAX_PISTONS = 5;

/** Positive fractional part. */
function frac(x: number): number {
  return x - Math.floor(x);
}

/** The pump stroke: a fast rise and a slower settle, zero outside its window. */
function pump(phi: number): number {
  if (!(phi > 0) || phi >= PUMP) return 0;
  return Math.pow(Math.sin((Math.PI * phi) / PUMP), 1.3);
}

/** Shared builder for the playing loop and the calm reduced-motion version. */
function build(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  const n = Math.max(3, Math.min(MAX_PISTONS, Math.round(p.pistons)));
  const span = p.span;
  const spacing = (2 * span) / (n - 1);
  // Keep each piston cylinder narrow enough to leave a gap at any mix of span, count, height and stroke.
  const rawH = p.height + p.stroke;
  const fit = Math.min(1, (spacing * 1.75) / Math.max(rawH, 1e-3));
  const baseH = p.height * fit;
  const liftH = p.stroke * fit;
  const topH = baseH + liftH;
  const radMax = 0.22 * topH;
  const rows = Math.max(3, Math.min(8, Math.round(p.rows)));
  const cols = Math.max(5, Math.min(12, Math.round(p.cols)));
  const waveAmp = p.wave * k;

  const beat = (DURATION * WEAVE) / rows;
  const clothHalfW = span + 0.42;
  const padR = Math.max(0.36, radMax * 1.42);
  const padRY = padR * 0.75;
  const padHalfW = span + padR + 0.34;
  const clothGap = Math.max(0.36, padRY + 0.06);
  const clothCy = -(clothGap + CLOTH_HALF_H);
  const threadHalf = span + 0.62;

  // Seeded small differences between plays: a phase nudge to the pumps and a thread slant.
  const slant = fx.rand.range(-0.06, 0.06);
  const phaseShift = fx.rand.range(-0.02, 0.02);

  // ---- Weaving timelines over the cloth layer's period, u 0..1.
  const progressAt = (u: number): number => clamp01(u / WEAVE);
  const rollAt = (u: number): number => (calm ? 0 : clamp01((u - ROLL_START) / (1 - ROLL_START)));

  // ---- Piston lift for piston i at its own cycle phase (0..1 of a beat).
  const pistonLift = (i: number): ((u: number) => number) =>
    calm
      ? (u: number): number => 0.34 + 0.05 * Math.sin(TAU * (u - i * 0.07))
      : (u: number): number => pump(frac(u - i * STAGGER + phaseShift));

  // ---- 1. Floor pads under the piston row (ground space): each ring flares as its piston pumps.
  const padCurves: Record<string, (u: number) => number> = {};
  for (let i = 0; i < MAX_PISTONS; i += 1) {
    padCurves[`heat${i}`] = i < n ? pistonLift(i) : (): number => -1;
  }
  fx.shape(loomPads, {
    name: 'pads', space: 'ground', ...(calm ? { dur: DURATION, loop: true } : { dur: beat, loop: true }),
    pos: [0, 0], size: [padHalfW, PAD_HALF_H],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.45 : 0.12,
    p: {
      x0: -span / padHalfW, dx: spacing / padHalfW, padx: padR / padHalfW, pady: padRY / PAD_HALF_H,
      ...padCurves,
    },
    close: { size: (e: number): number => 1 - e },
  });

  // ---- 2. The woven cloth on the floor (ground space): a colorful plaid revealed row by row as the row is
  // woven, then rolled away toward the loom over the tail of the loop. Its active row carries the bright head.
  fx.shape(wovenCloth, {
    name: 'weave', space: 'ground', dur: DURATION, loop: true,
    pos: [0, clothCy], size: [clothHalfW, CLOTH_HALF_H],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.28 : 0.08,
    p: {
      cols,
      rows,
      progress: calm ? (): number => 1 : progressAt,
      roll: rollAt,
    },
    // On stop the cloth shrinks away cleanly instead of fading into a flat-theme ghost.
    close: { size: (e: number): number => 1 - e },
  });

  // ---- 3. The row of solid piston columns standing on the floor at the back edge of the cloth.
  for (let i = 0; i < n; i += 1) {
    const x = -span + i * spacing;
    const liftAt = pistonLift(i);
    const hAt = (u: number): number => baseH + liftH * liftAt(u);
    const timing = calm ? { dur: DURATION, loop: true } : { dur: beat, loop: true };
    fx.mesh({
      name: 'pistons', geometry: 'column', ...timing, size: hAt, pos: [x, 0, 0], variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: 0.1, alpha: 1,
      close: { size: (e: number): number => 1 - e },
      fallback: {
        shape: pistonBody,
        spec: {
          name: 'pistons', ...timing,
          pos: (u: number): Vec2 => [x, 0.433 * hAt(u)],
          size: [(u: number): number => (0.22 * hAt(u)) / 0.85, (u: number): number => (0.433 * hAt(u)) / 0.86],
          color: 'secondary', color2: 'primary', color3: 'accent',
          glow: soft ? 0.2 : 0.05,
          p: { heat: liftAt },
          close: { size: (e: number): number => 1 - e },
        },
      },
    });
  }

  // ---- 4. Three colored threads strung just above the piston row: each piston drives the thread over it up as
  // it pumps, so a ripple runs left to right along the threads with the piston wave. They sit in the view plane
  // over the floor cloth.
  const threads = [
    { frac: 0.98, width: 0.16, color: ['primary', 'accent', 'primary'] as const, glow: 0.42, lag: 0 },
    { frac: 1.07, width: 0.145, color: ['accent', 'core', 'accent'] as const, glow: 0.58, lag: 0.03 },
    { frac: 1.16, width: 0.15, color: ['secondary', 'primary', 'secondary'] as const, glow: 0.42, lag: 0.06 },
  ];
  const threadRipple = (x: number, t: number, lag: number): number => {
    const u = (x + span) / spacing;
    const i0 = Math.max(0, Math.min(n - 1, Math.floor(u)));
    const f = clamp01(u - i0);
    const w0 = Math.pow(Math.cos(Math.PI * 0.5 * f), 2);
    const w1 = 1 - w0;
    const phi = t / beat - lag + phaseShift;
    const a = pump(frac(phi - i0 * STAGGER));
    const b = pump(frac(phi - Math.min(n - 1, i0 + 1) * STAGGER));
    return w0 * a + w1 * b;
  };
  for (const th of threads) {
    const y0 = topH * th.frac;
    const path = (s: number, u: number): Vec2 => {
      const x = -threadHalf + 2 * threadHalf * s;
      const y = y0 + (s - 0.5) * slant + waveAmp * (calm
        ? 0.34 * Math.sin(TAU * (x * 0.8 + th.lag * 6))
        : threadRipple(x, u * DURATION, th.lag));
      return [x, y];
    };
    fx.ribbon({
      name: 'threads', dur: DURATION, loop: true, segments: 28,
      path, width: th.width, taper: (s: number): number => 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * s), 0.5),
      color: th.color, glow: th.glow * k,
      // Width and alpha both go to nothing by 85% of the release, so flat themes thin the band to nothing too.
      close: { size: (e: number): number => Math.max(0, 1 - e / 0.85), alpha: (e: number): number => Math.max(0, 1 - e / 0.85) },
    });
  }

  // ---- 5. Sparks kicked from each piston top as it punches up, born in a small sphere in space.
  const burst = Math.max(0, Math.round(p.sparks * fx.intensity));
  if (burst > 0) {
    for (let i = 0; i < n; i += 1) {
      const x = -span + i * spacing;
      const top = 0.866 * topH;
      const at = calm ? i * 0.26 : (PEAK + i * STAGGER) * beat;
      fx.sprites({
        name: 'sparks', sprite: 'spark', at, ...(calm ? { dur: DURATION, loop: true } : { dur: beat, loop: true }),
        count: burst, emit: calm ? 0.3 : 0.05,
        from: { shape: 'point', at: [x, top] },
        flight: { from3d: { shape: 'sphere', at: [x, topH, 0], r: 0.07 }, tilt: 0.1, dragZ: 1.4 },
        dir: Math.PI / 2, spread: 2.1,
        speed: calm ? [0.5, 1.2] : [0.8, 2.1],
        gravity: 4.4, drag: 2.0,
        life: calm ? [0.4, 0.7] : [0.26, 0.5],
        size: [0.06, 0.105], aspect: [2.0, 3.2],
        sizeOver: (u: number): number => 0.7 + 0.3 * (1 - u),
        alphaOver: (u: number): number => Math.min(clamp01(u / 0.12), clamp01((1 - u) / 0.5)),
        color: ['core', 'primary', 'accent'], glow: 0.85,
        close: { size: (e: number): number => 1 - e },
      });
    }
  }

  // ---- Sounds: a low loom hum, a shuttle sweep each cycle and a click as each row starts.
  fx.sound('hum', { loop: true, volume: 0.18, pitch: 0.82 });
  fx.sound('sweep', { at: 0.05, volume: 0.16, pitch: 1.22 });
  if (calm) fx.sound('click', { at: 0.2, volume: 0.22, pitch: 0.9 });
  else {
    for (let j = 0; j < rows; j += 1) fx.sound('click', { at: j * beat + 0.03, volume: 0.2, pitch: 0.85 + 0.04 * j });
  }
}

export default defineEffect({
  id: 'tech.piston-loom',
  title: 'Piston loom weaving plaid',
  category: 'tech',
  use: 'Place where a row of pumping pistons weaves a colorful plaid cloth on the floor, such as a textile machine, a craft plot or a factory line.',
  find: {
    en: ['pistons weaving colorful patterns', 'piston loom', 'pistons weaving plaid', 'piston powered loom weaving cloth', 'mechanical pistons weaving a pattern'],
    zh: ['活塞编织彩色图案', '活塞织布机', '活塞织出格子布', '机械活塞织布', '活塞织花纹'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: 0.4,
  extent: 2.6,
  extentMax: 3.25,
  center: [0, 0.12],
  kind: 'wave',
  objects: ['pistons'],
  params: {
    pistons: { default: 5, min: 3, max: 5, about: 'Number of pistons pumping in the row.' },
    span: { default: 1.8, min: 1.3, max: 2.3, about: 'Half-width across the piston row, centre to outer piston.' },
    height: { default: 0.62, min: 0.45, max: 0.85, about: 'Resting height of each piston.' },
    stroke: { default: 0.75, min: 0.4, max: 1.0, about: 'How far each piston rises on its pump stroke.' },
    rows: { default: 5, min: 3, max: 8, about: 'Weft courses woven into the cloth each loop.' },
    cols: { default: 8, min: 5, max: 12, about: 'Warp threads across the cloth.' },
    wave: { default: 0.18, min: 0.02, max: 0.28, about: 'How far the threads bounce up as the pistons pump.' },
    sparks: { default: 9, min: 0, max: 14, about: 'Sparks flung off each piston stroke; 0 for none.' },
  },
  variants: {
    brightTartan: {
      about: 'A bright red-gold and blue tartan woven with more, narrower threads.',
      colors: ['#ffc94d', '#c33a2a', '#2b7fd9', '#fff6dc'],
      params: { cols: 10, rows: 6 },
    },
    grandLoom: {
      about: 'Tall wide pistons pumping hard over a broad silver-woven cloth.',
      colors: ['#e8eef5', '#7d8ea3', '#ffb347', '#ffffff'],
      params: { span: 2.1, height: 0.82, stroke: 0.95, sparks: 11, wave: 0.22 },
    },
    briskLoom: {
      about: 'A fast narrow loom with shorter strokes in candy pink and cyan.',
      colors: ['#ff7ad9', '#5b2a86', '#3de0ff', '#f4f0ff'],
      speed: 1.35,
      params: { rows: 7, cols: 6, stroke: 0.55, wave: 0.1 },
    },
    smallLoom: {
      about: 'Three small pistons weaving a compact coarse plaid with few threads.',
      colors: ['#9be36b', '#2f6b3a', '#ffd166', '#f3ffe8'],
      params: { pistons: 3, span: 1.3, height: 0.5, stroke: 0.6, rows: 4, cols: 5, sparks: 4 },
    },
  },
  build(fx) {
    build(fx, false);
  },
  reduced(fx) {
    build(fx, true);
  },
});
