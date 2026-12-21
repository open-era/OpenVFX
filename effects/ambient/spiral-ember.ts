import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { emberChip } from '../../shapes/ember-chip.ts';

function windIn(fx: Fx, calm: boolean) {
  const p = fx.p as Record<'turns' | 'radius' | 'tilt' | 'memory' | 'width' | 'size' | 'tumble', number>;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const soft = fx.look.edge > 0.2;
  const light = keys([0, 0.28], [0.08, 1], [0.73, 0.93], [0.82, 1.12], [0.935, 0], [1, 0]);
  const burn = (u: number) => light(u) * (calm ? 1 : 1 + 0.085 * Math.sin(phase + TAU * u * 5));
  // Shortening the radius speeds the turns as the coal reaches the centre.
  const time = (u: number) => calm ? 0.74 : clamp01(u / 0.89);
  const angle = (t: number) => phase + TAU * p.turns * t * (0.65 + 0.35 * t);
  const point = (t: number): Vec2 => {
    const a = angle(t);
    const r = p.radius * k * (1 - t);
    return [r * Math.cos(a), r * Math.sin(a) * p.tilt];
  };
  const pos = (u: number) => point(time(u));
  const path = (s: number, u: number) => {
    const length = Math.min(time(u), p.memory) * (calm ? 1 : clamp01((0.94 - u) / 0.17));
    return point(time(u) - (1 - s) * length);
  };
  const width = (u: number) => k * p.width * light(u) * (calm ? 1 : clamp01(u * 12)) * (soft ? 1 : 1.18);
  const taper = (s: number) => Math.pow(s, 0.68) * (0.84 + 0.16 * Math.cos(TAU * (s * 2.5 + phase)));
  const trailLife = 0.935;
  const trail = {
    dur: 1.8 * trailLife, segments: 112,
    path: (s: number, u: number) => path(s, u * trailLife),
  };
  fx.ribbon({
    ...trail, name: 'wake', width: u => width(u * trailLife), taper,
    color: ['secondary', 'secondary', 'primary', 'accent'], glow: 0.35,
  });
  fx.ribbon({
    ...trail, name: 'filament', width: u => width(u * trailLife) * 0.38,
    taper: s => s * (1.25 - 0.25 * s), color: ['primary', 'accent', 'core'], glow: 0.7,
  });
  const size = (u: number) => k * p.size * burn(u);
  const roll = (u: number) => angle(time(u)) + 1.57 + (calm ? 0 : p.tumble * TAU * u);
  if (soft) {
    fx.shape(glow, {
      name: 'heat', pos, size: u => size(u) * 2.15, color: 'primary', alpha: 0.68, glow: 1,
    });
  } else {
    fx.shape(emberChip, {
      name: 'heat', pos, rot: roll, size: u => size(u) * 1.34,
      color: 'primary', color2: 'primary', color3: 'accent',
    });
  }
  fx.shape(emberChip, {
    name: 'coal', pos, size, color: 'secondary', color2: 'accent', color3: 'core',
    rot: roll,
    p: { heat: burn },
  });
  fx.sound('whoosh', { pitch: 1.36, volume: 0.23 });
  fx.sound('pop', { at: 1.46, pitch: 1.56, volume: 0.17 });
}

export default defineEffect({
  id: 'ambient.spiral-ember',
  title: 'Spiral ember',
  category: 'ambient',
  use: 'Place at the centre of a dying fire or spell to draw a single glowing ember into a tightening spiral.',
  find: {
    en: ['single ember twisting in spiral', 'one curling cinder', 'spiralling fire spark', 'glowing coal winding inward'],
    zh: ['一粒火星螺旋回旋', '余烬向内盘旋', '发光的炭屑', '单颗火星旋转拖尾'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 1.8, elemental: true,
  extent: 1.98, extentMax: 2.68,
  kind: 'trail', objects: [],
  params: {
    radius: { default: 1.52, min: 1, max: 2.05, about: 'Radius where the ember begins its spiral.' },
    turns: { default: 2.25, min: 1.35, max: 3.1, about: 'Number of turns on the way to the centre.' },
    tilt: { default: 0.91, min: 0.48, max: 1, about: 'Vertical depth of each turn relative to its width.' },
    memory: { default: 0.63, min: 0.33, max: 0.88, about: 'Fraction of the flight that stays incandescent behind the coal.' },
    width: { default: 0.16, min: 0.08, max: 0.26, about: 'Width of the glowing wake near the ember.' },
    size: { default: 0.23, min: 0.15, max: 0.33, about: 'Half size of the tumbling coal and its heat.' },
    tumble: { default: 1.1, min: 0.2, max: 2.5, about: 'Extra rolls of the glowing facet in flight.' },
  },
  variants: {
    forge: {
      about: 'A heavy orange coal rolls slowly out of a forge with a broad scarlet wake.',
      colors: ['#ff6718', '#af2512', '#ffc442', '#fffac3'], speed: 0.8,
      params: { size: 0.32, width: 0.24, turns: 1.6, tilt: 0.64 },
    },
    frost: {
      about: 'A quick blue ice spark draws a tight silver coil as a frost spell closes.',
      colors: ['#36cfff', '#3941bf', '#9dfff7'], speed: 1.25,
      params: { size: 0.16, turns: 3, width: 0.1, memory: 0.82 },
    },
    firefly: {
      about: 'A small golden light traces a short arc over a patch of grass.',
      colors: ['#97bf25', '#306021', '#ffb820'], parts: { filament: { off: true } },
      params: { radius: 1.38, tilt: 0.58, memory: 0.52, width: 0.21, tumble: 0.4 },
    },
    carved: {
      about: 'A small gold spark runs down a long glowing spiral groove carved into stone.',
      colors: ['#ffc65c', '#9a5516', '#ffe9a6', '#fff9e8'], speed: 1.05,
      params: { radius: 1.7, turns: 3.1, tilt: 1, memory: 0.88, width: 0.26, size: 0.2, tumble: 0.22 },
    },
  },
  build(fx) { windIn(fx, false); },
  reduced(fx) { windIn(fx, true); },
});
