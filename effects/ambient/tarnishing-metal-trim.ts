import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { metalTrim } from '../../shapes/metal-trim.ts';

type Params = 'width' | 'height' | 'flutes' | 'tarnish' | 'onset' | 'soak' | 'grain' | 'glints' | 'bloom' | 'flakeSize';

// One period is 6 s: whole drawings at 15 fps (90) and 12 fps (72).
const PERIOD = 6;
const RELEASE = 0.5;
const HALF = 0.96;

export default defineEffect({
  id: 'ambient.tarnishing-metal-trim',
  title: 'Tarnishing metal trim',
  category: 'ambient',
  use: 'Place along a rail, door lintel or cabinet edge as polished metal trim slowly clouds with verdigris, loses its glints and sheds fine flakes.',
  find: {
    en: ['metal trim slowly tarnishing', 'tarnishing brass trim', 'verdigris creeping over moulding', 'metal rail losing its shine', 'oxidised decorative trim'],
    zh: ['金属饰边缓慢失去光泽', '黄铜饰条生锈', '铜绿在饰边上蔓延', '氧化的金属线脚'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.4,
  extentMax: 3.05,
  kind: 'creep',
  objects: ['trim'],
  params: {
    width: { default: 2.2, min: 1.6, max: 2.8, about: 'Half-length of the trim strip in units.' },
    height: { default: 0.58, min: 0.4, max: 0.78, about: 'Half-height of the trim strip in units.' },
    flutes: { default: 7, min: 4, max: 11, about: 'Number of raised beads along the flat of the trim.' },
    tarnish: { default: 0.78, min: 0.35, max: 1, about: 'Share of the trim the patina reaches at its fullest.' },
    onset: { default: 0.1, min: 0.03, max: 0.28, about: 'Share of the cycle clean metal holds before the patina starts.' },
    soak: { default: 0.55, min: 0.3, max: 0.68, about: 'Share of the cycle the patina takes to spread across the trim.' },
    grain: { default: 7, min: 3.5, max: 12, about: 'Size of the patina blotches: larger numbers give finer spots.' },
    glints: { default: 6, min: 2, max: 8, about: 'Number of polished glint stars twinkling on the trim.' },
    bloom: { default: 12, min: 4, max: 20, about: 'Verdigris flakes shed from the trim per second.' },
    flakeSize: { default: 0.085, min: 0.06, max: 0.105, about: 'Half-width of each shed flake.' },
  },
  variants: {
    heavyVerdigris: {
      about: 'A heavily corroded brass trim that tarnishes almost completely and sheds a thick fall of green flakes.',
      colors: ['#d8b866', '#6e4518', '#3f9b74'],
      params: { tarnish: 1, grain: 5, bloom: 19, flakeSize: 0.1, flutes: 6 },
    },
    cleanChrome: {
      about: 'A pale chrome strip that only lightly spots with brown tarnish and keeps most of its shine.',
      colors: ['#cfd8e0', '#5a6b7d', '#8a5a2a'],
      params: { tarnish: 0.42, grain: 10, glints: 8, bloom: 5, flakeSize: 0.06 },
      speed: 0.8,
    },
    quickBloom: {
      about: 'A short rail that clouds over quickly and drops many flecks, for a sudden puff of decay.',
      params: { width: 1.8, flutes: 5, onset: 0.04, soak: 0.32, bloom: 20, flakeSize: 0.095 },
      speed: 1.4,
    },
    plainRail: {
      about: 'A short plain rail with five broad beads that tarnishes quietly with no glints or falling flakes.',
      params: { width: 1.7, height: 0.46, flutes: 4, tarnish: 0.62 },
      parts: { glints: { off: true }, flakes: { off: true } },
    },
  },
  build(fx) {
    const { width, height, flutes, tarnish, onset, soak, grain, glints, bloom, flakeSize } = fx.p as Record<Params, number>;
    const seed = fx.rand.next();
    const size = width / HALF;
    const thick = height / size;
    const end = Math.min(0.84, onset + soak);
    const holdEnd = Math.max(end + 0.02, 0.86);
    const front = (u: number): number => {
      if (u <= onset) return 0;
      if (u < end) return ease.smooth((u - onset) / Math.max(1e-4, end - onset));
      if (u <= holdEnd) return 1;
      return 1 - ease.smooth((u - holdEnd) / Math.max(1e-4, 1 - holdEnd));
    };
    const close = { size: keys([0, 1], [0.2, 0.94], [0.85, 0.3], [1, 0]) };
    const count = Math.round(glints);
    const shared = { thick, flutes: Math.round(flutes), cover: tarnish, grain, seed, front, glint: count };
    fx.shape(metalTrim, {
      name: 'trim', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...shared, layer: 0 },
    });
    fx.shape(metalTrim, {
      name: 'patina', size, close, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { ...shared, layer: 1 },
    });
    fx.shape(metalTrim, {
      name: 'glints', size, close, color: 'core', color2: 'primary', color3: 'accent', glow: 0.6,
      p: { ...shared, layer: 2 },
    });
    fx.sprites({
      name: 'flakes', sprite: 'shard', rate: bloom * fx.intensity,
      life: [0.5, 1],
      from: { shape: 'box', w: width * 1.72, h: height * 0.55, at: [0, -height * 0.3] },
      dir: -Math.PI / 2, spread: 0.9, speed: [0.1, 0.35], gravity: 1.4, drag: 0.5,
      size: [flakeSize * 0.85, flakeSize * 1.5], sizeOver: (u) => 1 - 0.35 * u,
      aspect: [1.1, 2.1], rot: [-3.14, 3.14], spin: [-2, 2],
      color: ['accent', 'core', 'secondary'], alphaOver: fade(0.08, 0.35), glow: 0.3,
      close: { size: (e) => Math.max(0, 1 - e * 3) },
    });
    fx.sound('hiss', { at: PERIOD * onset, volume: 0.14, pitch: 0.7 });
  },
});
