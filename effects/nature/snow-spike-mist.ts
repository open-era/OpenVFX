import { defineEffect, fade, keys } from '../../core/index.ts';
import { snowFoot, snowNeedle, summitMist } from '../../shapes/snow-spike-mist.ts';

export default defineEffect({
  id: 'nature.snow-spike-mist', category: 'nature', title: 'Mist rising from a snow spike',
  kind: 'vapour', objects: ['spike', 'snowdrift'],
  use: 'Place at the foot of a frozen spike to release a continuous curling thread of mist from its snowy tip.',
  find: {
    en: ['mist rising from snow spike', 'cold vapour curling off an ice spire', 'snowy peak breathing fog', 'frost wisp from a frozen point'],
    zh: ['雪刺尖端升起的薄雾', '冰锥冒寒气', '雪峰飘起白雾', '冰尖上的冷雾'],
  },
  events: ['weather.fog'], elemental: true,
  timing: 'loop', duration: 4, release: 0.9,
  center: [0, 1.65], extent: 2.04, extentMax: 2.99,
  params: {
    spikeHeight: { default: 1.62, min: 1.12, max: 2.04, about: 'Height of the mist source above the foot of the spike.' },
    base: { default: 0.71, min: 0.45, max: 0.96, about: 'Half-width of the fluted ice at ground level.' },
    mantle: { default: 0.41, min: 0.25, max: 0.6, about: 'Fraction of the point covered in packed snow.' },
    height: { default: 1.86, min: 1.24, max: 2.38, about: 'Distance the vapour climbs above the tip.' },
    radius: { default: 0.82, min: 0.52, max: 1.12, about: 'Width scale of the spreading mist and detached tufts.' },
    curl: { default: 1, min: 0.32, max: 1.36, about: 'Sideways sweep of the rolling folds.' },
    rate: { default: 14, min: 6, max: 24, about: 'Tufts of cold mist lifted from the tip each second.' },
    buoyancy: { default: 1, min: 0.55, max: 1.22, about: 'Upward acceleration of loose frost and vapour relative to the plume.' },
  },
  variants: {
    iceNeedle: { about: 'A high thin spire breathes a straight thread of pale blue vapour.',
      colors: ['#77cef5', '#365899', '#acf3fa', '#f3feff'], params: { spikeHeight: 2.03, base: 0.45, radius: 0.54, curl: 0.36, rate: 7 } },
    snowVent: { about: 'A low, heavily buried point spills wide swirls of dense ground mist.',
      params: { spikeHeight: 1.14, base: 0.92, mantle: 0.59, radius: 1.1, height: 1.32, rate: 23, curl: 1.28 }, speed: 0.8 },
    polarNight: { about: 'Long violet streamers carry glittering frost high above a moonlit crest.',
      colors: ['#8a9bfa', '#413283', '#69ebed', '#f0f6ff'], params: { height: 2.34, buoyancy: 1.18, curl: 1.33, mantle: 0.28 }, speed: 0.67 },
  },
  build(fx) {
    const { spikeHeight, base, mantle, height, radius, curl, rate, buoyancy } = fx.p as Record<
      'spikeHeight' | 'base' | 'mantle' | 'height' | 'radius' | 'curl' | 'rate' | 'buoyancy', number>;
    const phase = fx.rand.next();
    const ridge = 0.26 * (fx.rand.next() - 0.5);
    const calm = fx.reduced;
    const wide = radius * Math.sqrt(fx.intensity);
    const rise = height * (calm ? 0.72 : 1);
    const thin = keys([0, 1], [0.3, 0.5], [0.61, 0]);
    const disperse = keys([0, 1], [0.23, 0.35], [0.39, 0]);
    const settle = keys([0, 1], [0.17, 1], [0.63, 0.27], [0.86, 0]);
    fx.shape(summitMist, {
      name: 'mist', pos: [0, spikeHeight + 0.43 * rise], size: [wide, 0.54 * rise],
      material: 'steam', color: 'core', color2: 'accent', color3: 'primary', glow: 0,
      p: { phase, curl: curl * (calm ? 0.36 : 1), cycles: calm ? 0 : 2, breadth: 1 },
      close: { p: { breadth: thin }, alpha: thin },
    });
    fx.sprites({
      name: 'tufts', sprite: 'puff', rate: rate * fx.intensity, from: { shape: 'point', at: [0, spikeHeight] },
      life: [0.8, 1], dir: 0, spread: 0, speed: [-0.31 * curl, 0.31 * curl], gravity: -1.71 * rise * buoyancy,
      spin: [-0.65, 0.65], rot: [-0.7, 0.7], aspect: [1.1, 1.75], size: [wide * 0.18, wide * 0.35],
      sizeOver: keys([0, 0.04], [0.49, 0.56], [0.81, 1.05], [1, 0]), alphaOver: fade(0.41, 0.48),
      material: 'steam', color: ['primary', 'accent', 'core'], alpha: fx.look.solid > 0 ? 0.13 : 0.6, glow: 0, close: { size: disperse },
    });
    fx.shape(snowNeedle, {
      name: 'spike', pos: [0, spikeHeight / 2], size: [base / 0.77, spikeHeight / 1.8],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0, material: 'ice',
      p: { mantle, ridge, stand: 1 }, close: { p: { stand: settle }, size: keys([0, 1], [0.84, 1], [0.86, 0]) },
    });
    fx.shape(snowFoot, {
      name: 'snowdrift', pos: [0, 0.09 * base], size: [1.55 * base, 0.4 * base],
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0, material: 'ice', close: { size: settle },
    });
    fx.sprites({
      name: 'frost', sprite: 'mote', rate: rate * 0.55 * fx.intensity, life: [0.64, 1],
      from: { shape: 'disc', at: [0, spikeHeight - 0.05], r: 0.09 * wide }, dir: 0, spread: 0,
      speed: [-0.67 * wide, 0.67 * wide], gravity: -1.18 * rise * buoyancy,
      size: [0.033, 0.067], sizeOver: keys([0, 0], [0.3, 1], [0.58, 0.86], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.26, close: { size: disperse },
    });
    fx.sound('whoosh', { loop: true, volume: 0.065 });
  },
});
