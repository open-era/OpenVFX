import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { hotPipe } from '../../shapes/hot-pipe.ts';
import { heatBlur } from '../../shapes/lens.ts';
import { billow } from '../../shapes/matter.ts';

type P = 'length' | 'gauge' | 'cooling' | 'grain' | 'embers' | 'shed' | 'steam' | 'aura' | 'pool';

/** Whole play in seconds: hot hold, cooling front sweeping in, a beat of cold steel, then gone. */
const D = 3.4;
const UP = Math.PI / 2;
const HOT_START = 0.18;
const tAt = (u: number): number => u * D;

/** Turned pipe profile (radius, height) along its axis: end flanges and two collars around a round body. */
function pipeProfile(L: number, r: number, grow: number): Vec2[] {
  const rf = r * 1.16 + grow, rc = r * 1.1 + grow, rb = r + grow;
  const cap = Math.min(0.12, L * 0.12);
  const z1 = -0.44 * L - 0.05, z2 = 0.44 * L - 0.05, cw = 0.1;
  return [
    [0, -L], [rf, -L], [rf, -L + cap], [rb, -L + cap + 0.05],
    [rb, z1], [rc, z1 + 0.02], [rc, z1 + cw], [rb, z1 + cw + 0.02],
    [rb, z2], [rc, z2 + 0.02], [rc, z2 + cw], [rb, z2 + cw + 0.02],
    [rb, L - cap - 0.05], [rf, L - cap], [rf, L], [0, L],
  ];
}

