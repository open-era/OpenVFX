import { TAU, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { mantisArms, mantisBody, meadowShade, windsweptGrass } from '../../shapes/mantis-in-grass.ts';

type Params = 'spread' | 'grassHeight' | 'blades' | 'wind' | 'rock' | 'stalkHeight' | 'mantisSize' | 'pollen' | 'gusts';

/** One loop, in seconds: a whole number of drawings at 12 fps and 15 fps. */
const PERIOD = 4;
const RELEASE = 0.6;
/** Where along the stem the mantis grips it, and where that is on the mantis card. */
const GRIP = 0.82;
const PIVOT_U = 0.14;
const PIVOT_V = -0.60;
/** Mantis card half-size per unit of mantis height: the drawing spans 1.53 uv units tall. */
const MANTIS_CARD = 1 / 1.53;

const ROWS = [
  { z: -1.05, w: 0.90, h: 0.86, shade: 0.76, lean: 1.06, phase: -0.10, thick: 0.94 },
  { z: -0.58, w: 0.97, h: 0.95, shade: 0.88, lean: 1.02, phase: -0.05, thick: 0.97 },
  { z: -0.12, w: 1.02, h: 1.00, shade: 1.00, lean: 1.00, phase: 0.00, thick: 1.00 },
  { z: 0.56, w: 1.10, h: 0.70, shade: 1.10, lean: 0.86, phase: 0.07, thick: 1.16 },
];

/** The whole scene, shared by the full and reduced-motion builds. */
function scene(fx: Fx<Params>, calm: boolean): void {
  const { spread, grassHeight, blades, wind, rock, stalkHeight, mantisSize, pollen } = fx.p as Record<Params, number>;
  const waves = Math.max(1, Math.round(fx.p.gusts));
  const motion = calm ? 0.35 : 1;
  const lean = wind * motion;
  const phase = fx.rand.next();
  const close = { size: keys([0, 1], [1, 0]) };
  const closeFast = { size: keys([0, 1], [0.75, 0], [1, 0]) };
  const closeStalk = { size: keys([0, 1], [0.9, 0], [1, 0]), alpha: keys([0, 1], [0.85, 0], [1, 0]) };
  // A recolour reaches the painted roles: green grass and a pale mantis stay green until a game asks otherwise.
  const own = (part: string, given: Role, plain: Role): Role => (fx.recoloured(part) ? given : plain);

  const cycle = (u: number) => u - Math.floor(u);
  const gust = (u: number, ph: number) => 0.5 + 0.5 * Math.sin(TAU * (waves * cycle(u) - ph));
  const sway = (u: number, ph: number) => 0.30 + 0.70 * gust(u, ph) ** 2;
  const rockOsc = (u: number) => Math.sin(TAU * (waves * cycle(u) - phase) - 0.63) + 0.22 * Math.sin(2 * (TAU * (waves * cycle(u) - phase)) + 0.5);
  const bendTop = (u: number) => 0.20 * stalkHeight * lean * sway(u, phase);
  const stalkX = (s: number, u: number) => bendTop(u) * s ** 1.7;

  // Contact shadow on the floor beneath the patch.
  fx.shape(meadowShade, {
    name: 'shadow', space: 'ground', pos: [0.12, 0.08, 0.02], size: [spread * 0.95, 0.40],
    color: own('shadow', 'secondary', 'dark'), alpha: 0.5, glow: 0, close,
  });

  // Grass banks, each at its own depth so the wind sweeps back through the scene.
  const rowCount = ROWS.length;
  for (let row = 0; row < rowCount; row++) {
    const spec = ROWS[row]!;
    const rowH = grassHeight * spec.h;
    const roots = spread * spec.w * 0.86;
    const bendMax = 0.54 * rowH * wind;
    const sx = (roots * 1.05 + bendMax + 0.05) / 0.94;
    const sy = rowH / 1.84;
    fx.shape(windsweptGrass, {
      name: 'grass',
      pos: [0, rowH * 0.5, spec.z],
      size: [sx, sy],
      facing: 'upright', close, glow: 0,
      color: own('grass', 'primary', 'good'),
      color2: own('grass', 'secondary', 'good'),
      color3: own('grass', 'accent', 'gold'),
      p: {
        blades: Math.max(2, Math.round(blades * (0.82 + 0.08 * row))),
        lean: spec.lean * lean,
        wave: waves,
        phase: phase + spec.phase,
        seed: fx.rand.next(),
        shade: spec.shade,
        thick: spec.thick,
        roots,
      },
    });
  }

  // The swaying stem the mantis clings to, a ribbon standing in space.
  fx.ribbon({
    name: 'stalk', close: closeStalk,
    path: (s, u) => [stalkX(s, u), stalkHeight * s, 0.02 * s] as Vec3,
    width: 0.11 * Math.sqrt(mantisSize), taper: (s) => 0.58 + 0.42 * s,
    color: [own('stalk', 'secondary', 'good'), own('stalk', 'primary', 'good'), own('stalk', 'accent', 'gold')],
    glow: 0.06,
  });

  // The mantis: body and folded forelegs on separate upright cards, rocking around its grip on the stem.
  const k = mantisSize;
  const halfM = MANTIS_CARD * k;
  const tiltAt = (u: number) => (bendTop(u) * 1.7 * GRIP ** 0.7) / stalkHeight;
  const bodyAngle = (u: number) => -(tiltAt(u) + rock * motion * rockOsc(u));
  const armAngle = (u: number) => bodyAngle(u) + rock * motion * 0.42 * Math.sin(TAU * (waves * cycle(u) - phase) - 1.15);
  const pivot = (u: number): Vec3 => [stalkX(GRIP, u), stalkHeight * GRIP, 0];
  const place = (u: number, theta: number, z: number): Vec3 => {
    const at = pivot(u);
    const px = at[0];
    const py = at[1];
    const lx = PIVOT_U * halfM;
    const ly = PIVOT_V * halfM;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    return [px - (c * lx - s * ly), py - (s * lx + c * ly), z];
  };
  fx.shape(mantisBody, {
    name: 'mantis', close, glow: 0.05,
    pos: (u) => place(u, bodyAngle(u), 0.10),
    rot: bodyAngle, size: [halfM, halfM], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { flex: (u) => rockOsc(u) * 0.9 },
  });
  fx.shape(mantisArms, {
    name: 'mantis', close, glow: 0.08,
    pos: (u) => place(u, armAngle(u), 0.36),
    rot: armAngle, size: [halfM, halfM], facing: 'upright',
    color: 'accent', color2: 'primary', color3: 'core',
    p: { flex: (u) => 0.75 * Math.sin(TAU * (waves * cycle(u) - phase) - 0.8) },
  });

  // Pollen and grass seeds carried on the gust through the whole depth of the scene.
  const top = Math.max(stalkHeight, grassHeight);
  const boxH = top * 1.05;
  fx.field({
    name: 'pollen', sprite: 'mote',
    rate: Math.max(0.5, pollen * fx.intensity * 0.5),
    life: [1, 2],
    from3d: { shape: 'box', w: spread * 1.9, h: boxH, d: 2.4, at: [-0.25 * spread * wind * motion, 0.30 + boxH * 0.5, -0.15] },
    dir: 0, spread: 0.42, tilt: 0.14,
    speed: [0.25 * wind, 0.62 * wind], gravity: 0.30, gravityZ: 0.05, drag: 0.8, dragZ: 0.6,
    flow: { strength: 0.28, scale: 0.9, scroll: 1.6, z: 0.18 },
    size: [0.036, 0.070], sizeOver: keys([0, 0.5], [0.25, 1], [1, 0.72]),
    alphaOver: fade(0.12, 0.45),
    color: fx.recoloured('pollen') ? ['core', 'accent', 'primary'] : ['gold', 'core', 'good'],
    glow: 0.7, close: closeFast,
  });

  fx.sound('wind', { loop: true, volume: 0.22, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.mantis-in-grass',
  title: 'Mantis rocking in windswept grass',
  category: 'ambient',
  kind: 'wave',
  objects: ['mantis', 'grass', 'stalk', 'shadow'],
  use: 'Place on a meadow floor or scene marker for a praying mantis rocking on its swaying stem while gusts sweep the grass around it.',
  find: {
    en: ['mantis rocking in windswept grass', 'praying mantis on a swaying stem', 'insect in windy meadow', 'grass bending in wind with mantis', 'mantis idle loop'],
    zh: ['风吹草丛里的螳螂', '螳螂随风摇摆', '草丛中摇晃的螳螂', '风吹草动螳螂'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.0,
  center: [0.12, 1.12],
  extentMax: 4.35,
  params: {
    spread: { default: 2.05, min: 1.5, max: 2.8, about: 'Half-width of the grass patch in units.' },
    grassHeight: { default: 1.3, min: 0.9, max: 1.55, about: 'Height of the tallest grass blades in units.' },
    blades: { default: 10, min: 5, max: 14, about: 'How many grass clumps stand across each row.' },
    wind: { default: 1, min: 0.4, max: 1.5, about: 'Strength of the gusts bending the grass and leaning the stem.' },
    rock: { default: 0.3, min: 0.12, max: 0.42, about: 'How far the mantis rocks back and forth on its stem, in radians.' },
    stalkHeight: { default: 1.6, min: 1.3, max: 2.05, about: 'Height of the stem the mantis sits on, in units.' },
    mantisSize: { default: 1.45, min: 1.1, max: 1.85, about: 'Height of the mantis in units.' },
    pollen: { default: 80, min: 36, max: 200, about: 'How many pollen and seed motes drift through the grass.' },
    gusts: { default: 1, min: 1, max: 3, about: 'Gust waves that sweep the patch each loop.' },
  },
  variants: {
    storm: {
      about: 'A hard gusting wind flattens the grass and swings the mantis hard while seeds fly past.',
      colors: ['#8fc79a', '#3d7a5c', '#eef7e4', '#ffffff'],
      params: { wind: 1.5, rock: 0.4, pollen: 170, gusts: 3, grassHeight: 1.45, blades: 11 }, speed: 1.25,
    },
    calm: {
      about: 'A still evening with barely nodding blades and a mantis swaying gently on its stem.',
      colors: ['#9ad06a', '#3f7a46', '#f6e7a8', '#fffbe8'],
      params: { wind: 0.45, rock: 0.12, pollen: 42, gusts: 1 }, speed: 0.75,
    },
    golden: {
      about: 'Warm amber sun on golden grass tips with a cream mantis in a steady breeze.',
      colors: ['#7fb248', '#3a6a3c', '#ffbf4a', '#ffe9b8'],
      params: { wind: 1.05, rock: 0.34, pollen: 140, grassHeight: 1.4 }, speed: 0.88,
    },
    mini: {
      about: 'A compact, quick patch of short grass with a small mantis bobbing briskly.',
      colors: ['#6fd0b0', '#2a7c6c', '#f4f0a0', '#e8fff4'],
      scale: 0.82, speed: 1.35,
      params: { spread: 1.55, grassHeight: 0.92, stalkHeight: 1.35, mantisSize: 1.12, rock: 0.36, pollen: 48, blades: 8 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
