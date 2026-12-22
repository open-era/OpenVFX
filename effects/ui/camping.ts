import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { longShadows, seatedRing } from '../../shapes/ui-camp.ts';

type Params = 'listeners' | 'radius' | 'sentences' | 'flame' | 'embers' | 'shadowLength' | 'firelight' | 'looseness' | 'figureSize';

/** One telling: every sentence, flame life and ember life divides it, and it is a whole number of drawings at 12 and 15 a second. */
const PERIOD = 6;
const RELEASE = 1;
const UP = Math.PI / 2;
const closing = keys([0, 1], [1, 0]);
/** The squash of the circle seen from the front, as a share of its width. */
const TILT = 0.42;

function camp(fx: Fx<Params>, calm: boolean): void {
  const n = Math.max(3, Math.min(8, Math.round(fx.p.listeners)));
  const beats = Math.max(1, Math.round(fx.p.sentences));
  const beat = (TAU * beats) / PERIOD;
  const flat = fx.look.solid > 0;
  const fig = 0.75 * fx.p.figureSize;
  const len = 1.5 * fx.p.shadowLength;
  // One quad holds the ring, the figures and the shadows they throw at their longest.
  const quad = fx.p.radius + len * 1.5 + 0.6;
  const uv = (units: number): number => units / quad;
  const moving = calm ? 0.3 : 1;
  const common = { n: () => n, radius: () => uv(fx.p.radius), tilt: () => TILT, loose: () => fx.p.looseness, sway: () => moving, beat: () => beat };

  // The firelight on the grass: a warm pool breathing with the telling (a ring that swells and settles in flat styles).
  const swell = (u: number): number => 1 + 0.15 * Math.sin(TAU * beats * u);
  if (flat) {
    fx.shape(ring, {
      name: 'firelight', pos: [0, 0.1, 0], facing: 'floor', size: (u) => (1.0 + 0.6 * fx.p.firelight) * swell(u), color: 'accent', color2: 'primary', alpha: 1,
      p: { radius: () => 0.8, width: () => 0.12, bloom: () => 0 }, close: { size: closing },
    });
  } else {
    fx.shape(glow, {
      name: 'firelight', pos: [0, 0.2, 0], facing: 'floor', size: (u) => (3.2 + 1.4 * fx.p.firelight) * swell(u), color: 'secondary', color2: 'accent',
      alpha: Math.min(0.9, 0.55 * fx.p.firelight), glow: 1, p: { radius: () => 1, power: () => 1.8 }, close: { alpha: closing },
    });
  }

  // The shadows lie on the grass behind the listeners and breathe together.
  fx.shape(longShadows, {
    name: 'shadows', space: 'ground', pos: [0, 0, 0.02], size: quad, color: fx.recoloured('shadows') ? 'secondary' : 'dark', alpha: flat ? 1 : 0.5,
    p: { ...common, len: () => uv(len), width: () => uv(0.42 * fig) }, close: { size: closing },
  });

  const outerClose = { size: closing, alpha: keys([0, 1], [0.22, 0]) };
  for (const h of [0.04, 0.075, 0.11] as const) {
    fx.shape(seatedRing, {
      name: 'listeners', space: 'ground', pos: [0, 0, h], size: quad, color: 'secondary', color2: 'accent', alpha: 1,
      p: { ...common, fig: () => uv(fig), lit: () => 0.85 }, close: h === 0.04 ? { size: closing } : outerClose,
    });
  }

  // The fire: tongues of flame, and embers that climb out of it.
  const close = { size: keys([0, 1], [0.4, 0]) };
  fx.sprites({
    name: 'fire', sprite: 'puff', rate: 34 * fx.p.flame * fx.intensity * moving, life: [0.4, 0.75], from: { shape: 'disc', r: 0.18, at: [0, 0.15] },
    depthOffset: (pt) => (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.22,
    dir: UP, spread: 0.4, speed: [1.3, 2.4], gravity: [0, 1.8], drag: 0.6, size: [0.26, 0.42].map((v) => v * fx.p.flame ** 0.5) as [number, number],
    sizeOver: fall(0.15, ease.out), alpha: 0.85, alphaOver: fade(0.08, 0.6), color: ['core', 'primary', 'accent'], glow: 0.8,
    wobble: { amp: 0.1, freq: 4 }, close,
  });
  if (fx.p.embers > 0) {
    fx.sprites({
      name: 'embers', sprite: 'spark', rate: 5 * fx.p.embers * fx.intensity * moving, life: [1, 1.5], from: { shape: 'disc', r: 0.2, at: [0, 0.3] },
      depthOffset: (pt) => (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.34,
      dir: UP, spread: 0.8, speed: [0.7, 1.5], gravity: [0, 0.7], drag: 0.3, size: [0.035, 0.06], sizeOver: fall(0.3), aspect: 1,
      alpha: 0.95, alphaOver: fade(0.1, 0.5), color: ['core', 'accent'], glow: 1, wobble: { amp: 0.25, freq: 1.6 }, close,
    });
  }

  fx.sound('rise', { volume: 0.2 });
}

export default defineEffect({
  id: 'ui.camping',
  title: 'Story circle',
  category: 'ui',
  use: 'A campfire story: play it centred on the fire and a ring of seated listeners and their long swaying shadows appears round it; stop it when the story ends.',
  find: {
    en: ['campfire', 'story circle', 'camping', 'storytelling', 'fireside', 'campfire story', 'listeners round the fire', 'long shadows'],
    zh: ['篝火', '露营', '围坐', '讲故事', '营火', '影子'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.5,
  extent: 5,
  extentMax: 9.5,
  source: 'camping/story-circle-ring',
  params: {
    listeners: { default: 6, min: 3, max: 8, about: 'How many listeners sit round the fire, rounded to a whole number.' },
    radius: { default: 2, min: 1.2, max: 3.2, about: 'Radius of the ring of listeners in units, from the fire to where they sit.' },
    sentences: { default: 4, min: 2, max: 10, about: 'How many sentences the story tells in each six seconds: the shadows sway and the firelight breathes once for each. Rounded to a whole number.' },
    flame: { default: 1, min: 0.5, max: 2, about: 'How big and busy the flames are.' },
    embers: { default: 1, min: 0, max: 2, about: 'How many sparks climb out of the fire; 0 for none.' },
    shadowLength: { default: 1, min: 0.4, max: 2, about: 'How far the listeners throw their shadows across the grass.' },
    firelight: { default: 1, min: 0.3, max: 1.5, about: 'How strong and wide the warm light round the fire is.' },
    looseness: { default: 0.4, min: 0, max: 1, about: 'How unevenly the listeners sit: 0 evenly spaced, 1 in loose clumps.' },
    figureSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of each seated listener.' },
  },
  variants: {
    embersOnly: {
      about: 'A dying fire: low flames, a dim glow and plenty of drifting embers for the end of the night.',
      params: { flame: 0.55, firelight: 0.5, embers: 2, sentences: 2 },
    },
    bonfire: {
      about: 'A big festival bonfire: a wide ring of many listeners, huge flames and long shadows.',
      params: { listeners: 8, radius: 3, flame: 1.8, firelight: 1.4, shadowLength: 1.6 },
    },
    moonlit: {
      about: 'A cold blue night: pale blue flames and a small, tight circle.',
      colors: ['#8fd0ff', '#3a64c8', '#eaf6ff'], params: { listeners: 4, radius: 1.5, shadowLength: 0.8 },
    },
    tale: {
      about: 'An excited telling: sentences come fast, the shadows lunge and the fire flares.',
      params: { sentences: 9, shadowLength: 1.7, flame: 1.4 }, speed: 1,
    },
  },
  build(fx) {
    camp(fx, false);
  },
  reduced(fx) {
    camp(fx, true);
  },
});