/** Shared builder for the full and reduced-motion plays; `calm` steadies the sprites and steam. */
function build(fx: Fx<P>, calm: boolean): void {
  const { length, gauge, cooling, grain, embers, shed, steam, aura, pool } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  // Hot metal keeps its own red-gold fire in ordinary themes; a play that recolours it (or an element such as
  // fire) paints the heat with the main roles so the game's colours reach it.
  const warm = (part: string): boolean => !fx.recoloured(part) && !fx.look.element;
  const calmK = calm ? 0.72 : 1;
  const L = length * k, r = gauge * k, H = (0.34 + gauge) * k;

  // Cooling: the front sweeps in from both ends, leaving cold steel at the middle last.
  const front = (u: number): number => clamp01((tAt(u) - HOT_START) / cooling);
  const heat = (u: number): number => 1 - ease.smooth(front(u));
  const pipeClose = keys([0, 1], [0.86, 1], [0.99, 0.04], [0.995, 0], [1, 0]);
  const shellAlpha = (u: number): number => {
    const f = front(u);
    return f < 0.82 ? (1 - f) ** 3 : Math.max(0, 0.006 * (1 - (f - 0.82) / 0.06));
  };

  // ---- 1. Floor contact: the pipe's soft shadow and the warm light pooled on the floor while it is hot.
  fx.shape(flat ? disc : glow, {
    name: 'pipe', space: 'ground', dur: D, pos: [0, 0],
    size: [L * 1.02 + 0.05 * k, r * 1.45 + 0.24 * k],
    color: 'dark', color2: 'dark', glow: 0,
    alpha: keys([0, 0.34], [0.86, 0.34], [0.99, 0.05], [0.995, 0], [1, 0]),
    p: flat ? { radius: 0.85, hole: -0.1, bloom: 0 } : { radius: 1, power: 1.6 },
  });
  const poolHalfW = (L + 0.22 * k) * (0.8 + 0.2 * pool);
  const poolHalfD = (r * 1.4 + 0.26 * k) * (0.8 + 0.2 * pool);
  const poolH = (u: number): number => heat(u) ** 1.1;
  fx.shape(flat ? disc : glow, {
    name: 'pool', space: 'ground', dur: D, pos: [0, 0],
    size: [(u: number) => poolHalfW * (0.55 + 0.45 * heat(u)), (u: number) => poolHalfD * (0.55 + 0.45 * heat(u))],
    color: warm('pool') ? 'bad' : 'primary', color2: warm('pool') ? 'gold' : 'secondary',
    glow: soft ? 0.55 : 0, alpha: (u: number) => 0.82 * poolH(u),
    p: flat ? { radius: 0.85, hole: -0.1, bloom: 0 } : { radius: 1, power: 1.8 },
  });

  // ---- 2. The pipe prop: a horizontal turned steel pipe on two cradles, lying in space along x.
  const top = 0.34 + 0.24 * gauge;
  const cradle = [[-0.21, 0], [0.21, 0], [0.15, top], [-0.15, top]] as const;
  fx.mesh({
    name: 'pipe', dur: D, geometry: { kind: 'extrude', outline: cradle, depth: 0.36, bevel: 0.02 },
    size: k, count: 2, radius: 0.62 * length, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.05,
    alpha: pipeClose, fallback: 'none',
  });
  fx.mesh({
    name: 'pipe', dur: D, geometry: { kind: 'lathe', profile: pipeProfile(L, r, 0), segments: 16 },
    pos: [0, 0, H], size: 1, tilt: UP,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.05,
    alpha: pipeClose, fallback: 'none',
  });

  // ---- 3. The hot skin: a glowing sleeve wrapping the whole pipe, cooling to steel as it fades.
  const hc = warm('heat') ? 'gold' : 'primary';
  const he = warm('heat') ? 'bad' : 'secondary';
  const hw = warm('heat') ? 'core' : 'accent';
  fx.mesh({
    name: 'heat', dur: D, geometry: { kind: 'lathe', profile: pipeProfile(L, r, 0.012 * k), segments: 16 },
    pos: [0, 0, H], size: 1, tilt: UP,
    color: hc, color2: he, color3: hw, rim: 0.6, emissive: 0.16,
    alpha: shellAlpha, fallback: 'none',
  });

  // ---- 4. The cooling front drawn on the front of the pipe as an upright card, with a soft heat halo.
  const padX = 0.2 * k + 1.0 * r * aura;
  const quadW = 0.93 * L + padX;
  const quadH = r + 0.16 * k + 0.8 * r * aura;
  fx.shape(hotPipe, {
    name: 'heat', dur: D, pos: [0, H, 0], facing: 'upright', size: [quadW, quadH],
    color: hc, color2: he, color3: hw, glow: soft ? 0.14 : 0,
    alpha: (u: number) => (front(u) < 0.995 ? 1 : 0),
    p: { rx: (0.93 * L) / quadW, ry: (0.98 * r) / quadH, front, grain, reach: 1 },
  });

  // ---- 5. Embers shed off the hot metal, rising and cooling as they drift away through space.
  fx.field({
    name: 'embers', sprite: 'spark', dur: D, at: HOT_START, emit: shed,
    count: Math.max(4, Math.round(embers * fx.intensity * calmK)),
    life: [0.35, 0.9],
    from: { shape: 'box', w: L * 1.6, h: r * 0.9, at: [0, H + r * 0.25] },
    from3d: { shape: 'box', w: L * 1.6, h: r * 0.9, d: r * 1.6, at: [0, H + r * 0.25, 0] },
    dir: UP, spread: 1.5, speed: [0.12 * k, 0.62 * k], drag: 1.5,
    gravity: -(calm ? 0.6 : 1.15) * k, gravityZ: 0, dragZ: 1.5,
    size: [0.038 * k, 0.085 * k], aspect: [1.1, 1.9],
    sizeOver: keys([0, 0], [0.12, 1], [0.65, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.58, 0.82], [1, 0]),
    color: warm('embers') ? ['core', 'gold', 'bad'] : ['core', 'primary', 'secondary'],
    glow: soft ? 0.85 : 0.3,
  });

  // ---- 6. Rising steam: a 3D volume above the pipe with its billow fallback, plus loose puffs floating up.
  const volHalfH = (0.3 + 0.26 * steam) * k;
  const volHalfW = L * 0.82 + (0.08 + 0.14 * steam) * k;
  const volDur = Math.min(D - 0.14, 0.12 + cooling + 0.35);
  const volDensity = keys([0, 0.15], [0.14, 1], [0.5, 0.82], [0.82, 0.36], [1, 0.05]);
  fx.volume({
    name: 'vapour', material: 'steam', fallback: billow, at: 0.1, dur: volDur,
    pos: (u: number) => [0, H + r * 0.62 + volHalfH + 0.2 * k * u] as const,
    size: [volHalfW, volHalfH] as const, thickness: 0.42,
    density: flat ? 1 : (u: number) => steam * volDensity(u),
    turbulence: calm ? 0.26 : 0.46, flow: calm ? 0.26 : 0.46,
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.22 : 0,
    alpha: keys([0, 0], [0.18, 0.72], [0.55, 0.55], [0.9, 0.2], [1, 0]),
    p: { age: (u: number) => clamp01(u * 1.04), light: 1.9, relief: 1 },
  });
  fx.field({
    name: 'vapour', sprite: 'puff', dur: D, at: 0.16, emit: Math.min(2.0, 0.3 + cooling * 0.72),
    count: Math.max(4, Math.round((12 + 12 * steam) * fx.intensity * calmK)),
    life: [0.5, 0.95],
    from: { shape: 'box', w: L * 1.66, h: r * 1.1, at: [0, H + r * 0.4] },
    from3d: { shape: 'box', w: L * 1.66, h: r * 1.1, d: r * 1.75, at: [0, H + r * 0.4, 0] },
    dir: UP, spread: 0.6, speed: [0.28 * k, 0.72 * k], drag: 1.5,
    gravity: -(0.42 + 0.2 * steam) * k, gravityZ: 0, dragZ: 1.5,
    size: [(0.16 + 0.09 * steam) * k, (0.3 + 0.12 * steam) * k],
    sizeOver: keys([0, 0.18], [0.18, 0.85], [0.55, 1], [0.85, 0.68], [1, 0]),
    alpha: soft ? 0.55 : 1,
    alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.76], [0.92, 0], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.16 : 0,
  });

  // ---- 7. The warm light the hot metal throws onto the floor, and the wavering air above it.
  fx.light({
    name: 'pool', color: warm('pool') ? 'gold' : 'primary',
    intensity: (u: number) => (calm ? 1.6 : 2.4) * heat(u) ** 1.6,
    radius: 2.5 * k * (0.7 + 0.3 * pool), pos: [0, H, 0.1],
  });
  const topV = H + r * 0.62 + 2 * volHalfH + 0.2 * k;
  fx.post(heatBlur, {
    name: 'vapour', anchored: true, at: 0.05, dur: D - 0.05, fallback: 'none',
    p: {
      width: L + 0.35 * k, height: (topV + 0.3 * k) * 0.62,
      grain: 0.34, rise: 1.8, strength: (u: number) => 0.1 * heat(u) ** 1.2,
    },
  });

  fx.sound('hiss', { at: 0.08, volume: 0.34, pitch: 0.92 });
  fx.sound('pop', { at: HOT_START + 0.25, volume: 0.14, pitch: 1.25 });
}

