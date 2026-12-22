import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { lowHealthVignette } from '../../shapes/low-health.ts';

type Params = 'strength' | 'startLevel' | 'reach' | 'pulse' | 'rate' | 'veins' | 'softness';

/** Three seconds: a whole number of drawings in both stepped themes (45 at 15 fps, 36 at 12 fps) and clean beat counts from 0.67 Hz to 2 Hz. */
const PERIOD = 3;
/** Seconds the vignette takes to fade away gently once the player heals or the game calls stop(). */
const RELEASE = 0.55;
/** Default health level when the game has not called handle.set('health', ...) yet, so previews show an active low-health state. */
const DEFAULT_HEALTH = 0.2;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Smooth lub-dub heartbeat waveform over a single beat cycle in 0..1: two quick organic swells followed by a calm rest. */
function lubDub(cyc: number): number {
  const lub = Math.exp(-(((cyc - 0.14) / 0.09) ** 2));
  const dub = 0.68 * Math.exp(-(((cyc - 0.35) / 0.095) ** 2));
  return clamp01(Math.max(lub, dub) + 0.16 * Math.min(lub, dub));
}

/** Shared builder for normal and reduced-motion versions. `calm` holds a steady, non-pulsing edge warning that still tracks health. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0 ? 1 : 0;
  const px = fx.look.theme.pixel;
  const phase = fx.rand.next();
  const intensityGain = 0.68 + 0.32 * Math.sqrt(fx.intensity);
  // Over a light backdrop some themes flip core to deep ink; keep the heartbeat inner highlight in the danger colour there.
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.bad) ? 'core' : 'bad';

  /** Live low-health severity in 0..1 from the 'health' input (1 down to 0) below startLevel. */
  const severity = (): number => {
    const h = clamp01(fx.input('health', DEFAULT_HEALTH));
    const start = fx.p.startLevel;
    if (h >= start) return 0;
    return clamp01((start - h) / Math.max(0.05, start));
  };

  /** Whole beats per 3 s period: under 1 beat/s at half health (0.67 Hz) rising smoothly to 2 beats/s at zero health. */
  const beatAt = (u: number): number => {
    const sev = severity();
    if (sev <= 0) return 0;
    if (calm) return 0.22;
    const beats = Math.max(1, Math.round((0.67 + 1.33 * sev) * fx.p.rate * PERIOD));
    const cyc = (u * beats) % 1;
    return clamp01(lubDub(cyc) * fx.p.pulse);
  };

  /** Overall alpha multiplier following strength, intensity and live health severity (0 when healthy). */
  const level = (): number => {
    const sev = severity();
    if (sev <= 0.001) return 0;
    return clamp01(fx.p.strength * intensityGain * (0.28 + 0.72 * sev));
  };

  const fadeOut = { alpha: keys([0, 1], [0.75, 0.25], [1, 0]) };
  const shared = {
    reach: fx.p.reach,
    beat: beatAt,
    severity,
    softness: fx.p.softness,
    phase,
    flat,
    px,
  };

  // ---- 1. Main soft screen-edge vignette in the `bad` role: always keeps the centre of the screen clear.
  fx.post(lowHealthVignette, {
    name: 'vignette', color: 'bad', color2: fx.recoloured('vignette') ? 'secondary' : 'bad',
    color3: fx.recoloured('vignette') ? 'core' : 'bad',
    alpha: () => level() * 0.88,
    p: { ...shared, body: 1, rim: 0, veins: 0 },
    close: fadeOut,
  });

  // ---- 2. Organic branching corner veins creeping inward from the viewport corners as health falls.
  if (fx.p.veins > 0) {
    fx.post(lowHealthVignette, {
      name: 'veins', color: 'bad', color2: 'secondary',
      alpha: () => level() * 0.82,
      p: { ...shared, body: 0, rim: 0, veins: fx.p.veins },
      close: fadeOut,
    });
  }

  // ---- 3. Warm inner-edge heartbeat crest that swells cleanly on lub-dub without ever flashing the screen.
  fx.post(lowHealthVignette, {
    name: 'pulseRim', color: 'bad', color2: hot,
    alpha: (u) => level() * (calm ? 0.28 : 0.1 + 0.72 * beatAt(u)),
    p: { ...shared, body: 0, rim: 1, veins: 0 },
    close: fadeOut,
  });

  // Quiet low heartbeat cue on entry (lub-dub) and a gentle breath out on recovery/stop.
  fx.sound('heavy', { at: 0.1, pitch: 0.48, volume: 0.42 });
  fx.sound('heavy', { at: 0.36, pitch: 0.6, volume: 0.28 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.82, volume: 0.26 });
}

