import { defineEffect } from '../../core/index.ts';
import { floatingFabric } from '../../shapes/floating-fabric.ts';

const duration = 3.6;
const tau = Math.PI * 2;

function drape(length: number, width: number, turns: number, twist: number, flutter: number,
  bob: number, hem: number, fringe: number, intensity: number, calm: boolean) {
  const box = length / 2 + fringe + 0.18;
  const motion = calm ? 0.075 : 1;
  const size = (u: number) => {
    const t = Math.max(0, Math.min(1, u / 0.13, (0.975 - u) / 0.19));
    return box * Math.sqrt(intensity) * t * t * (3 - 2 * t);
  };
  const rot = (u: number) => 0.38 + motion * (tau * turns * u - 0.23 * Math.sin(tau * u * 2));
  const p = {
    span: length / (2 * box), breadth: width / (2 * box), bow: flutter / box,
    twists: twist, trim: hem, fringe: fringe / box,
    phase: (u: number) => motion * tau * 1.65 * u,
    floatY: (u: number) => motion * bob * Math.sin(tau * u * 1.5) / box,
  };
  const layer = { dur: duration, size, rot, glow: 0 };
  return {
    silk: { ...layer, name: 'silk', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, part: 0 } },
    hem: { ...layer, name: 'hem', color: 'accent', color2: 'core', p: { ...p, part: 1 } },
    fringe: { ...layer, name: 'fringe', color: 'secondary', color2: 'primary', p: { ...p, part: 2 } },
  } as const;
}

// 3D-first: the cloth is an organic subject, so keep the drawn strip and stand its three woven layers in the scene.
// Each layer is an upright plane at its own distance: the silk body at the centre, the woven hem just in front of it
// and the cut fringe furthest forward, all drifting gently in depth as the strip floats. The 2D hosts ignore z and
// facing and draw the same picture as before, while three.js turns the strip in space with the camera and shows the
// layers separating with depth.
const layerDepth = { silk: 0, hem: 0.06, fringe: 0.12 } as const;

function inSpace(part: keyof typeof layerDepth, motion: number) {
  return (u: number): [number, number, number] =>
    [0, 0, layerDepth[part] + motion * 0.28 * Math.sin(tau * 1.5 * u)];
}

export default defineEffect({
  id: 'wind.floating-fabric-strip',
  title: 'Floating spinning fabric strip',
  category: 'wind',
  use: 'Place where a gust or heavy blow tears a single strip of cloth loose to float end over end in the air.',
  find: {
    en: ['floating spinning fabric strip', 'tumbling silk ribbon', 'single airborne cloth streamer', 'fluttering scarf', 'twirling fabric scrap'],
    zh: ['漂浮旋转的布条', '空中翻转的丝带', '随风飘动的围巾', '旋转的碎布'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, elemental: true,
  // At 45 degrees the bounding square must accommodate the quad's diagonal.
  extent: 2.83, extentMax: 3.63,
  kind: 'strips', objects: [],
  params: {
    length: { default: 3.3, min: 2.4, max: 4.2, about: 'Length between the two cut ends in units.' },
    width: { default: 0.7, min: 0.42, max: 0.92, about: 'Width of the cloth where it faces the viewer.' },
    turns: { default: 1.35, min: 0.45, max: 2.4, about: 'End-over-end rotations during the drift.' },
    twist: { default: 0.86, min: 0.4, max: 1.5, about: 'Full twists along the cloth from end to end.' },
    flutter: { default: 0.29, min: 0.09, max: 0.42, about: 'Depth of the travelling ripple in units.' },
    bob: { default: 0.2, min: 0.04, max: 0.32, about: 'Distance the strip rocks across its axis.' },
    hem: { default: 0.21, min: 0.09, max: 0.36, about: 'Share of the cloth width taken by both woven edges.' },
    fringe: { default: 0.17, min: 0.08, max: 0.28, about: 'Length of the loose threads on each end in units.' },
  },
  variants: {
    pennant: { about: 'A short red pennant with a gold border tumbles quickly.', colors: ['#ef384f', '#891947', '#ffcd53'], params: { length: 2.5, turns: 2.2, hem: 0.34, fringe: 0.09 } },
    silkScarf: { about: 'A broad blue scarf makes a lazy turn with a long trailing fringe.', colors: ['#58cbea', '#3651ac', '#c6fff7'], params: { length: 4, width: 0.9, turns: 0.6, twist: 0.55, fringe: 0.26 }, speed: 0.8 },
    streamer: { about: 'A slender unfringed festival ribbon rolls into tight violet folds.', colors: ['#e078ff', '#6828b2', '#ffbada'], params: { width: 0.44, twist: 1.35, flutter: 0.38 }, parts: { fringe: { off: true } } },
    knitScarf: { about: 'A broad warm rust wool scarf with thick cream borders sways slowly in a gentle breeze.', colors: ['#b85c33', '#663526', '#ecd9b0'], params: { length: 3.9, width: 0.92, turns: 0.45, twist: 0.4, flutter: 0.14, bob: 0.07, hem: 0.35, fringe: 0.22 }, speed: 0.55 },
  },
  build(fx) {
    const { length, width, turns, twist, flutter, bob, hem, fringe } = fx.p;
    const cloth = drape(length, width, turns, twist, flutter, bob, hem, fringe, fx.intensity, false);
    for (const part of ['silk', 'hem', 'fringe'] as const) {
      fx.shape(floatingFabric, { ...cloth[part], pos: inSpace(part, 1), facing: 'upright' });
    }
    fx.sound('whoosh', { volume: 0.24 });
  },
  reduced(fx) {
    const { length, width, turns, twist, flutter, bob, hem, fringe } = fx.p;
    const cloth = drape(length, width, turns, twist, flutter, bob, hem, fringe, fx.intensity, true);
    for (const part of ['silk', 'hem', 'fringe'] as const) {
      fx.shape(floatingFabric, { ...cloth[part], pos: inSpace(part, 0.075), facing: 'upright' });
    }
    fx.sound('whoosh', { volume: 0.24 });
  },
});
