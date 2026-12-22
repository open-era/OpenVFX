import { defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { rainBark, rainBlade } from '../../shapes/wet-trunk-leaves.ts';

function foliage(motion: number) {
  return function build(fx: Fx) {
    const { leaves, trunk, reach, length, breadth, sway, lag, dew } = fx.p as Record<
      'leaves' | 'trunk' | 'reach' | 'length' | 'breadth' | 'sway' | 'lag' | 'dew', number>;
    const strength = Math.sqrt(fx.intensity);
    const count = Math.round(leaves);
    const phase = fx.rand.angle();
    const lean = fx.rand.range(-0.09, 0.09);
    const close = { size: keys([0, 1], [0.17, 0.88], [0.62, 0]), alpha: keys([0, 1], [0.34, 1], [0.6, 0]) };
    const beadClose = { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.12, 1], [0.32, 0]) };
    const wind = motion * sway * Math.min(1.2, strength);
    const shoots: ((s: number, u: number) => Vec2)[] = [];
    const beads: ((s: number, u: number) => Vec2)[] = [];
    // Each run of 12 segments has a zero-width join to the next shoot or droplet.
    const drawPlane = () => {
      const stems = shoots.splice(0);
      const drops = beads.splice(0);
      const segments = stems.length * 12 - 1;
      const index = (s: number) => Math.floor(Math.round(s * segments) / 12);
      const local = (s: number) => (Math.round(s * segments) % 12) / 11;
      fx.ribbon({ name: 'shoots', segments, head: 1, tail: 0, width: 0.145 * Math.sqrt(trunk),
        path: (s, u) => stems[index(s)]!(local(s), u),
        taper: s => local(s) === 0 || local(s) === 1 ? 0 : 1.25 - 0.56 * local(s),
        color: 'primary', close });
      fx.ribbon({ name: 'dew', segments, head: 1, tail: 0, width: 1.33 * dew * (0.7 + 0.3 * strength),
        path: (s, u) => drops[index(s)]!(local(s), u),
        taper: s => Math.sqrt(Math.max(0, Math.sin(Math.PI * local(s)))) * (0.44 + 0.9 * local(s)),
        color: 'accent', close: beadClose });
      fx.ribbon({ name: 'dew', segments, head: 1, tail: 0, width: 0.53 * dew,
        path: (s, u) => {
          const [x, y] = drops[index(s)]!(0.25 + 0.38 * local(s), u);
          return [x - 0.14 * dew, y];
        }, taper: s => Math.sin(Math.PI * local(s)), color: 'core', close: beadClose });
    };
    // The upper shoots pass behind the trunk; the lower pair wrap across its face.
    for (let i = 0; i < count; i++) {
      const front = i >= 2;
      if (i === 2) {
        drawPlane();
        fx.shape(rainBark, { name: 'trunk', size: [trunk, 2.36], color: 'secondary',
          color2: 'primary', color3: 'accent', p: { lean }, close });
      }
      const side = i % 2 === 0 ? -1 : 1;
      const level = i / (count - 1);
      const y = 1.45 - 2.85 * level + fx.rand.range(-0.09, 0.09);
      const root = trunk * (lean * y / 2.36 + side * (front ? -0.17 : 0.28));
      const arm = reach * fx.rand.range(0.78, 1.11);
      const h = fx.rand.range(0.14, 0.41);
      const offset = phase + lag * level + fx.rand.range(-0.35, 0.35);
      const a = (u: number) => TAU * u + offset;
      const gust = (u: number) => wind * (Math.sin(a(u)) + 0.23 * Math.sin(2 * a(u) + 0.6));
      const stem = (s: number, u: number): Vec2 => [
        root + side * arm * s + gust(u) * 0.46 * s * s,
        y + h * s - 0.14 * Math.sin(Math.PI * s) + side * gust(u) * 0.35 * s * s,
      ];
      shoots.push((s, u) => stem(s * 1.08, u));

      const span = length * fx.rand.range(0.85, 1.08) * (front ? 1 : 0.86);
      const fullness = breadth * Math.min(1, 7 / count);
      const drop = fx.rand.range(0.44, 0.9);
      const bow = fx.rand.range(0.16, 0.32);
      const bend = (u: number) => -drop + side * wind * Math.sin(a(u) - 0.65);
      const half = (u: number) => span * (1 + side * 0.24 * gust(u)) / 1.84;
      // Use the same parametric rib for the blade, its glint and the water hanging from the tip.
      const rib = (t: number, u: number): Vec2 => {
        const [x, base] = stem(1, u);
        return [x + side * 1.84 * half(u) * t, base + span * 0.52 * (bend(u) * t + 4 * bow * t * (1 - t))];
      };
      fx.shape(rainBlade, {
        name: 'leaves', size: [half, span * 0.52], pos: u => {
          const [x, base] = stem(1, u);
          return [x + side * half(u) * 0.92, base + span * 0.26 * bend(u)];
        },
        color: i % 3 === 1 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
        p: { side, bow, bend, breadth: u => fullness * (0.92 + 0.18 * gust(u)),
          sheen: u => 0.42 + 0.18 * motion * Math.sin(a(u) - 0.8) }, close,
      });
      const radius = dew * fx.rand.range(0.74, 1.16) * (0.7 + 0.3 * strength);
      const size = (u: number) => radius * (1 + 0.15 * motion * Math.cos(2 * a(u)));
      beads.push((s, u) => {
        const [x, tip] = rib(0.97, u);
        return [x, tip + size(u) * (0.12 - 1.88 * s)];
      });
    }
    drawPlane();
    fx.sound('whoosh', { loop: true, volume: 0.08, pitch: 0.75 });
  };
}

