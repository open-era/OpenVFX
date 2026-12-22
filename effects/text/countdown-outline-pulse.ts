import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { countdownOutline } from '../../shapes/countdown-outline.ts';

type Knob =
  | 'start'
  | 'step'
  | 'numberSize'
  | 'lineWeight'
  | 'traceSpeed'
  | 'pulses'
  | 'pulseStrength'
  | 'glow'
  | 'goScale'
  | 'sparks';

const DUR = 3.5;
/** Glyph indices understood by the countdownOutline shape. */
const GLYPH_G = 10;
const GLYPH_O = 11;
const GLYPH_BANG = 12;
/** GO! glyphs are this share of a digit's size before goScale, laid out in the quad's own uv units. */
const GO_SCALE = 0.72;
const GO_CENTERS: readonly number[] = [-0.739, 0.6359, 1.3749];
const GO_SIZES: readonly number[] = [1.08, 1, 1];

/** Both versions share one builder; `calm` is the reduced-motion one: one gentle pulse per beat and no slam. */
function play(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p;
  const count = Math.max(1, Math.round(p.start));
  // Reserve a last beat for GO!; short counts let GO hold and pulse longer.
  const maxCounted = DUR - 0.62;
  const dt = Math.min(p.step, maxCounted / count);
  const goAt = count * dt;
  const goDur = Math.max(0.5, DUR - 0.08 - goAt);

  const k = Math.sqrt(fx.intensity);
  const S = p.numberSize * k;
  const Sgo = S * GO_SCALE * p.goScale;
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const wBase = 0.015 + 0.030 * p.lineWeight;
  const traceSec = Math.max(0.08, Math.min(p.traceSpeed, dt * (flat ? 0.55 : 0.72)));
  const glowAmt = clamp01(p.glow);
  const shapeGlow = 0.4 + 0.6 * glowAmt;
  const hotBeats = Math.max(1, Math.min(4, Math.round(p.pulses)));
  const goBeats = calm ? 1 : Math.max(2, Math.min(5, hotBeats + 1));

  /** Sine-squared pulse crests after t0; a single slow breath in calm reduced motion. */
  const pulseAt = (u: number, n: number, t0: number): number => {
    const span = Math.max(0.05, 1 - t0);
    const w = clamp01((u - t0) / span);
    const s = Math.sin(Math.PI * n * w);
    const amp = calm ? 0.32 * p.pulseStrength : p.pulseStrength;
    return amp * s * s;
  };

  // ---- Counted beats: one hollow outlined digit per beat.
  for (let i = 0; i < count; i += 1) {
    const beatAt = i * dt;
    const digit = count - i;
    const glyph = digit >= 0 && digit <= 9 ? digit : 0;
    const pulseAtU = (u: number): number => pulseAt(u, hotBeats, Math.min(0.86, (traceSec / dt) * 0.94));
    const grow = (u: number): number => 0.74 + 0.26 * ease.outCubic(clamp01(u / 0.16));
    const sizeAt = (u: number): number => {
      const g = grow(u) * (1 + 0.065 * pulseAtU(u));
      if (flat) return Math.max(0, S * g * (1 - ease.in(clamp01((u - 0.84) / 0.16))));
      return S * g * (1 + 0.09 * ease.in(clamp01((u - 0.78) / 0.22)));
    };
    const alphaAt = (u: number): number => (flat ? 1 : 1 - ease.smooth(clamp01((u - 0.78) / 0.22)));
    const traceAt = (u: number): number => ease.outCubic(clamp01((u * dt) / traceSec));

    fx.shape(countdownOutline, {
      name: 'outline',
      at: beatAt,
      dur: dt,
      pos: [0, 0],
      size: sizeAt,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: alphaAt,
      glow: soft ? 0.85 : 0,
      p: { glyph, trace: traceAt, width: wBase, pulse: pulseAtU, glow: shapeGlow, solid: flat ? 1 : 0 },
    });

    if (soft) {
      fx.shape(glow, {
        name: 'halo',
        at: beatAt,
        dur: dt,
        pos: [0, 0],
        size: (u) => S * (1.02 + 0.16 * pulseAtU(u)) * (1 + 0.1 * ease.in(clamp01((u - 0.78) / 0.22))),
        color: 'secondary',
        color2: 'accent',
        alpha: (u) => clamp01(
          (0.28 + 0.22 * glowAmt) * (0.6 + 0.4 * pulseAtU(u)) * (1 - ease.smooth(clamp01((u - 0.76) / 0.24))),
        ),
        glow: 0.4,
        p: { radius: 0.86, power: 2.2 },
      });
    }

    fx.light({
      name: 'light',
      at: beatAt,
      dur: Math.min(0.6, dt * 0.9),
      color: 'primary',
      intensity: (u) => (0.35 + 1.3 * pulseAtU(u)) * ease.outCubic(clamp01(u / 0.12))
        * (1 - ease.smooth(clamp01((u - 0.8) / 0.2))),
      radius: S * 1.9,
    });

    if (!calm) fx.feel({ at: beatAt + 0.02, shake: 0.04 + i * 0.015 });
    fx.sound('tick', { at: beatAt, pitch: 0.86 + 0.1 * i, volume: 0.62 });
  }

  // ---- Final GO! beat: three outlined glyphs trace on in turn, then pulse and shed a burst of sparks.
  const goTraceSec = Math.max(0.1, Math.min(traceSec * 1.15, goDur * 0.42));
  const goDelays: readonly number[] = [0, Math.min(0.17, goDur * 0.14), Math.min(0.32, goDur * 0.26)];
  const goPulseStart = clamp01(Math.min(0.86, ((goDelays[2] ?? 0) + goTraceSec) / goDur * 0.96));
  const goPulse = (u: number): number => pulseAt(u, goBeats, goPulseStart);
  const goGrow = (u: number): number =>
    (calm ? 0.94 + 0.06 * ease.outCubic(clamp01(u / 0.22)) : 1.08 - 0.08 * ease.outCubic(clamp01(u / 0.16)));
  const goFactor = (u: number): number => {
    const g = goGrow(u) * (1 + 0.07 * goPulse(u));
    if (flat) return g * (1 - ease.in(clamp01((u - 0.82) / 0.18)));
    return g * (1 + 0.1 * ease.in(clamp01((u - 0.76) / 0.24)));
  };
  const goAlpha = (u: number): number => (flat ? 1 : 1 - ease.smooth(clamp01((u - 0.76) / 0.24)));
  const goGlyphs: readonly number[] = [GLYPH_G, GLYPH_O, GLYPH_BANG];

  for (let gi = 0; gi < goGlyphs.length; gi += 1) {
    const cx = GO_CENTERS[gi] ?? 0;
    const gs = GO_SIZES[gi] ?? 1;
    const delay = goDelays[gi] ?? 0;
    const glyph = goGlyphs[gi] ?? GLYPH_O;
    const traceAt = (u: number): number => ease.outCubic(clamp01((u * goDur - delay) / goTraceSec));
    fx.shape(countdownOutline, {
      name: 'outline',
      at: goAt,
      dur: goDur,
      pos: (u) => [cx * Sgo * goFactor(u), 0],
      size: (u) => Math.max(0, Sgo * gs * goFactor(u)),
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      alpha: goAlpha,
      glow: soft ? 0.95 : 0,
      p: { glyph, trace: traceAt, width: wBase * 1.1, pulse: goPulse, glow: shapeGlow, solid: flat ? 1 : 0 },
    });
  }

  if (soft) {
    fx.shape(glow, {
      name: 'halo',
      at: goAt,
      dur: goDur,
      pos: [0, 0],
      size: (u) => Sgo * (2.05 + 0.2 * goPulse(u)) * (1 + 0.1 * ease.in(clamp01((u - 0.76) / 0.24))),
      color: 'secondary',
      color2: 'accent',
      alpha: (u) => clamp01(
        (0.26 + 0.22 * glowAmt) * (0.6 + 0.4 * goPulse(u)) * (1 - ease.smooth(clamp01((u - 0.74) / 0.26))),
      ),
      glow: 0.4,
      p: { radius: 0.9, power: 2.1 },
    });
  }

  fx.light({
    name: 'light',
    at: goAt,
    dur: Math.min(0.9, goDur * 0.85),
    color: 'accent',
    intensity: (u) => (calm ? 0.6 : 0.9 + 1.7 * goPulse(u)) * ease.outCubic(clamp01(u / 0.16))
      * (1 - ease.smooth(clamp01((u - 0.74) / 0.26))),
    radius: Sgo * 2.7,
  });

  fx.signal('go', goAt);
  if (!calm) fx.feel({ at: goAt, shake: 0.2, zoom: 0.035, hitstop: 30 });
  fx.sound('pop', { at: goAt, pitch: 1.25, volume: 0.75 });
  fx.sound('sparkle', { at: goAt + 0.04, pitch: 1.2, volume: 0.55 });
  fx.sound('whoosh', { at: goAt, pitch: 1.1, volume: 0.4 });

  // ---- Sparks: a few embers lift off each traced outline as it pulses, and a wider burst off GO!.
  const sparkTotal = Math.round(p.sparks * fx.intensity);
  if (sparkTotal > 0) {
    const per = Math.max(1, Math.round(sparkTotal / (count + 1)));
    for (let i = 0; i < count; i += 1) {
      const at = i * dt + Math.min(traceSec * 0.62, dt * 0.45);
      const lifeMax = Math.min(0.52, Math.max(0.24, dt * 0.78));
      fx.sprites({
        name: 'sparks',
        at,
        sprite: 'mote',
        count: per,
        emit: 0.07,
        life: [lifeMax * 0.55, lifeMax],
        from: { shape: 'ring', r: S * 0.66 },
        speed: calm ? [0.15, 0.5] : [0.35, 1.25],
        drag: 2.2,
        gravity: -1.15,
        size: [0.07 * k, 0.13 * k],
        sizeOver: keys([0, 0.35], [0.18, 1], [0.72, 0.72], [1, 0]),
        alphaOver: keys([0, 0.4], [0.15, 1], [0.7, 0.8], [1, 0]),
        wobble: calm ? undefined : { amp: 0.06, freq: 2.2 },
        color: ['accent', 'core', 'primary'],
        glow: soft ? 1 : 0.25,
      });
    }
    const goLife = Math.min(0.62, Math.max(0.3, goDur * 0.55));
    fx.sprites({
      name: 'sparks',
      at: goAt + Math.min(0.14, goDur * 0.12),
      sprite: 'spark',
      count: Math.max(per, Math.round(sparkTotal * 0.4)),
      emit: 0.08,
      life: [goLife * 0.6, goLife],
      from: { shape: 'ring', r: Sgo * 1.05 },
      speed: calm ? [0.3, 0.9] : [0.9, 2.5],
      drag: 2.4,
      gravity: -1.3,
      size: [0.075 * k, 0.145 * k],
      aspect: [1.5, 2.8],
      sizeOver: keys([0, 0.3], [0.18, 1], [0.7, 0.65], [1, 0]),
      alphaOver: keys([0, 0.45], [0.12, 1], [0.68, 0.8], [1, 0]),
      color: ['accent', 'core', 'secondary'],
      glow: soft ? 1 : 0.25,
    });
  }
}

