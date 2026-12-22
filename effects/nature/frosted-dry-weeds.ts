import { defineEffect, keys, TAU } from '../../core/index.ts';

type Point = [number, number, number];

export default defineEffect({
  id: 'nature.frosted-dry-weeds',
  title: 'Frosted dry weeds swaying',
  category: 'nature',
  use: 'Place the roots along a frozen path or field edge to show a breeze bending brittle winter weeds.',
  find: {
    en: ['frosted dry weeds swaying', 'hoarfrost on dead grass', 'icy roadside weeds', 'winter seed heads in the wind', 'frost covered dry stalks'],
    zh: ['风中摇曳的结霜枯草', '挂霜的野草', '冬日枯草随风摆动', '霜冻草穗'],
  },
  events: ['weather.snow'],
  timing: 'loop', duration: 4, release: 0.65,
  extent: 2.65, extentMax: 3.65, center: [0, 2],
  kind: 'branch', objects: ['stalks', 'leaves', 'seedHeads'], elemental: true,
  params: {
    count: { default: 7, min: 4, max: 9, about: 'Number of rooted seed stalks in the clump.' },
    spread: { default: 2.7, min: 1.5, max: 3.5, about: 'Width of the clump at the ground.' },
    height: { default: 3.9, min: 3, max: 4.8, about: 'Length of the tallest stalk including its seed head.' },
    sway: { default: 0.44, min: 0.1, max: 0.75, about: 'Sideways travel of the tips in a gust.' },
    gusts: { default: 2, min: 1, max: 4, about: 'Number of gusts passing through the clump per cycle.' },
    blade: { default: 0.7, min: 0.38, max: 0.95, about: 'Reach of each curled leaf away from the stalk.' },
    seedSize: { default: 0.17, min: 0.11, max: 0.24, about: 'Width of the dry seed clusters.' },
    frost: { default: 0.09, min: 0.045, max: 0.15, about: 'Thickness of the crust of ice on exposed edges.' },
  },
  variants: {
    hardFreeze: {
      about: 'Heavy blue rime weighs down the heads in nearly still air.',
      colors: ['#98becb', '#526186', '#a4ecff', '#f1fdff'], speed: 0.7,
      params: { frost: 0.15, seedSize: 0.22, gusts: 1, sway: 0.15 },
    },
    ditchGrass: {
      about: 'A low dense verge of old straw ripples beside a snowbound ditch.',
      colors: ['#ca984e', '#855b43', '#bee0ee', '#ffffff'],
      params: { count: 9, spread: 3.5, height: 3, blade: 0.89, seedSize: 0.12 },
    },
    crosswind: {
      about: 'A few tall stems whip back and forth on an exposed ridge.',
      params: { count: 4, height: 4.6, sway: 0.75, gusts: 3, spread: 2.1, blade: 0.5 },
    },
  },
  build(fx) {
    const { count, spread, height, sway, gusts, blade, seedSize, frost } = fx.p as Record<
      'count' | 'spread' | 'height' | 'sway' | 'gusts' | 'blade' | 'seedSize' | 'frost', number>;
    const n = Math.round(count);
    const weight = Math.sqrt(fx.intensity) * (fx.look.theme.pixel > 0 ? 1.32 : 1);
    const breeze = sway * (fx.reduced ? 0.12 : 1);
    const beats = fx.reduced ? 1 : Math.round(gusts);
    const phase = fx.rand.angle();
    const close = {
      size: keys([0, 1], [0.26, 0.75], [0.82, 0], [1, 0]),
      alpha: keys([0, 1], [0.4, 1], [0.82, 0], [1, 0]),
    };
    for (let i = 0; i < n; i++) {
      const lane = 2 * i / (n - 1) - 1;
      const x = lane * spread * 0.5 + fx.rand.range(-0.08, 0.08);
      const y = fx.rand.range(-0.05, 0.09);
      const z = fx.rand.range(-spread * 0.42, spread * 0.42);
      const h = height * (0.94 - 0.2 * Math.abs(lane) + fx.rand.range(-0.15, 0.06));
      const lean = lane * 0.49 + fx.rand.range(-0.24, 0.24);
      const leanZ = fx.rand.range(-0.55, 0.55);
      const kink = fx.rand.range(-0.15, 0.15);
      const kinkZ = fx.rand.range(-0.18, 0.18);
      const delay = phase - x * 0.74 + fx.rand.range(-0.32, 0.32);
      const stemWidth = weight * fx.rand.range(0.073, 0.103);
      // A gust bends the upper internodes first; the roots stay pinned and the head dips under the load.
      const stalk = (s: number, u: number): Point => {
        const t = TAU * u * beats + delay - 0.65 * s;
        const bend = breeze * (0.78 * Math.sin(t) + 0.22 * Math.sin(2 * t + delay));
        const bendZ = breeze * 0.35 * Math.cos(t + phase);
        return [x + lean * s + kink * Math.sin(s * 5) + s * s * bend,
          y + h * s - s * s * 0.22 * (lean + bend) ** 2,
          z + leanZ * s + kinkZ * Math.sin(s * 5) + s * s * bendZ];
      };
      fx.ribbon({ name: 'stalks', path: stalk, segments: 8, width: stemWidth, taper: s => 1.22 - 0.78 * s,
        color: ['secondary', fx.recoloured('stalks') ? 'primary' : 'gold', 'secondary'], glow: 0, close });
      const side = fx.rand.sign();
      for (let j = 0; j < 2; j++) {
        const at = 0.16 + j * 0.29 + fx.rand.range(-0.095, 0.13);
        const dir = j === 0 ? side : -side;
        const dirZ = fx.rand.range(-0.9, 0.9);
        const span = blade * fx.rand.range(0.58, 1.22);
        const droop = fx.rand.range(0.35, 1.25);
        const rise = fx.rand.range(0.78, 1.65);
        const leaf = (s: number, u: number): Point => {
          const [a, b, c] = stalk(at, u);
          const flutter = breeze * Math.sin(TAU * beats * u + delay + j) * 0.28;
          const fall = Math.min(at * h * 0.86 / span, droop + dir * flutter - 0.58);
          return [a + span * (dir * s + flutter * s * s),
            b + span * s * (rise * (1 - s) - fall * s),
            c + span * (dirZ * s + flutter * 0.25 * s * s)];
        };
        fx.ribbon({ name: 'leaves', path: leaf, width: 0.135 * weight, segments: 6,
          taper: s => (0.4 + 2.8 * s) * (1 - s), color: ['secondary', 'primary', 'secondary'], glow: 0, close });
        if (j === 1) fx.ribbon({ name: 'rime', segments: 6, width: frost * weight * 0.94, close,
          path: (s, u) => { const [a, b, c] = leaf(s, u); return [a, b + 0.062 * weight * (1 - s * s), c + 0.015]; },
          taper: s => (1 - s * s) * (0.91 + 0.49 * Math.cos(31 * s)), color: ['accent', 'core', 'accent'], glow: 0.22 });
      }
      // Two smaller, splayed spikelets flank the terminal ear. Frost sits on the windward ridge.
      for (let j = -1; j <= 1; j++) {
        const start = j === 0 ? 0.8 : fx.rand.range(0.6, 0.76);
        const length = j === 0 ? 0.2 : fx.rand.range(0.08, 0.15);
        const fork = j * fx.rand.range(0.14, 0.31);
        const forkZ = j * fx.rand.range(-0.22, 0.22);
        const ear = (s: number, u: number): Point => {
          const [a, b, c] = stalk(start + length * s, u);
          return [a + fork * s, b, c + forkZ * s];
        };
        const w = seedSize * weight * (j === 0 ? 1 : 0.68);
        fx.ribbon({ name: 'seedHeads', path: ear, width: w, segments: j === 0 ? 7 : 4, close, glow: 0.05,
          taper: s => 0.06 + Math.sin(Math.PI * s) * (0.79 + 0.28 * Math.cos((j === 0 ? 7 : 4) * Math.PI * s)),
          color: ['secondary', fx.recoloured('seedHeads') ? 'primary' : 'gold', 'accent'] });
        if (j === 0) fx.ribbon({ name: 'rime', width: frost * Math.sqrt(weight), segments: 7, close, glow: 0.32,
          path: (s, u) => { const [a, b, c] = ear(s, u); return [a - 0.32 * w * Math.sin(Math.PI * s), b, c + 0.015]; },
          taper: s => (0.55 + 0.88 * Math.sin(Math.PI * s)) * (1 + 0.51 * Math.cos(7 * Math.PI * s)),
          color: ['accent', 'core', 'accent'] });
      }
    }
    fx.sound('whoosh', { loop: true, volume: 0.09 });
  },
});
