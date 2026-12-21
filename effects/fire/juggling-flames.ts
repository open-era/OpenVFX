import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { tossedFlame } from '../../shapes/tossed-flame.ts';

type Controls = 'span' | 'height' | 'radius' | 'flight' | 'trail' | 'width' | 'sparks';

function cascade(fx: Fx<Controls>) {
  const { span, height, radius, flight, trail, width, sparks } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const close = {
    size: keys([0, 1], [0.27, 0.76], [0.76, 0]),
    alpha: keys([0, 1], [0.36, 1], [0.68, 0]),
  };
  const heat = Math.sqrt(fx.intensity);
  const hand = span * 0.39;
  const phase = fx.rand.range(0.04, 0.16);

  // One period holds six throws. Each flame crosses twice, with a short
  // outside-to-inside scoop below hand level between parabolas.
  for (let i = 0; i < 3; i++) {
    const offset = phase + i * 2 / 3;
    const apex = height * fx.rand.range(0.96, 1.04);
    const flicker = fx.rand.next() * TAU;
    const r = radius * heat * fx.rand.range(0.94, 1.06);
    const clock = (u: number) => calm ? 0.13 + i * 2 / 3 + 0.014 * Math.sin(TAU*u + flicker) : 2*u + offset;
    const point = (t: number): [number, number] => {
      const n = Math.floor(t);
      const dir = n % 2 === 0 ? 1 : -1;
      const a = t - n;
      if (a < flight) {
        const p = a / flight;
        return [dir * ((span + hand)*p - hand), 4 * apex * p * (1-p)];
      }
      const p = (a - flight) / (1 - flight);
      return [dir * (span + (hand - span) * p*p*(3-2*p)), -0.18 * apex * Math.sin(Math.PI*p)];
    };
    const path = (s: number, u: number) => point(clock(u) - trail * (1-s));
    const segments = Math.ceil(16 + 7 * trail / (1 - flight));
    fx.ribbon({ name: 'arcs', path, segments, close,
      width: width * heat, taper: s => s ** 0.72,
      color: ['secondary', 'secondary', 'primary', 'accent'], glow: 0.55 });
    fx.ribbon({ name: 'filaments', path, segments, close,
      width: width * heat * 0.34, taper: s => s * (1.2 - 0.2*s),
      color: ['primary', 'accent', 'core'], glow: 0.85 });
    fx.shape(tossedFlame, { name: 'flames', close,
      pos: u => {
        const [x, y] = point(clock(u));
        return [x, y + 0.23*r];
      },
      size: u => r * (1 + (calm ? 0.02 : 0.057) * Math.sin(TAU*6*u + flicker)),
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.42,
      p: {
        beat: u => flicker + TAU * (calm ? 1 : 8) * u,
        bend: u => (point(clock(u) - 0.055)[0] - point(clock(u))[0]) * 0.84,
      },
    });
  }

  // Each outside catch sheds a few loose coals while the next throw rises.
  if (!calm) {
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const at = ((flight - phase + i/3) % 2) * fx.duration / 2;
      fx.sprites({ name: 'embers', at, count: sparks * fx.intensity, from: { shape: 'point', at: [side * span, 0] },
        sprite: 'spark', life: [0.26, 0.46], dir: Math.PI/2 + side*0.46, spread: 1.65,
        speed: [1.35, 3.35], gravity: 5.4, drag: 1.6, size: [0.055, 0.096], aspect: [1.25, 2.3],
        sizeOver: u => 1 - u*u, color: ['core', 'accent', 'primary', 'secondary'], glow: 0.82,
        close: { size: keys([0, 1], [0.33, 0]) } });
    }
  }
  fx.sound('whoosh', { volume: 0.32, pitch: 1.32 });
  fx.sound('rain', { loop: true, volume: 0.13, pitch: 0.8 });
  fx.sound('pop', { when: 'stop', volume: 0.22, pitch: 0.88 });
}

export default defineEffect({
  id: 'fire.juggling-flames', category: 'fire', title: 'Juggling flames',
  use: 'Play midway between a performer’s hands to juggle three flames in alternating crossing arcs.',
  find: {
    en: ['juggling flames in rising arcs', 'fireball juggling', 'crossing flame tosses', 'three ball fire cascade', 'juggler throwing fire from hand to hand'],
    zh: ['抛接火球', '火焰杂耍', '交叉上升的火焰弧线', '三球杂技', '双手轮流抛火球'],
  },
  events: ['fire.burn'], kind: 'flame', objects: [], elemental: true,
  timing: 'loop', duration: 3, release: 0.48, center: [0, 1.18], extent: 2.38, extentMax: 3.3,
  params: {
    span: { default: 1.52, min: 1.1, max: 2.1, about: 'Distance from the midpoint to each outside catch.' },
    height: { default: 2.55, min: 1.65, max: 3.35, about: 'Height of the peaks above the hands.' },
    radius: { default: 0.56, min: 0.37, max: 0.68, about: 'Size of each fireball and its curling tips.' },
    flight: { default: 0.83, min: 0.73, max: 0.91, about: 'Share of each throw spent in the air before the scoop.' },
    trail: { default: 0.53, min: 0.23, max: 0.65, about: 'Fraction of a throw traced by each fiery tail.' },
    width: { default: 0.235, min: 0.12, max: 0.32, about: 'Width of the tail just behind a flame.' },
    sparks: { default: 8, min: 3, max: 16, about: 'Loose embers shaken off at each catch.' },
  },
  variants: {
    highWire: { about: 'Tall, slow throws leave long thin arcs above a narrow stance.', speed: 0.76, params: { height: 3.32, span: 1.15, width: 0.12, trail: 0.55 } },
    quickPass: { about: 'Fast low passes skim widely spaced hands.', speed: 1.38, params: { height: 1.68, span: 2, radius: 0.38, trail: 0.24 } },
    bonfire: { about: 'Broad amber flames spill showers of coals at each catch.', colors: ['#ff7621', '#c32816', '#ffdf54'], params: { radius: 0.63, width: 0.27, sparks: 16 } },
  },
  build: cascade,
  reduced: cascade,
});
