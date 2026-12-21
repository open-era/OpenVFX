import { defineEffect, ease, keys, ramp, type Fx } from '../../core/index.ts';
import { streetReflection, wavyPane } from '../../shapes/wavy-street-reflection.ts';

type Control = 'waveAmp' | 'waveFreq' | 'waveSpeed' | 'bays' | 'storeys' | 'streakLength' | 'reflectStrength' | 'glitter' | 'sheen';

const WIDTH = 2.2;
const HEIGHT = 1.55;
const PERIOD = 6;

function shopWindow(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { waveAmp, waveFreq, waveSpeed, bays, storeys, streakLength, reflectStrength, glitter, sheen } = fx.p as Record<Control, number>;
    const motion = calm ? 0.25 : 1;
    const speed = waveSpeed * motion;
    const close = { size: ramp(1, 0, ease.inOut) };
    const size = [WIDTH, HEIGHT] as const;

    // The reflection of the street opposite, mirrored in the rippled glass.
    fx.shape(streetReflection, {
      name: 'street', size, dur: PERIOD, close, glow: 0.12,
      color: 'core', color2: 'secondary', color3: 'accent',
      p: {
        waveAmp, waveFreq, waveSpeed: speed,
        bays: Math.round(bays), storeys: Math.round(storeys),
        streakLength, reflectStrength, glitter,
      },
    });

    // Glints of the city's light drifting at depth behind the glass.
    fx.field({
      name: 'lamps', sprite: 'mote',
      dur: PERIOD, loop: true, close: { size: keys([0, 1], [0.7, 0], [1, 0]) },
      rate: (18 + 16 * glitter) * fx.intensity * (calm ? 0.6 : 1),
      life: [0.5, 1.0],
      from3d: { shape: 'box', w: 2.8, h: 1.7, d: 0.45, at: [0, 0.05, -0.35] },
      dir: Math.PI / 2, spread: 2.4, tilt: 0.22,
      speed: [0.03, 0.18 * motion], drag: 3.5,
      size: [0.04, 0.095],
      sizeOver: keys([0, 0.35], [0.35, 1], [0.75, 0.75], [1, 0.2]),
      alphaOver: keys([0, 0], [0.18, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: 0.85,
      flow: { strength: 0.09 * motion, scale: 0.75, scroll: 0.5, z: 0.08 },
    });

    // The shop-window glass in front: beveled frame and rippling surface sheen.
    fx.shape(wavyPane, {
      name: 'pane', size, dur: PERIOD, close, glow: 0.1,
      color: 'secondary', color2: 'accent', color3: 'primary',
      p: { rim: 0.045, sheen, waveAmp, waveFreq, waveSpeed: speed },
    });

    fx.sound('rain', { loop: true, volume: 0.14, pitch: 0.7 });
  };
}

export default defineEffect({
  id: 'light.wavy-street-reflection',
  title: 'Wavy street reflection',
  category: 'light',
  use: 'Place over a shopfront window to show the street opposite mirrored in rippled glass, its windows, signs and lamps wavering over a wet kerb.',
  find: {
    en: ['wavy street reflection in window', 'rippled shop window glass', 'street lights mirrored in glass', 'warped city reflection', 'old glass window reflection'],
    zh: ['橱窗里波动的街景倒影', '波纹玻璃映出的街道', '玻璃上扭曲的街灯倒影', '老式玻璃窗街景', '水面般的窗户反光'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: PERIOD, release: 0.65,
  extent: 2.2, kind: 'reflect', objects: ['pane'], elemental: true,
  params: {
    waveAmp: { default: 0.055, min: 0.018, max: 0.09, about: 'How far the wavy glass pulls the reflected street sideways.' },
    waveFreq: { default: 5.2, min: 2.6, max: 8, about: 'Number of waves across the glass.' },
    waveSpeed: { default: 1.5, min: 0.4, max: 2.8, about: 'How fast the waves travel through the reflection.' },
    bays: { default: 5, min: 3, max: 7, about: 'Number of reflected building fronts across the pane.' },
    storeys: { default: 3, min: 2, max: 5, about: 'Rows of windows on each reflected building.' },
    streakLength: { default: 0.7, min: 0.25, max: 1, about: 'How far the reflected lights smear down the wet kerb.' },
    reflectStrength: { default: 0.85, min: 0.45, max: 1, about: 'Brightness of the reflected windows, signs and lamps.' },
    glitter: { default: 0.55, min: 0.15, max: 1, about: 'How many light glints drift over the wet street and glass.' },
    sheen: { default: 0.5, min: 0.15, max: 1, about: 'Width and brightness of the diagonal sheen bands on the glass.' },
  },
  variants: {
    rainSlick: {
      about: 'A slick wet night with deeper waves, long lamp streaks and bright glints on the glass.',
      params: { waveAmp: 0.078, waveFreq: 4, waveSpeed: 2.2, streakLength: 1, glitter: 1, sheen: 0.85 },
      speed: 1.2, colors: ['#8fd6ff', '#1d3466', '#ffe2a6', '#fff4df'],
    },
    quietGlass: {
      about: 'A calm, dim reflection on a nearly still pane for a quiet side street.',
      params: { waveAmp: 0.022, waveFreq: 3, waveSpeed: 0.45, glitter: 0.2, sheen: 0.25, reflectStrength: 0.6, storeys: 2 },
      speed: 0.7, colors: ['#b9a7d8', '#2a2547', '#7c6ca8'],
    },
    oldWarpedPane: {
      about: 'Heavy old glass bends the street into deep waves beneath large amber windows.',
      params: { waveAmp: 0.088, waveFreq: 7.4, waveSpeed: 1.1, bays: 3, storeys: 2, sheen: 0.9 },
      colors: ['#ffb64d', '#3b2a4f', '#ff6a3d', '#fff0c2'],
    },
    neonRow: {
      about: 'A vivid neon-lit row of shops with dense glints and strong light streaks.',
      params: { bays: 6, storeys: 4, reflectStrength: 1, glitter: 0.8, streakLength: 0.9, waveSpeed: 1.8 },
      colors: ['#ff5fd2', '#3d1a6e', '#38f2ff', '#ffffff'],
    },
  },
  build: shopWindow(false),
  reduced: shopWindow(true),
});
