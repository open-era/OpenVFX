import { clamp01, defineEffect, ease, keys, ramp, TAU, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { frogPeek } from '../../shapes/frog-resurface.ts';

const duration = 2.4;
const smooth = (x: number) => ease.smooth(clamp01(x));

function surface(calm: boolean) {
  return function build(fx: Fx) {
    const { size, rise, reach, rings, width, depth, drops, bubbles, breath, glance } = fx.p as Record<
      'size' | 'rise' | 'reach' | 'rings' | 'width' | 'depth' | 'drops' | 'bubbles' | 'breath' | 'glance', number>;
    const k = Math.sqrt(fx.intensity);
    const unit = size * k;
    const rk = reach * k;
    const phase = fx.rand.angle();
    const lean = (fx.rand.next() > 0.5 ? 1 : -1) * (0.65 + 0.35 * fx.rand.next());
    const motion = calm ? 0.42 : 1;

    const emerge = (u: number) => smooth((duration * u - 0.05) / (rise * (calm ? 1.5 : 1)));
    const dive = (u: number) => smooth((u - 0.66) / 0.17);
    const above = (u: number) => emerge(u) * (1 - dive(u));
    const bob = (u: number) =>
      0.55 * Math.sin(phase + duration * u * 5.4) + 0.45 * Math.sin(Math.PI * smooth((duration * u - rise * 0.5) / 0.55));
    const height = (u: number) => -0.98 + above(u) * (1.48 + 0.085 * motion * bob(u));
    const moment = (u: number) => duration * u;
    const turn = (u: number) => glance * lean * 0.9 * motion * (
      smooth((moment(u) - rise - 0.34) / 0.28)
      - 1.35 * smooth((moment(u) - rise - 0.86) / 0.3)
      + 0.35 * smooth((moment(u) - rise - 1.38) / 0.3));
    const blink = (u: number) => {
      const t = moment(u);
      let b = 0;
      for (const when of [rise + 0.62, rise + 1.24]) b = Math.max(b, 1 - smooth(Math.abs(t - when) / 0.09));
      return b * clamp01(glance * 1.2);
    };
    const swell = (u: number) => breath * above(u) * (0.4 + 0.6 * Math.sin(phase * 0.7 + duration * u * 6.8) ** 2);

    // Ripples spreading on the water surface: a broken ellipse of light per crest, plus a last ring from the dive.
    const n = Math.max(1, Math.round(rings));
    for (let i = 0; i <= n; i += 1) {
      const last = i === n;
      const lag = last ? duration * 0.635 : 0.05 + rise * 0.42 + i * 0.235;
      const life = last ? 0.82 : 1.32 - 0.03 * i;
      const outer = rk * (last ? 0.62 : 1 - 0.075 * i);
      const inner = 0.3 * unit;
      const start = phase + i * 1.37;
      const gap = 0.48;
      const wobble = phase + i * 2.13;
      const thickness = k * width * (last ? 0.78 : 1 - 0.06 * i);
      fx.ribbon({
        name: 'ripples', space: 'ground', at: lag, dur: life,
        path: (s, u) => {
          const theta = start + gap * 0.5 + (TAU - gap) * s;
          const grow = calm ? 0.38 + 0.56 * u : ease.outCubic(u);
          const r = (inner + (outer - inner) * grow) * (1 + 0.022 * Math.sin(3 * theta + wobble + 2.3 * u));
          return [r * Math.cos(theta), depth * r * Math.sin(theta)];
        },
        width: u => thickness * smooth(u / 0.08) * (1 - smooth((u - 0.3) / 0.7)),
        taper: s => Math.sin(Math.PI * s) ** 0.36,
        color: i % 2 ? ['secondary', 'accent', 'core', 'accent', 'secondary'] : ['primary', 'accent', 'core', 'accent', 'primary'],
        glow: 0.34,
      });
    }

    // The water pushed up around the break, and the foam ring hugging the frog while it stays above.
    fx.shape(ring, {
      name: 'meniscus', space: 'ground', at: 0.05 + rise * 0.55, dur: 0.86, glow: 0.5,
      size: [unit * 1.12, unit * 1.12 * depth], color: 'core', color2: 'accent',
      alpha: keys([0, 0], [0.07, 1], [0.5, 0.75], [1, 0]),
      p: { radius: ramp(0.14, 0.8, ease.outCubic), width: ramp(0.3, 0.12, ease.out), bloom: 0.35 },
    });
    fx.ribbon({
      name: 'meniscus', space: 'ground', dur: duration * 0.86, segments: 28,
      path: (s, u) => {
        const theta = TAU * s;
        const r = unit * (0.72 + 0.04 * Math.sin(phase + duration * u * 6.4)) * (1 + 0.015 * Math.sin(3 * theta + phase));
        return [r * Math.cos(theta), depth * r * Math.sin(theta)];
      },
      width: u => k * unit * 0.075 * smooth(u / 0.07) * (1 - smooth((u - 0.78) / 0.22)),
      taper: () => 1,
      color: ['accent', 'primary', 'core', 'primary', 'accent'],
      glow: 0.32,
    });

    // The frog itself, drawn upright and rising through the fixed waterline.
    fx.shape(frogPeek, {
      name: 'frog', dur: duration, size: unit, pos: [0, unit * 0.62], glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: keys([0, 0], [0.015, 1], [0.93, 1], [0.985, 0]),
      p: { height, turn, blink, swell, phase: u => phase + duration * u * 6.2 },
    });

    // Water beads thrown up as the frog breaks the surface, and a smaller splash as it slips back under.
    fx.sprites({
      name: 'droplets', sprite: 'mote', at: 0.06 + rise * 0.52, emit: 0.18, count: drops * fx.intensity,
      from: { shape: 'ring', r: 0.4 * unit, at: [0, 0.04 * unit] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.12 * unit, 0], r: 0.3 * unit }, tilt: 0.4, dragZ: 1.05 },
      dir: Math.PI / 2, spread: 2.4, speed: calm ? [0.9, 1.9] : [2.2, 4.4], gravity: 7.4, drag: 0.85,
      life: calm ? [0.26, 0.44] : [0.45, 0.76], size: [0.06 * unit, 0.112 * unit],
      sizeOver: keys([0, 0.2], [0.18, 1], [0.62, 0.72], [1, 0]), color: ['core', 'primary', 'accent'], glow: 0.34,
    });
    fx.sprites({
      name: 'droplets', sprite: 'mote', at: duration * 0.68, emit: 0.13, count: Math.max(2, drops * 0.4) * fx.intensity,
      from: { shape: 'ring', r: 0.34 * unit, at: [0, 0.04 * unit] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.1 * unit, 0], r: 0.26 * unit }, tilt: 0.36, dragZ: 1.1 },
      dir: Math.PI / 2, spread: 2.2, speed: calm ? [0.7, 1.4] : [1.5, 3.0], gravity: 7.0, drag: 0.9,
      life: calm ? [0.22, 0.34] : [0.34, 0.56], size: [0.05 * unit, 0.095 * unit],
      sizeOver: keys([0, 0.2], [0.2, 1], [0.62, 0.72], [1, 0]), color: ['core', 'primary', 'accent'], glow: 0.34,
    });

    // Small air bubbles rising around the frog.
    fx.sprites({
      name: 'bubbles', sprite: 'ring', at: 0.02, emit: 0.9, count: bubbles * fx.intensity,
      from: { shape: 'ring', r: 0.56 * unit, at: [0, 0.06 * unit] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.12 * unit, 0], r: 0.48 * unit }, tilt: 0.12, dragZ: 1.3 },
      dir: Math.PI / 2, spread: 1.1, speed: [0.22, 0.7], gravity: -1.55, drag: 1.1, life: [0.5, 0.95],
      size: [0.058 * unit, 0.11 * unit], sizeOver: keys([0, 0.15], [0.22, 1], [0.72, 0.85], [1, 0]),
      color: ['accent', 'primary', 'core'], glow: 0.5,
    });

    // Wet glints catching the light on the frog and the fresh crests.
    fx.sprites({
      name: 'glints', sprite: 'spark', at: 0.08 + rise * 0.45, emit: 1.0, count: 16 * fx.intensity,
      from: { shape: 'disc', r: 0.95 * unit, at: [0, 0.22 * unit] }, speed: [0, 0.22], life: [0.2, 0.42],
      size: [0.05 * unit, 0.095 * unit], sizeOver: keys([0, 0.3], [0.3, 1], [0.7, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.25, 1], [0.6, 0.85], [1, 0]), color: ['core', 'accent'], glow: 0.85,
      depth: 0.8 * unit,
    });

    fx.sound('water', { at: 0.05 + rise * 0.35, pitch: 1.02, volume: 0.32 });
    fx.sound('pop', { at: 0.06 + rise * 0.76, pitch: 1.12, volume: 0.36 });
    fx.sound('bubble', { at: 0.18, pitch: 1.24, volume: 0.16 });
    fx.sound('whoosh', { at: duration * 0.68, pitch: 1.35, volume: 0.14 });
  };
}

