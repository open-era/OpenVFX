import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { microShell } from '../../shapes/microscopic-shell-break.ts';

type Params = 'radius' | 'pores' | 'fracture' | 'rim' | 'pieces' | 'drift' | 'spin' | 'gravity' | 'motes';

// The shell shape's own radius inside its quad; the quad is sized so the sphere lands on `radius` units.
const SHELL_FRAC = 0.8;
// Seconds the shell spends growing into view, cracking, and then splitting apart.
const SHELL_DUR = 0.88;
// The moment the fissures open and the fragments are thrown clear.
const BREAK_AT = 0.5;
const DURATION = 1.8;

/** Both versions share one builder; `calm` slows the drift and tumble but keeps every part and sound. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const drift = fx.p.drift * (calm ? 0.65 : 1);
  const spin = fx.p.spin * (calm ? 0.35 : 1);
  const g = fx.p.gravity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const quad = R / SHELL_FRAC;
  // Flat themes read better with slightly bolder lattice and rim lines.
  const line = flat ? 0.95 + 0.65 * fx.look.chunk : 1;

  const grow = (u: number): number => 0.62 + 0.38 * ease.outBack(clamp01(u / (0.16 / SHELL_DUR)));

  // 1. The microscopic shell: grows into focus, cracks across its surface, then splits open and erodes away.
  fx.shape(microShell, {
    name: 'shell',
    dur: SHELL_DUR,
    size: (u) => quad * grow(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.55 : 0,
    p: {
      radius: SHELL_FRAC,
      rim: fx.p.rim,
      cells: Math.round(fx.p.pores),
      line,
      crack: keys([0, 0], [0.06, 0.03], [0.52, 1], [0.60, 1.22], [1, 1.4]),
      reach: fx.p.fracture,
      brk: keys([0, 0], [0.568, 0], [1, 1]),
      solid: flat ? 1 : 0,
    },
  });

  // 2. A thin membrane ripple flung off the opened shell, with a brief light for hosts that have lighting.
  fx.shape(ring, {
    name: 'ring',
    at: BREAK_AT,
    dur: 0.55,
    size: quad * 1.45,
    color: 'primary',
    color2: 'secondary',
    glow: soft ? 0.9 : 0,
    alpha: soft ? keys([0, 0.8], [0.3, 0.5], [0.8, 0.2], [1, 0]) : 1,
    p: { radius: ramp(0.42, 0.88, ease.outCubic), width: keys([0, 0.05], [0.3, 0.025], [1, 0]), bloom: 0.8 },
  });
  fx.light({
    name: 'ring',
    at: BREAK_AT,
    dur: 0.4,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0.6], [0.25, 1.1], [1, 0]),
    radius: R * 2.6,
  });

  // 3. Shell plates separating from the rim and drifting outward, tumbling slowly as they go.
  fx.sprites({
    name: 'fragments',
    at: BREAK_AT,
    sprite: 'shard',
    count: Math.max(1, Math.round(fx.p.pieces * fx.intensity)),
    life: [0.78, 1.12],
    from: { shape: 'ring', r: R * 0.94 },
    speed: [0.55 * drift, 1.45 * drift],
    drag: 1.4,
    gravity: g,
    rot: [0, TAU],
    spin: [-4.2 * spin, 4.2 * spin],
    size: [0.11 * R, 0.2 * R],
    aspect: [1.3, 2.05],
    sizeOver: keys([0, 0.85], [0.12, 1], [0.72, 0.95], [1, 0.65]),
    alphaOver: keys([0, 0], [0.06, 1], [0.68, 0.94], [1, 0]),
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.6 : 0,
  });

  // 4. Microscopic specks leaking from the cracks and streaming off as it breaks, plus a few larger flaring
  // glints at the moment of rupture (all one part).
  const motes = Math.round(fx.p.motes * fx.intensity);
  fx.sprites({
    name: 'motes',
    at: 0.2,
    emit: 0.46,
    sprite: 'mote',
    count: Math.round(motes * 0.7),
    life: [0.58, 0.92],
    from: { shape: 'ring', r: R * 0.92 },
    speed: [0.3 * drift, 1.15 * drift],
    drag: 1.4,
    gravity: g * 0.55,
    size: [0.03 * Math.sqrt(R), 0.065 * Math.sqrt(R)],
    sizeOver: keys([0, 0.65], [0.15, 1], [1, 0.8]),
    alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.9 : 0,
  });
  fx.sprites({
    name: 'motes',
    at: BREAK_AT,
    sprite: 'flare',
    count: Math.round(motes * 0.3),
    life: [0.24, 0.42],
    from: { shape: 'ring', r: R * 0.9 },
    speed: [0.7 * drift, 1.7 * drift],
    drag: 2,
    gravity: g * 0.4,
    rot: [0, TAU],
    spin: [-2 * spin, 2 * spin],
    size: [0.055 * Math.sqrt(R), 0.1 * Math.sqrt(R)],
    aspect: [1.1, 1.5],
    sizeOver: keys([0, 0.5], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 0.5], [0.15, 1], [0.6, 0.75], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 1 : 0,
  });

  fx.sound('click', { at: 0.08, pitch: 1.35, volume: 0.5 });
  fx.sound('hit', { at: BREAK_AT, pitch: 1.65, volume: 0.75 });
  fx.sound('pop', { at: BREAK_AT, pitch: 1.75, volume: 0.55 });
  fx.sound('sparkle', { at: BREAK_AT + 0.04, pitch: 1.45, volume: 0.5 });
  if (!calm) fx.feel({ at: BREAK_AT, shake: 0.06, zoom: 0.012 });
}

export default defineEffect({
  id: 'destruction.microscopic-shell-break',
  title: 'Microscopic shell break',
  category: 'destruction',
  kind: 'debris',
  objects: [],
  use: 'Play on a tiny shell, pollen grain, diatom or micro-capsule when its porous wall cracks and breaks apart into drifting fragments and fine specks.',
  find: {
    en: [
      'microscopic shell breaking apart', 'micro shell break', 'microscopic shell crack', 'diatom shell shatter',
      'pollen shell burst', 'spore shell break', 'cell wall rupture', 'microcapsule break', 'tiny shell shatter',
    ],
    zh: ['微观外壳碎裂', '微观壳体破裂', '硅藻壳破碎', '花粉壳裂开', '孢子壳爆裂', '细胞壁破裂', '微胶囊破裂', '微壳碎裂'],
  },
  events: ['break.glass', 'shield.break'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 4.5,
  elemental: true,
  params: {
    radius: {
      default: 1,
      min: 0.65,
      max: 1.5,
      about: 'Radius of the microscopic shell in units; 1 fits a character-sized pore, 1.5 fills the frame.',
    },
    pores: {
      default: 7,
      min: 3,
      max: 11,
      about: 'Pore cells across the visible shell face; rounded to a whole number. 3 draws few large pores, 11 a fine dense lattice.',
    },
    fracture: {
      default: 1,
      min: 0.5,
      max: 1.6,
      about: 'How far the hairline fractures reach across the shell before it breaks; 0.5 short cracks, 1.6 cracks wrapping to the rim.',
    },
    rim: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'Thickness of the bright membrane rim round the shell; 1.8 is a bold band, 0.5 a delicate line.',
    },
    pieces: {
      default: 12,
      min: 5,
      max: 24,
      about: 'Number of shell plates that break off and drift apart; rounded to a whole number.',
    },
    drift: {
      default: 1,
      min: 0.45,
      max: 1.8,
      about: 'How fast the broken plates and specks drift outward from the shell, in units per second.',
    },
    spin: {
      default: 1,
      min: 0,
      max: 3,
      about: 'How fast the drifting plates tumble; 0 holds every plate at the angle it broke off.',
    },
    gravity: {
      default: 0.55,
      min: 0,
      max: 1.4,
      about: 'Gentle downward pull on the drifting plates in units per second squared; 0 lets them float freely.',
    },
    motes: {
      default: 46,
      min: 0,
      max: 110,
      about: 'Microscopic specks and flaring glints shed as the shell cracks; 0 for none.',
    },
  },
  variants: {
    silica: {
      about: 'A pale glassy diatom shell with a dense fine pore lattice, a thick bright rim and slowly drifting plates.',
      colors: ['#bfe9ff', '#3f7fbf', '#e8fbff'],
      params: { pores: 10, rim: 1.5, fracture: 1.25, pieces: 18, drift: 0.85, spin: 0.7, motes: 60 },
    },
    sporeCloud: {
      about: 'A warm golden pollen grain bursting into a cloud of drifting spores with few shell plates and no ripple ring.',
      colors: ['#ffb347', '#c45b1f', '#ffe38a'],
      params: { pores: 5, pieces: 7, drift: 0.8, spin: 0.9, gravity: 0.35, motes: 96, rim: 0.8 },
      parts: { ring: { off: true } },
    },
    shatter: {
      about: 'A sharp violent fracture that flings many tumbling plates far and wide with fast spin and strong downward pull.',
      colors: ['#ff7a9c', '#8a2a5c', '#ffd6e6'],
      params: { fracture: 1.5, pieces: 24, drift: 1.75, spin: 3, gravity: 1.4, motes: 80 },
      speed: 1.15,
      shake: 1.5,
    },
    slowFloat: {
      about: 'A dreamy cool-blue shell that opens gently, its plates floating almost weightless with faint drifting motes.',
      colors: ['#9bb8ff', '#38458f', '#d8e4ff'],
      params: { fracture: 0.8, pieces: 10, drift: 0.55, spin: 0.35, gravity: 0.12, motes: 26, rim: 0.7 },
      speed: 0.7,
      parts: { ring: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