export default defineEffect({
  id: 'text.countdown-outline-pulse',
  title: 'Pulsing outline countdown',
  category: 'text',
  kind: 'glyph',
  objects: [],
  use: 'Count down 3, 2, 1, GO! with hollow letter outlines that trace themselves on and pulse, for round starts, races and launch sequences.',
  find: {
    en: [
      'countdown pulsing red letter outlines', 'pulsing red outline countdown', 'outline countdown', 'hollow letter countdown',
      'tracing letter outlines', 'red outline digits countdown', '3 2 1 outline go', 'pulsing outline letters',
    ],
    zh: ['脉冲红色字母轮廓倒计时', '描边倒计时', '红色空心字倒计时', '轮廓辉光倒计时', '三二一描边', '脉动字母轮廓'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DUR,
  extent: 3.6,
  extentMax: 6.0,
  params: {
    start: { default: 3, min: 1, max: 5, about: 'Starting number to count down from (3 draws 3, 2, 1, GO!); rounded to a whole number.' },
    step: { default: 0.8, min: 0.45, max: 1.05, about: 'Seconds between each counted beat; shortened automatically so all beats and GO! fit in 3.5 s.' },
    numberSize: { default: 2.25, min: 1.3, max: 2.5, about: 'Half-size of each outlined digit in units (the glyph stands a little over 1.5 times this tall).' },
    lineWeight: { default: 0.55, min: 0.2, max: 1, about: 'Thickness of the tracing outline and its casing, relative to the glyph.' },
    traceSpeed: { default: 0.34, min: 0.12, max: 0.6, about: 'Seconds each outline takes to trace around its glyph; capped to fit the beat.' },
    pulses: { default: 2, min: 1, max: 4, about: 'How many pulse crests the outline swells through on each beat; rounded to a whole number.' },
    pulseStrength: { default: 0.7, min: 0.15, max: 1, about: 'How strongly each pulse swells the outline thickness, glow and glyph size.' },
    glow: { default: 0.75, min: 0.15, max: 1, about: 'Brightness and reach of the soft halo around the outlined letters in soft themes.' },
    goScale: { default: 1.05, min: 1, max: 1.5, about: 'Size of the final GO! lettering relative to the counted digits.' },
    sparks: { default: 30, min: 0, max: 60, about: 'How many embers lift off the outlines across the countdown; 0 for none.' },
  },
  variants: {
    crimson: {
      about: 'A pure red warning countdown: bold crimson outlined digits with a hot amber edge and heavy pulsing.',
      colors: ['#ff2b2b', '#ff7b3d', '#ffe38a'],
      params: { lineWeight: 0.85, pulseStrength: 0.95, pulses: 3, numberSize: 2.05, step: 0.7 },
      shake: 1.3,
    },
    rapid: {
      about: 'A brisk arcade start: half-second beats with a quick thin trace and compact letters.',
      params: { step: 0.48, pulses: 1, numberSize: 1.55, lineWeight: 0.4, traceSpeed: 0.16, goScale: 1.1 },
      pitch: 1.2,
    },
    heavy: {
      about: 'A slow heavy launch: a short count in huge thick outlines that trace slowly and pulse hard.',
      params: { start: 2, step: 1.05, numberSize: 2.25, lineWeight: 0.95, traceSpeed: 0.55, pulseStrength: 1, pulses: 2 },
      pitch: 0.82,
      shake: 1.4,
    },
    quiet: {
      about: 'A minimal count with thin lines, a faint halo and no embers.',
      params: { lineWeight: 0.32, glow: 0.3, sparks: 0, pulses: 1, pulseStrength: 0.4, numberSize: 1.7 },
      parts: { sparks: { off: true } },
      volume: 0.7,
    },
  },
  build(fx) {
    play(fx, false);
  },
  reduced(fx) {
    play(fx, true);
  },
});
