import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pulseHalo } from '../../shapes/pulse-cast-glow.ts';

type Knob = 'textSize' | 'width' | 'pulses' | 'glow' | 'shadowLength' | 'shadowAngle' | 'echo' | 'motes';

const DUR = 2.2;
const T0 = 0.14;
const T1 = 1.62;
const OUT_START = DUR - 0.6;
const END_T = DUR - 0.14;

/** Fit a label inside the glowing pool: long numbers and wide CJK scripts shrink instead of overflowing. */
function fitTextSize(label: string, maxHalfW: number, requested: number, fontOutline: number): number {
  let advance = 0;
  for (const glyph of label) {
    advance += /[MW@%]|[^ -~]/.test(glyph) ? 1.2 : /[0-9Iil .!]/.test(glyph) ? 0.66 : 0.82;
  }
  const stroke = 2 * fontOutline;
  const fit = (2 * maxHalfW * (1.68 + stroke)) / Math.max(1, advance + stroke);
  return Math.min(requested, fit);
}

/**
 * Pulsing glowing text that casts a shadow on the light it throws. Each beat swells the letters, widens the halo,
 * pushes the cast shadow further out and throws a pulse ring; glowing motes lift off the letters between beats.
 * `calm` is the reduced-motion version: one slow gentle breath, fewer motes and a still echo ring.
 */
