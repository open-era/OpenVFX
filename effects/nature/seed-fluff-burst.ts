import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { cushionContact, cushionShape, fluffPuff, seedFeather } from '../../shapes/seed-fluff-burst.ts';

type Params = 'count' | 'down' | 'size' | 'spread' | 'hang' | 'flutter' | 'cushion';

/** Two and a half whole seconds: a whole number of drawings in the stepped themes. */
const D = 2.7;
/** The cushion gives way this long after the play starts. */
const BURST = 0.085;
const UP = Math.PI / 2;

function build(fx: Fx<Params>, calm = false): void {
  const { count, down, size, spread, hang, flutter, cushion } = fx.p as Record<Params, number>;
  const look = fx.look;
  const k = Math.sqrt(fx.intensity);
  const soft = look.edge > 0.2;
  const R = cushion * k;
  const L = size * k;
  const flut = flutter * (calm ? 0.4 : 1);
  const rush = calm ? 0.65 : 1;
  const phase = fx.rand.angle();

  // ---- cushion: a round downy seed cushion on the floor. It puffs, gives at the burst, then dissolves into air.
  const pop = keys([0, 0.74], [0.035, 1.05], [0.08, 0.84], [0.13, 0.98], [0.54, 0.9], [0.86, 0.72], [1, 0]);
  const erode = keys([0, 0], [0.56, 0], [0.86, 1], [1, 1]);
  fx.mesh({
    name: 'cushion', geometry: 'dome', size: u => R * pop(u),
    color: 'core', color2: 'primary', color3: 'core',
    rim: 0.55, emissive: 0.16, variation: 0.04, erode,
    fallback: {
      shape: cushionShape,
      spec: {
        name: 'cushion', color: 'core', color2: 'primary', color3: 'accent', glow: 0.05,
        size: [u => R * 1.34 * pop(u), u => R * 1.12 * pop(u)],
        alpha: keys([0, 1], [0.58, 1], [0.88, 0], [1, 0]),
        p: { tufts: 0.85 },
      },
    },
  });
  // Short downy nubs poking through the cushion rim; one part with the cushion so they switch off together.
  fx.mesh({
    name: 'cushion', geometry: 'spikes', count: 9, radius: u => R * 0.7 * pop(u),
    pos: [0, 0, R * 0.4], size: u => R * 0.36 * pop(u), erode,
    color: 'core', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.2, variation: 0.3,
    fallback: 'none',
  });

  // ---- contact marks on the floor: the scalloped shadow under the cushion and one ripple ring at the burst.
  const contactSize = keys([0, 0.9], [0.05, 1], [0.6, 0.97], [0.9, 0.72], [1, 0.72]);
  fx.shape(cushionContact, {
    name: 'shadow', space: 'ground', pos: [0, 0.03 * R],
    size: [u => R * 1.56 * contactSize(u), u => R * 1.02 * contactSize(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: keys([0, 1], [0.56, 1], [0.88, 0], [1, 0]),
    p: { shadow: 0.8 }, glow: soft ? 0.14 : 0,
  });

  // ---- pop at the cushion mouth: a quick downy puff of feathery rays and a ring skimming the floor.
  const mouth = R * 0.9;
  fx.shape(fluffPuff, {
    name: 'puff', at: BURST, dur: 0.52, pos: [0, mouth],
    size: u => R * (0.72 + 1.25 * ease.outCubic(u)) * (1 - 0.22 * u * u),
    rot: u => phase + 0.35 * u, color: 'core', color2: 'primary', color3: 'accent',
    alpha: keys([0, 0], [0.08, 1], [0.52, 0.78], [1, 0]),
    p: { reach: 0.82, density: 12 }, glow: soft ? 0.5 : 0.12,
  });
  fx.shape(ring, {
    name: 'puff', space: 'ground', at: BURST, dur: 0.74, pos: [0, 0.02],
    size: u => R * (0.8 + 1.3 * ease.outCubic(u)),
    color: 'primary', color2: 'accent',
    alpha: keys([0, 0], [0.05, 1], [0.42, 0.62], [1, 0]),
    p: { radius: 0.72, width: u => 0.15 * (1 - 0.86 * u) + 0.012 },
    glow: soft ? 0.34 : 0.08,
  });

  // ---- feathers: weightless white feathers with a pale quill and a small seed at its foot.
  const n = Math.max(3, Math.round(count * k * (calm ? 0.72 : 1)));
  for (let i = 0; i < n; i++) {
    const q = (i + 0.5) / n;
    const side = q < 0.5 ? -1 : 1;
    const ang = UP + ((q - 0.5) * 2.02 + fx.rand.range(-0.16, 0.16)) * 1.16;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const reachX = spread * (0.58 + 0.4 * fx.rand.next()) * (0.85 + 0.15 * Math.abs(dx));
    const reachY = spread * 0.68 * (0.78 + 0.27 * fx.rand.next());
    const sx = fx.rand.range(-0.2, 0.2) * R;
    const sy = mouth + L * 0.3 + fx.rand.range(-0.04, 0.1) * R;
    const at = BURST + 0.17 * ((i + fx.rand.range(0.15, 0.85)) / n);
    const life = Math.min(hang * fx.rand.range(0.82, 1), D - at - 0.16);
    const ph = fx.rand.angle();
    const spin = fx.rand.range(-0.95, 0.95) * (calm ? 0.3 : 1);
    const lean = fx.rand.range(-0.45, 0.45) + side * 0.2;
    const sizeMul = fx.rand.range(0.84, 1.16);
    const fanMul = fx.rand.range(0.84, 1.12);
    const driftX = fx.rand.range(-0.3, 0.3);
    const sway = 0.11 * spread * flut;
    const env = keys([0, 0.42], [0.055, 1.04], [0.16, 1], [0.84, 0.94], [1, 0.86]);
    const featherAt = (u: number): [number, number] => {
      const age = u * life;
      const f = 1 - Math.exp(-2.3 * age);
      const wob = Math.min(1, age * 1.6);
      const x = sx + dx * reachX * f + driftX * (1 - Math.exp(-0.9 * age)) + look.wind * 0.5 * age * age
        + sway * Math.sin(age * 2.5 + ph) * wob;
      const y = sy + dy * reachY * f + 0.1 * (1 - Math.exp(-1.4 * age)) - 0.06 * look.gravity * age * age
        + 0.5 * look.lift * age * age + 0.16 * flut * Math.sin(age * 2.1 + ph * 1.7) * wob;
      return [x, y];
    };
    fx.shape(seedFeather, {
      name: 'feathers', at, dur: life,
      pos: featherAt,
      rot: u => {
        const age = u * life;
        const wob = Math.min(1, age * 1.5);
        return lean + spin * age + flut * wob * (0.42 * Math.sin(age * 2.6 + ph) + 0.16 * Math.sin(age * 4.1 + ph * 2));
      },
      size: [u => L * 0.5 * sizeMul * env(u), u => L * sizeMul * env(u)],
      color: i % 4 === 3 ? 'accent' : 'core',
      color2: i % 2 ? 'primary' : 'secondary',
      color3: i % 3 === 2 ? 'secondary' : 'accent',
      alpha: keys([0, 0], [0.05, 1], [0.64, 1], [0.9, 0.5], [1, 0]),
      p: { fan: fanMul }, glow: soft ? 0.22 : 0,
    });
  }

  // ---- down: white tufts of down shaken into the air in an upward cone from the cushion mouth (true 3D).
  fx.field({
    name: 'down', sprite: 'puff', at: BURST, emit: 0.22, count: Math.round(down * fx.intensity),
    life: [Math.min(1.15, hang * 0.58), Math.min(2.1, hang * 0.98)],
    from3d: { shape: 'cone', r: R * 1.3, h: R * 1.0, at: [0, mouth, 0] },
    speed: [spread * 0.95 * rush, spread * 1.85 * rush],
    drag: 1.85, dragZ: 1.85, gravity: 0.3, gravityZ: 0.14,
    size: [L * 0.15, L * 0.32], aspect: [1.05, 1.55],
    rot: [0, TAU], spin: [-2.6 * flut, 2.6 * flut],
    sizeOver: keys([0, 0.2], [0.055, 1], [0.76, 0.92], [1, 0]),
    alphaOver: keys([0, 0], [0.05, 1], [0.72, 1], [1, 0]),
    flow: { strength: 0.24 * spread * flut, scale: 0.55, scroll: 0.5 },
    color: ['core', 'core', 'accent'], glow: soft ? 0.45 : 0.06,
  });

  // ---- seeds: small golden seeds shaken loose at the feet of the feathers and drifting down among them.
  fx.field({
    name: 'seeds', sprite: 'drop', at: BURST, emit: 0.22, count: Math.max(2, Math.round(count * 3 * fx.intensity)),
    life: [Math.min(1.05, hang * 0.52), Math.min(1.95, hang * 0.9)],
    from3d: { shape: 'cone', r: R * 0.95, h: R * 0.8, at: [0, mouth, 0] },
    speed: [spread * 0.62 * rush, spread * 1.32 * rush],
    drag: 2.0, dragZ: 2.0, gravity: 0.42, gravityZ: 0.2,
    size: [L * 0.15, L * 0.28], aspect: [0.9, 1.2],
    rot: [0, TAU], spin: [-1.2 * flut, 1.2 * flut],
    sizeOver: keys([0, 0.3], [0.05, 1], [0.78, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.05, 1], [0.72, 1], [1, 0]),
    color: ['accent', 'secondary', 'accent'], glow: soft ? 0.24 : 0.04,
  });

  // ---- sound: a soft pop as the cushion gives, a breeze of falling down, and a faint shimmer.
  fx.sound('pop', { at: 0.035, volume: 0.32, pitch: 1.24 });
  fx.sound('whoosh', { at: BURST, volume: 0.38, pitch: 1.12 });
  fx.sound('sparkle', { at: BURST + 0.26, volume: 0.15, pitch: 1.42 });
}

export default defineEffect({
  id: 'nature.seed-fluff-burst',
  title: 'White seed fluff burst',
  category: 'nature',
  use: 'Play on a downy seed cushion when it bursts: weightless white feathers with quills and seeds lift off and drift on the air.',
  find: {
    en: ['white seed fluff burst', 'feathery seeds bursting from a cushion', 'dandelion seed fluff puff', 'white feathers with quills drifting up', 'seed down burst'],
    zh: ['白色种子绒毛爆开', '绒毛种子从绒垫中迸出', '白色羽絮种子飘散', '种子绒球炸开', '蒲公英绒毛飞散'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: D,
  extent: 2.75,
  extentMax: 3.9,
  center: [0, 1.15],
  kind: 'spray',
  objects: ['cushion'],
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of feathered seeds flung out of the cushion.' },
    down: { default: 38, min: 0, max: 90, about: 'Loose white tufts of down shaken into the air, 0 for none.' },
    size: { default: 0.55, min: 0.38, max: 0.72, about: 'Half-length of each feathery seed.' },
    spread: { default: 2.0, min: 1.1, max: 2.9, about: 'How far the burst throws the feathers, in units.' },
    hang: { default: 2.0, min: 1.3, max: 2.45, about: 'Seconds the feathers stay adrift before fading.' },
    flutter: { default: 1, min: 0.25, max: 1.8, about: 'How much the feathers rock, tumble and sway as they float.' },
    cushion: { default: 0.56, min: 0.36, max: 0.86, about: 'Radius of the downy seed cushion on the floor.' },
  },
  variants: {
    ivory: {
      about: 'A slow drift of large ivory feathers and fine down, like a dandelion head in still air.',
      colors: ['#fff3d6', '#d9b98a', '#e8a13c', '#ffffff'], speed: 0.82,
      params: { count: 4, size: 0.66, spread: 1.6, hang: 2.2, flutter: 0.85, down: 26 },
    },
    gust: {
      about: 'A quick broad gust strips a small cushion and throws many small feathers far out.',
      colors: ['#e8fbff', '#8cc8e8', '#ffd24a', '#ffffff'], speed: 1.18,
      params: { count: 8, size: 0.4, spread: 2.8, hang: 1.5, flutter: 1.55, down: 80, cushion: 0.42 },
    },
    thistle: {
      about: 'A fat violet-tinted cushion pops a tight high burst of big thistle-down feathers.',
      colors: ['#f3e9ff', '#9a7bd0', '#ffd54a', '#ffffff'],
      params: { count: 3, size: 0.72, spread: 2.2, hang: 1.8, flutter: 0.75, cushion: 0.84, down: 18 },
    },
    bareCushion: {
      about: 'Loose feathers and down stream out of an unseen cushion, for games that draw their own cushion.',
      colors: ['#f7fbff', '#b9cfe0', '#ffce6b', '#ffffff'], objects: false,
      params: { count: 6, size: 0.5, spread: 2.3, down: 58, flutter: 1.2 },
    },
  },
  build: fx => build(fx, false),
  reduced: fx => build(fx, true),
});
