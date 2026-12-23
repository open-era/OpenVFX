import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { swayingPool } from '../../shapes/swaying-warm-light-pools.ts';

type Param = 'count' | 'radius' | 'spacing' | 'swing' | 'cycles' | 'lag' | 'slit' | 'focus' | 'depth';

function cast(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const n = Math.round(p.count);
  const phase = fx.rand.range(0, TAU);
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.12 : 1;
  const row = Array.from({ length: n }, (_, i) => {
    const j = i - (n - 1) / 2;
    const bias = phase - j * p.lag + fx.rand.range(-0.09, 0.09);
    const size = p.radius * k * fx.rand.range(0.91, 1.05);
    const angle = (u: number) => TAU * Math.round(p.cycles) * u + bias;
    const lean = (u: number) => Math.sin(angle(u)) * motion;
    const pos = (u: number): [number, number] => {
      const sweep = lean(u) * p.swing;
      return [k * (j * p.spacing + sweep), k * (p.depth * (i % 2 ? -1 : 1) + 0.25 * sweep * lean(u))];
    };
    const width = (u: number) => size * (1 - 0.72 * p.slit) * (1 + 0.1 * lean(u) ** 2);
    const height = (u: number) => size * (0.61 + 1.25 * p.slit) * (1 - 0.06 * lean(u) ** 2);
    const rot = (u: number) => 0.1 + (0.15 + 0.12 * p.slit) * lean(u);
    return { lean, pos, width, height, rot };
  });

  // Paint all penumbras below all footprints so crossing lights share a bright centre.
  for (const [zone, name] of ['spill', 'pools', 'reflections'].entries()) {
    const dyed = fx.recoloured(name);
    const flat = fx.look.solid > 0;
    const close = keys([0, 1], [0.22, 0.91 - zone * 0.12], [0.91 - zone * 0.1, 0], [1, 0]);
    for (const light of row) {
      fx.shape(swayingPool, {
        name, space: 'ground', dur: 4, pos: light.pos, rot: light.rot,
        size: [
          u => light.width(u) * (zone === 0 ? 1.38 : 1),
          u => light.height(u) * (zone === 0 ? 1.38 - 0.22 * p.slit : 1),
        ],
        color: dyed ? (zone === 0 ? 'secondary' : zone === 1 ? 'primary' : 'accent') : 'gold',
        color2: dyed ? (zone === 1 ? 'accent' : 'primary') : zone === 2 ? 'core' : 'gold',
        alpha: flat ? 1 : [0.47, 0.72, 0.56][zone], glow: [0.68, 0.22, 0.36][zone],
        p: {
          zone, slit: p.slit, focus: p.focus, lean: light.lean,
          floorY: u => (light.pos(u)[1] - 0.18 * light.pos(u)[0]) / k,
          turn: light.rot, unit: k,
        },
        close: { size: close },
      });
    }
  }
  fx.sound('rise', { volume: 0.12, pitch: 0.74 });
}

export default defineEffect({
  id: 'light.swaying-warm-light-pools',
  title: 'Swaying warm light pools',
  category: 'light', kind: 'glow', objects: [],
  use: 'Place on the ground below a row of hanging lamps to swing overlapping patches of amber light across the floor until stopped.',
  find: {
    en: ['swaying warm light pools', 'swinging lamp glow', 'rocking lantern reflections', 'moving patches of amber floor light'],
    zh: ['摇曳的暖光光斑', '吊灯摆动投影', '晃动的地面灯光', '暖色光池'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 4, release: 0.65,
  extent: 3.65, extentMax: 6.4,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of projected lights, rounded to a whole number.' },
    radius: { default: 1.12, min: 0.76, max: 1.42, about: 'Radius of a pool including its outer penumbra.' },
    spacing: { default: 1.37, min: 1.05, max: 1.6, about: 'Distance between the resting positions of neighbouring lights.' },
    swing: { default: 0.57, min: 0.17, max: 0.85, about: 'Sideways travel from the middle to either turning point.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings per four seconds, rounded to the nearest integer.' },
    lag: { default: 0.79, min: 0, max: 1.35, about: 'Phase lag in radians between lamps; zero swings them together.' },
    slit: { default: 0, min: 0, max: 1, about: 'Aperture shape from round pools at zero to parallel light bands at one.' },
    focus: { default: 0.48, min: 0.08, max: 1, about: 'Sharper focus narrows the reflected hot spot and sharpens the frame shadows.' },
    depth: { default: 0.37, min: 0.12, max: 0.7, about: 'Stagger of alternate pools in front of and behind the row.' },
  },
  variants: {
    warmBands: {
      about: 'Long strips of warm light sway in unison across a passage beneath a slotted canopy.',
      params: { slit: 1, lag: 0.12, depth: 0.12, spacing: 1.08, count: 4, focus: 0.91, radius: 1.33 },
    },
    moonlit: {
      about: 'Two broad, cool patches of moonlight rock gently across a cabin floor.',
      colors: ['#78a6fc', '#435eb3', '#d3f8ff'], speed: 0.65,
      params: { count: 2, radius: 1.39, swing: 0.29, focus: 0.12, depth: 0.26 },
    },
    festival: {
      about: 'Five small copper and rose lantern pools chase each other in a lively procession.',
      colors: ['#ff8650', '#b52f61', '#ffe699'],
      params: { count: 5, radius: 0.83, spacing: 1.12, cycles: 2, lag: 1.22, depth: 0.52 },
    },
    iceGlide: {
      about: 'Warm lantern pools glide slowly across smooth cold blue ice with no broken ripples.',
      colors: ['#ffbf55', '#8ad2f4', '#fff4d2'],
      speed: 0.55,
      params: { count: 2, radius: 1.27, spacing: 1.52, swing: 0.85, lag: 0.05, slit: 0.24, focus: 0.26, depth: 0.12 },
      parts: { reflections: { off: true } },
    },
    sledSnow: {
      about: 'One wide warm lantern pool swings from side to side across cold blue-white snow.',
      colors: ['#ffd48a', '#c7dcf5', '#ffe6b0'],
      params: { count: 2, radius: 1.42, spacing: 1.05, swing: 0.85, lag: 0, focus: 0.08, depth: 0.12 },
      parts: { pools: { size: 1.3 }, reflections: { off: true } },
    },
    workLamp: {
      about: 'A tight tungsten work-lamp beam sweeps steadily across a grimy workshop floor with no soft reflections.',
      colors: ['#ffcb7a', '#b98545', '#fffbe8'],
      glow: 1.15,
      params: { count: 2, radius: 1.02, spacing: 1.05, swing: 0.85, lag: 0, cycles: 1, slit: 1, focus: 1, depth: 0.12 },
      parts: { pools: { size: 1.15 }, reflections: { off: true } },
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
