import { defineEffect } from '../../core/index.ts';
import { paleVisitor, spiritChair } from '../../shapes/spirit-seat.ts';

function smooth(a: number, b: number, t: number) {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

export default defineEffect({
  id: 'summon.spirit-seat', title: 'Pale spirit glides into a seat', category: 'summon',
  use: 'Play at cushion height when a spectral guest floats in from the left to take an empty chair.',
  find: {
    en: ['pale spirit glides into seat', 'ghost sits down', 'apparition settles on a chair', 'ghostly guest takes a seat'],
    zh: ['苍白的幽灵飘入座位', '幽灵坐下', '鬼魂入座', '飘向椅子的灵体'],
  },
  events: ['spawn', 'spell.cast'], timing: 'once', duration: 2.8, elemental: true,
  center: [-0.91, 0.38], extent: 2.55, extentMax: 3.22, kind: 'figure', objects: ['chair'],
  params: {
    distance: { default: 2.38, min: 1.52, max: 2.96, about: 'Distance from the visitor to the chair at first sight.' },
    loft: { default: 0.84, min: 0.4, max: 1.35, about: 'Height of the glide above the seated pose.' },
    arrival: { default: 1.72, min: 1.32, max: 1.92, about: 'Seconds before the cushion yields to the spirit.' },
    size: { default: 1, min: 0.75, max: 1.18, about: 'Size of the visitor and its drifting sleeves.' },
    seat: { default: 1.5, min: 1.34, max: 1.74, about: 'Scale of the chair around its cushion.' },
    train: { default: 0.9, min: 0.36, max: 1.26, about: 'Length of the ghostly streamers in flight.' },
    count: { default: 12, min: 4, max: 24, about: 'Number of sparks shaken loose on contact.' },
  },
  variants: {
    shy: { about: 'A tiny guest slips into a tall chair with barely a stir.', params: { distance: 1.58, size: 0.75, seat: 1.72, loft: 0.44, count: 4 }, speed: 0.8 },
    moonlit: { about: 'A long blue wake sweeps high over a violet chair.', colors: ['#79dcff', '#5448a9', '#ffaed5', '#f0ffff'], params: { loft: 1.34, train: 1.24, arrival: 1.9 } },
    rush: { about: 'A large restless ghost swoops in fast and showers the seat with sparks.', params: { size: 1.16, distance: 2.9, arrival: 1.34, count: 24 }, speed: 1.2 },
  },
  build(fx) {
    const { distance, loft, arrival, size, seat, train, count } = fx.p as Record<'distance' | 'loft' | 'arrival' | 'size' | 'seat' | 'train' | 'count', number>;
    const dur = fx.duration;
    const phase = fx.rand.range(0, 2*Math.PI);
    const motion = fx.reduced ? 0.27 : 1;
    const t = (u: number) => u * dur / arrival;
    const fade = (u: number) => 1 - smooth(0.765, 0.965, u);
    const settle = (u: number) => smooth(0.76, 1.04, t(u));
    const press = (u: number) => motion * smooth(0.9, 1.01, t(u)) * (1 - 0.7*smooth(1.01, 1.14, t(u)));
    const scale = (u: number) => size * smooth(0.012, 0.14, u) * fade(u);
    const x = (u: number) => -distance * motion * (1 - smooth(0.05, 0.91, t(u)));
    const y = (u: number) => 0.55*scale(u) - seat*0.048*press(u)*fade(u) + loft*motion*(1 - smooth(0.54, 1, t(u))) *
      (0.68 + 0.32*Math.sin(t(u)*Math.PI) + 0.06*Math.sin(phase + 8*t(u)));
    const chair = (u: number) => seat * smooth(-0.08, 0.09, u) * (1 - smooth(0.815, 0.98, u));
    fx.shape(spiritChair, { name: 'chair', dur, pos: u => [0, 0.12 * chair(u)], size: chair,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { press: u => 0.048*press(u) } });

    // The last folds stream back in flight, then tuck under the seated figure.
    for (const side of [-1, 1]) {
      const curl = fx.rand.range(0.09, 0.16);
      const stream = (u: number) => motion * smooth(0.12, 0.45, t(u)) * (1 - smooth(0.69, 1.02, t(u)));
      const flight = arrival * 1.02;
      const age = (v: number) => v * flight / dur;
      fx.ribbon({ name: 'wisps', dur: flight, segments: 23, path: (s, v) => {
        const u = age(v);
        const back = (1-s) * stream(u);
        return [x(u) - 0.23*scale(u) - train*back,
          y(u) - scale(u)*(0.32+side*0.108) + back*(side*0.12+curl*Math.sin(7*s+phase+side+u*9))];
      }, width: v => 0.16*scale(age(v))*stream(age(v)), taper: s => Math.sqrt(s),
      color: ['accent', 'primary', 'core'], glow: 0.44 });
    }
    fx.shape(paleVisitor, { name: 'spirit', dur, pos: u => [x(u),y(u)], size: scale,
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.06,
      p: { sit: settle, flutter: u => phase + motion*11*u, lean: u => 0.28*motion*(1-settle(u)) } });
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'sparks', at: arrival - 0.04, sprite: 'mote', count: count*fx.intensity/2,
        from: { shape: 'point', at: [side*0.43*seat, 0.035] }, life: [0.3, 0.64],
        dir: side > 0 ? 0.68 : Math.PI-0.68, spread: 1.16, speed: [1.1*motion, 2.32*motion],
        gravity: -1.2*motion, drag: 2, size: [0.043, 0.086], sizeOver: u => 1-u*u,
        color: ['core', 'accent', 'primary'], glow: 0.65 });
    }
    fx.sound('whoosh', { at: 0.18, volume: 0.24, pitch: 0.84 });
    fx.sound('sweep', { at: arrival, volume: 0.2, pitch: 1.32 });
    fx.signal('seated', arrival);
  },
});
