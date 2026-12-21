import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { airglow, redPulse, thunderTops } from '../../shapes/red-pulses.ts';

type Param = 'pulseHeight' | 'spread' | 'radius' | 'brightness' | 'beats' | 'pulses' | 'clouds' | 'rim' | 'drift' | 'wisps';

/** Loop length in seconds: a whole number of drawings in both stepped themes (60 at 15 fps, 48 at 12 fps). */
const PERIOD = 4;
/** Seconds the deck erodes and the motes drift out after stop(). */
const RELEASE = 0.8;

/**
 * A soft pulse swell over one beat w in 0..1: a gentle rise to a faint early peak, then a slow lingering decay back to
 * zero, so the pulse reads as a quiet shallow flash rather than a sharp blink. Zero at both ends, so it loops cleanly.
 */
function swell(w: number): number {
  const up = clamp01(w / 0.28);
  const down = clamp01((1 - w) / 0.72);
  return ease.smooth(up) * ease.smooth(down) ** 1.5;
}

/**
 * Shared builder; `calm` is the reduced-motion version: the cloud deck holds still, the pulses swell slowly without
 * streamers and the motes drift gently up, keeping the same colours, parts, light and sound.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { pulseHeight, spread, radius, brightness, beats, pulses, clouds, rim, drift, wisps } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const beatCount = calm ? 1 : Math.max(1, Math.round(beats));
  const count = Math.max(1, Math.round(pulses));
  const cloudScale = clouds * k;
  const driftCycles = calm ? 0 : Math.round(drift);

  const phaseBack = fx.rand.next();
  const phaseFront = fx.rand.next();
  const phaseAir = fx.rand.next();

  type Spot = { x: number; y: number; delay: number; amp: number; phase: number; r: number };
  const spots: Spot[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const jitter = (fx.rand.next() - 0.5) * (count === 1 ? 0.7 : 0.26);
    const x = (t * 0.82 + jitter) * spread * k;
    const y = -0.10 + (0.55 + 0.45 * fx.rand.next()) * pulseHeight * k;
    const delay = ((i / count) + (fx.rand.next() - 0.5) * 0.12 + 1) % 1;
    const amp = brightness * (0.78 + 0.22 * fx.rand.next()) * (calm ? 0.86 : 1);
    const phase = fx.rand.next();
    const r = radius * k * (0.94 + 0.12 * fx.rand.next());
    spots.push({ x, y, delay, amp, phase, r });
  }

  /** Pulse swell of one spot at layer time u, 0..1 over the period. */
  const env = (u: number, s: Spot): number => {
    const w = (((beatCount * u + s.delay) % 1) + 1) % 1;
    if (calm) {
      const sw = Math.sin(Math.PI * w);
      return sw * sw;
    }
    return swell(w);
  };
  const maxEnv = (u: number): number => {
    let m = 0;
    for (const s of spots) m = Math.max(m, env(u, s));
    return m;
  };

  // ---- haze: wide, very faint crimson airglow behind the pulses in soft themes (never a hard flat blob).
  if (soft) {
    fx.shape(airglow, {
      name: 'haze', at: 0, dur: PERIOD,
      pos: [0, 0.72 + 0.25 * pulseHeight * k],
      size: [2.85 * k, 1.65 * k],
      color: 'bad', color2: 'secondary',
      alpha: (u) => brightness * 0.22 * maxEnv(u),
      glow: 0.25,
      p: { power: 1, phase: phaseAir, falloff: 1.8 },
    });
  }

  // ---- pulses: soft faint red pulses floating above the cloud tops, drawn behind the cloud deck so their lower
  // glow sinks behind the rolling crests.
  for (const s of spots) {
    const swellSize = (u: number): number => 0.88 + 0.12 * env(u, s);
    fx.shape(redPulse, {
      name: 'pulses', at: 0, dur: PERIOD,
      pos: [s.x, s.y],
      size: [(u) => s.r * 0.95 * swellSize(u), (u) => s.r * 1.34 * swellSize(u)],
      color: 'bad', color2: 'secondary', color3: 'core',
      alpha: (u) => s.amp * env(u, s),
      glow: soft ? 0.74 : 0.16,
      p: { falloff: 1.9, wisps: calm ? 0 : wisps, phase: s.phase },
    });
  }

  // ---- clouds: two overlapping rolling thundercloud banks across the lower view. The back bank peeks higher and
  // lighter; the front bank is lower, fuller and deeper. Their crest rims brighten with the pulses above.
  const rimCurve = (u: number): number => rim * (0.32 + 0.68 * maxEnv(u));
  fx.shape(thunderTops, {
    name: 'clouds', at: 0, dur: PERIOD, pos: [0, -1.02], size: [2.86 * cloudScale, 1.28 * cloudScale],
    color: 'secondary', color2: 'primary', color3: 'core',
    alpha: 1, glow: soft ? 0.06 : 0,
    p: { billow: 0.80, drift: driftCycles, phase: phaseBack, lit: (u) => rimCurve(u) * 0.85, open: 1, band: 0.95 },
    close: { p: { open: keys([0, 1], [0.80, 0]) }, alpha: keys([0, 1], [0.80, 1], [0.98, 0]) },
  });
  fx.shape(thunderTops, {
    name: 'clouds', at: 0, dur: PERIOD, pos: [0, -1.32], size: [3.25 * cloudScale, 1.22 * cloudScale],
    color: 'secondary', color2: 'primary', color3: 'core',
    alpha: 1, glow: soft ? 0.10 : 0,
    p: { billow: 0.98, drift: driftCycles, phase: phaseFront, lit: rimCurve, open: 1, band: 0.98 },
    close: { p: { open: keys([0, 1], [0.80, 0]) }, alpha: keys([0, 1], [0.80, 1], [0.98, 0]) },
  });

  // ---- motes: faint red embers lifting slowly off the cloud tops, with real buoyant gravity so the game's
  // gravity and wind reach them. Longest life 1 s divides the 4 s period.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: 6 * fx.intensity, life: [0.5, 1.0],
    from: { shape: 'box', w: 3.9 * k, h: 0.55 * k, at: [0, 0.02 * k] },
    dir: Math.PI / 2, spread: 0.55, speed: calm ? [0.12, 0.3] : [0.22, 0.62],
    gravity: -0.22, drag: 0.9, wobble: { amp: calm ? 0 : 0.13, freq: 1.1 },
    size: [0.05, 0.095], aspect: 1,
    sizeOver: keys([0, 0.25], [0.2, 1], [1, 0.45]),
    color: ['bad', 'secondary'], alpha: soft ? 0.72 : 1, alphaOver: fade(0.15, 0.45),
    glow: soft ? 0.82 : 0.12,
    close: { size: keys([0, 1], [0.55, 0.8], [1, 0]) },
  });

  // ---- overhead light: the pulses cast a faint red glow into the sky, shared by the pulses part.
  fx.light({
    name: 'pulses', pos: [0, 0.35 + 0.55 * pulseHeight * k], color: 'bad', radius: 5.2 * k,
    intensity: (u) => brightness * k * (0.35 + 1.15 * maxEnv(u)),
  });

  // Low wind ambience while active and a distant, soft rumble under the pulses.
  fx.sound('wind', { loop: true, pitch: 0.55, volume: 0.07 + 0.04 * clouds });
  fx.sound('thunder', { at: 0.5, pitch: 0.66, volume: 0.16 + 0.2 * brightness });
}