export default defineEffect({
  id: 'screen.low-health',
  title: 'Low health',
  category: 'screen',
  kind: 'wash',
  objects: [],
  use: 'The player is close to death: play it as a screen overlay, drive it live with handle.set("health", 0..1) and call stop() once health recovers.',
  find: {
    en: ['low health', 'heartbeat', 'danger vignette', 'near death', 'critical health', 'red screen edge', 'health warning', 'dying'],
    zh: ['低血量', '濒死', '心跳', '残血警告', '屏幕红边', '生命危急'],
  },
  events: ['player.lowhealth'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.35,
  extent: 4,
  source: 'fighting-games/low-health-heartbeat',
  params: {
    strength: { default: 0.78, min: 0.25, max: 1, about: 'Overall opacity and urgency of the low-health edge vignette.' },
    startLevel: { default: 0.5, min: 0.25, max: 0.9, about: 'Health level (0 to 1) below which the vignette begins to appear; 0.5 starts at half health.' },
    reach: { default: 0.52, min: 0.25, max: 0.8, about: 'How far inward from the screen edges the vignette reaches while keeping the centre clear.' },
    pulse: { default: 0.85, min: 0, max: 1.5, about: 'Depth of the lub-dub heartbeat swell; 0 holds a steady edge warning with no beat.' },
    rate: { default: 1, min: 0.5, max: 1.5, about: 'Speed multiplier on the heartbeat pace, under one beat a second at half health and around two near zero.' },
    veins: { default: 0.65, min: 0, max: 1.5, about: 'Strength of the organic corner tendrils creeping in from the edges; 0 leaves a smooth vignette.' },
    softness: { default: 1, min: 0.35, max: 2, about: 'Feather width of the vignette inner edge; 0.35 is a tight dramatic frame, 2 a wide soft wash.' },
  },
  variants: {
    critical: {
      about: 'Near-death panic: a wide, deep crimson tunnel with bold corner veins and a fast, urgent heartbeat.',
      colors: ['#e6192e', '#5c0010', '#ff8590'],
      params: { strength: 1, reach: 0.76, pulse: 1.4, rate: 1.4, veins: 1.35, softness: 0.7 },
      volume: 1.3,
      pitch: 1.15,
    },
    poison: {
      about: 'Toxic sickness at low health: chartreuse-green creeping corner veins over a broad hazy edge with a slower pulse.',
      colors: ['#8ee619', '#245200', '#d9ff85'],
      params: { reach: 0.62, pulse: 0.65, rate: 0.75, veins: 1.4, softness: 1.5 },
      pitch: 0.8,
    },
    hypothermia: {
      about: 'Freezing near death: an icy pale-blue edge vignette with crisp narrow feathering and a slow, fading heartbeat.',
      colors: ['#4fd4ff', '#0b3878', '#e0fbff'],
      params: { strength: 0.85, reach: 0.6, pulse: 0.5, rate: 0.6, veins: 1.1, softness: 0.55 },
      pitch: 1.25,
    },
    clean: {
      about: 'A clean arcade warning: a smooth pulsing crimson vignette with no corner veins and wide soft edges, for uncluttered HUDs.',
      params: { strength: 0.7, reach: 0.45, pulse: 1.1, veins: 0, softness: 1.6 },
      parts: { veins: { off: true } },
      volume: 0.7,
    },
    voidDrain: {
      about: 'Soul or magic drain: a deep violet-magenta frame with an eerie bright inner pulse band and dense creeping tendrils.',
      colors: ['#9b2cff', '#25004d', '#f0b8ff'],
      params: { strength: 0.9, reach: 0.68, pulse: 1.25, veins: 1.5, softness: 0.85 },
      pitch: 0.85,
    },
    faintDark: {
      about: 'A faint dark pulse: a wide, very soft charcoal-black shade dimming most of the view in a slow, low heartbeat with no veins.',
      colors: ['#0b0f17', '#000000', '#1b2230'],
      params: { strength: 0.5, reach: 0.8, pulse: 1.3, rate: 0.9, veins: 0, softness: 2 },
      volume: 0.55,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
