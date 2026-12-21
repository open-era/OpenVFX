import { defineEffect, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { pondPin } from '../../shapes/pond-pin.ts';

const tau = 2 * Math.PI;
const tip = (s: number) => Math.sin(Math.PI * s) ** 0.45;

export default defineEffect({
  id: 'water.accelerating-waypoint',
  title: 'Quickening pond waypoint ripples',
  category: 'water',
  use: 'Place at the pond surface when a nearby waypoint starts calling faster to guide the player in.',
  find: {
    en: ['pond waypoint ripples speed up', 'accelerating water marker', 'quickening lake beacon', 'faster concentric ripples around a map pin'],
    zh: ['池塘路标波纹加速', '水面导航点', '越来越快的涟漪', '湖面目标标记'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 3.2, extent: 2.35, extentMax: 3.1,
  kind: 'rings', objects: ['pin'], elemental: true,
  params: {
    radius: { default: 2.12, min: 1.45, max: 2.85, about: 'Distance a crest travels across the pond.' },
    count: { default: 7, min: 4, max: 9, about: 'Number of waves in the call.' },
    acceleration: { default: 0.66, min: 0.32, max: 0.82, about: 'How tightly the last beats bunch together.' },
    depth: { default: 0.42, min: 0.26, max: 0.72, about: 'Apparent depth of the water rings relative to their width.' },
    width: { default: 0.11, min: 0.068, max: 0.15, about: 'Thickness of each rolling lip.' },
    marker: { default: 0.65, min: 0.42, max: 0.88, about: 'Half-height of the waypoint pin.' },
    eye: { default: 0.31, min: 0.21, max: 0.4, about: 'Opening around the guiding star.' },
    chop: { default: 0.034, min: 0.012, max: 0.075, about: 'Unevenness of the water surface.' },
  },
  variants: {
    shallows: { about: 'A low, broad wake marks a ford viewed from the bank.', params: { depth: 0.26, radius: 2.8, marker: 0.49, chop: 0.06 } },
    urgent: { about: 'A tall pin calls in a quick train of close, heavy waves.', speed: 1.26, params: { marker: 0.87, count: 9, acceleration: 0.78, width: 0.12, radius: 1.65 } },
    stillPool: { about: 'Four fine, slow ripples spread over a quiet pool viewed from above.', speed: 0.8, params: { count: 4, depth: 0.7, width: 0.07, chop: 0.012, eye: 0.39 } },
  },
  build(fx) {
    const { radius, count, acceleration, depth, width, marker, eye, chop } = fx.p as Record<
      'radius' | 'count' | 'acceleration' | 'depth' | 'width' | 'marker' | 'eye' | 'chop', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const waves = Math.round(count);
    const phase = fx.rand.angle();
    const open = keys([0, 0], [0.07, 1], [0.81, 1], [0.87, 0.7], [0.92, 0], [1, 0]);
    // Equal steps in beat number, shorter intervals on the clock. Later waves
    // also cross the pond sooner, without overtaking the previous crest.
    const beat = (t: number) => 2.36 * t * (1 + acceleration * (1 - t));
    const pulse = (u: number) => {
      if (calm) return 0;
      const t = Math.min(1, u * fx.duration / 2.36);
      const a = 1 + acceleration;
      const step = (a - Math.sqrt(Math.max(0, a * a - 4 * acceleration * t))) / (2 * acceleration);
      return Math.sin(Math.PI * step * (waves - 1)) ** 2;
    };
    for (let i = 0; i < waves; i++) {
      const t = i / (waves - 1);
      const at = beat(t);
      const dur = 0.74 + (1 - t) * (0.88 * acceleration + Math.max(0, 6 - waves) * 0.16);
      fx.sound('pop', { at, volume: 0.1 + 0.08 * t, pitch: 0.85 + t * 0.65 });
      const arcs = calm && i % 2 === 1 ? 0 : 4;
      const skew = fx.rand.range(-0.23, 0.23);
      const reach = radius * k * (calm ? 0.55 + 0.24 * t : 1);
      const spread = (u: number) => calm ? 0.8 + 0.15 * u : 0.08 + 0.92 * u * (1.35 - 0.35 * u);
      const crest = (u: number) => width * k * Math.min(1, u * 9) * (1 - u ** 3) ** 1.25;
      // Long broken lips with a darker trough and short moving reflections.
      for (let j = 0; j < arcs; j++) {
        const angle = j * tau / 4 + skew + 0.05;
        const arc = tau / 4 - fx.rand.range(0.08, 0.23);
        const shine = fx.rand.range(0.12, 0.52);
        for (const layer of [0, 1, 2]) {
          fx.ribbon({
            name: layer === 0 ? 'troughs' : layer === 1 ? 'ripples' : 'reflections',
            space: 'ground', at, dur, segments: layer === 2 ? 4 : 9,
            width: u => crest(u) * (layer === 0 ? 1.65 : layer === 1 ? 0.92 : 0.62),
            taper: tip, glow: layer === 0 ? 0 : layer === 1 ? 0.22 : 0.6,
            color: layer === 0 ? 'secondary' : layer === 1 ? 'primary' : ['accent', 'core', 'accent'],
            path: (s, u) => {
              const v = layer === 2 ? shine + 0.32 * s + (calm ? 0 : 0.1 * u) : s;
              const a = angle + arc * v;
              const wobble = 0.72 * Math.sin(5 * a + phase + u) + 0.24 * Math.cos(9 * a - phase - u);
              const r = reach * spread(u) * (1 + chop * wobble) + (layer - 1) * crest(u) * 0.64;
              return [r * Math.cos(a), depth * r * Math.sin(a)];
            },
          });
        }
      }
    }
    const contact = (u: number) => k * open(u) * (0.41 + 0.14 * pulse(u));
    fx.shape(disc, {
      name: 'contact', space: 'ground', size: [contact, u => contact(u) * depth],
      color: 'primary', color2: 'core', p: { radius: 0.63, hole: -0.1 }, glow: 0.5,
    });
    const height = (u: number) => marker * k * open(u);
    fx.shape(pondPin, {
      name: 'pin', size: height, pos: u => [0, height(u) * (1.02 + 0.16 * pulse(u))],
      color: 'accent', color2: 'secondary', color3: 'core', p: { eye }, glow: 0.18,
    });
  },
});
