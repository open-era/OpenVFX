import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { strawSheaf } from '../../shapes/straw-sheaf.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function settle(fx: Builder, calm: boolean) {
  const { height, fan, spin, travel, count, spread, puffSize, sinkTime } = fx.p as Record<'height' | 'fan' | 'spin' | 'travel' | 'count' | 'spread' | 'puffSize' | 'sinkTime', number>;
  const force = calm ? 0.55 : 1;
  const roll = spin * force;
  const path = (u: number) => travel * force * (2 * u - 1);
  const bury = (u: number) => Math.max(0, (u - 0.09 - 0.42 * spin) / (0.91 - 0.42 * spin));
  const tilt = -0.05;
  const k = Math.sqrt(fx.intensity);
  const cloud = puffSize * k * (1 + 0.85 * fx.look.edge);

  fx.shape(strawSheaf, {
    name: 'straw', dur: sinkTime, size: 1.85, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      height, fan, travel: path,
      turn: u => tilt + force * 0.14 * Math.sin(9 * u) - roll * 2 * Math.PI * u,
      sink: u => 1.6 * bury(u) ** 1.55,
      lift: u => roll * 0.12 * Math.sin(Math.PI * u),
    },
  });
  // A narrow shifting lip marks where the stalks disappear into the ground.
  fx.ribbon({
    name: 'furrow', dur: sinkTime, color: ['secondary', 'accent', 'secondary'], glow: 0,
    path: (s, u) => [path(u) + (s - 0.5) * height * (0.74 + 0.4 * fan), -0.016 - 0.055 * Math.sin(Math.PI * s)],
    width: keys([0, 0.03], [0.24, 0.12], [0.78, 0.16], [1, 0]), taper: s => Math.sin(Math.PI * s),
  });
  for (let i = 0; i < 6; i++) {
    const t = 0.06 + i * 0.15;
    const side = i % 2 && travel < 0.55 ? 1 : -1;
    const x = path(t) + side * 0.16 * height;
    const at = t * sinkTime;
    const drift = side > 0 ? 0.38 : Math.PI - 0.38 - (i % 2) * travel * 0.46;
    fx.sprites({
      name: 'dust', sprite: 'puff', at, emit: 0.065, count: count * fx.intensity,
      life: [0.33, 0.56], dir: drift, spread: 0.48,
      speed: [1.2 * spread * force, 2.65 * spread * force], drag: 3.4, gravity: -0.62,
      size: [0.61 * cloud, cloud], sizeOver: keys([0, 0.24], [0.36, 1], [0.67, 0.85], [1, 0]),
      color: ['secondary', i % 2 ? 'primary' : 'accent', 'secondary'], alphaOver: fall(0.46), glow: 0,
    });
    fx.sprites({
      name: 'chaff', sprite: 'shard', at, count: count * 0.65 * fx.intensity,
      life: [0.29, 0.49], dir: side > 0 ? 0.9 : Math.PI - 0.9, spread: 0.56,
      speed: [1.65 * force, 3.1 * force], gravity: 9 * force, drag: 1.6,
      size: [0.027 * k, 0.052 * k], aspect: [2.1, 3.6], sizeOver: fall(0.53, ease.out),
      color: ['accent', 'primary', 'secondary'], glow: 0.1,
    });
  }
  fx.sound('hit', { at: 0.1, volume: 0.24 });
  fx.sound('hit', { at: sinkTime * 0.76, volume: 0.4 });
}

export default defineEffect({
  id: 'earth.sinking-straw',
  title: 'Sinking straw with dust puffs',
  category: 'earth',
  use: 'Place at the soil line where a bundle of straw sinks into loose earth and throws up dust and chaff.',
  find: {
    en: ['sinking straw with dust puffs', 'hay sheaf swallowed by soil', 'wheat stalks sinking', 'buried straw bundle', 'chaff and dust'],
    zh: ['稻草下沉扬尘', '麦捆陷入泥土', '草束沉入地面', '麦秸碎屑飞散'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.65,
  extent: 1.85, extentMax: 2.1,
  kind: 'vapour', objects: ['straw'],
  params: {
    height: { default: 1.12, min: 0.72, max: 1.26, about: 'Size of the tied sheaf at the surface.' },
    fan: { default: 1, min: 0.58, max: 1.34, about: 'How far the ends of the stalks splay apart.' },
    spin: { default: 0.08, min: 0, max: 1, about: 'Turns before burial, with 0 for no spin.' },
    travel: { default: 0.08, min: 0, max: 0.76, about: 'Half the trail length, with 0 for sinking in place.' },
    count: { default: 5, min: 2, max: 9, about: 'Dust clouds and proportional loose chaff per burst.' },
    spread: { default: 1, min: 0.5, max: 1.38, about: 'Outward throw of the dust.' },
    puffSize: { default: 0.17, min: 0.1, max: 0.24, about: 'Radius of the largest billows at full bloom.' },
    sinkTime: { default: 1.06, min: 0.78, max: 1.23, about: 'Seconds until the last stalk slips below the soil.' },
  },
  variants: {
    muddyTumble: {
      about: 'Splayed straw tumbles end over end across mud, kicking up flecks of wet earth.',
      colors: ['#daa747', '#ac762e', '#ffe399'],
      params: { spin: 1, travel: 0.76, height: 0.85, fan: 1.34, count: 8, spread: 0.5, puffSize: 0.16, sinkTime: 1.23 },
      parts: {
        furrow: { colors: ['#38251e', '#996848', '#493025'], size: 2 },
        dust: { colors: ['#573a28', '#895838', '#483127'] },
        chaff: { colors: ['#f1c566', '#b37e30', '#805135'], size: 2 },
      },
    },
    spinningTrail: { about: 'A tumbling golden sheaf leaves a trail of dusty curls behind it.', colors: ['#efb54a', '#97512e', '#ffe69e'], params: { spin: 1, travel: 0.76, height: 0.86, spread: 0.65, sinkTime: 1.23 } },
    quicksand: { about: 'An upright bundle drops straight into a thick bank of ochre dust.', colors: ['#d38c42', '#914925', '#ffdc81'], params: { spin: 0, travel: 0, puffSize: 0.24, count: 9, sinkTime: 0.78 } },
    dryStubble: { about: 'A small fan of brittle stalks scatters chips in a thin haze.', params: { height: 0.74, fan: 1.3, count: 3, puffSize: 0.11, spread: 1.32 }, parts: { chaff: {} } },
    burstUp: {
      about: 'Loose golden straw stalks burst up from the struck soil in a quick spray.',
      colors: ['#e6ac36', '#a66a22', '#fff0b4'],
      params: { sinkTime: 1.1, height: 1.26, fan: 1.34, spin: 0, travel: 0, count: 9, spread: 1.38, puffSize: 0.1 },
      gravity: -1.2,
      intensity: 1.6,
      parts: {
        straw: { off: true },
        chaff: { sprite: 'triangle', colors: ['#ffe08a', '#e3aa3f', '#9b6626'], size: 2.2 },
        dust: { colors: ['#d9b86a', '#b58a3a', '#eee0b0'], density: 0.3, size: 0.65 },
        furrow: { colors: ['#8a6a3a', '#c9a45a', '#7a5a30'] },
      },
    },
  },
  build(fx) { settle(fx, false); },
  reduced(fx) { settle(fx, true); },
});
