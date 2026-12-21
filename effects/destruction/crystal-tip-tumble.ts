import { defineEffect, keys, TAU } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { cleftPrism } from '../../shapes/crystal-tip-tumble.ts';

export default defineEffect({
  id: 'destruction.crystal-tip-tumble',
  title: 'Crystal tip snaps off and tumbles',
  category: 'destruction',
  use: 'Place at the fracture on a crystal when a single pointed tip breaks free and turns end over end as it falls.',
  find: {
    en: ['purple crystal tip tumbles loose', 'amethyst point snaps off', 'falling crystal shard',
      'gem tip breaks free', 'single faceted splinter turning end over end'],
    zh: ['紫水晶尖端断裂翻落', '晶尖脱落', '宝石尖端折断', '单颗水晶碎片旋转掉落'],
  },
  events: ['break.glass', 'item.drop'],
  kind: 'debris', objects: ['stump'], elemental: true,
  timing: 'once', duration: 1.2, center: [0.6, -0.45], extent: 2.68, extentMax: 3.6,
  params: {
    length: { default: 0.82, min: 0.62, max: 1.04, about: 'Length scale of the broken crystal and its socket.' },
    width: { default: 0.46, min: 0.3, max: 0.6, about: 'Half width of the prism before the edges are cut.' },
    crown: { default: 0.06, min: -0.24, max: 0.38, about: 'Height of the shoulders where the facets taper to a point.' },
    kick: { default: 2.24, min: 1.6, max: 2.82, about: 'Sideways launch speed of the loose point in units per second.' },
    turns: { default: 0.94, min: 0.5, max: 1.52, about: 'End-over-end turns per second after the snap.' },
    pull: { default: 9.2, min: 6.6, max: 11.2, about: 'Downward acceleration of the tip and grit in units per second squared.' },
    grit: { default: 9, min: 3, max: 18, about: 'Number of tiny grains thrown off the break.' },
  },
  variants: {
    amethyst: { about: 'A slender violet amethyst point rolls free with a bright lilac fracture.',
      colors: ['#a850ff', '#481488', '#e4baff', '#fff4ff'], params: { length: 0.95, width: 0.39, crown: -0.14, turns: 1.12 } },
    heavy: { about: 'A thick, blunt gem drops almost straight down with a lazy half turn.',
      params: { width: 0.6, length: 0.74, crown: 0.32, kick: 1.64, turns: 0.54, pull: 11, grit: 15 } },
    iceNeedle: { about: 'A thin ice point spins out fast with only a few grains of frost.',
      colors: ['#5ad5ff', '#1265b0', '#bcfff6', '#efffff'], speed: 1.19,
      params: { width: 0.31, crown: -0.21, kick: 2.7, turns: 1.48, pull: 7, grit: 4 } },
    obsidianChip: { about: 'A short, glossy chip of dark volcanic glass flips through the air with a pale violet sheen on its fracture.',
      colors: ['#100c16', '#050408', '#8a7fb0', '#ece6f7'], speed: 1.12,
      params: { length: 0.62, width: 0.6, crown: 0.08, kick: 2.08, turns: 1.52, pull: 6.7, grit: 5 } },
  },
  build(fx) {
    const { length, width, crown, kick, turns, pull, grit } = fx.p as
      Record<'length' | 'width' | 'crown' | 'kick' | 'turns' | 'pull' | 'grit', number>;
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const snap = 0.18;
    const phase = fx.rand.angle();
    const ridge = 0.115 * Math.sin(phase);
    const calm = fx.reduced;
    const spin = TAU * turns * (calm ? 0.16 : 1) * (1 + 0.055 * Math.cos(phase));
    const speed = kick * (calm ? 0.55 : 1) * (1 + 0.05 * Math.sin(phase));
    const gravity = pull * fx.look.gravity * (calm ? 0.38 : 1);
    const time = (u: number) => Math.max(0, u * dur - snap);
    const tip = keys([0, 1], [0.68, 1], [0.78, 0.83], [0.86, 0.32], [0.9, 0]);
    const base = keys([0, 1], [0.44, 1], [0.55, 0.84], [0.66, 0]);
    const crack = keys([0, 0], [0.09, 0.3], [0.15, 1], [0.31, 0]);
    const roll = phase * 0.25;
    const half = 0.72 * length;
    fx.shape(cleftPrism, {
      name: 'stump', dur, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      size: [u => width * k * base(u), u => length * k * base(u)],
      pos: u => [0, -half * k * (2 - base(u))], p: { socket: 1, ridge, roll, crack, crown },
    });
    fx.shape(cleftPrism, {
      name: 'tip', dur, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      size: [u => width * k * tip(u), u => length * k * tip(u)],
      pos: u => {
        const t = time(u);
        return [k * (speed * t + 0.5 * fx.look.wind * t * t),
          k * (half + (calm ? 0.36 : 1.02) * t + 0.5 * (fx.look.lift - gravity) * t * t)];
      },
      rot: u => -spin * time(u), p: { ridge, roll: u => roll + 1.48 * spin * time(u), crack, crown },
    });
    fx.shape(burst, {
      name: 'snap', at: snap - 0.06, dur: 0.24, color: 'accent', color2: 'core', glow: 0.56,
      size: [u => width * k * 1.95 * Math.sin(Math.PI * u), u => k * width * 0.86 * Math.sin(Math.PI * u)],
      rot: 0.18 + ridge, p: { spikes: 6, sharp: 2.4, inner: 0.13, jitter: 0.24 },
    });
    fx.sprites({
      name: 'grit', at: snap, count: grit * fx.intensity, sprite: 'shard',
      from: { shape: 'box', w: 1.28 * width * k, h: 0.12 * k },
      life: [0.24, 0.54], dir: 1.65, spread: 4.2, speed: calm ? [0.42, 1.3] : [1.1, 3.1],
      gravity: pull, drag: 1.7, spin: [-8, 8], size: [0.058 * k, 0.104 * k], aspect: [1.1, 1.8],
      sizeOver: keys([0, 0.68], [0.18, 1], [0.56, 0.75], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.28,
    });
    fx.signal('snap', snap);
    fx.sound('hit', { at: snap, pitch: 1.8, volume: 0.64 });
    fx.sound('sparkle', { at: snap + 0.055, pitch: 1.38, volume: 0.36 });
  },
});