export default defineEffect({
  id: 'weather.red-pulses',
  title: 'Red pulses above thunderclouds',
  category: 'weather',
  kind: 'glow',
  objects: ['clouds'],
  elemental: true,
  use: 'Play above a storm: faint crimson pulses swell and fade in the sky just above a rolling thundercloud deck, with no lightning inside the clouds.',
  find: {
    en: ['faint red pulses above thunderclouds', 'red pulses above clouds', 'faint red flashes above storm clouds', 'red sprite glow over clouds', 'crimson sky pulses over thunderhead', 'upper atmosphere red glow', 'faint red glow above cloud tops'],
    zh: ['雷云上方微弱的红色脉冲', '云顶上方暗淡红光', '雷云上方红色闪光', '红色精灵微光', '云层上方红色脉冲'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.5,
  extentMax: 4.7,
  center: [0, 0.15],
  params: {
    pulseHeight: { default: 1.2, min: 0.4, max: 2.0, about: 'How high the red pulses float above the cloud tops, in units: 0.4 hugs the deck, 2 rises high into the sky.' },
    spread: { default: 1.6, min: 0.6, max: 2.4, about: 'Half-width of the band above the clouds where the pulses appear, in units.' },
    radius: { default: 1.05, min: 0.6, max: 1.6, about: 'Size of each faint red pulse.' },
    brightness: { default: 0.72, min: 0.3, max: 1.0, about: 'How bright the red pulses glow: 0.3 a barely-there shimmer, 1 a clear crimson swell.' },
    beats: { default: 1, min: 1, max: 3, about: 'Pulses each patch makes per loop, rounded to a whole number.' },
    pulses: { default: 3, min: 1, max: 5, about: 'Number of faint red pulse patches above the cloud deck.' },
    clouds: { default: 1, min: 0.55, max: 1.4, about: 'Size and fullness of the thundercloud deck below the pulses.' },
    rim: { default: 0.7, min: 0.15, max: 1.2, about: 'How strongly the rolling cloud tops catch the red pulse light.' },
    drift: { default: 1, min: -2, max: 2, about: 'Sideways drift cycles of the cloud deck per loop; negative drifts left, 0 holds steady. Rounded to a whole number.' },
    wisps: { default: 0.65, min: 0, max: 1, about: 'Strength of faint vertical streamers rising inside each pulse; 0 for smooth pulses only.' },
  },
  variants: {
    crimson: {
      about: 'A clearer, stronger crimson display: brighter red pulses with more streamers and a livelier beat.',
      colors: ['#ff3b30', '#8f1220', '#ff7a5c', '#fff0e4'],
      params: { brightness: 0.9, pulses: 4, beats: 2, wisps: 0.9, rim: 0.95, radius: 1.05 },
    },
    distant: {
      about: 'A far-off, very faint shimmer: two small slow pulses near the cloud tops with no streamers and a quiet rim.',
      colors: ['#ff5a44', '#5e1a26', '#ff9c7a', '#ffe4d6'],
      scale: 0.85,
      params: { pulses: 2, brightness: 0.45, radius: 0.72, spread: 1.1, pulseHeight: 0.85, beats: 1, wisps: 0, rim: 0.35, drift: 0 },
    },
    rapid: {
      about: 'A quick restless run of compact pulses: four small patches pulsing twice per loop across a wider band.',
      colors: ['#ff4a5e', '#7a1f3c', '#ff9a8a', '#fff0f2'],
      params: { pulses: 4, beats: 2, radius: 0.8, spread: 2.2, brightness: 0.7, wisps: 0.45, pulseHeight: 1.3 },
    },
    lowDeck: {
      about: 'A broad, close storm deck with low-riding pulses skimming its rolling tops and a brighter red rim.',
      colors: ['#ff4d3a', '#6e1a26', '#ff8a5c', '#fff0e4'],
      params: { clouds: 1.32, pulseHeight: 0.55, spread: 2.2, radius: 1.15, brightness: 0.8, rim: 1.15, drift: -1, pulses: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
