import { defineEffect, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Params = 'ribbons' | 'turns' | 'height' | 'radius' | 'clothWidth' | 'flutter' | 'drift' | 'wisps';

const DURATION = 3;
const TAU = Math.PI * 2;
const clamp = (v: number): number => Math.max(0, Math.min(1, v));

const PAINTS: readonly (readonly Role[])[] = [
  ['secondary', 'primary', 'core', 'primary'],
  ['accent', 'primary', 'core', 'accent'],
  ['primary', 'secondary', 'accent', 'core'],
];

function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.ribbons);
  const { turns, height, radius, clothWidth, flutter, drift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next() * TAU;
  const sway = fx.rand.next() * TAU;

  // The climb: the head of each band rises along the helix, the tail follows, then both leave the top.
  const head = (u: number): number => (calm ? 1 : clamp(u / 0.55));
  const tail = (u: number): number => (calm ? 0 : clamp((u - 0.5) / 0.5) ** 1.2);
  const open = keys([0, 0], [0.08, 1], [0.85, 1], [0.98, 0], [1, 0]);

  for (let i = 0; i < count; i += 1) {
    const lane = i / count;
    const base = phase + lane * TAU;
    const paint = PAINTS[i % PAINTS.length] ?? PAINTS[0]!;
    const lag = (i % 3) * 0.05;
    const spin = (i % 2 === 0 ? 1 : -1) * 0.6;
    // Position on the helix. The axis wanders in the breeze and the helix opens up as it climbs.
    const place = (s: number, u: number): { x: number; y: number; a: number } => {
      const r = radius * (0.55 + 0.6 * s) * (1 + 0.12 * Math.sin(s * 5 + i));
      const a = base + turns * TAU * s + (calm ? 0 : u * spin * TAU * 0.5);
      const wob = flutter * 0.22 * Math.sin(s * 9 + sway + i * 1.7 + (calm ? 0 : u * 7));
      const x = r * Math.cos(a) + drift * s * s * 1.6 + wob;
      const y = height * s + r * 0.22 * Math.sin(a) + wob * 0.6;
      return { x, y, a };
    };
    const path = (s: number, u: number): [number, number] => {
      const q = place(s, u);
      return [q.x, q.y - height * 0.5];
    };
    // A flat cloth strip turns edge-on as it twists: width follows the helix angle.
    const twistW = (s: number): number => {
      const a = base + turns * TAU * s;
      return 0.3 + 0.7 * Math.abs(Math.cos(a * 0.5 + 0.4));
    };
    const taper = (s: number): number => twistW(s) * Math.sin(Math.PI * clamp(0.04 + 0.92 * s)) ** 0.35;
    const dur = DURATION - lag;
    fx.ribbon({
      name: 'cloth', at: lag, dur, path, head, tail, taper,
      width: u => clothWidthAt(clothWidth, k, open(u)), color: paint, alpha: flat ? 1 : 0.92,
      glow: 0.12,
    });
    fx.ribbon({
      name: 'hem', at: lag, dur, path: (s, u) => {
        const q = place(s, u);
        const off = 0.42 * clothWidth * twistW(s) * Math.cos(q.a * 0.5 + 0.4);
        return [q.x + off * 0.5, q.y - height * 0.5 + off];
      },
      head, tail, taper, width: u => clothWidthAt(clothWidth * 0.2, k, open(u)),
      color: ['core', 'accent', 'core'], alpha: flat ? 1 : 0.8, glow: 0.6,
    });
  }

  // Loose threads and fluff carried up by the same air.
  fx.sprites({
    name: 'wisps', sprite: 'mote', count: fx.p.wisps * fx.intensity, life: [1.0, 1.5], at: 0.2, emit: 1.4,
    from: { shape: 'disc', r: radius * 1.1, at: [0, -height * 0.5] },
    dir: Math.PI / 2, spread: 0.7, speed: [0.3, 0.9], gravity: -1.2, drag: 0.8, wobble: { amp: 0.25, freq: 2 },
    size: [0.05, 0.11], sizeOver: fade(0.2, 0.55), alphaOver: fade(0.2, 0.5),
    color: ['core', 'primary', 'accent', 'secondary'], glow: 0.5,
    close: { size: keys([0, 1], [0.8, 0]) },
  });
  fx.sound('whoosh', { volume: 0.5 });
}