export default defineEffect({
  id: 'nature.wet-trunk-leaves', title: 'Wet leaves swaying around a trunk', category: 'nature',
  use: 'Center on a tree trunk after rain to see wet leaves nod in the wind with drops clinging to their tips.',
  find: {
    en: ['wet leaves swaying around trunk', 'rain soaked tree leaves', 'dew on swaying foliage', 'water beads on leaf tips', 'wet branches in a breeze'],
    zh: ['树干周围摇曳的湿叶', '雨后树叶随风摆动', '叶尖挂着水珠', '带露珠的枝叶'],
  },
  kind: 'strips', objects: ['trunk'], events: ['weather.rain'], elemental: true,
  timing: 'loop', duration: 4, release: 0.64, extent: 2.65, extentMax: 3.5,
  params: {
    leaves: { default: 7, min: 5, max: 9, about: 'Number of shoots bearing wet leaves.' },
    trunk: { default: 0.73, min: 0.48, max: 0.94, about: 'Width of the fluted trunk and its roots.' },
    reach: { default: 0.76, min: 0.62, max: 1.04, about: 'Length of the stems reaching past the bark.' },
    length: { default: 1.32, min: 0.94, max: 1.66, about: 'Length of each leaf from stem to tip.' },
    breadth: { default: 0.44, min: 0.28, max: 0.58, about: 'Fullness of the curved leaf blades.' },
    sway: { default: 0.36, min: 0.1, max: 0.56, about: 'Swing of the stems and nod of the tips.' },
    lag: { default: 2.4, min: 0.5, max: 4.8, about: 'Phase delay of the breeze between the top and bottom shoots.' },
    dew: { default: 0.175, min: 0.105, max: 0.23, about: 'Size of the water beads suspended from the leaves.' },
  },
  variants: {
    rainforest: { about: 'Heavy emerald foliage glistens after a tropical shower.',
      colors: ['#22935f', '#123938', '#91db64', '#d9ffff'], params: { leaves: 9, breadth: 0.57, length: 1.55, dew: 0.18 } },
    autumn: { about: 'A gust shakes a few copper leaves on a broad trunk.',
      colors: ['#ed713b', '#642839', '#ffbe3c', '#fff7dd'], speed: 1.35, params: { leaves: 5, sway: 0.54, trunk: 0.92 } },
    morningMist: { about: 'Small blue leaves stir slowly under large beads of dew.',
      colors: ['#5daacc', '#28375c', '#7be3d3'], speed: 0.72, params: { length: 1, reach: 0.66, sway: 0.15, dew: 0.19 } },
    struckFlash: { about: 'Hanging raindrops on the wet leaves flash bright white as a gust strikes them.',
      colors: ['#0f4250', '#061f2a', '#bff4ff', '#ffffff'], speed: 1.65, glow: 3.6, intensity: 1.5,
      params: { leaves: 7, sway: 0.56, lag: 0.8, dew: 0.23 }, parts: { dew: { size: 1.26 } } },
    treetopShake: { about: 'A full treetop canopy shudders all at once and flashes bright yellow-green leaves.',
      colors: ['#86d11e', '#1c3d24', '#ffd83a', '#fffbe6'], speed: 1.95, glow: 3.2, intensity: 1.55,
      params: { leaves: 9, length: 1.66, breadth: 0.58, sway: 0.56, lag: 0.5, reach: 1 },
      parts: { dew: { off: true }, leaves: { size: 1.16, saturation: 1.12 }, shoots: { size: 1.06 } } },
  },
  build: foliage(1), reduced: foliage(0.14),
});
