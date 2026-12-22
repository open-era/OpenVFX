import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { griddlePlate, griddleSolid, ladleCup, ladleSolid, swirlBatter } from '../../shapes/batter-swirl-onto-griddle.ts';

const DURATION = 3;
const TAU = Math.PI * 2;
const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => ease.smooth(unit(x));

type Knob = 'griddle' | 'cake' | 'pour' | 'turns' | 'thickness' | 'toast' | 'bubbles' | 'steam' | 'height';

/** Shared builder for the normal and calm plays; `calm` keeps the stream on a gentle coil and slows the circle. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { griddle, cake, pour, turns, thickness, toast, bubbles, steam, height } = fx.p;
  const soft = fx.look.edge > 0.2;
  const D = DURATION;
  const k = Math.sqrt(fx.intensity);

  // Sizes in units, scaled with intensity.
  const gridR = griddle * k;
  const cakeR = Math.min(cake * k, gridR * 0.86);
  const topH = 0.12 * gridR; // top of the lathe plate
  const ySurf = topH + 0.006; // batter sits just on the plate
  const turnsEff = calm ? Math.max(0.45, turns * 0.34) : turns;
  const rope = thickness * k;

  // One seeded start angle for the circle of the ladle and the swirl of the batter.
  const phase = fx.rand.angle();

  // Timeline in seconds, then its fractions of the play.
  const pourStart = 0.05;
  const pourEnd = pour * D;
  const landAt = pourStart + 0.2;
  const spreadEnd = Math.max(pourEnd + 0.36, landAt + 0.6);
  const cookStart = 0.32 * D;
  const cookEnd = 0.85 * D;
  const exitStart = 0.84;
  const exitEnd = 0.97;
  const exitK = (u: number) => 1 - smooth((u - exitStart) / (exitEnd - exitStart));

  // Progress curves.
  const pourProg = (t: number) => unit((t - pourStart) / Math.max(0.01, pourEnd - pourStart));
  const spreadAt = (t: number) => smooth((t - landAt) / Math.max(0.01, spreadEnd - landAt));
  const bakeAt = (u: number) => toast * smooth((u * D - cookStart) / (cookEnd - cookStart));
  const coilAt = (u: number) => 1 - 0.86 * smooth((u * D - 0.28 * D) / (0.58 * D));

  // The ladle circles above the griddle while pouring, then lifts away.
  const orbitR = cakeR * 0.42;
  const orbitTurns = calm ? 0.3 : 1.25;
  const angleAt = (t: number) => phase + TAU * orbitTurns * smooth((t - pourStart) / (pourEnd - pourStart + 0.4));
  const liftAfter = (t: number) => smooth((t - pourEnd) / 0.45);
  const ladleR = (t: number) => orbitR + (gridR * 1.1 - orbitR) * liftAfter(t);
  const ladleH = (t: number) => height * k * (1 - 0.05 * smooth(pourProg(t))) + 0.42 * k * liftAfter(t);
  const cupBase = 0.34 * k;
  const ladleEnv = (t: number) => ease.outCubic(unit(t / 0.16)) * (1 - smooth((t - (pourEnd + 0.16)) / 0.34));
  const ladleSize = (t: number) => cupBase * ladleEnv(t);
  const tiltAt = (t: number) => 0.82 * smooth(unit((t - pourStart) / 0.22)) * (1 - 0.82 * smooth((t - pourEnd) / 0.35));
  const ladleRot = (t: number) => angleAt(t) + Math.PI / 2 - 0.25;
  const cupPos = (t: number): [number, number, number] => [
    ladleR(t) * Math.cos(angleAt(t)), ladleR(t) * Math.sin(angleAt(t)), ladleH(t),
  ];
  // Point on the rim where the batter leaves the tilted cup (local rim point 0.68, 0, 0.64 in the cup's frame).
  const lipAt = (t: number): [number, number, number] => {
    const sz = ladleSize(t);
    const b = tiltAt(t);
    const a = ladleRot(t);
    const horiz = (0.68 * Math.cos(b) + 0.64 * Math.sin(b)) * sz;
    const vert = (0.64 * Math.cos(b) - 0.68 * Math.sin(b)) * sz;
    const [cx, cy, cz] = cupPos(t);
    return [cx + horiz * Math.cos(a), cy + horiz * Math.sin(a), cz + vert];
  };
  const yLand = ySurf + 0.02 * k;
  // The batter rope: a helix winding `turnsEff` times from the ladle lip down to the growing pool.
  const streamPath = (s: number, u: number): [number, number, number] => {
    const t = pourStart + u * (D - pourStart);
    const [lx, ly, lz] = lipAt(t);
    const a0 = Math.atan2(ly, lx);
    const r0 = Math.hypot(lx, ly);
    const landR = cakeR * (0.2 + 0.4 * spreadAt(t));
    const az = a0 + TAU * turnsEff * s;
    const wob = calm ? 0 : 0.03 * k * Math.sin(Math.PI * s) * Math.sin(TAU * 1.35 * s - TAU * 1.6 * u + phase);
    const rr = r0 + (landR - r0) * s + wob;
    const h = lz + (yLand - lz) * s + (calm ? 0 : 0.012 * k * Math.sin(Math.PI * s) * Math.cos(TAU * 1.1 * s + phase));
    return [Math.cos(az) * rr, Math.sin(az) * rr, h];
  };

  // 1. The flat-iron griddle plate: a solid lathe on the floor, with a top-down plate shape for flat hosts.
  fx.mesh({
    name: 'griddle',
    geometry: griddleSolid,
    size: (u) => gridR * exitK(u),
    pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.08,
    fallback: {
      shape: griddlePlate,
      spec: {
        space: 'ground', pos: [0, 0, 0],
        size: (u) => (gridR / 0.9) * exitK(u),
        color: 'secondary', color2: 'primary', color3: 'accent',
        glow: soft ? 0.1 : 0.02,
        p: { sheen: 0.6 },
      },
    },
  });

  // 2. The batter spreading on the griddle, with its spiral pour ridges settling into a golden mottled crust.
  fx.shape(swirlBatter, {
    name: 'batter', space: 'ground',
    pos: (u) => [0, 0, (topH + 0.004) * exitK(u)],
    size: (u) => (cakeR / 0.855) * exitK(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.12 : 0.03,
    p: { spread: (u) => spreadAt(u * D), bake: (u) => bakeAt(u), coil: (u) => coilAt(u), turns: turnsEff, phase, gloss: 1 },
  });

  // 3. The pouring cup above the griddle, circling while it pours and lifting away after.
  fx.mesh({
    name: 'ladle', space: 'ground',
    geometry: ladleSolid,
    size: (u) => ladleSize(u * D),
    pos: (u) => cupPos(u * D),
    rot: (u) => ladleRot(u * D),
    tilt: (u) => tiltAt(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.5, emissive: 0.08,
    fallback: {
      shape: ladleCup,
      spec: {
        space: 'ground',
        pos: (u) => cupPos(u * D),
        rot: (u) => ladleRot(u * D),
        size: (u) => ladleSize(u * D) * 1.05,
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: soft ? 0.1 : 0.02,
      },
    },
  });

  // 4. The stream of batter spiralling down from the cup's lip onto the griddle surface.
  const streamDur = D - pourStart;
  const streamT = (u: number) => pourStart + u * streamDur;
  fx.ribbon({
    name: 'stream', space: 'ground',
    at: pourStart, dur: streamDur,
    path: streamPath,
    head: (u) => ease.outCubic(unit((streamT(u) - pourStart) / 0.2)),
    tail: (u) => smooth((streamT(u) - pourEnd) / 0.22),
    width: (u) => {
      const t = streamT(u);
      return rope * (0.9 + 0.1 * Math.sin(TAU * 1.7 * t)) * (1 - smooth((t - (pourEnd + 0.12)) / 0.1));
    },
    taper: (s) => 0.62 + 0.38 * s,
    color: ['primary', 'accent', 'core'],
    alpha: soft ? 0.95 : 1,
    glow: soft ? 0.28 : 0.06,
    segments: 64,
  });

  // 5. Sizzle bubbles swelling and popping across the cooking batter (from3d emission with the game's gravity).
  const bubbleAt = 0.38 * D;
  const bubbleEnd = 0.84 * D;
  fx.field({
    name: 'bubbles', space: 'ground', at: bubbleAt,
    sprite: soft ? 'flare' : 'mote',
    count: Math.max(3, Math.round(bubbles * fx.intensity)),
    emit: Math.max(0.2, bubbleEnd - bubbleAt - 0.44),
    life: [0.3, 0.44],
    from3d: { shape: 'box', w: 1.32 * cakeR, h: 1.32 * cakeR, d: 0.02, at: [0, 0, ySurf + 0.05 * k] },
    tilt: Math.PI / 2, speed: [0.08 * k, 0.26 * k], drag: 4.5, gravityZ: 0.45 * k,
    size: [0.05 * k, 0.1 * k],
    sizeOver: keys([0, 0.15], [0.22, 1], [0.66, 1], [1, 0]),
    alphaOver: soft ? fade(0.1, 0.35) : undefined,
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.8 : 0.2,
  });

  // 6. Steam lifting off the hot batter in widening puffs (from3d emission, buoyant in the upright view plane).
  const steamAt = 0.36 * D;
  const steamEnd = 0.82 * D;
  fx.field({
    name: 'steam', at: steamAt,
    sprite: 'puff',
    count: Math.max(3, Math.round(steam * fx.intensity)),
    emit: Math.max(0.25, steamEnd - steamAt - 0.78),
    life: [0.55, 0.78],
    from3d: { shape: 'box', w: 0.95 * cakeR, h: 0.03, d: 0.95 * cakeR, at: [0, ySurf + 0.06 * k, 0] },
    dir: Math.PI / 2, spread: 0.7, speed: [0.14 * k, 0.42 * k], drag: 1.25, gravity: -1.35 * k,
    size: [0.075 * k, 0.15 * k],
    sizeOver: keys([0, 0.28], [0.32, 1], [0.72, 0.95], [1, 0]),
    alphaOver: soft ? fade(0.14, 0.42) : undefined,
    alpha: soft ? 0.72 : 1,
    color: ['primary', 'core', 'core'],
    glow: soft ? 0.4 : 0.06,
  });

  // Sounds: the pour, the sizzle as batter hits the hot plate, and a couple of bubble pops.
  fx.sound('sweep', { at: pourStart, volume: 0.28, pitch: 1.15 });
  fx.sound('hiss', { at: landAt + 0.1, volume: 0.22, pitch: 1.25 });
  fx.sound('bubble', { at: bubbleAt + 0.35, volume: 0.16, pitch: 1.35 });
  fx.sound('pop', { at: bubbleEnd - 0.3, volume: 0.14, pitch: 1.5 });
}

export default defineEffect({
  id: 'liquid.batter-swirl-onto-griddle',
  title: 'Batter swirling onto hot griddle',
  category: 'liquid',
  use: 'Play on a hot round griddle as a cup of batter pours in a spiral across it and the round spreads, browns, bubbles and steams.',
  find: {
    en: ['batter swirling onto hot griddle', 'pouring pancake batter in a spiral', 'swirling batter from a ladle onto a griddle', 'crepe batter spiralling onto a hot plate', 'batter poured in a coil on the griddle'],
    zh: ['面糊旋涡倒在炙热铁板上', '往热煎盘上倒面糊', '画圈倒煎饼面糊', '铁板煎饼摊开', '面糊螺旋流下铁板'],
  },
  events: ['ui.ready', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.32,
  extentMax: 1.62,
  center: [0, 0.12],
  kind: 'liquid',
  objects: ['griddle', 'ladle'],
  params: {
    griddle: { default: 1.16, min: 0.98, max: 1.32, about: 'Radius of the round flat-iron griddle plate in units.' },
    cake: { default: 0.86, min: 0.6, max: 1.02, about: 'Radius of the pancake after the batter has spread.' },
    pour: { default: 0.44, min: 0.3, max: 0.58, about: 'Share of the play spent pouring the stream before it breaks off.' },
    turns: { default: 2.2, min: 1.2, max: 3.4, about: 'Turns of the batter stream as it spirals down onto the griddle.' },
    thickness: { default: 0.15, min: 0.08, max: 0.2, about: 'Width of the pouring stream of batter in units.' },
    toast: { default: 0.95, min: 0.25, max: 1.5, about: 'How deeply the pancake crust browns.' },
    bubbles: { default: 16, min: 6, max: 30, about: 'Sizzle bubbles popping across the cooking batter.' },
    steam: { default: 9, min: 3, max: 14, about: 'Steam puffs lifting off the hot griddle.' },
    height: { default: 1.18, min: 0.9, max: 1.42, about: 'Height of the pouring cup above the griddle.' },
  },
  variants: {
    thinCrepe: {
      about: 'A wide, thin crepe spreads across the griddle and browns lightly in a tight spiral.',
      colors: ['#ffe7b3', '#c47a2c', '#fff4d2', '#fffbe8'],
      params: { cake: 1, thickness: 0.09, toast: 0.42, turns: 3.1, height: 1.3 }, speed: 1.1,
    },
    hotcake: {
      about: 'A small thick hotcake puffs up with plenty of steam and a deep brown crust.',
      colors: ['#ffd27a', '#a9481a', '#ffeec2', '#fff9e6'],
      params: { cake: 0.64, thickness: 0.18, toast: 1.45, bubbles: 28, steam: 14, turns: 1.5 }, speed: 0.92,
    },
    quickPour: {
      about: 'A hurried pour coils straight onto the griddle with hardly any steam.',
      params: { pour: 0.32, turns: 3.3, steam: 3, height: 1.02, bubbles: 8 }, speed: 1.32,
    },
    cocoa: {
      about: 'Dark cocoa batter swirls onto the hot plate, served as a bold chocolate pancake.',
      colors: ['#c98a5e', '#4b2a22', '#f0c896', '#fff0d8'],
      params: { toast: 1.15, steam: 11, bubbles: 22 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
