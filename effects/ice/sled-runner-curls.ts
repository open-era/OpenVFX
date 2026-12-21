import { defineEffect, ease, fade } from '../../core/index.ts';

export default defineEffect({
  id: 'ice.sled-runner-curls',
  title: 'Sled runner ice curls',
  category: 'ice',
  use: 'Place at the middle of a skid where a sled runner travelling right planes curls off hard ice.',
  find: {
    en: ['sled scraping up ice curls', 'sled runner ice shavings', 'toboggan scraping ice', 'curled ice peeling from a runner track', 'bobsled skid'],
    zh: ['雪橇刮起冰卷', '雪橇滑板刨冰', '冰面滑痕', '卷曲的冰屑'],
  },
  events: ['dash'],
  timing: 'once', duration: 1.15, elemental: true,
  extent: 1.94, extentMax: 2.6, center: [0, 0.36],
  kind: 'peel', objects: [],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of strips cut along the groove.' },
    length: { default: 3.1, min: 2.3, max: 3.8, about: 'Length of the runner score.' },
    radius: { default: 0.39, min: 0.23, max: 0.46, about: 'Outside radius of a rolled shaving.' },
    width: { default: 0.19, min: 0.08, max: 0.25, about: 'Breadth of the freshly peeled ice.' },
    turns: { default: 1.52, min: 0.87, max: 1.75, about: 'Turns in each spiral before it breaks.' },
    travel: { default: 0.46, min: 0.32, max: 0.54, about: 'Seconds the runner takes to cut the groove.' },
    chips: { default: 6, min: 2, max: 10, about: 'Small splinters kicked out per cut.' },
  },
  variants: {
    racing: { about: 'A fast runner leaves fine, tight coils over a long skid.', params: { count: 6, length: 3.8, width: 0.08, radius: 0.24, travel: 0.32 }, speed: 1.2 },
    deepCut: { about: 'A loaded sled prises up three thick rolls of blue ice.', params: { count: 3, radius: 0.46, width: 0.19, travel: 0.54, chips: 9 }, colors: ['#75cfff', '#2860bc', '#c6fbff'] },
    brittle: { about: 'Short open hooks snap into a dense shower of splinters.', params: { turns: 0.87, chips: 10, length: 2.4, radius: 0.27 }, particleSize: 1.4, speed: 1.1 },
  },
  build(fx) {
    const { count, length, radius, width, turns, travel, chips } = fx.p as Record<
      'count' | 'length' | 'radius' | 'width' | 'turns' | 'travel' | 'chips', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(count * (calm ? 0.7 : 1)));
    const span = length * k;
    const track = (s: number) => span * (s - 0.5);
    const cutTime = travel + 0.52;
    const groove = fade(0.05, 0.48);
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'groove', space: 'ground', dur: cutTime, segments: 16,
        path: s => [track(s), side * width * k * 0.52],
        head: u => Math.min(1, u * cutTime / travel),
        tail: u => Math.max(0, (u - 0.51) / 0.49) ** 1.7,
        width: u => width * k * (side < 0 ? 0.54 : 0.32) * groove(u),
        taper: s => Math.sin(Math.PI * s) ** 0.38,
        color: side < 0 ? ['secondary', 'primary', 'secondary'] : ['primary', 'accent', 'core'],
      });
    }

    for (let i = 0; i < n; i++) {
      const place = (i + 0.73 + 0.12 * fx.rand.next()) / n;
      const at = travel * place;
      const x = track(place);
      const r = radius * k * (i % 2 ? 0.73 : 1.05) * (0.9 + 0.2 * fx.rand.next());
      const sweep = 2 * Math.PI * turns * (0.92 + 0.14 * fx.rand.next());
      const dur = 0.48 + 0.09 * fx.rand.next();
      const breadth = Math.min(width * k, 0.62 * r);
      const tilt = 0.18 + fx.rand.next() * 0.34;
      const swell = fade(0.13, 0.37);
      // The strip starts tangent to the cut, then winds inwards. Its root
      // shears away first, leaving a sliver of the inner lip at the end.
      for (const lip of [false, true]) {
        fx.ribbon({
          name: 'curls', at, dur, segments: 36,
          path: (s, u) => {
            const angle = sweep * s;
            const roll = r * (1 - 0.78 * s) + (lip ? breadth * 0.28 * (1 - s) : 0);
            const back = tilt * r * (calm ? 0.35 : 1) * u;
            const y = r - Math.cos(angle) * roll;
            return [x - r * 0.24 * s - Math.sin(angle) * roll - tilt * y - back, y * (1.1 + 0.35 * u)];
          },
          head: u => ease.outCubic(Math.min(1, u / (calm ? 0.76 : 0.57))),
          tail: u => Math.max(0, (u - 0.48) / 0.52) ** 1.6,
          width: u => breadth * (lip ? 0.23 : 1) * swell(u),
          taper: s => (1 - 0.45 * s) * (0.83 + 0.17 * Math.cos(s * sweep * 2)),
          color: lip ? ['accent', 'core', 'accent'] : ['secondary', 'primary', 'accent', 'secondary', 'primary'],
          glow: lip ? 0.38 : 0.05,
        });
      }
      // A second, smaller fracture at the crest breaks the roll into chips.
      const crest = Math.PI / sweep;
      const height = r * (2 - 0.78 * crest);
      const snap = 0.48 + 0.52 * crest ** (1 / 1.6);
      const crestX = x - r * 0.24 * crest - tilt * height - tilt * r * (calm ? 0.35 : 1) * snap;
      const chipLife = Math.min(0.25, fx.duration - at - dur * snap - 0.025);
      fx.sprites({
        name: 'splinters', sprite: 'shard', at: at + dur * snap, count: 0.65 * chips * fx.intensity,
        from: { shape: 'box', at: [crestX, height * (1.1 + 0.35 * snap)], w: 0.85 * r, h: 0.2 * r },
        life: [chipLife * 0.64, chipLife], dir: 2.35, spread: 2.5, speed: [0.6 * k, (calm ? 1 : 2.2) * k],
        gravity: 15 * k, drag: 1.2, spin: [-6, 6], size: [0.038 * k, 0.075 * k], aspect: [1.2, 1.9],
        sizeOver: fade(0.08, 0.66), color: ['accent', 'core', 'primary'], glow: 0.18,
      });
      fx.sprites({
        name: 'splinters', sprite: 'shard', at, count: chips * fx.intensity, emit: 0.07,
        from: { shape: 'point', at: [x, 0.02 * k] }, life: [0.18, 0.38],
        dir: 2.05, spread: 1.12, speed: [1.4 * k, (calm ? 2 : 3.9) * k], gravity: 10 * k, drag: 1.6,
        size: [0.031 * k, 0.073 * k], aspect: [1.1, 2.1], spin: [-8, 8], sizeOver: fade(0.08, 0.56),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.24,
      });
    }
    fx.sound('hit', { at: travel * 0.12, volume: 0.34, pitch: 1.5 });
    fx.feel({ shake: 0.035 });
  },
});
