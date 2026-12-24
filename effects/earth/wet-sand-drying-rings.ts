import { defineEffect } from '../../core/index.ts';
import { sandTide } from '../../shapes/sand-tide.ts';

const duration = 3.2;

function beach(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, depth, bands, grain, gloss, drift, drying } = fx.p as Record<'radius' | 'depth' | 'bands' | 'grain' | 'gloss' | 'drift' | 'drying', number>;
  const span = radius * Math.sqrt(fx.intensity);
  const smooth = (x: number) => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };
  const size = (u: number) => span * smooth(u / 0.035) * (1 - smooth((u - 0.91) / 0.065));
  const cover = (u: number) => smooth(u / 0.11) * (1 - smooth((u - 0.75) / 0.23));
  const front = (u: number) => {
    const n = bands * smooth((u - 0.08) / 0.72);
    // Pause at each capillary line before the next annulus turns matte.
    const retreat = (Math.floor(n) + smooth(n % 1)) / bands;
    return 0.82 - 0.91 * drying * retreat;
  };
  const surface = {
    depth, bands, grain, gloss, cover, front,
    drift: (u: number) => u * drift * (calm ? 0.14 : 1),
  };
  const base = { space: 'ground' as const, dur: duration, size, glow: 0 };
  fx.shape(sandTide, {
    ...base, name: 'sand', color: 'primary', color2: 'core', color3: 'secondary', p: { ...surface, pass: 0 },
  });
  fx.shape(sandTide, {
    ...base, name: 'tideMarks', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...surface, pass: 1 },
  });
  fx.shape(sandTide, {
    ...base, name: 'sheen', color: 'accent', color2: 'core', color3: 'primary', p: { ...surface, pass: 2 },
  });
  fx.sound('splash' as Parameters<typeof fx.sound>[0], {});
}

export default defineEffect({
  id: 'earth.wet-sand-drying-rings',
  title: 'Glossy wet sand drying rings',
  category: 'earth',
  use: 'Place on the beach where a wave has drawn back to leave shrinking bands of glossy sand.',
  find: {
    en: ['glossy wet sand drying rings', 'receding tide marks', 'damp beach drying in circles', 'wet sand reflections'],
    zh: ['湿沙干涸环纹', '退潮的沙滩', '湿沙反光', '沙地水痕'],
  },
  events: ['water.splash'],
  timing: 'once', duration, extent: 2.5, extentMax: 3.4,
  kind: 'creep', objects: ['sand'],
  params: {
    radius: { default: 2.5, min: 1.5, max: 3.4, about: 'Half span of the sandy hollow.' },
    depth: { default: 0.68, min: 0.43, max: 0.96, about: 'Front to back depth relative to the span.' },
    bands: { default: 4, min: 2, max: 6, about: 'Number of tide lines left in the sand.' },
    grain: { default: 43, min: 22, max: 74, about: 'Sand grains across a radius, from shingle to fine silt.' },
    gloss: { default: 1, min: 0.45, max: 1.6, about: 'Breadth of the reflected streaks on wet grains.' },
    drift: { default: 3.5, min: 1, max: 6, about: 'Travel of reflected light over the film.' },
    drying: { default: 1, min: 0.08, max: 1.12, about: 'Distance the wet edge recedes before the sand clears.' },
  },
  variants: {
    shimmer: {
      about: 'Sunlight shimmers across wet beach sand that stays glossy as the tide pauses.',
      colors: ['#dba669', '#70503d', '#8bd6df', '#fffae1'], params: { drying: 0.08, gloss: 1.4, drift: 5, depth: 0.52 },
    },
    sunGlints: {
      about: 'Small golden flecks of sunlight sparkle across a film of water on wet sand.',
      colors: ['#e6b872', '#75543b', '#ffe390', '#fffffa'],
      params: { radius: 2.85, depth: 0.7, grain: 74, gloss: 0.45, drift: 6, drying: 0.08, bands: 2 },
    },
    saltFlats: {
      about: 'Close pale crusts settle across a broad shallow salt pan.',
      colors: ['#edcc9b', '#ad7465', '#fcf7da', '#fff4e3'], params: { bands: 6, depth: 0.9, gloss: 0.54, grain: 66 },
    },
    softPanCrust: {
      about: 'A pale pan crust boundary shifts softly across the damp sand in one broad, gentle ring.',
      colors: ['#ecdab4', '#bda27e', '#f7edd6', '#fffaef'],
      params: { radius: 3.05, depth: 0.48, bands: 2, grain: 72, gloss: 0.88, drift: 3.6, drying: 0.58 },
    },
    blackSand: {
      about: 'A pair of silver tide lines linger on coarse volcanic sand.',
      colors: ['#766867', '#28273a', '#91b4bd', '#f1ead8'], params: { bands: 2, grain: 24, radius: 2, drying: 0.82 },
    },
    risingTide: {
      about: 'A rising tide creeps outward over the beach, darkening the sand with glossy water.',
      colors: ['#a57c55', '#241c19', '#8fc9db', '#f4fbfa'], reverse: true,
      params: { radius: 2.8, depth: 0.68, bands: 4, grain: 46, gloss: 1.35, drift: 4.5, drying: 1.12 },
    },
  },
  build(fx) { beach(fx, false); },
  reduced(fx) { beach(fx, true); },
});
