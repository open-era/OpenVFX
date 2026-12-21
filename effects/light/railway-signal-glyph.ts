import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import { signalHalo, signalHead, signalLamp, signalMast, signalPulse } from '../../shapes/railway-signal.ts';

type Params = 'headSize' | 'lensSize' | 'shift' | 'blink' | 'glowReach' | 'ringReach' | 'sparks' | 'sparkSpeed';

const DURATION = 1.9;
const CENTER_Y = -0.15;
// Margin so a soft glow never touches a quad border.
const ROOM = 1.15;

export default defineEffect({
  id: 'light.railway-signal-glyph',
  title: 'Railway signal colour change',
  category: 'light',
  use: 'Place on a colour-light railway signal head when its lamp changes colour to announce a new route or state.',
  find: {
    en: ['railway signal', 'railway signal glyph changing color', 'signal lamp colour change', 'signal head light shift'],
    zh: ['铁路信号灯变色', '信号灯换色', '铁路信号图标', '信号机变色'],
  },
  events: ['ui.ready', 'checkpoint', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.45,
  center: [0, CENTER_Y],
  kind: 'glow',
  objects: ['signal'],
  params: {
    headSize: { default: 1, min: 0.74, max: 1.28, about: 'Overall scale of the signal head, its mast and lens.' },
    lensSize: { default: 0.26, min: 0.18, max: 0.34, about: 'Radius of the lit lens in effect units.' },
    shift: { default: 0.5, min: 0.32, max: 0.62, about: 'Point in the play when the lamp changes colour, as a share of the duration.' },
    blink: { default: 2, min: 1, max: 4, about: 'Number of quick blinks around the colour change.' },
    glowReach: { default: 1, min: 0.7, max: 1.45, about: 'Reach of the halo around the lamp.' },
    ringReach: { default: 1.25, min: 0.85, max: 1.65, about: 'Outer reach of the pulse rings.' },
    sparks: { default: 14, min: 6, max: 26, about: 'Number of sparks thrown out at the colour change.' },
    sparkSpeed: { default: 3.4, min: 2.2, max: 4.4, about: 'Launch speed of the sparks.' },
  },
  variants: {
    amberCaution: {
      about: 'A warm amber signal that blinks once and changes to bright yellow with a wider halo.',
      colors: { primary: '#ff8a1f', secondary: '#6b3a12', accent: '#ffd23f', core: '#fff3c9' },
      params: { blink: 1, shift: 0.44, glowReach: 1.2, ringReach: 1.4 },
    },
    clearGo: {
      about: 'A quick triple blink from green to bright lime with a flush of fast sparks.',
      colors: { primary: '#2fd36a', secondary: '#145c33', accent: '#b8ff6b', core: '#f4fff0' },
      params: { blink: 3, shift: 0.38, sparks: 22, sparkSpeed: 4.2, glowReach: 1.25 },
    },
    nightDim: {
      about: 'A soft blue night signal with a broad haze, smaller rings and only a few sparks.',
      colors: { primary: '#3aa6ff', secondary: '#1c3564', accent: '#8fd4ff', core: '#ecf8ff' },
      params: { blink: 2, shift: 0.56, glowReach: 1.45, ringReach: 0.9, sparks: 8, sparkSpeed: 2.6 },
      glow: 0.85,
    },
    alertRed: {
      about: 'A big red warning signal with four fast blinks, a wide ring and a heavy burst of sparks.',
      colors: { primary: '#ff4038', secondary: '#701818', accent: '#ffa22e', core: '#fff0e2' },
      params: { headSize: 1.12, blink: 4, shift: 0.36, sparkSpeed: 4.4, sparks: 26, ringReach: 1.55 },
    },
  },
  build(fx) {
    const { headSize, lensSize, shift, blink, glowReach, ringReach, sparks, sparkSpeed } = fx.p;
    const calm = fx.reduced === true;
    const S = headSize * Math.sqrt(fx.intensity);
    const lensR = lensSize * S;
    const seedPhase = fx.rand.range(0, TAU);
    const seedSpeed = fx.rand.range(0.94, 1.06);
    const switchAt = DURATION * shift;
    const nBlink = Math.max(1, Math.round(calm ? Math.min(blink, 2) : blink));
    const blinkStep = 0.085;
    const blinkStart = switchAt - blinkStep * nBlink * 0.5;
    const blinkEnd = switchAt + blinkStep * nBlink * 0.5;

    // Lamp power dips between bright beats during the blink window, never turning see-through.
    const blinkAt = (t: number): number => {
      if (t <= blinkStart || t >= blinkEnd) return 1;
      const x = (t - blinkStart) / blinkStep;
      return 0.18 + 0.82 * Math.abs(Math.cos(Math.PI * x));
    };
    // Colour shift from the first colour to the second, centred on the switch moment.
    const changeAt = (t: number): number => {
      const x = clamp01((t - (switchAt - 0.05)) / 0.1);
      return x * x * (3 - 2 * x);
    };
    // One pulse of extra light at the switch, and a smaller pop when the lamp ignites.
    const flashAt = (t: number): number => {
      const d = (t - switchAt) / 0.22;
      if (d <= -1 || d >= 1) return 0;
      return 0.5 + 0.5 * Math.cos(Math.PI * d);
    };
    const glintAt = (t: number): number => {
      const ignite = 1 - clamp01(t / 0.16);
      return Math.min(1, flashAt(t) + 0.6 * ignite * ignite);
    };
    const powerAt = (t: number): number => ease.outCubic(clamp01(t / 0.11)) * blinkAt(t);
    const env = keys([0, 0.42], [0.085, 1], [0.82, 1], [0.945, 0], [1, 0]);
    const haloEnv = keys([0, 0.5], [0.09, 1], [0.82, 1], [0.945, 0], [1, 0]);
    const haloPowerAt = (t: number): number => {
      const b = 0.35 + 0.65 * blinkAt(t);
      return clamp01((0.35 + 0.65 * ease.outCubic(clamp01(t / 0.14))) * b + 0.55 * flashAt(t));
    };

    const haloQuad = ROOM * glowReach * S;
    const ringQuad = ringReach * S;

    // ---- 1. Halo around the lit lens, behind the head.
    fx.shape(signalHalo, {
      name: 'halo',
      pos: [0, 0],
      size: (u) => haloQuad * haloEnv(u),
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: 0.85,
      p: {
        energy: (u) => haloPowerAt(u * DURATION),
        change: (u) => changeAt(u * DURATION),
        rays: 8,
        phase: seedPhase,
      },
    });

    // ---- 2. Pulse rings: one as the lamp ignites, then the colour change carried outward behind the head.
    const ringSpec = (at: number, dur: number, change: number, reach: number) => {
      fx.shape(signalPulse, {
        name: 'pulse',
        at,
        dur,
        pos: [0, 0],
        size: ringQuad * reach,
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        glow: 0.8,
        p: {
          radius: ramp(0.12, 0.92, ease.outCubic),
          width: ramp(0.17, 0),
          change,
          fade: keys([0, 1], [0.45, 1], [0.9, 0], [1, 0]),
        },
      });
    };
    ringSpec(0.05, 0.5, 0, 0.88);
    ringSpec(Math.max(0.06, switchAt - 0.02), 0.56, 1, 1);
    if (!calm) ringSpec(switchAt + 0.09, 0.48, 1, 0.82);

    // ---- 3. Mast and foot, scaling with the head.
    fx.shape(signalMast, {
      name: 'signal',
      pos: (u) => [0, -1.38 * S * env(u)],
      size: (u) => 0.6 * S * env(u),
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0.22,
    });

    // ---- 4. Signal head board with hooded lit lens socket and unlit lower lens.
    fx.shape(signalHead, {
      name: 'signal',
      pos: [0, 0],
      size: (u) => 0.9 * S * env(u),
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0.3,
      p: {
        lens: lensSize / 0.9,
        change: (u) => changeAt(u * DURATION),
      },
    });

    // ---- 5. The lit lens glyph that changes colour.
    fx.shape(signalLamp, {
      name: 'lamp',
      pos: [0, 0],
      size: (u) => 0.5 * S * env(u),
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: 0.85,
      p: {
        lens: lensSize / 0.5,
        change: (u) => changeAt(u * DURATION),
        power: (u) => powerAt(u * DURATION),
        glint: (u) => glintAt(u * DURATION),
        phase: seedPhase,
      },
    });

    // ---- 6. Sparks thrown off the lens by the colour change.
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: Math.max(0, switchAt - 0.02),
      count: Math.round(sparks * fx.intensity),
      life: [0.32, calm ? 0.5 : 0.6],
      from: { shape: 'ring', r: lensR * 0.9 },
      speed: [sparkSpeed * 0.55 * seedSpeed, sparkSpeed * 1.15 * seedSpeed],
      gravity: 2.6,
      drag: 2.4,
      size: [0.04, 0.07],
      aspect: [2, 3.4],
      sizeOver: keys([0, 0.6], [0.2, 1], [1, 0]),
      alphaOver: keys([0, 1], [0.55, 0.9], [0.85, 0], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });

    // ---- 7. A real light for hosts that light the scene: first colour, then the second.
    fx.light({
      name: 'halo',
      pos: [0, 0],
      color: 'primary',
      radius: 2.2 * S,
      intensity: (u) => {
        const t = u * DURATION;
        return 0.85 * haloEnv(u) * haloPowerAt(t) * (1 - changeAt(t));
      },
    });
    fx.light({
      name: 'halo',
      pos: [0, 0],
      color: 'accent',
      radius: 2.4 * S,
      intensity: (u) => {
        const t = u * DURATION;
        return 0.95 * haloEnv(u) * haloPowerAt(t) * changeAt(t);
      },
    });

    fx.sound('click', { at: 0.04, volume: 0.4, pitch: 1.15 });
    fx.sound('tick', { at: switchAt, volume: 0.5, pitch: 1.2 });
  },
});