function clothWidthAt(w: number, k: number, o: number): number {
  return w * k * o;
}

export default defineEffect({
  id: 'wind.twisting-cloth-ribbons',
  title: 'Twisting cloth ribbons',
  category: 'wind',
  use: 'Place at the ground under a gust, banner storm or magic wind: long strips of cloth spin up in a twisting helix and drift away overhead.',
  find: {
    en: ['twisting airborne cloth ribbons', 'cloth ribbons in the wind', 'twisting ribbons rising', 'fabric strips twirling up', 'silk ribbons spiral in the air'],
    zh: ['扭转飘舞的布条', '空中飘带', '布带旋转上升', '风中丝带'],
  },
  events: ['dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 4.4,
  center: [0, 0],
  kind: 'strips',
  objects: [],
  elemental: true,
  params: {
    ribbons: { default: 3, min: 2, max: 6, about: 'Number of cloth strips in the twist; rounded to a whole number.' },
    turns: { default: 1.6, min: 0.6, max: 3, about: 'Full turns each strip winds round the rising axis.' },
    height: { default: 3.2, min: 1.8, max: 4.4, about: 'How high the strips climb, in units.' },
    radius: { default: 1.1, min: 0.45, max: 1.5, about: 'Width of the twist around its axis, in units.' },
    clothWidth: { default: 0.42, min: 0.16, max: 0.5, about: 'Width of each strip of cloth, in units.' },
    flutter: { default: 1, min: 0, max: 2, about: 'How much the cloth ripples; 0 for smooth strips.' },
    drift: { default: 0.5, min: -1.2, max: 1.2, about: 'How far the top leans downwind; negative leans the other way.' },
    wisps: { default: 14, min: 0, max: 30, about: 'Loose threads of fluff carried along; 0 for none.' },
  },
  variants: {
    greyRibbons: {
      about: 'Plain grey cloth ribbons twisting upward in a steady draught.',
      colors: ['#9aa0a6', '#5c6166', '#d4d8dc', '#f2f4f5'],
      params: { ribbons: 4, turns: 1.9, flutter: 0.8 },
    },
    silkStorm: {
      about: 'Six bright silk strips whipping round in a tight, fast gale.',
      colors: ['#ff5aa5', '#7a2bd6', '#ffd24d', '#fff0f8'],
      speed: 1.25,
      params: { ribbons: 6, turns: 2.6, radius: 0.7, clothWidth: 0.24, flutter: 1.6, wisps: 24 },
    },
    slowVeil: {
      about: 'Two wide pale veils unwinding slowly in a high lazy spiral.',
      colors: ['#bfe3ff', '#6a8fd0', '#e9f6ff'],
      speed: 0.7,
      params: { ribbons: 2, turns: 0.9, height: 4.2, radius: 1.3, clothWidth: 0.48, flutter: 0.5, drift: 1 },
    },
    raisedPatterns: {
      about: 'Broad stiff embroidered-pattern cloth patches lift whole and unbroken, with no ripple and no loose threads.',
      colors: ['#c8423e', '#1f6f68', '#f2c14e', '#fff3d0'],
      speed: 0.8,
      glow: 0.35,
      params: { ribbons: 6, turns: 0.6, height: 3, radius: 0.75, clothWidth: 0.5, flutter: 0, drift: 0, wisps: 0 },
      parts: {
        cloth: { size: 1.1 },
        hem: { size: 1.5, colors: ['#fff3d0', '#f2c14e', '#ffe9a8'] },
        wisps: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
