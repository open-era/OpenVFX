import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { bottleSilhouette } from '../../shapes/stacked-bottles-wobble.ts';

type Param = 'tiers' | 'amplitude' | 'frequency' | 'damping' | 'bottleHeight' | 'spread' | 'ripple' | 'dust' | 'glints';

const DURATION = 2.4;
/** Rows of bottles sway with growing angle and a slight lag up the pyramid. */
const ROW_LEAN = [0.62, 1, 1.42] as const;
const ROW_LAG = 0.045;
/** Scrolling dissolve of the stack near the end of the play. */
const DISSOLVE = keys([0, 0], [0.89, 0], [0.99, 1], [1, 1]);

// Adjacent bottles alternate a warm and a cool role so touching bodies still read apart in every theme.
const BODY_ROLES: readonly Role[] = ['primary', 'accent', 'secondary'];
const shadeOf = (role: Role): Role => (role === 'primary' ? 'secondary' : role === 'accent' ? 'core' : 'primary');

interface Node {
  row: number;
  x0: number;
  amp: number;
  lag: number;
  role: Role;
}

function make(fx: Fx<Param>, calm: boolean): void {
  const { tiers, amplitude, frequency, damping, bottleHeight, spread, ripple, dust, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const rows = Math.max(2, Math.min(3, Math.round(tiers)));
  const hb = bottleHeight * k;
  const neckH = 0.36 * hb;
  const totalH = hb + neckH;
  const bodyW = 0.44 * hb;
  const spacing = bodyW * 1.14 * spread;
  const sway = amplitude * (calm ? 0.42 : 1);
  const freq = frequency * (calm ? 0.72 : 1);
  const damp = damping;

  // ---- 1. The pyramid of bottles (objects), built as stacked column meshes in ground space.
  const list: Node[][] = [];
  let order = 0;
  for (let r = 0; r < rows; r += 1) {
    const n = rows - r;
    const row: Node[] = [];
    for (let j = 0; j < n; j += 1) {
      row.push({
        row: r,
        x0: (j - (n - 1) / 2) * spacing,
        amp: fx.rand.range(0.8, 1.12),
        lag: r * ROW_LAG + fx.rand.range(-0.012, 0.012),
        role: BODY_ROLES[order % BODY_ROLES.length] ?? 'primary',
      });
      order += 1;
    }
    list.push(row);
  }

  // Damped rocking angle in radians, zero at the start and near zero as it settles.
  const rockAt = (t: number): number => (t <= 0 ? 0 : Math.exp(-damp * t) * Math.sin(TAU * freq * t));
  const tiltAt = (r: number, j: number, t: number): number => {
    const node = list[r]?.[j];
    if (!node) return 0;
    return sway * (ROW_LEAN[r] ?? 1) * node.amp * rockAt(t - node.lag);
  };
  // Base x of each bottle: bottom row planted, upper rows riding the tops of the pair below.
  const baseXAt = (r: number, j: number, t: number): number => {
    const node = list[r]?.[j];
    if (!node) return 0;
    if (r === 0) return node.x0;
    const pa = baseXAt(r - 1, j, t) + Math.sin(tiltAt(r - 1, j, t)) * totalH;
    const pb = baseXAt(r - 1, j + 1, t) + Math.sin(tiltAt(r - 1, j + 1, t)) * totalH;
    return 0.5 * (pa + pb);
  };

  for (let r = 0; r < rows; r += 1) {
    const n = rows - r;
    const rowZ = r * totalH * 0.97;
    for (let j = 0; j < n; j += 1) {
      const node = list[r]![j]!;
      const role = node.role;
      const shade = shadeOf(role);
      const tilt = (u: number) => tiltAt(r, j, u * DURATION);
      const xOf = (u: number) => baseXAt(r, j, u * DURATION);
      // Ground-space placement: radius+rot puts the bottle base along x; pos carries its row height.
      const radial = (u: number) => Math.abs(xOf(u));
      const turn = (u: number) => (xOf(u) >= 0 ? 0 : Math.PI);

      fx.mesh({
        name: 'bottles',
        geometry: 'column',
        pos: [0, 0, rowZ],
        radius: radial,
        rot: turn,
        tilt,
        size: (u) => hb,
        erode: DISSOLVE,
        color: role,
        color2: shade,
        color3: 'core',
        rim: 0.62,
        emissive: 0.1,
        fallback: {
          shape: bottleSilhouette,
          spec: {
            size: [bodyW * 1.02, totalH * 0.585],
            pos: (u) => {
              const a = tilt(u);
              const half = totalH * 0.5;
              return [xOf(u) + Math.sin(a) * half, rowZ + Math.cos(a) * half];
            },
            rot: (u) => -tilt(u),
            alpha: (u) => 1 - DISSOLVE(u),
            color: role,
            color2: shade,
            color3: 'core',
          },
        },
      });

      // Narrower neck column resting on the body top (sunk slightly so a lean never opens a gap).
      fx.mesh({
        name: 'bottles',
        geometry: 'column',
        pos: [0, 0, rowZ + hb * 0.97],
        radius: (u) => Math.abs(xOf(u) + Math.sin(tilt(u)) * hb),
        rot: (u) => (xOf(u) + Math.sin(tilt(u)) * hb >= 0 ? 0 : Math.PI),
        tilt,
        size: neckH,
        erode: DISSOLVE,
        color: role,
        color2: shade,
        color3: 'core',
        rim: 0.72,
        emissive: 0.16,
        fallback: 'none',
      });
    }
  }

  // ---- 2. Volumetric ground ripple ring lying flat under the stack.
  const reach = (0.78 + 0.1 * rows) * ripple * k;
  fx.mesh({
    name: 'floorRipple',
    geometry: 'ring3',
    at: 0.03,
    dur: Math.min(1.05, DURATION - 0.2),
    size: (u) => reach * (0.2 + 0.8 * ease.outCubic(clamp01(u / 0.62))),
    erode: keys([0, 0], [0.34, 0], [0.95, 1], [1, 1]),
    pos: [0, 0, 0.03],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    rim: 0.7,
    emissive: 0.12,
    fallback: {
      shape: ring,
      spec: {
        size: (u) => reach * (0.55 + 1.55 * ease.outCubic(u)),
        color: 'accent',
        color2: 'core',
        alpha: keys([0, 0.8], [0.1, 0.9], [0.78, 0.35], [1, 0]),
        p: { radius: 0.72, width: (u) => 0.13 * (1 - 0.82 * u) },
      },
    },
  });

  // ---- 3. Dust puffs kicked out around the base, under real gravity.
  const stackW = spacing * (rows - 1) + bodyW;
  const dustCount = Math.max(1, Math.round(dust * fx.intensity));
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    at: 0,
    count: dustCount,
    emit: 0.22,
    life: [0.5, 0.95],
    from: { shape: 'box', w: stackW * 1.02, h: 0.08, at: [0, 0.08] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.14, 0], r: 0.45 * stackW }, tilt: 0.12, dragZ: 1.4, flowZ: 0.18 },
    dir: Math.PI / 2,
    spread: 2.5,
    speed: [0.4 * k, 1.35 * k],
    gravity: 1.5,
    drag: 2.0,
    size: [0.045 * k, 0.1 * k],
    sizeOver: (u) => 0.55 + 0.9 * Math.sin(clamp01(u * 1.25) * Math.PI * 0.75),
    alphaOver: keys([0, 0], [0.1, 0.62], [0.55, 0.38], [0.9, 0], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.08,
    close: { size: keys([0, 1], [0.45, 0]) },
  });

  // ---- 4. Glass glints popping off the shoulders and falling back under gravity.
  const stackTop = (rows - 1) * totalH * 0.97 + totalH;
  const glintCount = Math.max(1, Math.round(glints * fx.intensity));
  fx.sprites({
    name: 'glints',
    sprite: 'spark',
    at: 0.03,
    count: glintCount,
    emit: 0.36,
    life: [0.32, 0.72],
    from: { shape: 'box', w: stackW * 0.8, h: (rows - 1) * totalH * 0.9 + hb * 0.5, at: [0, (stackTop + hb) * 0.42] },
    flight: { from3d: { shape: 'sphere', at: [0, stackTop * 0.58, 0], r: 0.42 * k }, tilt: 0.25, dragZ: 1.6, flowZ: 0.3 },
    dir: Math.PI / 2,
    spread: 2.6,
    speed: [0.45 * k, 1.5 * k],
    gravity: 1.2,
    drag: 1.9,
    size: [0.028 * k, 0.055 * k],
    aspect: [1.1, 1.8],
    rot: 'velocity',
    sizeOver: (u) => 1 - u * u,
    alphaOver: keys([0, 0], [0.1, 1], [0.5, 0.75], [0.9, 0], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    close: { size: keys([0, 1], [0.45, 0]) },
  });

  // ---- 5. Glassy clinks as the rows rock and settle.
  fx.sound('whoosh', { at: 0, pitch: 0.78, volume: 0.18 });
  fx.sound('click', { at: 0.05, pitch: 1.55, volume: 0.32 });
  fx.sound('tick', { at: 0.24, pitch: 1.74, volume: 0.23 });
  fx.sound('tick', { at: 0.46, pitch: 1.52, volume: 0.16 });
  fx.sound('tick', { at: 0.72, pitch: 1.66, volume: 0.1 });
  fx.feel({ at: 0.02, shake: 0.08 });
}

