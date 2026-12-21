import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { sealPeek } from '../../shapes/seal-surface-ripples.ts';

const duration = 2.4;
const smooth = (x: number) => ease.smooth(clamp01(x));

function surface(calm: boolean) {
  return function build(fx: Fx) {
    const { head, rise, whiskers, reach, depth, rings, width, drops } = fx.p as Record<
      'head' | 'rise' | 'whiskers' | 'reach' | 'depth' | 'rings' | 'width' | 'drops', number>;
    const k = Math.sqrt(fx.intensity);
    const unit = head * k;
    const phase = fx.rand.angle();
    const glance = (fx.rand.next() > 0.5 ? 1 : -1) * (0.12 + 0.072 * fx.rand.next());
    const emerge = (u: number) => smooth((duration * u - 0.045) / (rise * (calm ? 1.5 : 1)));
    const dive = (u: number) => smooth((u - 0.65) / 0.19);
    const above = (u: number) => emerge(u) * (1 - dive(u));
    const bob = (u: number) => 0.048 * Math.sin(phase + u * 13) + 0.105 * Math.sin(Math.PI * smooth((duration * u - rise * 0.5) / 0.45));

    // A complete wave travels behind the head. The returning dive makes one last, shorter wave.
    const n = Math.round(rings);
    for (let i = 0; i <= n; i++) {
      const last = i === n;
      const lag = last ? 1.59 : 0.025 + i * 0.265;
      const life = last ? 0.71 : 1.29 - 0.026 * i;
      const radius = (u: number) => 0.31 * unit + (reach * k * (last ? 0.65 : 1 - i * 0.078) - 0.31 * unit)
        * (calm ? 0.74 : 1) * ease.out(u);
      const ripplePhase = phase + i * 1.32;
      for (const side of [-1, 1]) {
        fx.ribbon({
          name: 'ripples', space: 'ground', at: lag, dur: life,
          path: (s, u) => {
            const angle = Math.PI * s;
            const r = radius(u) * (1 + 0.014 * Math.sin(side * angle * 5 + ripplePhase + u * 4));
            return [r * Math.cos(angle), side * depth * r * Math.sin(angle)];
          },
          width: u => k * width * (side > 0 ? 0.92 : 1.14) * smooth(u / 0.105) * (1 - smooth((u - 0.46) / 0.54)),
          taper: s => 0.42 + 0.58 * Math.sin(Math.PI * s) ** 0.6,
          color: side > 0 ? ['secondary', 'accent', 'accent', 'secondary'] : ['primary', 'accent', 'accent', 'core', 'accent'], glow: 0.18,
        });
      }
    }

    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'spray', sprite: 'mote', at: 0.055 + 0.23 * rise, emit: 0.12, count: drops * fx.intensity / 2,
        from: { shape: 'disc', at: [side * 0.48 * unit, 0.07 * unit], r: 0.08 * unit },
        dir: Math.PI / 2 - side * 0.48, spread: 0.6, speed: calm ? [0.65, 1.4] : [2.45, 4.15], gravity: 10.5,
        life: calm ? [0.18, 0.32] : [0.4, 0.61], size: [0.054 * unit, 0.098 * unit],
        sizeOver: keys([0, 0.25], [0.18, 1], [0.64, 0.72], [1, 0]), color: ['core', 'primary', 'accent'], glow: 0.22,
      });
    }
    fx.shape(sealPeek, {
      name: 'seal', dur: duration, size: unit, pos: [0, unit * 0.58], glow: 0,
      color: 'primary', color2: 'secondary', color3: 'core',
      alpha: u => smooth(u / 0.045) * (1 - smooth((u - 0.827) / 0.05)),
      p: {
        height: u => -0.61 + above(u) * (1.245 + (calm ? 0.18 : 1) * bob(u)),
        turn: u => glance * (calm ? 0.26 : 1) * (smooth((u - 0.19) / 0.19) - 1.4 * smooth((u - 0.5) / 0.18)),
        blink: u => 1 - smooth(Math.abs(u - 0.455) / 0.042), whiskers, phase: u => phase + u * 9,
      },
    });
    // A foamy lip hides the cut edge of the chest, then closes over the dive.
    fx.ribbon({
      name: 'foam', dur: duration, color: ['accent', 'primary', 'core', 'accent'], glow: 0.12,
      path: (s, u) => {
        const x = (2 * s - 1) * (0.35 + 0.44 * above(u));
        return [unit * x, unit * (0.26 * x * x + 0.018 * Math.sin(12 * x + phase + u * 9))];
      },
      width: u => unit * (0.08 + 0.045 * Math.sin(above(u) * Math.PI)) * smooth(u / 0.077) * (1 - smooth((u - 0.77) / 0.13)),
      taper: s => Math.sin(s * Math.PI) ** 0.55,
    });
    fx.sound('pop', { at: 0.04 + rise * 0.39, pitch: 0.92, volume: 0.38 });
    fx.sound('whoosh', { at: 1.7, pitch: 1.38, volume: 0.15 });
  };
}

export default defineEffect({
  id: 'water.seal-surface-ripples', title: 'Seal pops up making ripples', category: 'water',
  use: 'Place at the waterline when a curious seal surfaces for a look and slips back below the waves.',
  find: {
    en: ['seal pops up making ripples', 'seal pup peeks out of water', 'spotted seal surfacing', 'whiskered seal head', 'seal dives under rings'],
    zh: ['海豹探头泛起涟漪', '小海豹浮出水面', '斑海豹探出头', '海豹潜水', '水面波纹扩散'],
  },
  events: ['hit.light'], timing: 'once', duration, extent: 2.08, extentMax: 2.76, center: [0, 0.4],
  kind: 'rings', objects: ['seal'], elemental: true,
  params: {
    head: { default: 1.22, min: 0.9, max: 1.46, about: 'Scale of the seal and the foam against its chest.' },
    rise: { default: 0.4, min: 0.25, max: 0.65, about: 'Seconds from the first swell to the top of the rise.' },
    whiskers: { default: 0.84, min: 0.63, max: 0.92, about: 'Reach of the whisker fans relative to head size.' },
    reach: { default: 2, min: 1.52, max: 2.65, about: 'Outer radius of the first wave.' },
    depth: { default: 0.31, min: 0.18, max: 0.5, about: 'Depth of each wave ellipse relative to its width.' },
    rings: { default: 4, min: 2, max: 5, about: 'Number of ripples before the dive.' },
    width: { default: 0.087, min: 0.05, max: 0.14, about: 'Thickness of a fresh wave crest.' },
    drops: { default: 16, min: 4, max: 30, about: 'Number of spray beads shed as the seal rises.' },
  },
  variants: {
    shyPup: { about: 'A small pup peeks up slowly in nearly still water.', params: { head: 0.94, rise: 0.64, rings: 2, drops: 5, reach: 1.6 }, speed: 0.84 },
    surf: { about: 'A big seal bursts through closely spaced whitecaps.', params: { head: 1.44, rise: 0.25, rings: 5, drops: 30, reach: 2.6, width: 0.13 }, speed: 1.18 },
    lagoon: { about: 'A silver seal looks out across broad turquoise rings in a quiet lagoon.', colors: ['#84ced6', '#285276', '#37e6bd', '#fff4de'], params: { depth: 0.47, reach: 2.38, whiskers: 0.92, drops: 7 } },
  },
  build: surface(false), reduced: surface(true),
});
