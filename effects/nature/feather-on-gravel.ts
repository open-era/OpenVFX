import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { gravelFeather, pebbleBank } from '../../shapes/feather-on-gravel.ts';

const duration = 3.6;
const smooth = (u: number) => ease.smooth(clamp01(u));

export default defineEffect({
  id: 'nature.feather-on-gravel',
  title: 'Grey feather settling on gravel',
  category: 'nature',
  use: 'Place at the landing spot when a single loose feather drifts down and settles among small stones.',
  find: {
    en: ['grey feather drifting to gravel', 'single gray feather landing', 'bird feather floats down', 'quill settling on pebbles'],
    zh: ['灰色羽毛飘落在碎石上', '一根羽毛缓缓落地', '羽毛落在石子上'],
  },
  events: ['item.drop'],
  kind: 'debris', objects: ['gravel'], timing: 'once', duration,
  extent: 1.72, extentMax: 2.26, center: [0, 1],
  params: {
    length: { default: 0.87, min: 0.61, max: 1.08, about: 'Half length from the base of the quill to the tip.' },
    breadth: { default: 0.93, min: 0.66, max: 1.18, about: 'Fullness of the two sides of the feather.' },
    drift: { default: 0.62, min: 0.16, max: 0.93, about: 'Sideways travel on each sweep through the air.' },
    height: { default: 2.06, min: 1.4, max: 2.37, about: 'Release height above the stones.' },
    flight: { default: 0.68, min: 0.52, max: 0.76, about: 'Share of the play before the feather touches down.' },
    splits: { default: 7, min: 4, max: 11, about: 'Spacing frequency of the cuts between the barbs.' },
    stones: { default: 11, min: 7, max: 16, about: 'Number of gravel pieces across the landing patch.' },
  },
  variants: {
    down: { about: 'A short fluffy feather wafts in a wide arc over fine grit.', params: { length: 0.62, breadth: 1.18, drift: 0.91, stones: 16 }, speed: 0.85 },
    raven: { about: 'A long dark pinion drops almost straight onto coarse gravel.', colors: ['#4c5372', '#202039', '#8186aa', '#c2bed8'], params: { length: 1.07, breadth: 0.72, drift: 0.21, flight: 0.54, stones: 7 } },
    jay: { about: 'A blue feather rocks slowly down from a high perch.', colors: ['#55bbfd', '#183f86', '#acd9f6', '#f2faff'], params: { height: 2.36, splits: 10, flight: 0.75 }, speed: 0.78 },
  },
  build(fx) {
    const { length, breadth, drift, height, flight, splits, stones } = fx.p as Record<'length' | 'breadth' | 'drift' | 'height' | 'flight' | 'splits' | 'stones', number>;
    const k = Math.pow(fx.intensity, 0.22);
    const calm = fx.reduced ? 0.28 : 1;
    const phase = fx.rand.range(-0.55, 0.55);
    const hand = fx.rand.sign();
    const turns = fx.rand.range(1.32, 1.62);
    const rest = fx.rand.range(0.055, 0.14);
    const pull = fx.look.gravity - fx.look.lift * 0.04;
    const rate = Math.sqrt(Math.abs(pull));
    const air = (u: number) => clamp01(u * rate / flight);
    const wave = (u: number) => phase + turns * 2 * Math.PI * u / flight;
    const release = (u: number) => 1 - smooth((u - 0.845) / 0.14);
    const entry = (u: number) => smooth(u / 0.085);
    const airborne = (u: number) => 1 - smooth((air(u) - 0.68) / 0.32);
    const slide = (u: number) => calm * (hand * drift * Math.sin(wave(u)) * airborne(u)
      + 0.39 * Math.tanh(fx.look.wind / 10) * smooth(u / flight));
    const rise = (u: number) => {
      const t = air(u);
      const descent = t - 0.052 * Math.sin(4 * Math.PI * t);
      return height * (fx.reduced ? 0.45 : 1) * (1 - Math.sign(pull) * descent);
    };
    const face = (u: number) => breadth * (0.84 + calm * (0.14 + 0.26 * Math.sin(wave(u) * 1.8)) * airborne(u));
    const base = (u: number) => 0.21 * length * k * face(u) * release(u);
    const turn = (u: number) => rest + calm * hand * 0.5 * Math.cos(wave(u)) * airborne(u);
    const body = (u: number) => length * k * entry(u) * release(u);
    const contact = (u: number) => smooth(1 - rise(u) / height);
    const patch = (u: number) => smooth(u / 0.065) * (1 - smooth((u - 0.88) / 0.105));
    fx.shape(pebbleBank, {
      name: 'gravel', dur: duration, pos: [0, -0.04], size: [u => 1.51 * k * patch(u), u => 0.36 * k * patch(u)],
      color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
      p: { count: Math.round(stones), tint: fx.recoloured('gravel') ? 1 : 0 },
    });
    fx.shape(disc, {
      name: 'shadow', dur: duration, pos: u => [slide(u) * 0.92 + 0.065, 0.022],
      size: [u => body(u) * (0.32 + 0.5 * contact(u)), u => body(u) * 0.108 * breadth],
      color: 'dark', color2: 'dark', glow: 0, alpha: u => 0.09 + 0.4 * contact(u),
      p: { hole: -0.1, radius: 0.85, bloom: 0 },
    });
    for (const name of ['vane', 'quill'] as const) {
      fx.shape(gravelFeather, {
        name, dur: duration, pos: u => [slide(u), base(u) + rise(u)], rot: turn,
        size: [body, u => 0.78 * body(u)], glow: 0,
        color: name === 'quill' && !fx.recoloured(name, true) ? 'core' : 'primary', color2: 'secondary', color3: 'accent',
        p: { face, bend: u => 0.15 + 0.09 * calm * Math.sin(wave(u)) * airborne(u),
          quill: name === 'quill' ? 1 : 0, tint: fx.recoloured(name) ? 1 : 0, splits },
      });
    }
    fx.sound('whoosh', { at: duration * flight * 0.28, volume: 0.075, pitch: 1.54 });
    if (pull > 0 && flight < rate) fx.signal('land', duration * flight / rate);
  },
});
