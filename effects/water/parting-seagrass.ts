import { defineEffect } from '../../core/index.ts';

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'water.parting-seagrass',
  title: 'Parting underwater grass blades',
  category: 'water',
  use: 'Place at the seabed beneath a passing swimmer to part a tuft of eelgrass and let it drift closed behind them.',
  find: {
    en: ['parting underwater grass blades', 'seagrass bending apart', 'swim through eelgrass', 'underwater weeds parting', 'kelp brushing aside'],
    zh: ['水下草叶分开', '游过海草丛', '水草向两边倒伏', '拨开海草', '水草随波摇摆'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 2,
  center: [0, 1.05],
  extent: 2.05,
  extentMax: 2.85,
  kind: 'strips',
  objects: [],
  params: {
    count: { default: 8, min: 4, max: 11, about: 'Number of rooted blades on each side of the passage.' },
    height: { default: 2.35, min: 1.55, max: 2.95, about: 'Length of the tallest upright blades.' },
    breadth: { default: 0.16, min: 0.09, max: 0.23, about: 'Width of a blade at its broadest fold.' },
    bed: { default: 0.94, min: 0.58, max: 1.24, about: 'Half the span of the tuft at the seabed.' },
    parting: { default: 1.24, min: 0.65, max: 1.62, about: 'How far the innermost tips sweep to either side.' },
    sway: { default: 0.16, min: 0.04, max: 0.3, about: 'Sideways undulation travelling up each leaf.' },
    hold: { default: 0.49, min: 0.35, max: 0.61, about: 'Fraction of the play at which the channel starts closing.' },
    bubbles: { default: 16, min: 5, max: 30, about: 'Air beads released from between the blades.' },
  },
  variants: {
    lagoon: { about: 'Long emerald leaves open slowly in a sheltered lagoon.', colors: ['#27b993', '#095762', '#abed74'], speed: 0.78, params: { height: 2.85, hold: 0.6, bubbles: 7 } },
    shallows: { about: 'A short golden meadow flicks aside in shallow water.', colors: ['#b6cc40', '#407c47', '#ffe99c'], speed: 1.26, params: { height: 1.6, bed: 1.22, breadth: 0.11, count: 11, parting: 0.86 } },
    surge: { about: 'A strong tidal pulse sweeps broad blades wide and shakes loose a stream of bubbles.', params: { parting: 1.62, sway: 0.29, breadth: 0.22, count: 6, bubbles: 30, hold: 0.39 }, intensity: 1.2 },
    hanging: {
      about: 'Long kelp fronds hang from an anchor above and bend aside shedding bubbles that rise past them.',
      colors: ['#2b8f57', '#0b4a44', '#b9e878'], mirror: true, gravity: -1, speed: 0.88,
      params: { height: 2.6, sway: 0.27, breadth: 0.15, count: 7, parting: 1.34, bubbles: 26, hold: 0.52 },
      parts: { shortLeaves: { offset: [0, -2.45] }, tallLeaves: { offset: [0, -2.45] }, veins: { offset: [0, -2.45] }, bubbles: { offset: [0, -1.35] } },
    },
    grassClump: {
      about: 'A dense clump of short meadow grass opens slowly to either side, with sunlit straw tips and no water bubbles.',
      colors: ['#579b33', '#295022', '#ecdf8c'], speed: 0.62,
      params: { count: 11, height: 1.95, breadth: 0.22, bed: 0.72, parting: 0.92, sway: 0.13, hold: 0.6 },
      parts: { bubbles: { off: true } },
    },
  },
  reduced(fx) {
    const { count, height, breadth, bed, parting, sway, hold, bubbles } = fx.p as Record<'count' | 'height' | 'breadth' | 'bed' | 'parting' | 'sway' | 'hold' | 'bubbles', number>;
    const n = Math.round(count);
    const power = Math.sqrt(fx.intensity);
    for (let i = 0; i < n; i++) {
      for (const side of [-1, 1]) {
        const f = (i + 0.42) / n;
        const phase = 4.13 * i + side * 1.7;
        const near = i % 2 === 1;
        const length = height * (0.91 - 0.17 * f + 0.095 * Math.sin(phase) - (near ? 0.2 : 0));
        const path = (s: number, u: number): [number, number] => {
          const gap = parting * (0.29 + 0.35 * smooth(u / 0.38) * smooth((hold + 0.35 - u) / 0.36));
          return [side * (f * bed + gap * (1 - 0.46 * f) * s * s) + sway * s * Math.sin(phase + 5 * s),
            s * (length - 0.24 * gap) + 0.06 * Math.sin(phase)];
        };
        const width = (u: number) => breadth * power * smooth(u / 0.14) * smooth((1 - u) / 0.25);
        fx.ribbon({ name: near ? 'shortLeaves' : 'tallLeaves', dur: 1.92, segments: 14, path, head: 1, tail: 0,
          width, taper: s => (0.52 + 0.68 * Math.sin(Math.PI * s)) * (1 - s ** 4),
          color: near ? ['secondary', 'accent', 'primary'] : ['secondary', 'primary', 'accent'], glow: 0.04 });
        if (!near) fx.ribbon({ name: 'veins', dur: 1.92, segments: 9, path, head: 1, tail: 0,
          width: u => width(u) * 0.16, taper: s => Math.sin(Math.PI * s), color: ['primary', 'core', 'accent'], glow: 0.12 });
      }
    }
    fx.sprites({ name: 'bubbles', sprite: 'ring', count: bubbles * fx.intensity, at: 0.29, emit: 0.54,
      from: { shape: 'disc', at: [0, 0.68], r: 0.34 }, life: [0.65, 1.05], gravity: -1.85, speed: 0.08,
      size: [0.055, 0.112], sizeOver: u => smooth(u / 0.14) * smooth((1 - u) / 0.27), color: ['accent', 'core', 'primary'] });
    fx.sound('hit', { at: 0.32, volume: 0.12, pitch: 0.62 });
  },
  build(fx) {
    const { count, height, breadth, bed, parting, sway, hold, bubbles } = fx.p as Record<'count' | 'height' | 'breadth' | 'bed' | 'parting' | 'sway' | 'hold' | 'bubbles', number>;
    const power = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const envelope = (u: number) => smooth(u / 0.09) * smooth((0.97 - u) / 0.19);
    // Interleave low foreground leaves and tall rear shoots without moving the roots.
    for (let i = 0; i < n; i++) {
      for (const side of [-1, 1]) {
        const near = i % 2 === 1;
        const f = (i + 0.42) / n;
        const phase = 4.13 * i + side * 1.7;
        const root = side * (f + 0.16 * Math.sin(phase) / n) * bed;
        const base = 0.06 * Math.sin(phase * 1.3) + 0.09 * f - (near ? 0.08 : 0);
        const length = height * (0.91 - 0.17 * f + 0.095 * Math.sin(phase) - (near ? 0.2 : 0));
        const lean = side * (0.5 * f - 0.3) + 0.14 * Math.cos(phase);
        const span = parting * (1 - 0.59 * f) * Math.min(1, length / 1.65) * power;
        const width = breadth * (0.94 + 0.16 * Math.cos(phase)) * power;
        const delay = 0.08 * f + 0.018 * Math.cos(phase);
        const path = (s: number, u: number): [number, number] => {
          const t = u - delay - 0.065 * s;
          const release = smooth((u - hold - 0.35 * delay - 0.025 * s) / 0.18);
          const push = smooth((t - 0.055) / 0.21) * (1 - release);
          const recoil = 0.075 * Math.sin(Math.PI * smooth((u - hold - 0.15) / 0.13));
          const bend = span * (push - recoil);
          const wave = sway * (0.7 * Math.sin(6.9 * s - 8 * u + phase) + 0.55 * Math.sin(9 * u - 3 * s));
          const reach = smooth((0.97 - u) / 0.16);
          return [root + reach * s * (lean + wave + side * bend * (0.6 + 0.4 * s)),
            reach * s * (length - 0.48 * bend * s) + base];
        };
        fx.ribbon({
          name: near ? 'shortLeaves' : 'tallLeaves', dur: 1.92, segments: 14, path, head: 1, tail: 0,
          width: u => width * envelope(u), taper: s => (0.52 + 0.68 * Math.sin(Math.PI * s)) * (1 - s ** 4),
          color: near ? ['secondary', 'accent', 'primary'] : ['secondary', 'primary', 'accent'], glow: 0.04,
        });
        if (!near) {
          fx.ribbon({
            name: 'veins', dur: 1.92, segments: 9, head: 1, tail: 0,
            path: (s, u) => path(0.12 + s * 0.79, u),
            width: u => width * 0.16 * envelope(u), taper: s => Math.sin(Math.PI * s),
            color: ['primary', 'core', 'accent'], glow: 0.12,
          });
        }
      }
    }
    fx.sprites({
      name: 'bubbles', sprite: 'ring', count: bubbles * fx.intensity, at: 0.29, emit: 0.54,
      from: { shape: 'disc', at: [0, 0.52], r: 0.38 }, life: [0.65, 1.05],
      speed: [0.08, 0.44], gravity: -3.6, drag: 0.48, size: [0.055, 0.112],
      sizeOver: u => smooth(u / 0.14) * smooth((1 - u) / 0.27), color: ['accent', 'core', 'primary'], glow: 0.34,
    });
    fx.sound('hit', { at: 0.32, volume: 0.12, pitch: 0.62 });
  },
});
