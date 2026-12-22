import { clamp01, defineEffect, ease, fall, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Controls = 'dish' | 'count' | 'fruitSize' | 'pop' | 'rebound' | 'carry' | 'tumble' | 'flecks';

/** Height of the dish's rim as a share of its outer radius: a wide, shallow serving dish. */
const DISH_RIM = 0.33;
/** Outer rim radius of the dish before the dish size parameter. */
const DISH_R = 1.3;
/** The dish wall as [radius, height] of its own radius and rim height, walked from the outer foot, up the
 * outside wall, over the rolled rim and down the inside to the well: a real hollow dish in space. */
const DISH_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.30, 0], [0.44, 0.07], [0.68, 0.42], [0.94, 0.88],
  [1.02, 0.975], [1.01, 1.0], [0.965, 0.99],
  [0.88, 0.85], [0.70, 0.50], [0.45, 0.19], [0.22, 0.085], [0, 0.07],
];
const DISH_SEGMENTS = 16;

/** Revolves the dish profile into a hollow shell with smooth normals and counterclockwise faces (right, away, up). */
function dishShell() {
  const P = DISH_PROFILE;
  const last = P.length - 1;
  const segN: [number, number][] = [];
  for (let j = 0; j < last; j += 1) {
    const [r0, z0] = P[j]!;
    const [r1, z1] = P[j + 1]!;
    const dz = z1 - z0;
    const dr = r1 - r0;
    const len = Math.hypot(dz, dr) || 1;
    segN.push([dz / len, -dr / len]);
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const rings: number[][] = [];
  for (let j = 0; j <= last; j += 1) {
    const [r, z] = P[j]!;
    const a = segN[Math.max(0, j - 1)]!;
    const b = segN[Math.min(last - 1, j)]!;
    const nr0 = a[0] + b[0];
    const nz0 = a[1] + b[1];
    const nl = Math.hypot(nr0, nz0) || 1;
    const nr = nr0 / nl;
    const nz = nz0 / nl;
    const ring: number[] = [];
    for (let i = 0; i < DISH_SEGMENTS; i += 1) {
      const th = (i / DISH_SEGMENTS) * TAU;
      const c = Math.cos(th);
      const s = Math.sin(th);
      ring.push(positions.length / 3);
      positions.push(r * c, r * s, z * DISH_RIM);
      normals.push(nr * c, nr * s, nz);
    }
    rings.push(ring);
  }
  for (let j = 0; j < last; j += 1) {
    const r0 = P[j]![0];
    const r1 = P[j + 1]![0];
    const A = rings[j]!;
    const B = rings[j + 1]!;
    for (let i = 0; i < DISH_SEGMENTS; i += 1) {
      const k = (i + 1) % DISH_SEGMENTS;
      const ai = A[i]!;
      const ak = A[k]!;
      const bi = B[i]!;
      const bk = B[k]!;
      if (r0 === 0 && r1 > 0) indices.push(ai, bk, bi);
      else if (r1 === 0 && r0 > 0) indices.push(ai, ak, bi);
      else if (r0 > 0 && r1 > 0) indices.push(ai, ak, bk, ai, bk, bi);
    }
  }
  return { kind: 'custom' as const, positions, indices, normals };
}
const DISH_SOLID = dishShell();

type Profile = readonly (readonly [number, number])[];
/** Round fruit with a stubby stem knob; 10 points bottom to top (radius, height). */
const ROUND_PROFILE: Profile = [
  [0, 0], [0.30, 0.05], [0.47, 0.18], [0.52, 0.40], [0.50, 0.64],
  [0.40, 0.83], [0.24, 0.94], [0.10, 0.98], [0.085, 1.08], [0, 1.12],
];
/** Tall pear-shaped fruit, narrower toward the stem; 10 points bottom to top. */
const PEAR_PROFILE: Profile = [
  [0, 0], [0.26, 0.04], [0.43, 0.16], [0.47, 0.36], [0.39, 0.58],
  [0.25, 0.80], [0.14, 0.94], [0.075, 0.98], [0.065, 1.08], [0, 1.12],
];
const ROUND_FRUIT = { kind: 'lathe' as const, segments: 10, profile: ROUND_PROFILE };
const PEAR_FRUIT = { kind: 'lathe' as const, segments: 10, profile: PEAR_PROFILE };

/** Body and shaded-side role of each fruit in turn, so a list of colours lands on three roles. */
const FRUIT_ROLES: readonly (readonly [Role, Role])[] = [
  ['primary', 'secondary'],
  ['accent', 'secondary'],
  ['secondary', 'primary'],
  ['primary', 'accent'],
  ['accent', 'primary'],
  ['secondary', 'accent'],
];

function compose(fx: Fx<Controls>, calm: boolean): void {
  const { dish, count, fruitSize, pop, rebound, carry, tumble, flecks } = fx.p as Record<Controls, number>;
  const uScale = dish * Math.sqrt(fx.intensity);
  const R = DISH_R * uScale;
  const H = DISH_RIM * R;
  const g = 9.2 * Math.max(0.35, fx.look.gravity);
  const wind = fx.look.wind;
  const n = Math.max(3, Math.round(count));
  const total = fx.duration;
  const phase = fx.rand.range(0, TAU);

  const dishShut = (u: number): number => clamp01((total - 0.1 - u * total) / 0.36) ** 1.4;
  const shadowShut = (u: number): number => clamp01((total - 0.34 - u * total) / 0.42) ** 1.2;
  const fruitOut = (t: number): number => clamp01((total - 0.1 - t) / 0.34) ** 1.4;

  // The floor contact shadow and the hollow dish standing on the ground, folding shut together at the end.
  const shade: Role = fx.recoloured('dish') ? 'secondary' : 'dark';
  fx.shape(disc, {
    name: 'dish', space: 'ground', pos: [0, 0, 0],
    size: [(u: number) => R * 0.98 * shadowShut(u), (u: number) => R * 0.3 * shadowShut(u)],
    color: shade, color2: shade, alpha: 0.5, glow: 0,
    p: { radius: 0.86, hole: -0.12, bloom: 0.25 },
  });
  fx.mesh({
    name: 'dish', geometry: DISH_SOLID, count: 1, variation: 0,
    pos: [0, 0, 0], size: (u: number) => R * dishShut(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.14,
    fallback: 'none',
  });

  for (let i = 0; i < n; i += 1) {
    const pear = i % 2 === 1;
    const phi = phase + (i + fx.rand.range(-0.16, 0.16)) * (TAU / n);
    const ux = Math.cos(phi);
    const uz = Math.sin(phi);
    const D = uScale * fruitSize * (pear ? 0.6 : 0.55) * fx.rand.range(0.9, 1.07);
    const rf = D * 0.5;
    const rho0 = R * (calm ? 0.42 + 0.16 * fx.rand.range(0, 1) : 0.09 + 0.17 * fx.rand.range(0, 1));
    const y0 = H * (0.07 + 0.30 * (rho0 / R) ** 1.8) + rf;
    const rhoHit = R * 0.94 - 0.35 * rf;
    const yHit = H + 0.75 * rf;
    const t0 = 0.05 + i * 0.05 + fx.rand.range(0, 0.02);
    const tau1 = 0.5 * pop * fx.rand.range(0.93, 1.06);
    const vRun = (rhoHit - rho0) / tau1;
    const vUp0 = (yHit - y0 + 0.5 * g * tau1 * tau1) / tau1;
    const vDown = Math.max(0.5, 0.5 * g * tau1 - (yHit - y0) / tau1);
    const vUp1 = vDown * 1.82 * rebound * (calm ? 0.42 : 1);
    const vRun1 = vRun * 0.76 * carry * (calm ? 0.42 : 1);
    const t1 = t0 + tau1;
    const drop = yHit - rf;
    const tau2 = (vUp1 + Math.sqrt(vUp1 * vUp1 + 2 * g * drop)) / g;
    const t2 = t1 + tau2;
    const rho2 = rhoHit + vRun1 * tau2;
    const vDown2 = g * tau2 - vUp1;
    const vHop = Math.max(0, vDown2) * 0.36;
    const tau3 = (2 * vHop) / g;
    const t3 = t2 + tau3;
    const rho3 = rho2 + vRun1 * 0.55 * tau3;
    const tau4 = 0.24;
    const t4 = t3 + tau4;
    const rho4 = rho3 + vRun1 * 0.18 * tau4;
    const spinRate = tumble * (calm ? 0.55 : 2.9) * (i % 2 ? -1 : 1) * fx.rand.range(0.8, 1.2);

    const place = (t: number): Vec3 => {
      let rho: number;
      let y: number;
      if (t <= t0) {
        rho = rho0;
        y = y0;
      } else if (t <= t1) {
        const tau = t - t0;
        rho = rho0 + vRun * tau;
        y = y0 + vUp0 * tau - 0.5 * g * tau * tau;
      } else if (t <= t2) {
        const tau = t - t1;
        rho = rhoHit + vRun1 * tau;
        y = yHit + vUp1 * tau - 0.5 * g * tau * tau;
      } else if (t <= t3) {
        const tau = t - t2;
        rho = rho2 + vRun1 * 0.55 * tau;
        y = rf + vHop * tau - 0.5 * g * tau * tau;
      } else if (t <= t4) {
        const tau = t - t3;
        rho = rho3 + (rho4 - rho3) * ease.outCubic(clamp01(tau / tau4));
        y = rf;
      } else {
        rho = rho4;
        y = rf;
      }
      const drift = 0.5 * wind * Math.max(0, t - t0) ** 2;
      return [rho * ux + drift, rho * uz, y];
    };
    const squash = (t: number, at: number, span: number): number => Math.exp(-(((t - at) / span) ** 2));
    const sizeAt = (t: number): number => {
      const pulse = 1 + 0.22 * squash(t, t1, 0.05)
        + 0.16 * squash(t, t2, 0.045)
        + 0.1 * squash(t, t3, 0.04);
      return D * pulse * fruitOut(t);
    };

    const [body, shade] = FRUIT_ROLES[i % FRUIT_ROLES.length]!;
    fx.mesh({
      name: 'fruit', geometry: pear ? PEAR_FRUIT : ROUND_FRUIT, count: 1, variation: 0,
      pos: (u: number) => place(u * total),
      size: (u: number) => sizeAt(u * total),
      spin: spinRate, color: body, color2: shade, color3: 'core', rim: 0.55, emissive: 0.12,
      fallback: 'none',
    });

    // Flecks of peel and juice knocked loose where the fruit strikes the rim, in space at the contact point.
    const cRight = rhoHit * ux;
    const cAway = rhoHit * uz;
    const sx = cRight;
    const sy = 0.5 * cAway + 0.8660254 * yHit;
    fx.sprites({
      name: 'flecks', at: t1, dur: 0.6, sprite: 'spark',
      count: Math.max(2, Math.round(flecks * fx.intensity)),
      from: { shape: 'point', at: [sx, sy] },
      flight: { from3d: { shape: 'sphere', at: [cRight, yHit, -cAway], r: 0.07 * uScale }, tilt: 0.55, dragZ: 1.6 },
      speed: [0.55 * uScale, 1.65 * uScale], gravity: 5.5, drag: 1.55, velocityStretch: 0.3,
      life: [0.24, 0.5], size: [0.065 * uScale, 0.125 * uScale],
      sizeOver: fall(0.25), aspect: [1.2, 2.2], spin: [-6, 6],
      color: ['core', 'accent', 'primary', 'secondary'], alphaOver: fall(0.15), glow: 0.6,
    });

    fx.sound('pop', { at: t0, volume: 0.13, pitch: 0.96 + 0.07 * i });
    fx.sound('hit', { at: t1, volume: 0.2, pitch: 1.1 + 0.09 * i });
    fx.sound('tick', { at: t2, volume: 0.08, pitch: 0.92 + 0.05 * i });
  }
  fx.feel({ at: 0.05, shake: 0.06 });
  fx.feel({ at: 0.56, shake: 0.025 });
}

export default defineEffect({
  id: 'impact.fruit-rim-bounce',
  title: 'Fruit bouncing off a dish rim',
  category: 'impact',
  use: 'Place on a shallow dish of fruit when a jostle sends the fruit hopping out, rebounding off the rim and settling on the table around it.',
  find: {
    en: ['fruit bouncing against dish rim', 'fruit rebounding off a dish rim', 'apples hopping out of a bowl', 'fruit tumbling off a plate edge', 'jostled bowl of fruit', 'fruit popping over a rim'],
    zh: ['水果撞到盘沿弹开', '水果从碗沿弹起', '盘子里的水果跳出来', '水果弹跳', '水果碰碗边反弹'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 2.5,
  extent: 3.05,
  extentMax: 4.7,
  center: [0, 0.35],
  kind: 'debris',
  objects: ['dish'],
  params: {
    dish: { default: 1, min: 0.8, max: 1.25, about: 'Size of the dish the fruit bounce out of.' },
    count: { default: 5, min: 3, max: 6, about: 'How many pieces of fruit bounce off the rim.' },
    fruitSize: { default: 1, min: 0.72, max: 1.3, about: 'Size of each fruit.' },
    pop: { default: 1, min: 0.78, max: 1.28, about: 'How long the fruit arc up before they strike the rim.' },
    rebound: { default: 1, min: 0.72, max: 1.45, about: 'How high the fruit rebound off the rim.' },
    carry: { default: 1, min: 0.62, max: 1.45, about: 'How far the rebound carries each fruit out beyond the dish.' },
    tumble: { default: 1, min: 0.4, max: 1.9, about: 'How fast the fruit tumble as they bounce.' },
    flecks: { default: 6, min: 2, max: 10, about: 'Little sparks and crumbs thrown off the rim at each strike.' },
  },
  variants: {
    berryScatter: {
      about: 'Six small bright berries pop quickly off a smaller dish and scatter far.',
      colors: ['#ff4d7d', '#8f1d46', '#ffd166', '#fff0d8'],
      speed: 1.12,
      params: { count: 6, fruitSize: 0.8, dish: 0.9, rebound: 1.26, carry: 1.25, flecks: 8 },
    },
    heavyHarvest: {
      about: 'Four heavy fruit lob slowly off a wide dish with short, weighty bounces.',
      colors: ['#ffb12e', '#a24d0c', '#ffe06a', '#fff4c8'],
      speed: 0.84,
      params: { count: 4, fruitSize: 1.26, dish: 1.18, pop: 1.12, rebound: 0.78, carry: 0.86, flecks: 3 },
    },
    lowBounce: {
      about: 'Crisp green fruit barely hop over the rim and settle close to the dish.',
      colors: ['#9adf4f', '#2f6d2c', '#e8ffa8', '#f7ffe6'],
      params: { count: 4, pop: 0.86, rebound: 0.74, carry: 0.68, flecks: 2 },
    },
    dryScatter: {
      about: 'A dry fast scatter with tumbling fruit and no flecks thrown off the rim.',
      colors: ['#e9e4d6', '#8d7f6b', '#fff8e6', '#ffffff'],
      parts: { flecks: { off: true } },
      params: { tumble: 1.8, carry: 1.36, rebound: 1.18, pop: 1.18 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
