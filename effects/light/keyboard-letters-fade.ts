import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { keyboardKeys, sunBeam } from '../../shapes/keyboard-sun-bleach.ts';

type Params = 'keySize' | 'beamWidth' | 'slant' | 'sweep' | 'bleach' | 'motes' | 'glints';

const duration = 2.4;

// The story: a slanted shaft of sun crosses a cluster of keys. Its bright front sweeps from the left
// key to the right one, warming the keycaps and bleaching each printed letter toward the plastic colour
// as it passes. Dust drifts in the light and glints flash on the caps. The shaft leaves, the keys hold
// their sun-bleached faces for a beat, then they shrink out. In reduced motion the shaft stays put and
// all six letters fade evenly in place, with the same sounds.
function play(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = p.keySize * Math.sqrt(fx.intensity);
  const uStart = 0.05;
  const uTravel = p.sweep * 0.76 + 0.1;
  const uEnd = uStart + uTravel;
  const frontAt = (u: number): number => {
    const prog = clamp01((u - uStart) / uTravel);
    return k * (-2.9 + 6.4 * prog);
  };
  const front = calm ? () => 0 : frontAt;
  const beamAlpha = calm
    ? keys([0, 0], [0.1, 1], [0.8, 1], [0.97, 0], [1, 0])
    : (u: number) => Math.min(clamp01(u / 0.05), clamp01((uEnd + 0.02 - u) / 0.09));
  const hwKb = 2.0 * k;
  const hhKb = 1.25 * k;
  const shrink = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.8) / 0.17));

  const sunTint = fx.recoloured('sunbeam');
  fx.post(sunBeam, {
    name: 'sunbeam',
    dur: duration,
    anchored: true,
    color: sunTint ? 'accent' : 'gold',
    color2: sunTint ? 'accent' : 'gold',
    color3: sunTint ? 'primary' : 'gold',
    alpha: beamAlpha,
    p: { width: p.beamWidth * k, slant: p.slant, front },
  });

  fx.shape(keyboardKeys, {
    name: 'keyboard',
    dur: duration,
    size: [(u: number) => hwKb * shrink(u), (u: number) => hhKb * shrink(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    p: {
      front,
      slant: p.slant,
      band: (u: number) => p.beamWidth * k * shrink(u),
      bleach: p.bleach,
      sweep: calm ? 0 : 1,
    },
  });

  const glintColors = fx.recoloured('glints') ? (['core', 'accent', 'primary'] as const) : 'gold';
  fx.sprites({
    name: 'glints',
    at: 0.1,
    emit: calm ? 0.8 : Math.max(0.25, uTravel * duration * 0.78),
    count: Math.round(p.glints * fx.intensity),
    sprite: 'flare',
    from: { shape: 'box', w: 3.1 * k, h: 1.55 * k },
    speed: 0,
    rot: [0, Math.PI],
    life: [0.24, 0.46],
    size: [0.055, 0.105],
    aspect: [1.1, 1.8],
    alphaOver: keys([0, 0], [0.22, 1], [0.5, 0.94], [1, 0]),
    color: glintColors,
    glow: 0.95,
  });

  const moteColors = fx.recoloured('motes') ? (['core', 'accent', 'primary'] as const) : 'gold';
  fx.sprites({
    name: 'motes',
    at: 0.06,
    emit: 0.6,
    count: Math.round(p.motes * fx.intensity),
    sprite: 'mote',
    from: { shape: 'box', w: 3.3 * k, h: 1.7 * k },
    dir: Math.PI / 2,
    spread: 0.9,
    speed: [0.04, 0.2],
    gravity: -0.14,
    drag: 0.3,
    life: [0.9, 1.45],
    size: [0.026, 0.062],
    aspect: [1, 1.4],
    sizeOver: keys([0, 0.3], [0.4, 1], [1, 0.7]),
    alphaOver: keys([0, 0], [0.18, 1], [0.65, 0.9], [1, 0]),
    color: moteColors,
    glow: 0.85,
  });

  fx.sound('wind', { at: 0.08, volume: 0.14, pitch: 1.1 });
  fx.sound('shimmer', { at: 0.1, volume: 0.3, pitch: 0.92 });
}

export default defineEffect({
  id: 'light.keyboard-letters-fade',
  title: 'Keyboard letters fading in sunlight',
  category: 'light',
  use: 'Play over a keyboard or key cluster when a shaft of sunlight crosses the keys and bleaches their printed letters.',
  find: {
    en: [
      'keyboard letters fading in sunlight',
      'sun-bleached keycaps',
      'printed key labels bleaching',
      'sunlight on keyboard keys',
      'faded keyboard letters',
    ],
    zh: ['键盘字母在阳光下褪色', '阳光晒褪键盘字符', '键盘按键字母消失', '日光漂白键盘印字'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration,
  extent: 1.85,
  extentMax: 2.2,
  kind: 'sweep',
  objects: ['keyboard'],
  params: {
    keySize: { default: 1, min: 0.72, max: 1.2, about: 'Scale of the keycaps and the sunlight across them.' },
    beamWidth: { default: 0.92, min: 0.45, max: 1.25, about: 'Half-width of the sun shaft in effect units.' },
    slant: { default: 0.42, min: 0.05, max: 0.62, about: 'Slant of the sunbeam from upper left to lower right.' },
    sweep: { default: 0.62, min: 0.4, max: 0.85, about: 'Share of the play the sun takes to sweep across the keys.' },
    bleach: { default: 0.95, min: 0.4, max: 1, about: 'How completely the sunlight bleaches the printed letters.' },
    motes: { default: 28, min: 0, max: 64, about: 'Dust motes drifting in the sunlight, 0 for none.' },
    glints: { default: 10, min: 0, max: 24, about: 'Sun glints flashing on the keycaps, 0 for none.' },
  },
  variants: {
    hazyBeam: {
      about: 'A wide slow shaft with extra dust and a gentler bleach for a sleepy afternoon window.',
      params: { beamWidth: 1.25, sweep: 0.82, bleach: 0.72, motes: 60, glints: 6 },
    },
    harshNoon: {
      about: 'A narrow fast white-hot beam with strong glints and few motes for glaring noon sun.',
      colors: ['#fff6d6', '#ffe066', '#8fd3ff'],
      params: { beamWidth: 0.48, sweep: 0.4, slant: 0.2, keySize: 1.08, motes: 12, glints: 22, bleach: 1 },
    },
    lowDusk: {
      about: 'A low steep amber sun that lingers long across larger keys before they fade.',
      colors: ['#ff9a5a', '#7a2e2e', '#ffd98a'],
      scale: 1.08,
      params: { keySize: 1.12, slant: 0.62, sweep: 0.85, beamWidth: 1.05, bleach: 0.85, glints: 16, motes: 38 },
    },
  },
  build(fx) {
    play(fx, false);
  },
  reduced(fx) {
    play(fx, true);
  },
});
