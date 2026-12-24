import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { quiverGlass, quiverPearls, quiverRay } from '../../shapes/light-shivering-mirrors.ts';

type Controls = 'height' | 'gap' | 'tremor' | 'rate' | 'rim' | 'band' | 'count' | 'radius';

// The triptych stands in space: the centre pane sits back, each wing folds forward on its outer edge and turns
// inward around the vertical axis, and every pane leans back a little. 2D hosts ignore depth and facing, so the
// flat drawing stays exactly as it was.
const WING_TURN = 0.48;
const PANE_LEAN = 0.09;
const CENTRE_Z = -0.36;
const WING_Z = 0.12;
const GLEAM_LEAD = 0.04;
const MIRROR_LEAD = 0.085;
const BEADS_Z = 0.62;

function mirrors(calm: boolean) {
  return function build(fx: Fx) {
    const { height, gap, tremor, rate, rim, band, count, radius } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const drift = (u: number) => (calm ? 0.012 : 0.075) * Math.sin(TAU * u + phase);
    const lamps = { count: Math.round(count), radius, spread: 0.325 };
    const close = { size: keys([0, 1], [0.24, 0.89], [0.72, 0], [1, 0]) };
    const cycles = Math.round(rate);
    for (const side of [-1, 0, 1]) {
      const offset = fx.rand.range(0, TAU);
      const w = k * (side === 0 ? 0.87 : 0.76);
      const shake = (u: number) => {
        const t = TAU * u;
        if (calm) return tremor * 0.06 * Math.sin(t + offset);
        // Two close frequencies beat against one another, producing short rattles and rests.
        const buzz = 0.7 * Math.sin(cycles * t + offset) + 0.3 * Math.sin((cycles + 3) * t + phase);
        return tremor * buzz * (0.7 + 0.3 * Math.cos(2 * t + side));
      };
      const pos = (u: number): [number, number] => [k * (side * gap + 0.064 * shake(u)),
        k * (side === 0 ? 0.42 : 0.12) + w * 0.06 * shake(u)];
      const rot = (u: number) => -0.095 * side + 0.082 * shake(u);
      const shift = (u: number) => (calm ? 0.05 : 0.32) * Math.sin(TAU * u + phase + side * 0.87) - 0.24 * shake(u);
      const face = { height, rim, shift };
      const yaw = side === 0 ? 0 : -side * WING_TURN;
      const cosLean = Math.cos(PANE_LEAN), sinLean = Math.sin(PANE_LEAN);
      const facing: Vec3 = [Math.sin(yaw) * cosLean, sinLean, Math.cos(yaw) * cosLean];
      const zPane = side === 0 ? CENTRE_Z : WING_Z;
      // Each pass sits a little further in front of the glass face; x and y stay the flat drawing's own.
      const place = (lead: number) => (u: number): Vec3 => {
        const [x, y] = pos(u);
        return [x, y, zPane + lead];
      };
      const size = [w, w * (height + 0.14)] as const;
      fx.shape(quiverGlass, { pos: place(0), rot, size, close, facing, name: 'mirrors',
        color: 'secondary', color2: 'primary', color3: 'accent',
        p: face, glow: 0 });
      fx.shape(quiverRay, { pos: place(GLEAM_LEAD), rot, size, close, facing, name: 'gleam',
        color: 'primary', color2: 'accent',
        color3: fx.recoloured('gleam') ? 'core' : 'light',
        p: { ...face, band, shine: u => 0.66 + (calm ? 0.04 : 0.32) * Math.cos(2 * TAU * u + phase + side * 1.7) },
        glow: 0.48 });
      fx.shape(quiverPearls, { pos: place(MIRROR_LEAD), rot, size, close, facing, name: 'reflections',
        color: 'accent', color2: 'primary', color3: 'core',
        p: { ...lamps, mirror: -1, aspect: height + 0.14, rise: u => -0.42 * height + 0.1 * shake(u),
          drift: u => drift(u) - 0.056 * shake(u) }, glow: 0.38 });
    }
    // The larger foreground source stays still when the mounts vibrate. Each virtual copy reverses its taper.
    fx.shape(quiverPearls, { name: 'beads', size: [1.56 * k, 0.72 * k],
      pos: [0, -k * (height * 0.84 + 0.33), BEADS_Z], facing: 'upright',
      color: 'accent', color2: 'primary', color3: 'core', p: { ...lamps, aspect: 0.72 / 1.56, drift },
      glow: 0.48, close });
    fx.sound('shield', { volume: 0.23 });
  };
}

