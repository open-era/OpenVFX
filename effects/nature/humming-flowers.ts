import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { hummingCorolla } from '../../shapes/humming-flowers.ts';

const tau = 2 * Math.PI;

export default defineEffect({
  id: 'nature.humming-flowers',
  title: 'Flowers swaying to a low hum',
  category: 'nature',
  use: 'Place at the centre of a flower bed to show a low note passing through the blooms in a slow wave.',
  find: {
    en: ['flowers swaying to low hum', 'blossoms nodding to music', 'resonating flower bed', 'wildflowers moving to a bass drone', 'humming garden'],
    zh: ['花朵随低鸣摇曳', '跟着音乐摆动的花丛', '低音共振花海', '嗡鸣的花园'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 4, release: 0.68,
  extent: 2.32, extentMax: 2.94,
  kind: 'wave', objects: ['stems', 'leaves', 'petals', 'centres'],
  elemental: true,
  params: {
    flowers: { default: 3, min: 2, max: 5, about: 'Number of flowers sharing the note.' },
    span: { default: 1.33, min: 1.02, max: 1.62, about: 'Distance from the middle to the outside blooms at rest.' },
    height: { default: 2.44, min: 1.95, max: 2.86, about: 'Height of the tallest stem from the roots.' },
    radius: { default: 0.67, min: 0.44, max: 0.78, about: 'Radius of a fully open flower.' },
    petals: { default: 6, min: 4, max: 9, about: 'Petals around each bright centre.' },
    leaf: { default: 0.66, min: 0.38, max: 0.86, about: 'Length of the pointed leaves.' },
    sway: { default: 0.42, min: 0.12, max: 0.62, about: 'How far the tallest flower bows to either side.' },
    beats: { default: 2, min: 1, max: 3, about: 'Complete sways in a four second phrase.' },
    amplitude: { default: 0.23, min: 0.08, max: 0.42, about: 'Height of the sound waves passing through the stems.' },
  },
  variants: {
    lullaby: { about: 'Two broad pink blossoms sway slowly to a quiet bedtime drone.',
      colors: ['#ff92be', '#7d4175', '#6accac', '#fff6b5'], volume: 0.55,
      params: { flowers: 2, span: 1.04, petals: 5, radius: 0.76, beats: 1, sway: 0.26 } },
    buttercups: { about: 'A close bank of small golden flowers bobs to a quicker rhythm.',
      colors: ['#ffcd38', '#b25129', '#69bd66', '#fff6ae'],
      params: { flowers: 5, petals: 5, height: 2.02, span: 1.59, radius: 0.5, beats: 3, leaf: 0.46 } },
    deepChord: { about: 'Tall violet starflowers bend deeply as a strong bass wave passes.',
      colors: ['#a789ff', '#4631aa', '#51e1d1', '#fff6ff'], pitch: 0.76,
      params: { flowers: 4, petals: 9, height: 2.8, sway: 0.6, amplitude: 0.41, span: 1.54 } },
  },
  build(fx) {
    const { flowers, span, height, radius, petals, leaf, sway, beats, amplitude } = fx.p as
      Record<'flowers' | 'span' | 'height' | 'radius' | 'petals' | 'leaf' | 'sway' | 'beats' | 'amplitude', number>;
    const n = Math.round(flowers);
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const calm = fx.reduced ? 0.16 : 1;
    const note = (u: number) => phase + tau * (fx.reduced ? 1 : Math.round(beats)) * u;
    const close = {
      size: keys([0, 1], [0.22, 0.92], [0.78, 0], [1, 0]),
      alpha: keys([0, 1], [0.42, 1], [0.74, 0], [1, 0]),
    };
    const root = -1.36;
    const reach = span + 0.82;

    // The same travelling phase bends the stems and the three harmonic traces across depth.
    for (let j = -1; j <= 1; j++) {
      fx.ribbon({
        name: 'hum', close, segments: 56, head: 1, tail: 0,
        path: (s, u) => {
          const x = reach * (2 * s - 1);
          const t = note(u) - x * 1.45 + j * 0.58;
          return [
            x * k,
            k * (-1.02 + j * 0.16 + amplitude * (0.5 + calm * 0.5) * (Math.sin(t) + 0.3 * Math.sin(2 * t))),
            k * (j * 0.56 + 0.24 * Math.cos(t)),
          ];
        },
        width: u => k * (j === 0 ? 0.088 : 0.054) * (1 + 0.2 * calm * Math.cos(note(u) * 2 + j)),
        taper: s => Math.sin(Math.PI * s) ** 0.55,
        color: j === 0 ? ['secondary', 'core', 'primary'] : ['primary', 'secondary', 'accent'], glow: 0.38,
      });
    }

    for (let i = 0; i < n; i++) {
      const side = 2 * i / (n - 1) - 1;
      const x = span * side;
      const tall = n > 3 ? 1 - 0.1 * Math.abs(side) - (i % 2 === 1 ? 0.29 : 0) : 1 - 0.23 * Math.abs(side);
      const h = height * tall * fx.rand.range(0.94, 1.03);
      const tilt = fx.rand.range(-0.34, 0.34);
      const delay = x * 0.66 + fx.rand.range(-0.14, 0.14);
      // Stagger flowers across depth into a small garden bed and let each stem sway gently along z too.
      const zRoot = k * (i % 2 === 1 ? -0.56 : 0.36 - 0.16 * side);
      const wave = (u: number) => note(u) - delay;
      const bend = (u: number) => sway * calm * tall * Math.sin(wave(u));
      const zBend = (u: number) => sway * calm * tall * 0.45 * Math.cos(wave(u));
      const breath = (u: number) => calm * Math.cos(2 * wave(u) - 0.5);
      const stem = (s: number, u: number): [number, number, number] => {
        const drift = bend(u) * s * s;
        return [
          k * (x * (0.7 + 0.3 * s) + drift + tilt * s * (1 - s)),
          k * (root + h * s - 0.42 * drift * drift),
          zRoot + k * zBend(u) * s * s,
        ];
      };
      fx.ribbon({ name: 'stems', path: stem, width: 0.093 * k, segments: 17, head: 1, tail: 0,
        taper: s => 1.1 - 0.5 * s, color: ['secondary', 'accent', 'primary'], glow: 0, close });
      for (const dir of [-1, 1]) {
        const joint = 0.29 + 0.1 * dir + fx.rand.range(-0.05, 0.05);
        const length = leaf * k * (dir === 1 ? 0.9 : 1) * (n > 3 ? 0.76 : 1);
        fx.ribbon({ name: 'leaves', close, head: 1, tail: 0, segments: 14,
          path: (s, u) => {
            const [bx, by, bz] = stem(joint, u);
            return [
              bx + length * s * (dir + bend(u) * 0.25),
              by + length * s * (1.18 - 0.6 * s + dir * 0.19 * bend(u)),
              bz + dir * length * 0.46 * s * (1 - 0.25 * s),
            ];
          },
          width: length * 0.4, taper: s => Math.sin(Math.PI * s) * (1.28 - 0.6 * s),
          color: ['secondary', 'accent', 'primary'], glow: 0,
        });
      }
      const pos = (u: number) => stem(1, u);
      const centrePos = (u: number): [number, number, number] => {
        const [tx, ty, tz] = stem(1, u);
        return [tx, ty, tz + 0.13 * k];
      };
      const spacing = 2 * span / (n - 1);
      const r = radius * k * (1 - 0.14 * Math.abs(side)) * Math.min(1, 0.35 + 0.49 * spacing);
      const size = (u: number) => r * (1 + 0.054 * breath(u));
      fx.shape(hummingCorolla, {
        name: 'petals', close, pos, size, facing: 'upright', rot: u => tilt - 0.55 * bend(u) - 0.16 * side,
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.03,
        p: { petals: Math.round(petals), open: u => 1 + 0.1 * breath(u) },
      });
      fx.shape(disc, {
        name: 'centres', close, pos: centrePos, facing: 'upright', size: u => r * (0.42 + 0.06 * breath(u)),
        color: 'accent', color2: 'core', glow: 0.24, p: { radius: 0.62, hole: -0.1, bloom: 0.45 },
      });
    }
    fx.sound('hum', { loop: true, pitch: 0.64, volume: 0.34 });
  },
});