export default defineEffect({
  id: 'tech.cooling-pipe',
  title: 'Red-hot pipe cooling down',
  category: 'tech',
  use: 'Place on a floor-mounted pipe run the moment it stops glowing: heat runs out of the metal to cold steel, shedding embers and steam.',
  find: {
    en: ['red hot pipe cooling down', 'glowing pipe fading to cold steel', 'hot metal pipe cooling', 'pipe quenching', 'overheated pipe cooling'],
    zh: ['炽热管道冷却', '烧红的铁管变冷', '高温管道降温', '红热管冷却'],
  },
  events: ['spell.cast', 'ui.ready'],
  timing: 'once',
  duration: D,
  extent: 2,
  center: [0, 1.14],
  extentMax: 2.5,
  elemental: true,
  needs: ['scene-image'],
  kind: 'creep',
  objects: ['pipe'],
  params: {
    length: { default: 1.5, min: 1, max: 2, about: 'Half-length of the pipe section in units.' },
    gauge: { default: 0.3, min: 0.21, max: 0.42, about: 'Radius of the pipe body; the whole pipe thickens and lifts.' },
    cooling: { default: 2.1, min: 1.3, max: 2.6, about: 'Seconds for the cooling front to sweep from both ends to the middle.' },
    grain: { default: 0.22, min: 0.06, max: 0.42, about: 'Raggedness of the cooling front as it eats into the hot metal.' },
    embers: { default: 44, min: 12, max: 90, about: 'Number of embers shed while the pipe cools.' },
    shed: { default: 1.6, min: 0.6, max: 2.2, about: 'Seconds over which the hot pipe keeps shedding embers.' },
    steam: { default: 0.85, min: 0.35, max: 1.4, about: 'Amount of rising steam and heat vapour.' },
    aura: { default: 1, min: 0.6, max: 1.5, about: 'Reach of the hot halo around the glowing metal.' },
    pool: { default: 1, min: 0.6, max: 1.5, about: 'Reach of the warm light pool cast on the floor.' },
  },
  variants: {
    quenched: {
      about: 'A quick douse: the pipe cools fast in a thick cloud of steam with few sparks.',
      params: { cooling: 1.3, embers: 16, shed: 0.65, steam: 1.35, aura: 0.85, pool: 1.1 },
    },
    forge: {
      about: 'A long thick forge pipe stays red-hot for ages and throws a long shower of embers.',
      params: { length: 1.92, gauge: 0.4, cooling: 2.55, embers: 86, shed: 2.1, steam: 0.45, grain: 0.36, aura: 1.2 },
    },
    coldBlue: {
      about: 'The hot metal glows cold blue and steams heavily before turning to blue steel.',
      colors: ['#8fe6ff', '#2f5cd6', '#d9fbff'],
      params: { steam: 1.25, grain: 0.12, pool: 1.25, cooling: 2.4 },
    },
    shortPipe: {
      about: 'A short narrow pipe loses its glow in a small warm pool with a few embers.',
      params: { length: 1.05, gauge: 0.22, cooling: 1.8, embers: 18, shed: 1, steam: 0.5, aura: 0.7, pool: 0.6, grain: 0.16 },
    },
  },
  build(fx) {
    build(fx, false);
  },
});