export default defineEffect({
  id: 'water.frog-resurface', title: 'Frog resurfaces with ripples', category: 'water',
  use: 'Place at the waterline of a pond when a small frog pokes its head back up and sends out rings.',
  find: {
    en: ['small frog resurfaces with ripples', 'frog pokes head out of water', 'little pond frog popping up', 'frog surfacing with rings', 'amphibian peeks out of the pond'],
    zh: ['小青蛙浮出水面泛起涟漪', '青蛙探头出水', '池塘小蛙露头', '青蛙浮起波纹扩散', '水面青蛙'],
  },
  events: ['water.splash'], timing: 'once', duration, extent: 2.18, extentMax: 2.85, center: [0, 0.3],
  kind: 'rings', objects: ['frog'], elemental: true,
  params: {
    size: { default: 0.98, min: 0.78, max: 1.22, about: 'Scale of the frog and the beads of water around it.' },
    rise: { default: 0.42, min: 0.26, max: 0.62, about: 'Seconds from the first stir to the top of the rise.' },
    reach: { default: 2.05, min: 1.5, max: 2.6, about: 'Outer radius of the first ripple.' },
    rings: { default: 4, min: 2, max: 5, about: 'Number of ripples spreading from the break before the dive.' },
    width: { default: 0.115, min: 0.07, max: 0.175, about: 'Thickness of a fresh ripple crest.' },
    depth: { default: 0.37, min: 0.2, max: 0.56, about: 'Depth of each ripple ellipse relative to its width.' },
    drops: { default: 18, min: 6, max: 32, about: 'Water beads thrown up as the frog breaks the surface.' },
    bubbles: { default: 12, min: 4, max: 20, about: 'Air bubbles rising around the frog.' },
    breath: { default: 0.85, min: 0.25, max: 1, about: 'How fully the frog puffs its pale throat.' },
    glance: { default: 0.85, min: 0, max: 1.2, about: 'How far the frog turns its head and blinks; 0 holds a steady forward stare.' },
  },
  variants: {
    tinyPond: { about: 'A little green frog peeks up quietly in a tight pool of rings.', speed: 0.9,
      colors: ['#9ed45a', '#245a45', '#ffe9a8'], params: { size: 0.8, reach: 1.6, drops: 6, bubbles: 5, width: 0.08, rings: 3 } },
    burstUp: { about: 'A bigger frog bursts up fast, throwing a wide fan of bright beads.', speed: 1.22, pitch: 1.15,
      colors: ['#4fd8c4', '#194a7a', '#eaffc4'], params: { size: 1.2, rise: 0.28, reach: 2.5, rings: 5, drops: 28, width: 0.16, breath: 1 } },
    moonPond: { about: 'A slow dark surfacing under wide blue rings with only a few beads.', speed: 0.78,
      colors: ['#7d8ce8', '#22265c', '#d6e8ff'], params: { size: 1.14, reach: 2.45, depth: 0.52, rings: 3, drops: 7, bubbles: 14, glance: 0.5 } },
  },
  build: surface(false),
  reduced: surface(true),
});
