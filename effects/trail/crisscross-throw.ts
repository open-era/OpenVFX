import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';

type Knobs = 'count' | 'reach' | 'arc' | 'width' | 'curl' | 'flight' | 'stagger' | 'linger';

const DURATION = 1.45;
const HAND = 0.82;
const RING_DUR = 0.34;
const HEAD_LINGER = 0.09;
const SEGMENTS = 36;

// Each throw has a trail of its own main role; the heads carry the hot core.
const ROLES: readonly Role[] = ['primary', 'accent', 'secondary', 'primary', 'accent'];
const frac = (x: number) => x - Math.floor(x);

function paint(fx: Fx<Knobs>, calm: boolean): void {
  const { count: rawCount, reach, arc, width, curl, flight, stagger, linger } = fx.p;
  const count = Math.max(3, Math.min(5, Math.round(rawCount)));
  const k = Math.sqrt(fx.intensity);
  const band = width * k;
  const headR = 0.19 * k;
  const ringR = 0.72 * k;
  const hot: Role = fx.recoloured('heads', true) ? 'primary' : 'core';

  // Seeded choices: each arc's bow and depth, the turn of the weave, and how the heads spin.
  const phaseA = fx.rand.next();
  const phaseB = fx.rand.next();
  const phaseC = fx.rand.next();
  const bowPhase = fx.rand.next() * TAU;
  const depthPhase = fx.rand.next() * TAU;
  const spinBase = fx.rand.next() * TAU;
  // Launch points spread in a row; each throw flies across the centre and lands on the opposite spot.
  const xs = Array.from({ length: count }, (_, i) => reach * ((2 * i) / (count - 1) - 1));
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(fx.rand.next() * (i + 1));
    const swap = xs[i]!;
    xs[i] = xs[j]!;
    xs[j] = swap;
  }

  const taper = (s: number) => Math.sin(Math.PI * clamp01(s)) ** 0.42 * (0.45 + 0.55 * clamp01(s));
  const ringWidth = keys([0, 0.26], [0.16, 0.24], [0.58, 0.14], [0.86, 0.04], [1, 0]);

  // One short whoosh for each throw and a tick where it lands.
  for (let i = 0; i < count; i += 1) {
    const launchAt = calm ? i * 0.04 : i * stagger;
    fx.sound('whoosh', { at: launchAt, volume: 0.2, pitch: 0.94 + 0.1 * i });
    fx.sound('tick', { at: launchAt + flight, volume: 0.14, pitch: 1.08 + 0.08 * i });
  }

  for (let i = 0; i < count; i += 1) {
    const role = ROLES[i % ROLES.length]!;
    const launchX = xs[i]!;
    const landX = -launchX;
    const launchY = HAND + 0.14 * (frac(i * 0.382 + phaseA) * 2 - 1);
    const lift = arc * (0.86 + 0.28 * frac(i * 0.618 + phaseB));
    const curlSide = frac(i * 0.5 + phaseC) < 0.5 ? 1 : -1;
    const curlAmp = curl * reach * 0.18 * (0.6 + 0.4 * frac(i * 0.5 + phaseC)) * curlSide;
    const depthStart = 0.45 * reach * Math.sin(bowPhase + (TAU * i) / count);
    const depthBow = 0.3 * reach * Math.cos(depthPhase + (TAU * i) / count);

    // [right, height, depth]: a lob from hand height down to the floor, bowed sideways and in depth.
    const point = (s: number): Vec3 => {
      const t = clamp01(s);
      return [
        launchX + (landX - launchX) * t + curlAmp * Math.sin(Math.PI * t),
        launchY * (1 - t) + 4 * lift * t * (1 - t),
        depthStart * (1 - t) + depthBow * Math.sin(Math.PI * t),
      ];
    };
    const t0 = calm ? 0 : i * stagger;
    const trailDur = flight + linger;
    const landTime = t0 + flight;
    const spin = spinBase + i * 0.9;

    if (calm) {
      // Calm version: the whole weave stands complete, then thins away.
      fx.ribbon({
        name: 'trails', dur: DURATION, path: point, segments: SEGMENTS, taper,
        head: () => 1, tail: u => ease.in(clamp01((u - 0.965) / 0.035)),
        width: u => band * (1 - ease.inOut(clamp01((u - 0.34) / 0.62))), color: role, glow: 0.55,
      });
    } else {
      fx.ribbon({
        name: 'trails', at: t0, dur: trailDur, path: point, segments: SEGMENTS, taper,
        head: u => clamp01((u * trailDur) / flight),
        tail: u => clamp01((u - 0.985) / 0.015),
        width: u => band * (1 - ease.in(clamp01((u * trailDur - flight) / linger))), color: role, glow: 0.55,
      });
    }

    if (calm) {
      fx.shape(burst, {
        name: 'heads', dur: DURATION, pos: () => point(0.5),
        size: u => headR * (0.8 + 0.2 * Math.sin(Math.PI * u)) * (1 - ease.in(clamp01((u - 0.78) / 0.22))),
        rot: () => spin, color: role, color2: hot, glow: 0.85,
        p: { radius: 0.92, spikes: 4, sharp: 2.1, inner: 0.22, jitter: 0 },
      });
    } else {
      const headDur = Math.min(flight + HEAD_LINGER, DURATION - t0);
      const hs = (u: number) => clamp01((u * headDur) / flight);
      fx.shape(burst, {
        name: 'heads', at: t0, dur: headDur, pos: u => point(hs(u)),
        size: u => headR * (0.45 + 0.55 * Math.min(1, (u * headDur) / 0.045))
          * (1 - ease.in(clamp01((u * headDur - flight) / HEAD_LINGER))),
        rot: u => spin + hs(u) * 6.4, color: role, color2: hot, glow: 0.85,
        p: { radius: 0.92, spikes: 4, sharp: 2.1, inner: 0.22, jitter: 0 },
      });
    }

    // Contact mark on the floor where the throw lands.
    fx.shape(ring, {
      name: 'landings', space: 'ground', at: calm ? 0 : landTime, dur: calm ? DURATION * 0.72 : RING_DUR,
      pos: [landX, 0, 0],
      size: u => ringR * (calm
        ? (0.55 + 0.45 * ease.outCubic(clamp01(u / 0.35))) * (1 - ease.in(clamp01((u - 0.65) / 0.35)))
        : 0.38 + 0.62 * ease.outCubic(clamp01(u / 0.7))),
      color: role, color2: hot, glow: 0.35,
      p: { radius: 0.44, width: ringWidth, bloom: 0.9 },
    });
  }

  // Loose sparks shaken loose around the crossing zone, carried by the game's gravity and wind.
  const span = Math.max(0.12, (count - 1) * stagger + flight);
  fx.sprites({
    name: 'sparks', sprite: 'spark',
    at: calm ? 0 : 0.02, emit: calm ? 0.22 : span,
    count: Math.round(count * (calm ? 4 : 6) * fx.intensity),
    life: calm ? [0.3, 0.55] : [0.2, 0.34],
    from: { shape: 'ring', at: [0, 0.92], r: 0.3 * reach * k },
    flight: { from3d: { shape: 'sphere', at: [0, 0.98, 0], r: 0.4 * reach * k }, dragZ: 2.4 },
    speed: calm ? [0.06, 0.26] : [0.34 * k, 1.05 * k], gravity: 1.1, drag: 2.8,
    size: [0.045 * k, 0.085 * k], aspect: [1.2, 2.2], sizeOver: u => 1 - u * u,
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.55,
  });
}