export default defineEffect({
  id: 'light.shivering-mirrors', category: 'light', title: 'Shivering mirrors reflecting light',
  use: 'Place at the centre of a magic mirror puzzle to make three panes shudder and scatter moving glints.',
  find: {
    en: ['shivering mirrors reflecting light', 'trembling mirror reflections', 'shaking glass catching light', 'vibrating mirrors', 'mirror triptych'],
    zh: ['颤动的镜子反光', '抖动的镜面', '三面镜子反射光线', '镜面闪光'],
  },
  events: ['shield.on', 'buff.defense'], kind: 'glints', objects: ['mirrors'], elemental: true,
  timing: 'loop', duration: 3, release: 0.45, extent: 2.55, extentMax: 3.05,
  params: {
    height: { default: 1.58, min: 1.14, max: 2.05, about: 'Height of each cut pane relative to its width.' },
    gap: { default: 1.68, min: 1.56, max: 2.02, about: 'Distance from the centre mirror to each wing.' },
    tremor: { default: 1, min: 0.12, max: 1.48, about: 'Strength of the jitter in the glass and its reflected light.' },
    rate: { default: 13, min: 6, max: 17, about: 'Number of short vibrations in one light sweep.' },
    rim: { default: 0.115, min: 0.072, max: 0.165, about: 'Thickness of the polished bevel around each mirror.' },
    band: { default: 0.112, min: 0.035, max: 0.21, about: 'Breadth of the slanting light reflected by the glass.' },
    count: { default: 2, min: 1, max: 4, about: 'Number of bright beads in front and in each reflection.' },
    radius: { default: 0.114, min: 0.085, max: 0.17, about: 'Size of the brightest bead and its reflected copies.' },
  },
  variants: {
    brightBeads: { about: 'Three steady mirrors repeat a curved row of glowing golden beads.',
      colors: ['#68c7ef', '#353579', '#ffbd39', '#fff8d6'], params: { count: 4, radius: 0.166, band: 0.042, tremor: 0.16, rate: 6 } },
    cathedral: { about: 'Tall narrow mirrors catch a broad violet shaft in a slow shudder.',
      colors: ['#b091ff', '#41236d', '#ffacd3'], speed: 0.72, params: { height: 2.04, gap: 1.94, rim: 0.08, band: 0.2, count: 1 } },
    rattle: { about: 'Short thick-framed mirrors vibrate hard around a single white light.',
      params: { height: 1.17, tremor: 1.45, rate: 16, count: 1, radius: 0.16, rim: 0.16, band: 0.07 } },
    crystalRattle: { about: 'A tight cluster of pale crystal beads rattles in short icy mirrors and scatters white sparkles.',
      colors: ['#9ee9ff', '#2e2a63', '#c8b4ff', '#ffffff'], speed: 1.08, glow: 1.15,
      params: { height: 1.14, gap: 1.56, tremor: 1.48, rate: 17, rim: 0.082, band: 0.046, count: 4, radius: 0.168 },
      parts: {
        mirrors: { colors: ['#c9f2ff', '#3a3377', '#e8dcff'] },
        gleam: { colors: ['#e8fcff', '#b9a8ff', '#ffffff'], size: 1.16, rotation: 0.18, stretch: [1.45, 1.3], glow: 1.6 },
        beads: { size: 1.08, stretch: [0.84, 1.05], rotation: -0.05, colors: ['#d6f6ff', '#7fd8ff', '#ffffff'] },
        reflections: { size: 1.02, colors: ['#c8b4ff', '#9ee9ff', '#ffffff'] },
      } },
    crackedPearls: { about: 'A pale fractured triptych shudders and reflects scattered pink-white pearls.',
      colors: ['#ffe9f2', '#211d35', '#ffd9e8', '#ffffff'], speed: 0.82,
      params: { height: 1.32, gap: 2.0, tremor: 0.8, rate: 9, rim: 0.078, band: 0.21, count: 4, radius: 0.17 },
      parts: {
        mirrors: { colors: ['#2b2542', '#d9e0f5', '#ffd9e8'] },
        gleam: { off: true },
        beads: { size: 1.15, rotation: -0.09, stretch: [1.45, 1] },
      } },
  },
  build: mirrors(false), reduced: mirrors(true),
});
