import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { windQuill } from '../../shapes/wind-quill.ts';

type Params = 'count' | 'radius' | 'height' | 'length' | 'turns' | 'flutter' | 'gustWidth' | 'split';

// Each track has a narrow waist and opens into a fan at the top of the gust.
function track(angle: number, level: number, radius: number, height: number): Vec2 {
  const span = radius * (0.78 + 0.17 * level + 0.09 * level * level);
  const x = span * Math.cos(angle);
  return [x + 0.2 * level, height * level + 0.32 * span * Math.sin(angle) + 0.12 * x];
}

function buildWhirl(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { count, radius, height, length, turns, flutter, gustWidth, split } = fx.p;
    const total = Math.min(15, Math.max(5, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.72 : 1))));
    const phase = TAU * fx.rand.next();
    const rate = TAU * Math.round(turns);
    const air = calm ? 0.15 : 1;
    const close = { size: keys([0, 1], [0.2, 0.84], [0.82, 0]) };
    const pixel = fx.look.theme.pixel > 0;

    for (let j = 0; j < 3; j++) {
      const start = phase + j * TAU / 3;
      const level = (j - 1) * 0.54;
      fx.ribbon({
        name: 'gusts', dur: fx.duration, segments: 28,
        path: (s, u) => {
          const sweep = calm ? 0.16 * Math.sin(TAU * u) : rate * u;
          return track(start + sweep + 2.5 * s, level + 0.35 * (s - 0.5), radius, height);
        },
        width: u => gustWidth * (0.82 + 0.18 * Math.sin(start + TAU * u)),
        taper: s => Math.sin(Math.PI * s) * (0.45 + s),
        color: ['secondary', 'primary', 'accent'], glow: 0.06,
        close: { size: keys([0, 1], [0.16, 0.8], [0.47, 0]), alpha: keys([0, 1], [0.32, 1], [0.48, 0]) },
      });
    }

    for (let i = 0; i < total; i++) {
      const small = i % 3 === 1;
      const name = small ? 'down' : 'flightFeathers';
      const offset = (i + 0.4 * fx.rand.next()) / total;
      const azimuth = phase + 2.4 * i + 0.35 * fx.rand.next();
      const orbit = radius * (0.74 + 0.32 * fx.rand.next());
      const reach = length * (small ? 0.62 : 1) * (0.86 + 0.28 * fx.rand.next());
      const lean = (fx.rand.next() - 0.5) * 0.8;
      const angle = (u: number) => azimuth + (calm ? 0.13 * Math.sin(TAU * u) : rate * u + 0.2 * Math.sin(TAU * u + azimuth));
      const progress = (u: number) => calm ? offset : (offset + u) % 1;
      const roll = (u: number) => Math.sin(TAU * u * (calm ? 1 : 4) + azimuth);
      fx.shape(windQuill, {
        name, dur: fx.duration, close,
        pos: u => track(angle(u), 2 * progress(u) - 1 + 0.07 * air * roll(u), orbit, height),
        size: u => {
          const h = progress(u);
          const open = calm ? 1 : Math.min(1, 9 * h, 9 * (1 - h));
          return reach * open * (1 - 0.16 * Math.sin(angle(u)));
        },
        rot: u => angle(u) + Math.PI / 2 + lean + flutter * air * roll(u),
        color: small ? 'accent' : 'primary', color2: 'secondary', color3: small ? 'primary' : 'accent',
        glow: 0,
        p: {
          bend: (i % 2 ? 1 : -1) * (0.15 + fx.rand.next() * 0.19),
          roll: u => (pixel ? 1.18 : 1) - 0.44 * air * flutter * Math.abs(roll(u)),
          shine: u => 0.5 + 0.5 * roll(u), dyed: fx.recoloured(name) ? 1 : 0, split,
        },
      });
    }
    fx.sound('whoosh', { volume: 0.34, pitch: 0.82 });
    fx.sound('rain', { loop: true, volume: 0.13, pitch: 1.36 });
    fx.sound('whoosh', { when: 'stop', volume: 0.24, pitch: 1.21 });
  };
}

export default defineEffect({
  id: 'wind.dark-feather-whirl', title: 'Dark feather whirl', category: 'wind',
  use: 'Place at the centre of a wind spell to send dark flight feathers spiralling up around a character.',
  find: {
    en: ['dark feathers whirling in wind', 'black feather vortex', 'raven plumes caught in an updraft', 'swirling crow feathers'],
    zh: ['黑羽旋风', '随风盘旋的黑色羽毛', '乌鸦羽毛飞舞', '羽毛涡流'],
  },
  events: ['ambient.dust'], kind: 'vortex', objects: [],
  timing: 'loop', duration: 4, release: 0.65, attack: 0.32, extent: 2.55, extentMax: 3.45,
  params: {
    count: { default: 12, min: 7, max: 15, about: 'Number of feathers riding the column of air.' },
    radius: { default: 1.8, min: 1.2, max: 2.35, about: 'Radius of the wide upper turn.' },
    height: { default: 1.48, min: 0.85, max: 2.05, about: 'Distance from the centre to the top of the updraft.' },
    length: { default: 0.59, min: 0.38, max: 0.72, about: 'Half the length of a full flight feather.' },
    turns: { default: 2, min: 1, max: 3, about: 'Whole revolutions per trip through the gust.' },
    flutter: { default: 0.56, min: 0.15, max: 1, about: 'How far the vanes rock and turn edge-on in the wind.' },
    gustWidth: { default: 0.084, min: 0.04, max: 0.14, about: 'Thickness of the three tapered wind strokes.' },
    split: { default: 0.68, min: 0.2, max: 0.95, about: 'Depth of the slits between groups of barbs.' },
  },
  variants: {
    squall: { about: 'A dense, fast column of short feathers for storm winds.', params: { count: 15, turns: 3, length: 0.46, height: 2, flutter: 0.94 } },
    nightWatch: { about: 'Long, slow circling plumes hover in a low ring around a sentry.', params: { turns: 1, height: 0.85, count: 10, length: 0.7, radius: 2.1 }, parts: { gusts: { off: true } } },
    kingfisher: { about: 'Teal and copper feathers spiral in a narrow shaft of air.', colors: ['#128aa6', '#173559', '#ff9f5b'], params: { radius: 1.25, height: 1.94, gustWidth: 0.08 } },
    silverDescent: { about: 'Silver feathers corkscrew slowly down a narrow column of air.', colors: ['#c4ccd2', '#6b7780', '#e9eff3'], reverse: true, speed: 0.75, params: { count: 7, radius: 1.25, height: 2, length: 0.67, turns: 3, flutter: 0.3, gustWidth: 0.085 } },
  },
  build: buildWhirl(false), reduced: buildWhirl(true),
});