function play(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p;
  const beats = calm ? 1 : Math.max(1, Math.min(4, Math.round(p.pulses)));
  const label = fx.label.trim() || 'PULSE';
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const cap = fitTextSize(label, p.width * 0.77, p.textSize * k, fx.look.theme.font.outline);

  // Small per-play differences: where the shadow falls and the edge of the light.
  const angle = p.shadowAngle + fx.rand.range(-0.05, 0.05);
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  const coreShift = fx.rand.range(-0.1, 0.1);
  const hotShift = fx.rand.range(-0.07, 0.07);

  const beatTime = (i: number): number => T0 + ((i + 0.5) * (T1 - T0)) / beats;
  const active = (t: number): number => {
    if (t <= T0 || t >= T1) return 0;
    const w = (t - T0) / (T1 - T0);
    const s = Math.sin(Math.PI * beats * w);
    const pulse = s * s;
    return calm ? pulse * 0.4 : pulse;
  };
  const grow = (t: number): number => 0.42 + 0.58 * ease.outCubic(clamp01(t / 0.24));
  const pulseScale = (t: number): number => 1 + (calm ? 0.03 : 0.065) * active(t);
  const closeSize = (t: number): number => 1 - ease.smooth(clamp01((t - OUT_START) / (END_T - OUT_START)));
  const alphaIn = (t: number): number => ease.outCubic(clamp01(t / 0.22));
  const alphaOut = (t: number): number => 1 - ease.smooth(clamp01((t - OUT_START) / (END_T - OUT_START)));
  const textSizeAt = (t: number): number => cap * grow(t) * pulseScale(t) * (flat ? closeSize(t) : 1);
  const textAlphaAt = (t: number): number => (flat ? 1 : clamp01(alphaIn(t) * alphaOut(t)));

  // The glow pool and its horizontal streak.
  const haloPulse = (t: number): number => 0.94 + 0.12 * active(t);
  const haloW = (t: number): number => p.width * k * (0.8 + 0.2 * p.glow) * haloPulse(t);
  const haloH = (t: number): number => k * (p.textSize * 0.78 + 0.42 + 0.12 * p.glow) * haloPulse(t);
  const glowAlpha = (t: number): number => clamp01(alphaIn(t) * alphaOut(t) * (0.6 + 0.4 * active(t)));

  fx.shape(pulseHalo, {
    name: 'halo', at: 0, dur: DUR, pos: [0, 0],
    size: [(u) => haloW(u * DUR), (u) => haloH(u * DUR)],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: flat ? 0 : 0.9,
    alpha: (u) => glowAlpha(u * DUR),
    p: { power: 2 - 0.65 * p.glow, core: 0.65 + coreShift, hot: 0.55 + hotShift },
  });

  const flareW = (t: number): number => haloW(t) * 0.97;
  const flareH = (t: number): number => k * (0.18 + 0.16 * p.glow) * (0.88 + 0.12 * active(t));
  fx.shape(pulseHalo, {
    name: 'flare', at: 0, dur: DUR, pos: [0, 0],
    size: [(u) => flareW(u * DUR), (u) => flareH(u * DUR)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: flat ? 0 : 0.85,
    alpha: (u) => clamp01(alphaIn(u * DUR) * alphaOut(u * DUR) * (0.52 + 0.48 * active(u * DUR))),
    p: { power: 2.0, core: 0.55, hot: 0.6 },
  });

  // One pulse ring leaving the letters on every beat.
  const ringDur = (ti: number): number => Math.min(calm ? 0.85 : 0.52, Math.max(0.18, END_T - 0.1 - ti));
  for (let i = 0; i < beats; i += 1) {
    const ti = beatTime(i);
    const dur = ringDur(ti);
    const beatPulse = haloPulse(ti);
    const rw = k * (p.width * 0.58 + 0.26 * p.echo) * beatPulse;
    const rh = k * ((p.textSize * 0.78 + 0.42 + 0.12 * p.glow) * 0.62 + 0.18 * p.echo) * beatPulse;
    const ringGrow = (u: number): number => 0.45 + 0.55 * ease.outCubic(clamp01(u));
    fx.shape(ring, {
      name: 'echo', at: ti, dur,
      size: [(u) => rw * ringGrow(u), (u) => rh * ringGrow(u)],
      color: 'accent', color2: 'secondary',
      glow: flat ? 0 : 0.7,
      alpha: (u) => (calm ? 0.65 : 0.9) * Math.min(
        ease.outCubic(clamp01(u / 0.12)),
        1 - ease.inCubic(clamp01((u - 0.5) / 0.5)),
      ),
      p: {
        radius: ramp(0.52, calm ? 0.86 : 0.92, ease.outCubic),
        width: ramp(pixel ? (calm ? 0.3 : 0.36) : calm ? 0.1 : 0.16, pixel ? 0.2 : 0.02, ease.outCubic),
        bloom: 0.85,
      },
    });
  }

  // The cast shadow: a soft penumbra in light themes, one solid dark copy in flat themes.
  const shadowDist = (t: number, mul: number): number => p.shadowLength * k * (0.62 + 0.5 * active(t)) * mul;
  const shadowSizeAt = (t: number): number => textSizeAt(t) * (1 + 0.12 * p.shadowLength * (0.65 + 0.35 * active(t)));
  if (flat) {
    fx.text({
      name: 'shadow', at: 0, dur: DUR, text: label,
      pos: (u) => [dirX * shadowDist(u * DUR, 1), dirY * shadowDist(u * DUR, 1)],
      size: (u) => Math.max(0, shadowSizeAt(u * DUR)),
      color: 'dark', alpha: 1,
    });
  } else {
    const penumbra: readonly (readonly [number, number])[] = [[0.94, 0.72], [1.06, 0.3], [1.2, 0.16]];
    for (const [mul, shade] of penumbra) {
      fx.text({
        name: 'shadow', at: 0, dur: DUR, text: label,
        pos: (u) => [dirX * shadowDist(u * DUR, mul), dirY * shadowDist(u * DUR, mul)],
        size: (u) => Math.max(0, shadowSizeAt(u * DUR)),
        color: 'dark',
        alpha: (u) => clamp01(textAlphaAt(u * DUR) * shade * (0.92 + 0.08 * active(u * DUR))),
      });
    }
  }

  // The glowing letters themselves: crisp theme font in the main colour, lit by the pulsing halo behind.
  fx.text({
    name: 'text', at: 0, dur: DUR, text: label,
    size: (u) => Math.max(0, textSizeAt(u * DUR)),
    color: 'primary',
    alpha: (u) => textAlphaAt(u * DUR),
  });

  // Buoyant glowing motes lift off the letters on each pulse (real negative gravity, so gravity and wind reach them).
  const moteTotal = Math.round(p.motes * fx.intensity);
  if (moteTotal > 0) {
    const bursts = calm ? 1 : beats;
    for (let i = 0; i < bursts; i += 1) {
      const ti = beatTime(i);
      const per = Math.max(1, Math.round((moteTotal / bursts) * (calm ? 0.5 : 1)));
      const lifeMax = Math.min(0.8, Math.max(0.24, END_T - 0.02 - ti));
      fx.sprites({
        name: 'motes', at: Math.max(0, ti - 0.06), sprite: 'mote', count: per, emit: 0.07,
        life: [lifeMax * 0.55, lifeMax],
        from: { shape: 'line', from: [-p.width * 0.7 * k, cap * 0.42], to: [p.width * 0.7 * k, cap * 0.42] },
        dir: Math.PI / 2, spread: calm ? 0.45 : 0.85,
        speed: calm ? [0.12, 0.3] : [0.45, 1.0],
        gravity: -1.1, drag: 1.4,
        size: [0.07 * k, 0.14 * k],
        sizeOver: keys([0, 0.4], [0.22, 1], [0.72, 0.65], [1, 0]),
        alphaOver: keys([0, 0.1], [0.2, 0.9], [0.85, 0.85], [1, 0]),
        wobble: calm ? undefined : { amp: 0.07, freq: 2.1 },
        color: ['accent', 'primary', 'secondary'],
        glow: flat ? 0 : 0.9,
      });
    }
  }

  fx.sound('rise', { at: 0, pitch: 1.08, volume: 0.42 });
  for (let i = 0; i < beats; i += 1) {
    fx.sound('chime', { at: beatTime(i), pitch: calm ? 1 : 0.9 + 0.08 * i, volume: 0.5 });
  }
}

export default defineEffect({
  id: 'text.pulsing-glow-shadow',
  title: 'Pulsing glow text',
  category: 'text',
  kind: 'glyph',
  objects: [],
  use: 'Show a pulsing glowing word or number that casts a moving shadow across the light behind it, for spell words, damage calls, glowing signs and victory titles.',
  find: {
    en: [
      'pulsing glowing text casts shadow', 'glowing text with cast shadow', 'pulsing neon letters', 'pulsing glow text',
      'glow text shadow', 'pulsing title text', 'luminous sign letters', 'cast shadow lettering',
    ],
    zh: ['脉冲发光文字', '发光文字投下阴影', '脉动霓虹字', '发光字阴影', '脉动标题文字', '发光文字影子'],
  },
  events: ['level.start', 'victory', 'combo', 'score.gain', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 2.55,
  extentMax: 3.9,
  needs: ['text'],
  elemental: true,
  params: {
    textSize: { default: 1.05, min: 0.55, max: 1.45, about: 'Cap height of the glowing letters in units, fitted down for long labels.' },
    width: { default: 2.3, min: 1.4, max: 3.2, about: 'Half-width of the glowing pool and flare around the text, in units.' },
    pulses: { default: 3, min: 1, max: 4, about: 'Number of light pulses across the play, rounded to a whole number.' },
    glow: { default: 1, min: 0.5, max: 1.6, about: 'Size and brightness of the halo and flare glow.' },
    shadowLength: { default: 0.5, min: 0.15, max: 1, about: 'How far the letters cast their shadow, in units.' },
    shadowAngle: { default: -0.62, min: -1.3, max: -0.2, about: 'Direction the cast shadow falls in radians; 0 is right and -1.57 is straight down.' },
    echo: { default: 1, min: 0.4, max: 1.5, about: 'Reach of the pulse ring thrown out on each beat.' },
    motes: { default: 18, min: 0, max: 40, about: 'Glowing motes lifted off the letters on each pulse; 0 for none.' },
  },
  variants: {
    rapid: {
      about: 'A quick high-tempo pulse with tight glow and a short close shadow.',
      params: { pulses: 4, glow: 1.15, shadowLength: 0.36, width: 2.1 },
      speed: 1.1,
    },
    eclipse: {
      about: 'A slow brooding violet sign that throws a long deep shadow down and to the side.',
      colors: ['#8b5cf6', '#31206b', '#f472b6'],
      params: { pulses: 2, glow: 0.7, shadowLength: 0.95, shadowAngle: -0.95, motes: 10 },
      speed: 0.82, pitch: 0.82,
    },
    aura: {
      about: 'A wide warm golden radiance shedding abundant drifting embers.',
      colors: ['#ffd24a', '#ff7a1a', '#fff3b0'],
      params: { pulses: 2, glow: 1.5, width: 2.9, motes: 36 },
      speed: 0.9, pitch: 1.12,
    },
    quiet: {
      about: 'A clean compact sign with no pulse rings or motes and a subtle shadow.',
      params: { motes: 0, glow: 0.7, width: 1.8, shadowLength: 0.25 },
      parts: { echo: { off: true } },
    },
  },
  build(fx) {
    play(fx, false);
  },
  reduced(fx) {
    play(fx, true);
  },
});
