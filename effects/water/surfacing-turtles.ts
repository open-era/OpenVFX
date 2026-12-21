import { defineEffect, ease, TAU } from '../../core/index.ts';
import { paddler } from '../../shapes/surfacing-turtles.ts';

function stepBetween(u: number, a: number, b: number) {
  return ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));
}

export default defineEffect({
  id: 'water.surfacing-turtles', title: 'Turtles rising in shallow water', category: 'water',
  use: 'Play at the surface of a shallow pool when turtles paddle up for air and send out overlapping ripples.',
  find: {
    en: ['turtles rising in shallow water', 'terrapins surfacing for air', 'pond turtles swimming up', 'turtle shells breaking the surface', 'paddling turtles and ripples'],
    zh: ['浅水中的乌龟浮出水面', '池塘里游上来的小龟', '水龟探头换气', '龟壳浮起的涟漪'],
  },
  events: ['water.splash'], timing: 'once', duration: 3.6, extent: 2.35, extentMax: 3.2,
  elemental: true, kind: 'rings', objects: ['turtles'],
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of turtles coming up for air.' },
    size: { default: 1.24, min: 0.84, max: 1.48, about: 'Scale of the lead turtle and its wake in units.' },
    breadth: { default: 1, min: 0.78, max: 1.19, about: 'Width of each shell across the shoulders.' },
    rise: { default: 0.39, min: 0.23, max: 0.53, about: 'Fraction of the swim spent reaching the surface.' },
    paddle: { default: 2.4, min: 1.1, max: 4, about: 'Number of flipper strokes during the swim.' },
    glide: { default: 0.88, min: 0.36, max: 1.24, about: 'Forward travel in turtle lengths.' },
    ripple: { default: 1.23, min: 0.94, max: 1.56, about: 'Reach of each spreading wave relative to the turtle.' },
    bubbles: { default: 9, min: 3, max: 18, about: 'Air bubbles released by each swimmer.' },
  },
  variants: {
    loneSnapper: { about: 'A single broad river turtle noses up slowly in a quiet pool.', speed: 0.76,
      colors: ['#9eb552', '#185751', '#ffe296'], params: { count: 1, size: 1.48, breadth: 1.17, paddle: 1.3, rise: 0.5 } },
    hatchlings: { about: 'Small hatchlings paddle quickly through a flurry of bubbles.', speed: 1.32,
      colors: ['#66cc93', '#244375', '#faffad'], params: { size: 0.88, paddle: 3.8, bubbles: 17, glide: 1.22 } },
    lagoonPair: { about: 'Two blue turtles break the surface together with wide wakes.',
      colors: ['#24b2cb', '#194384', '#afffe5'], params: { count: 2, ripple: 1.52, rise: 0.24, glide: 0.53 } },
  },
  build(fx) {
    const { count, size, breadth, rise, paddle, glide, ripple, bubbles } = fx.p as Record<
      'count' | 'size' | 'breadth' | 'rise' | 'paddle' | 'glide' | 'ripple' | 'bubbles', number>;
    const n = Math.round(count);
    const unit = size * Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.34 : 1;
    const mirror = fx.rand.next() < 0.5 ? -1 : 1;
    for (let i = n - 1; i >= 0; --i) {
      const side = mirror * (n === 1 ? 0 : n === 2 ? (i ? 1 : -1) : i === 0 ? 0 : i === 1 ? -1 : 1);
      const R = unit * (i === 0 ? 1 : i === 1 ? 0.74 : 0.63);
      const x = unit * side * (n === 2 ? 0.70 : 0.84);
      const y = unit * (n === 1 ? -0.04 : n === 2 ? (i ? 0.24 : -0.21) : i === 0 ? -0.49 : i === 1 ? 0.43 : 0.56);
      const a = (side ? -side * 0.34 : mirror * 0.18) + 0.22 * (fx.rand.next() - 0.5);
      const phase = fx.rand.angle();
      const at = i * 0.21;
      const dur = fx.duration - 0.14 - at;
      const stroke = (u: number) => phase + TAU * paddle * motion * u;
      const height = (u: number) => stepBetween(u, 0.04, rise) * (1 - stepBetween(u, 0.68, 0.93));
      const travel = (u: number) => R * glide * motion * (stepBetween(u, 0, 0.97) - 0.48);
      const centre = (u: number): [number, number] => [x - Math.sin(a) * travel(u), y + Math.cos(a) * travel(u)];
      const [cx, cy] = centre(rise);

      // Stagger the crests around the point where the shell first clears the water.
      for (let j = 0; j < 2; ++j) {
        const start = rise * 0.71 + j * 0.21;
        for (let k = 0; k < 3; ++k) {
          const angle = phase + k * TAU / 3 + j * 0.56;
          const span = 1.38 + fx.rand.next() * 0.53;
          fx.ribbon({
            name: j ? 'wake' : 'ripples', space: 'ground', at: at + dur * start, dur: dur * (0.99 - start),
            segments: 18, glow: 0, color: j ? ['secondary', 'accent', 'primary', 'secondary'] : ['secondary', 'primary', 'core', 'accent', 'secondary'],
            width: u => R * (j ? 0.075 : 0.102) * stepBetween(u, 0, 0.12) * (1 - stepBetween(u, 0.35, 0.94)),
            taper: s => Math.sin(Math.PI * s) ** 0.48,
            path(s, u) {
              const theta = angle + span * s + 0.12 * motion * u;
              const r = R * (0.39 + (ripple * (j ? 0.84 : 1) - 0.39) * ease.out(u) + 0.018 * Math.sin(6 * theta + phase));
              return [cx + r * Math.cos(theta), cy + r * 0.89 * Math.sin(theta)];
            },
          });
        }
      }
      fx.shape(paddler, {
        name: 'turtles', space: 'ground', at, dur, pos: centre, glow: 0,
        size: u => R * (0.69 + 0.31 * height(u)) * stepBetween(u, 0, 0.17) * (1 - stepBetween(u, 0.74, 0.96)),
        rot: u => a + 0.085 * motion * Math.sin(stroke(u)),
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { breadth, lift: u => height(u) * 0.92, neck: u => 0.015 + 0.125 * height(u),
          strokePhase: u => motion * Math.sin(stroke(u)), bob: stroke },
      });
      const [bx, by] = centre(0.61 * rise);
      fx.field({
        name: 'bubbles', space: 'ground', at: at + dur * 0.07, emit: dur * rise * 0.76,
        from3d: { shape: 'sphere', r: 0.21 * R, at: [bx - Math.sin(a) * 0.87 * R, by + Math.cos(a) * 0.87 * R, -0.23 * R] },
        sprite: 'ring', count: bubbles * fx.intensity, life: [0.41, 0.74], speed: [0.19 * R, 0.64 * R],
        gravityZ: 1.65 * R, drag: 1.4, size: [0.052 * R, 0.088 * R],
        sizeOver: u => stepBetween(u, 0, 0.2) * (1 - stepBetween(u, 0.74, 1)),
        color: ['primary', 'core', 'accent'], glow: 0.32,
      });
      fx.sound('water', { at: at + dur * rise * 0.71, volume: i ? 0.14 : 0.26, pitch: 1.04 + i * 0.17 });
    }
  },
});
