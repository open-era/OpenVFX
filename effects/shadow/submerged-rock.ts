import { defineEffect, keys } from '../../core/index.ts';
import { projectedRock, reefStone, shoal } from '../../shapes/submerged-rock.ts';

type Control = 'radius' | 'height' | 'length' | 'depth' | 'sway' | 'ripple' | 'wash' | 'growth' | 'bubbles';
const turn = Math.PI * 2;

export default defineEffect({
  id: 'shadow.submerged-rock',
  title: 'Underwater rock shadow',
  category: 'shadow',
  use: 'Place at the foot of a submerged boulder to cast its wavering shadow across a sunlit bed.',
  find: {
    en: ['dark underwater rock shadow', 'submerged boulder cast shadow', 'rock shade on seabed', 'rippling shadow in shallows'],
    zh: ['水下岩石暗影', '海底礁石投影', '浅水石影', '水波光斑'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 5, release: 0.55,
  extent: 3.7, extentMax: 4.4, center: [0.45, -0.15],
  kind: 'shadow', objects: ['bed', 'stone'],
  params: {
    radius: { default: 1, min: 0.72, max: 1.2, about: 'Half-width of the rock and scale of its projection.' },
    height: { default: 1.08, min: 0.62, max: 1.54, about: 'Height of the stationary rock above the bed.' },
    length: { default: 1.48, min: 0.68, max: 1.94, about: 'Sideways reach of the shadow in stone radii.' },
    depth: { default: 0.94, min: 0.48, max: 1.18, about: 'Forward reach of the shadow on the ground.' },
    sway: { default: 0.21, min: 0, max: 0.38, about: 'Sideways swing of the light, 0 for a steady bearing.' },
    ripple: { default: 0.84, min: 0, max: 1, about: 'Refraction at the edge of the shadow, 0 for still edges.' },
    wash: { default: 0.85, min: 0, max: 1, about: 'Strength of the caustic net, 0 for dry stone.' },
    bubbles: { default: 5, min: 0, max: 10, about: 'Air bubbles released per second, 0 for none.' },
    growth: { default: 0.16, min: 0, max: 1, about: 'How much the cast lengthens as the light sinks, 0 for constant length.' },
  },
  variants: {
    sunset: {
      about: 'A fixed ochre rock throws a lengthening shadow as the evening sun sinks.',
      colors: ['#d78742', '#583449', '#ffce76'], speed: 0.55,
      params: { growth: 1, sway: 0, wash: 0, ripple: 0, length: 1.94, depth: 0.78, height: 1.34, bubbles: 0 },
      parts: { bed: { colors: ['#efa24d', '#b65a36', '#ffb85d'] } },
    },
    lagoon: {
      about: 'A low stone in clear turquoise shallows catches a bright net of light.',
      colors: ['#24c2bc', '#144e72', '#bbfff0'],
      params: { height: 0.71, depth: 0.63, length: 0.9, sway: 0.33, wash: 1 },
    },
    trench: {
      about: 'A tall basalt outcrop casts a broad, nearly still shadow in deep water.',
      colors: ['#39649c', '#161937', '#72a5cf'], speed: 0.72,
      params: { height: 1.51, depth: 1.17, sway: 0.06, wash: 0.2, ripple: 0.28 },
    },
    moonlitLedge: {
      about: 'A broad, low shelf of rock casts a short silver-blue shadow in calm moonlight.',
      colors: ['#8fa9d6', '#1a2748', '#d6e4ff'], speed: 0.5,
      params: { radius: 1.17, height: 0.7, length: 1.9, depth: 0.74, sway: 0.06, ripple: 0.34, wash: 0.45, bubbles: 1, growth: 0 },
      parts: { bed: { colors: ['#3e5f8f', '#152543', '#8faed8'] } },
    },
  },
  build(fx) {
    const { radius, height, length, depth, sway, ripple, wash, growth, bubbles } = fx.p as Record<Control, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const lean = fx.rand.next() * 0.3 - 0.15;
    const start = fx.rand.next() * turn;
    const motion = fx.reduced ? 0.2 : 1;
    const phase = (u: number) => start + (fx.reduced ? 0.22 * Math.sin(turn * u) : turn * u);
    const close = { size: keys([0, 1], [0.38, 0.74], [0.82, 0]) };
    // The low sun spends most of a cycle descending, with a shorter return to midday.
    const reach = (u: number) => {
      const day = u < 0.8 ? u / 0.8 : (1 - u) / 0.2;
      return length * (1 - growth * motion * 0.4 * (1 + Math.cos(Math.PI * day)))
        + motion * sway * Math.sin(turn * u + start);
    };
    fx.shape(shoal, {
      name: 'bed', space: 'ground', size: [2.98 * r, 1.86 * r],
      color: fx.recoloured('bed') ? 'primary' : 'accent', color2: 'secondary',
      color3: fx.recoloured('bed') ? 'accent' : 'core', glow: 0, close,
      p: { phase: wash || ripple ? phase : start, wash, ripple: ripple * motion },
    });
    fx.shape(projectedRock, {
      name: 'shadow', space: 'ground', size: [3.25 * r, 1.7 * r],
      color: fx.recoloured('shadow') ? 'secondary' : 'dark', color2: 'primary', glow: 0, close,
      p: { lean, phase, reach, depth, ripple: ripple * motion, shade: fx.look.solid ? 1 : 0.94 },
    });
    fx.shape(reefStone, {
      name: 'stone', size: [1.08 * r, 1.28 * r * height],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close,
      p: { lean, phase, wash },
    });
    fx.sprites({
      name: 'bubbles', sprite: 'ring', rate: bubbles * fx.intensity, life: [0.68, 1],
      from: { shape: 'point', at: [-0.99 * r, 0.25 * r] }, speed: [0.07, 0.38], gravity: -3 * r,
      size: [0.06 * r, 0.12 * r], sizeOver: keys([0, 0], [0.2, 0.86], [0.73, 1], [1, 0]),
      color: ['accent', 'core'], glow: 0.12, close: { size: keys([0, 1], [0.34, 0]) },
    });
    fx.sound('water', { loop: true, volume: 0.14 * wash });
  },
});