export default defineEffect({
  id: 'trail.crisscross-throw',
  title: 'Crisscrossing colored throw trails',
  category: 'trail',
  use: 'Place on the ground at the centre of a fight when several thrown darts or bolts arc across each other, leaving coloured crossing trails and landing marks.',
  find: {
    en: ['crisscrossing colored throw trails', 'crossing multicolour throw arcs', 'multiple thrown trails crossing',
      'colored bolts crossing paths', 'woven throw trail volley', 'thrown darts crossing arcs'],
    zh: ['彩色交叉投掷拖尾', '交错投掷光轨', '交叉飞掷拖尾', '多彩抛投轨迹'],
  },
  events: ['projectile.fire', 'attack.shoot'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5, extentMax: 3, center: [0, 0.6],
  kind: 'trail', objects: [], elemental: true,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of throws and their coloured trails.' },
    reach: { default: 2.05, min: 1.55, max: 2.5, about: 'Distance from the centre to each launch and landing point.' },
    arc: { default: 0.9, min: 0.34, max: 1.25, about: 'Height each throw gains above a straight line to the floor.' },
    width: { default: 0.26, min: 0.16, max: 0.34, about: 'Width of the coloured trails.' },
    curl: { default: 0.5, min: 0, max: 0.85, about: 'Sideways bow of every trail; 0 for straight paths.' },
    flight: { default: 0.4, min: 0.28, max: 0.46, about: 'Seconds one throw takes to land.' },
    stagger: { default: 0.07, min: 0.035, max: 0.08, about: 'Seconds between one throw and the next.' },
    linger: { default: 0.52, min: 0.3, max: 0.58, about: 'Seconds each finished trail lingers before it erases.' },
  },
  variants: {
    brisk: {
      about: 'Five quick, low throws snap across in a tight lime volley.',
      colors: ['#b6ff4a', '#18a56a', '#fff36b'],
      params: { count: 5, stagger: 0.045, flight: 0.31, linger: 0.32, arc: 0.56, width: 0.19, curl: 0.24, reach: 1.95 },
    },
    lofted: {
      about: 'Three slow high lobs hang in the air before their gold trails settle.',
      colors: ['#ffb02e', '#e23b2e', '#ffe9a3'], speed: 0.9,
      params: { count: 3, arc: 1.16, flight: 0.44, linger: 0.56, width: 0.28, curl: 0.68, reach: 2.1 },
    },
    wide: {
      about: 'Four broadly bowed trails cross wide with thick tails in cool pink and cyan.',
      colors: ['#ff5fbe', '#6633e0', '#7df7ff'],
      params: { count: 4, reach: 2.4, curl: 0.82, width: 0.31, arc: 0.98, linger: 0.56 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
