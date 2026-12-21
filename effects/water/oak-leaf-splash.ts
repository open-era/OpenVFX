import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { splash } from '../../shapes/matter.ts';
import { oakBlade } from '../../shapes/water-oak-leaf-splash.ts';

export default defineEffect({
  id: 'water.oak-leaf-splash', title: 'Oak leaf breaking water', category: 'water',
  use: 'Place at the point where a falling oak leaf dips its tip into a pond and rocks flat on the ripples.',
  find: {
    en: ['oak leaf breaking water', 'oak leaf landing on a pond', 'falling leaf touches water', 'autumn leaf splash', 'leaf floating on ripples'],
    zh: ['橡树叶落水', '橡叶划破水面', '秋叶落入池塘', '落叶激起涟漪', '树叶漂浮在水面'],
  },
  timing: 'once', duration: 1.82, center: [0, 0.59], extent: 2.08, extentMax: 2.72,
  events: ['water.splash'], kind: 'rings', objects: ['leaf'], elemental: true,
  params: {
    leafSize: { default: 0.94, min: 0.68, max: 1.12, about: 'Half length of the leaf including its stalk.' },
    breadth: { default: 0.95, min: 0.71, max: 1.16, about: 'Width across the rounded lobes.' },
    flight: { default: 0.57, min: 0.38, max: 0.74, about: 'Seconds of flutter before the tip breaks the surface.' },
    sway: { default: 0.46, min: 0.12, max: 0.72, about: 'Sideways travel during the last flutter in units.' },
    radius: { default: 1.98, min: 1.46, max: 2.56, about: 'Outer reach of the ripples on the water.' },
    depth: { default: 0.34, min: 0.25, max: 0.49, about: 'Front to back depth of the ripple ellipses relative to their radius.' },
    width: { default: 0.095, min: 0.052, max: 0.14, about: 'Thickness of the leading water ridge in units.' },
    count: { default: 9, min: 4, max: 18, about: 'Number of beads thrown clear of the little splash.' },
    lift: { default: 0.85, min: 0.47, max: 1.28, about: 'Height of the splash at the tip.' },
  },
  variants: {
    autumn: { about: 'A broad copper leaf sails down slowly onto clear blue water.', speed: 0.83,
      params: { breadth: 1.11, sway: 0.68, flight: 0.72, radius: 2.26 }, colors: ['#39bace', '#245786', '#7ae7df', '#e0fffb'],
      parts: { leaf: { colors: ['#e87626', '#993d1d', '#ffc04b', '#fff2af'] } } },
    stillPond: { about: 'A small leaf barely disturbs a shaded pool.', params: { leafSize: 0.71, sway: 0.18, count: 4, lift: 0.48, width: 0.055, radius: 1.54 },
      parts: { leaf: { colors: ['#88be46', '#376437', '#bad967', '#e7ff9b'] } } },
    gust: { about: 'A gust drives the leaf down sharply and kicks up a high fan of beads.', speed: 1.22,
      params: { flight: 0.39, count: 18, lift: 1.25, sway: 0.7, width: 0.135, depth: 0.45 } },
  },
  build(fx) {
    const { leafSize, breadth, flight, sway, radius, depth, width, count, lift } = fx.p as Record<
      'leafSize' | 'breadth' | 'flight' | 'sway' | 'radius' | 'depth' | 'width' | 'count' | 'lift', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.32 : 1;
    const scale = leafSize * k;
    const phase = fx.rand.range(-0.52, 0.52);
    const pitch = fx.rand.range(0.61, 0.87);
    const drift = fx.rand.range(0.14, 0.39);
    const contact = 0.7 * scale;
    const life = 1.71;
    const approach = (u: number) => clamp01(u * life / flight);
    const wet = (u: number) => Math.max(u * life - flight, 0);
    const float = (u: number) => ease.outCubic(clamp01(wet(u) / 0.31));
    const size = (u: number) => scale * ease.smooth(clamp01((1 - u) / 0.22));
    const rock = keys([0, 0], [0.11, -0.1], [0.23, 0.095], [0.42, -0.026], [0.65, 0.02], [1, 0]);

    // Each wave opens at the point of contact. The reflection breaks up before the ridge runs out.
    for (let i = 0; i < 3; i++) {
      const reach = k * radius * (1 - 0.19 * i);
      const at = flight + i * 0.123;
      const dur = 1.74 - at - 0.04 * i;
      const start = fx.rand.angle();
      for (let j = 0; j < 3; j++) {
        const angle = start + TAU * j / 3;
        const sweep = fx.rand.range(1.91, 2.09);
        fx.ribbon({
          name: 'ripples', space: 'ground', at, dur, segments: 22,
          path: (s, u) => {
            const remaining = 1 - ease.smooth(clamp01((u - 0.62) / 0.38));
            const a = angle + sweep * (0.5 + (s - 0.5) * remaining) + 0.13 * u;
            const r = reach * (0.075 + 0.925 * ease.out(u));
            return [r * Math.cos(a), depth * r * Math.sin(a)];
          },
          color: i === 1 ? ['secondary', 'accent', 'primary'] : ['primary', 'core', 'primary'],
          width: u => width * k * (1 - 0.12 * i) * (1 - u * u) * ease.outCubic(clamp01(u * 9)),
          taper: s => Math.pow(Math.sin(Math.PI * s), 0.45), glow: 0.12,
        });
      }
    }
    fx.shape(oakBlade, {
      name: 'leaf', dur: life, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      size: [size, u => size(u) * (1 - float(u) * 0.38 - 0.3 * motion * Math.sin(Math.PI * approach(u)) ** 2)],
      pos: u => {
        const f = approach(u);
        const x = -contact * Math.cos(pitch) * (1 - float(u)) + k * (drift * wet(u) + motion * sway * Math.sin(f * TAU + phase) * (1 - f));
        const y = contact * Math.sin(pitch) * (1 - float(u)) + k * (1.28 * motion * (1 - f * f) + 0.045 + rock(wet(u)) * motion);
        return [x, y];
      },
      rot: u => -pitch * (1 - float(u)) + 0.46 * motion * Math.sin(TAU * approach(u)) + 0.14 * float(u) + motion * rock(wet(u)),
      p: { breadth, curl: u => 0.08 + 0.095 * motion * Math.sin(approach(u) * TAU + phase) },
    });
    const rise = fx.reduced ? 0.42 : lift;
    fx.shape(splash, {
      name: 'tipCrown', at: flight, dur: 0.48, pos: [0, 0.51 * rise * k], size: [0.76 * k, 0.72 * rise * k],
      color: 'core', color2: 'primary', color3: 'secondary', p: { age: u => u }, glow: 0.12,
    });
    fx.sprites({
      name: 'tipDroplets', at: flight, count: count * fx.intensity, sprite: 'mote',
      from: { shape: 'disc', r: 0.13 * k },
      dir: Math.PI / 2, spread: 1.95, speed: [2.9 * rise * k, 5.1 * rise * k], gravity: 20 * rise * k,
      size: [0.045 * k, 0.084 * k], life: [0.24, 0.43], sizeOver: u => 1 - u * u,
      color: ['core', 'primary', 'accent'], glow: 0.18,
    });
    for (const side of [-1, 1]) {
      const span = k * fx.rand.range(0.91, 1.21);
      fx.ribbon({
        name: 'sheets', at: flight, dur: 0.42, segments: 16,
        path: (s, u) => {
          const x = span * side * (0.06 + ease.out(u) * (0.39 + 0.55 * s));
          const y = k * rise * Math.sin(Math.PI * u) * (0.58 * s * s + 0.14 * s) - 0.04 * k;
          return [x, y];
        },
        color: ['secondary', 'primary', 'core'], width: u => k * (width + 0.095) * Math.sin(Math.PI * Math.sqrt(u)),
        taper: s => Math.sqrt(1 - s) * (0.82 + 0.5 * s), glow: 0.09,
      });
    }
    fx.sound('pop', { at: flight, volume: 0.36, pitch: 1.38 });
  },
});