export default defineEffect({
  id: 'impact.stacked-bottles-wobble',
  title: 'Wobbling bottle stack',
  category: 'impact',
  use: 'Place at the foot of a pyramid of bottles when a bump knocks it rocking: the rows lean, clink and settle.',
  find: {
    en: ['stacked bottles wobbling and settling', 'wobbling bottle pyramid', 'bottle stack knocked and settles', 'bottles rock and steady', 'glass bottle stack wobble'],
    zh: ['堆叠瓶子摇晃并稳定', '瓶塔晃动', '一摞瓶子摇晃', '瓶堆摇晃后稳住', '酒瓶金字塔晃动'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.65,
  extentMax: 2.15,
  center: [0, 0.82],
  kind: 'jolt',
  objects: ['bottles'],
  params: {
    tiers: { default: 3, min: 2, max: 3, about: 'Rows of bottles in the stack: two rows of three bottles, or three rows of six.' },
    amplitude: { default: 0.15, min: 0.06, max: 0.28, about: 'How far the bottles lean at the first rock, in radians.' },
    frequency: { default: 1.9, min: 1.1, max: 3.0, about: 'Rocks per second of the wobbling stack.' },
    damping: { default: 1.6, min: 0.8, max: 3.2, about: 'How quickly the rocking dies away and the bottles settle.' },
    bottleHeight: { default: 0.62, min: 0.5, max: 0.74, about: 'Height of each bottle body in world units.' },
    spread: { default: 1.02, min: 0.9, max: 1.2, about: 'Spacing between neighbouring bottles as they stand.' },
    ripple: { default: 1, min: 0.5, max: 1.5, about: 'How far the ground ripple ring spreads under the stack.' },
    dust: { default: 12, min: 4, max: 26, about: 'Dust puffs kicked out around the base, rounded to a whole number.' },
    glints: { default: 20, min: 8, max: 36, about: 'Glass glints popping off the bottles, rounded to a whole number.' },
  },
  variants: {
    amberTower: {
      about: 'A tall amber pyramid takes a harder knock and sways longer with bright glass glints.',
      colors: ['#ffb24d', '#7a3d17', '#ffe9a8', '#fff6dd'],
      params: { tiers: 3, bottleHeight: 0.74, amplitude: 0.24, frequency: 1.7, damping: 1.2, dust: 11, glints: 28 },
    },
    quickSteady: {
      about: 'A small two-row teal stack gives a short soft wobble and settles at once with little dust.',
      colors: ['#4fe0c2', '#15606b', '#c8fff0', '#f0fffb'],
      params: { tiers: 2, bottleHeight: 0.54, amplitude: 0.09, frequency: 2.7, damping: 2.9, spread: 1.12, dust: 6, glints: 10, ripple: 0.7 },
    },
    heftyJolt: {
      about: 'A heavy crimson stack jolts hard with a fast rock and a wide floor ripple.',
      colors: ['#ff4f3d', '#6e1b24', '#ffd166', '#fff3e0'],
      speed: 1.08,
      params: { amplitude: 0.28, frequency: 2.9, damping: 2.2, bottleHeight: 0.7, spread: 1.16, ripple: 1.45, dust: 24, glints: 32 },
    },
    bareGlass: {
      about: 'Only the bottles rock and settle, with no dust, glints or ground ripple around them.',
      parts: { dust: { off: true }, glints: { off: true }, floorRipple: { off: true } },
      params: { amplitude: 0.19, frequency: 2.5, damping: 1.35, bottleHeight: 0.66 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
