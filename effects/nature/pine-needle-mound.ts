import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pineNeedleMound } from '../../shapes/pine-needle-mound.ts';

type Params = 'spread' | 'tall' | 'breath' | 'fan' | 'needleLen' | 'bristle' | 'lag' | 'inhale' | 'motes' | 'shine';

/** Six seconds: a slow breath that divides cleanly at 15 fps (90 drawings) and 12 fps (72 drawings). */
const PERIOD = 6;

/** Both versions share one builder: the calm one keeps the mound and its slow breath, only gentler. */
function mound(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { spread, tall, breath, fan, needleLen, bristle, lag, inhale, motes, shine } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const halfH = spread * 0.64;
    const size = [spread * k, halfH * k] as const;
    const surface = {
      height: tall,
      breath: breath * (calm ? 0.35 : 1),
      fan: Math.max(4, Math.round(fan)),
      needleLen,
      bristle,
      lag: calm ? lag * 0.5 : lag,
      inhale,
      shine,
    };
    // On stop the heap settles and shrinks shut by size, so flat themes leave no ghost.
    const closeShape = { size: keys([0, 1], [0.18, 0.95], [0.56, 0.4], [0.84, 0], [1, 0]) };

    // The heap itself: layered needles over a rounded mound, swelling and settling as it breathes.
    fx.shape(pineNeedleMound, {
      name: 'mound', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...surface, pass: 0 }, close: closeShape,
    });
    // Long loose needles along the crown and foot that lift off on each inhale and settle back.
    fx.shape(pineNeedleMound, {
      name: 'needles', size, color: 'core', color2: 'primary', color3: 'accent', glow: 0.25,
      p: { ...surface, pass: 1 }, close: closeShape,
    });

    // Loose needle flecks drifting up off the crest on the exhaled air.
    const crestY = (-0.6 + tall) * halfH * k;
    const arcR = 0.55 * k * (spread / 1.85);
    fx.sprites({
      name: 'motes', sprite: 'mote',
      rate: motes * fx.intensity * (calm ? 0.55 : 1),
      life: [1, 2],
      from: { shape: 'arc', r: arcR, a0: 0.55, a1: 2.59, at: [0, crestY - arcR * 0.82] },
      dir: Math.PI / 2, spread: 0.9,
      speed: [0.05, 0.16],
      gravity: calm ? -0.07 : -0.14,
      drag: 0.15,
      size: [0.06, 0.11],
      sizeOver: keys([0, 0.7], [0.35, 1], [1, 0.75]),
      alphaOver: fade(0.12, 0.55),
      color: ['accent', 'core', 'primary'],
      glow: 0.7,
      close: { size: keys([0, 1], [0.3, 0], [1, 0]) },
    });

    fx.sound('wind', { loop: true, volume: 0.07, pitch: 0.52 });
  };
}

export default defineEffect({
  id: 'nature.pine-needle-mound',
  title: 'Pine needle mound',
  category: 'nature',
  use: 'Place it on a forest floor where a heap of fallen pine needles slowly swells and settles with each calm breath.',
  find: {
    en: ['pine needle mound breathing slowly', 'breathing pile of pine needles', 'slowly swelling heap of fallen needles', 'sleeping mound of pine needles', 'needle heap rising and settling'],
    zh: ['松针堆缓慢呼吸', '松针小丘起伏', '缓慢呼吸的松针堆', '森林地面松针堆'],
  },
  events: ['ambient.dust', 'debuff.sleep'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.35,
  release: 0.9,
  extent: 1.85,
  extentMax: 2.35,
  kind: 'deform',
  objects: [],
  params: {
    spread: { default: 1.85, min: 1.35, max: 2.45, about: 'Half-width of the needle heap on the ground, in units.' },
    tall: { default: 0.7, min: 0.48, max: 0.86, about: 'Height of the heap at its crest: 0.48 a low drift, 0.86 a steep pile.' },
    breath: { default: 0.2, min: 0.06, max: 0.28, about: 'How far the crest swells upward at the top of each breath.' },
    fan: { default: 12, min: 7, max: 20, about: 'How many needle bundles are laid across each layer of the heap.' },
    needleLen: { default: 2.6, min: 1.8, max: 3.6, about: 'Length of each pine needle as a multiple of the spacing between bundles.' },
    bristle: { default: 0.55, min: 0.2, max: 0.9, about: 'How far the loose crown needles stand out and lift with each breath.' },
    lag: { default: 1.5, min: 0.2, max: 2.4, about: 'Delay of the breath as it travels from the crest out to the edges, in radians.' },
    inhale: { default: 0.3, min: 0.05, max: 0.55, about: 'How much quicker the heap swells than it settles.' },
    motes: { default: 3, min: 1, max: 6, about: 'Loose needle flecks drifting up off the crest per second.' },
    shine: { default: 0.55, min: 0.15, max: 0.95, about: 'Breadth and brightness of the warm light catching the needle tips.' },
  },
  variants: {
    dryNeedles: {
      about: 'A dry golden heap of long bristling needles that swells high and settles slowly.',
      colors: ['#d99a4a', '#7a4423', '#ffe6a8'],
      speed: 0.9,
      params: { needleLen: 3.3, bristle: 0.82, breath: 0.25, fan: 16 },
    },
    freshSpruce: {
      about: 'A fresh green spruce-needle drift with short dense needles and shallow even breaths.',
      colors: ['#4fa56a', '#1e4c3a', '#c8f08a'],
      params: { needleLen: 2.1, fan: 18, breath: 0.1, bristle: 0.35, shine: 0.65 },
    },
    breezy: {
      about: 'A quick breath in a forest breeze that tosses many loose needle flecks off the crest.',
      speed: 1.45,
      params: { motes: 6, bristle: 0.85, lag: 2.1, breath: 0.26 },
    },
    sleepy: {
      about: 'A deep, drowsy heap that keeps its breath slow and still, stirring only a few flecks.',
      speed: 0.7,
      params: { breath: 0.27, lag: 0.6, inhale: 0.45, motes: 1, bristle: 0.35, shine: 0.3 },
    },
  },
  build: mound(false),
  reduced: mound(true),
});
