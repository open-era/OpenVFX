import { defineEffect } from '../../core/index.ts';

// Horizontal tracks turn towards the same socket. The moving end travels
// along the track, so a corner stays in place until the erasure reaches it.
function track(x: number, row: number, turn: number, side: number): [number, number] {
  return [side * x, row * Math.min(1, x / turn)];
}

function socket(s: number, radius: number): [number, number] {
  const x = Math.abs(4 * s - 2) - 1;
  return [radius * x, radius * (1 - Math.abs(x)) * (s < 0.5 ? 1 : -1)];
}

export default defineEffect({
  id: 'light.inward-ground-lines',
  title: 'Inwardly vanishing ground lines',
  category: 'light',
  use: 'Place at the feet of a target just before impact to erase its floor markings from both ends into a single point.',
  find: {
    en: ['inwardly vanishing ground lines', 'floor stripes retract to center', 'collapsing ground telegraph', 'inward line wipe', 'converging circuit traces'],
    zh: ['向内消失的地面线条', '地面光线向中心收缩', '地板线条回收', '收拢的攻击预警线'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 0.96, extent: 2.65, extentMax: 3.55,
  kind: 'trace', objects: [], elemental: true,
  params: {
    rows: { default: 3, min: 1, max: 4, about: 'Number of tracks on each side of the middle stripe.' },
    radius: { default: 2.45, min: 1.8, max: 3.35, about: 'Reach of each half of the middle stripe.' },
    depth: { default: 1.2, min: 0.8, max: 1.65, about: 'Ground distance from the middle stripe to the outside row.' },
    width: { default: 0.125, min: 0.085, max: 0.16, about: 'Thickness of each painted line.' },
    bend: { default: 0.47, min: 0.3, max: 0.68, about: 'Fraction of the reach where the outer tracks turn towards the centre.' },
    stagger: { default: 0.17, min: 0.04, max: 0.28, about: 'Seconds between the outside pair starting to vanish and the middle line following.' },
    tip: { default: 0.18, min: 0.11, max: 0.28, about: 'Fraction of each remaining track occupied by its bright arrowhead.' },
    hub: { default: 0.27, min: 0.16, max: 0.4, about: 'Radius of the central diamond that closes after the last tip arrives.' },
  },
  variants: {
    tripwire: { about: 'Three long, thin red tripwires snap shut for a narrow trap.', colors: ['#ff384b', '#b21b53', '#ffbf64'], speed: 1.4, params: { rows: 1, radius: 3.25, depth: 0.8, width: 0.09 } },
    cascade: { about: 'A deep bank of blue tracks closes in a slow wave from the outer rows.', colors: ['#3796ff', '#6543ee', '#6bffdd'], speed: 0.76, params: { rows: 4, depth: 1.6, stagger: 0.28, bend: 0.62 } },
    clamp: { about: 'Short broad gold jaws close together around a large socket for a heavy strike.', colors: ['#ffb033', '#ed572c', '#fff790'], params: { rows: 2, width: 0.14, radius: 1.86, tip: 0.26, stagger: 0.05, hub: 0.38 } },
    startLights: { about: 'White start lamps chase along straight lanes into the middle like a launch signal.', colors: ['#ffffff', '#dbe9ff', '#ffffff'], speed: 1.08, glow: 1.6, params: { rows: 2, radius: 2.6, depth: 1.25, width: 0.16, bend: 0.3, stagger: 0.28, tip: 0.28, hub: 0.17 } },
  },
  build(fx) {
    const { rows, radius, depth, width, bend, stagger, tip, hub } = fx.p as Record<'rows' | 'radius' | 'depth' | 'width' | 'bend' | 'stagger' | 'tip' | 'hub', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(rows);
    const weight = k * width * (1 + fx.look.solid * 0.16);
    for (let i = -n; i <= n; i++) {
      const f = Math.abs(i) / n;
      const row = k * depth * i / n;
      const turn = k * radius * bend * (0.6 + 0.4 * f);
      const reach = k * radius * (1 - 0.24 * f * f);
      const gap = k * hub / (1 + Math.abs(row) / turn);
      const wait = 0.06 + stagger * (1 - f);
      const dur = 0.79 - stagger * f;
      const remaining = (u: number) => 1 - Math.pow(Math.max(0, (u * dur - wait) / (dur - wait)), 1.65);
      const end = (u: number) => gap + (reach - gap) * remaining(u);
      const line = (u: number) => weight * Math.min(1, 0.38 + u * 9, remaining(u) * 4);
      for (const side of [-1, 1]) {
        fx.ribbon({
          name: i === 0 ? 'spine' : 'tracks', space: 'ground', dur,
          path: (s, u) => {
            // Reserve the last quarter of the gradient for the sliding head.
            const fraction = s < 0.75 ? s * (1 - tip) / 0.75 : 1 - (1 - s) * 4 * tip;
            return track(gap + fraction * (end(u) - gap), row, turn, side);
          },
          taper: s => s < 0.75 ? Math.min(1, 0.24 + s * 2) : s < 0.875 ? 1 + 7 * (s - 0.75) : 15 * (1 - s),
          width: line, glow: 0.58,
          color: i % 2 === 0
            ? ['primary', 'primary', 'primary', 'primary', 'primary', 'primary', 'accent', 'core', 'accent']
            : ['primary', 'secondary', 'secondary', 'secondary', 'secondary', 'secondary', 'accent', 'core', 'accent'],
        });
      }
    }
    fx.ribbon({
      name: 'socket', space: 'ground', taper: () => 1, dur: 0.89,
      path: (s, u) => socket(s, k * hub * Math.min(1, (1 - u) * 5)),
      width: u => weight * (0.8 + u) * Math.min(1, (1 - u) * 6),
      color: ['accent', 'core', 'accent', 'core', 'accent'], glow: 0.7,
    });
    fx.sprites({
      name: 'flecks', space: 'ground', at: 0.72, count: Math.round(8 * fx.intensity), sprite: 'spark',
      life: [0.105, 0.165], speed: [1.1 * k, 3.2 * k], drag: 5, size: [weight * 0.38, weight * 0.67],
      aspect: [1.4, 2.3], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.75,
    });
    fx.sound('hit', { at: 0.76 });
  },
  reduced(fx) {
    const { radius, depth, width, bend, hub } = fx.p as Record<'radius' | 'depth' | 'width' | 'bend' | 'hub', number>;
    const k = Math.sqrt(fx.intensity);
    const close = (u: number) => Math.min(1, (1 - u) * 2.4);
    for (const i of [-1, 0, 1]) {
      const row = i * depth * k * 0.72;
      const turn = radius * bend * k;
      const gap = k * hub / (1 + Math.abs(row) / turn);
      for (const side of [-1, 1]) {
        fx.ribbon({
          name: i === 0 ? 'spine' : 'tracks', space: 'ground', dur: 0.8,
          path: (s, u) => track(gap + s * (k * radius * (i ? 0.6 : 0.76) - gap) * (0.72 + 0.28 * close(u)), row, turn, side),
          width: u => k * width * close(u), color: ['secondary', 'primary', 'accent'], glow: 0.3,
        });
      }
    }
    fx.ribbon({ name: 'socket', space: 'ground', taper: () => 1, dur: 0.89, path: s => socket(s, k * hub),
      width: u => 1.3 * k * width * Math.min(1, (1 - u) * 4), color: ['accent', 'core', 'accent'], glow: 0.4 });
    fx.sound('hit', { at: 0.76 });
  },
});
