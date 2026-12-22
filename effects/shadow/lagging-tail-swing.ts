import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { tailSilhouette } from '../../shapes/lagging-tail-swing.ts';

const duration = 3.2;
type Control = 'radius' | 'lag' | 'swing' | 'beats' | 'curl' | 'thickness' | 'bands' | 'offset';
const smooth = (v: number) => ease.smooth(clamp01(v));

export default defineEffect({
  id: 'shadow.lagging-tail-swing', category: 'shadow', kind: 'shadow',
  title: 'Lagging shadow tail swing',
  use: 'Place at the centre of a pool of lamplight when a seated cat flicks its tail and its shadow copies the gesture a beat late.',
  find: {
    en: ['lagging shadow tail swing', 'delayed cat tail shadow', 'ringed tail swishing out of sync', 'cat silhouette with a slow shadow', 'feline tail flick'],
    zh: ['滞后摆动的尾巴影子', '猫尾巴的影子慢半拍', '猫咪甩尾', '灯下猫影', '不同步的尾影'],
  },
  objects: ['tail', 'cat'], events: ['spawn'], timing: 'once', duration,
  extent: 2, extentMax: 2.65,
  params: {
    radius: { default: 2, min: 1.35, max: 2.65, about: 'Radius of the lit patch and its silhouettes in units.' },
    lag: { default: 0.34, min: 0.12, max: 0.52, about: 'Seconds before the shadow repeats each sweep.' },
    swing: { default: 0.91, min: 0.42, max: 1.05, about: 'Sideways reach of the waving tail.' },
    beats: { default: 1.7, min: 1, max: 2.3, about: 'Number of complete swishes in the play.' },
    curl: { default: 0.26, min: 0.14, max: 0.35, about: 'How tightly the tip hooks back towards the ears.' },
    thickness: { default: 0.083, min: 0.057, max: 0.103, about: 'Half-width of the tail relative to the light radius.' },
    bands: { default: 4, min: 2, max: 6, about: 'Number of dark rings in the fur.' },
    offset: { default: 0.14, min: 0.07, max: 0.19, about: 'Distance from the cat to its cast silhouette.' },
  },
  variants: {
    twitchy: {
      about: 'A nervous tabby lashes a thin, tightly striped tail in quick strokes.',
      speed: 1.27, params: { thickness: 0.061, bands: 6, beats: 2.3, lag: 0.2, swing: 1.02 },
    },
    moonlight: {
      about: 'A blue cat moves slowly under a silver light while its shadow lingers.',
      colors: ['#6b90cc', '#333570', '#b9efff'], speed: 0.82, params: { lag: 0.51, beats: 1.15, offset: 0.18 },
    },
    fluffy: {
      about: 'A thick ginger tail with two broad bands curves over the cat’s head.',
      colors: ['#ed8740', '#6a3146', '#ffe49c'], params: { thickness: 0.103, bands: 2, curl: 0.35, swing: 0.65 },
    },
    sketchedCurl: {
      about: 'A graphite cat curls its hooked tail tightly over cream sketch paper while its hatched shadow lags a beat behind.',
      colors: ['#f4ecd9', '#332e28', '#fffaf0'], speed: 0.86,
      params: { curl: 0.35, bands: 5, thickness: 0.071, beats: 1.15, swing: 0.82, lag: 0.46, offset: 0.19 },
    },
  },
  build: pose(false), reduced: pose(true),
});

function pose(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, lag, swing, beats, curl, thickness, bands, offset } = fx.p as Record<Control, number>;
    const phase = fx.rand.range(-0.54, 0.54);
    const lean = fx.rand.range(-0.07, 0.05);
    const k = radius * Math.sqrt(fx.intensity);
    const envelope = (u: number) => smooth(u / 0.13) * smooth((0.97 - u) / 0.17);
    // Both poses read the same clock. The tip follows the stem, then the entire shadow repeats it.
    const wave = (delay: number) => (u: number) => {
      const t = clamp01((u - 0.055 - delay / duration) / 0.72);
      const a = Math.cos(phase + t * 2 * Math.PI * (calm ? 0.65 : beats));
      return lean + swing * (calm ? 0.18 : 1) * a * (1.22 - 0.22 * a * a);
    };
    const soft = fx.look.solid === 0;
    const size = (u: number) => k * (soft ? 1 : envelope(u));
    for (const [layer, name] of (['lamplight', 'shadow', 'tail', 'cat'] as const).entries()) {
      const delay = layer === 1 ? lag : 0;
      const depth = [-0.28, -0.24, 0, 0.04][layer]! * k;
      fx.shape(tailSilhouette, {
        name, facing: 'upright', pos: [0, 0, depth],
        dur: duration, size, alpha: soft ? envelope : 1, glow: 0,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { layer, stem: wave(delay), tip: wave(delay + 0.12), curl, thickness, bands: Math.round(bands), offset },
      });
    }
    fx.sound('sweep', { at: 0.22, volume: 0.22, pitch: 0.87 });
    fx.sound('sweep', { at: 0.22 + lag, volume: 0.13, pitch: 0.58 });
  };
}
