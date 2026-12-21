import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { tapiocaPearl, syrupEddy, bobaSparkle } from '../../shapes/boba-pearls.ts';

type Params = 'count' | 'size' | 'spread' | 'clump' | 'swirl' | 'hold' | 'gloss' | 'fizz';

const PERIOD = 3;
const RELEASE = 0.62;
const FADE_OUT = keys([0, 1], [0.12, 0.96], [0.38, 0], [1, 0]);

/** How gathered the pearls are at phase u: 0 loose, 1 tight in the middle of the period. */
function gatherCurve(hold: number): (u: number) => number {
  const g0 = 0.07;
  const peak = 0.42;
  const holdEnd = Math.min(0.66, peak + hold / PERIOD);
  const relEnd = Math.min(0.95, holdEnd + 0.4);
  return (u) => {
    if (u <= g0 || u >= relEnd) return 0;
    if (u < peak) return ease.smooth((u - g0) / (peak - g0));
    if (u <= holdEnd) return 1;
    return 1 - ease.smooth((u - holdEnd) / (relEnd - holdEnd));
  };
}

interface PearlPlace {
  outerA: number;
  outerR: number;
  innerA: number;
  innerR: number;
  half: number;
  phase: number;
  roll: number;
}

function draw(fx: Fx<Params>, calm: boolean): void {
  const { count, size, spread, clump, swirl, hold, gloss, fizz } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(5, Math.round(count * Math.min(1.75, k)));
  const S = size * k;
  const R = spread * k;
  const sway = swirl * (calm ? 0.32 : 1);
  const gather = gatherCurve(hold);
  const packRadius = S * Math.sqrt(n * 0.92) * (1.3 - 0.66 * clump);
  const start = fx.rand.angle();
  const innerTurn = start * 0.5;

  // 1. The liquid eddy: spiral current arms turning beneath the pearls.
  fx.shape(syrupEddy, {
    name: 'eddy',
    size: R * 1.14 + S * 0.22,
    color: 'accent', color2: 'secondary', color3: 'primary',
    p: {
      width: (u) => 0.15 + 0.05 * gather(u),
      spin: (u) => (calm ? 0.55 * Math.sin(TAU * u) : TAU * u),
      warm: (u) => 0.32 + 0.36 * gather(u),
    },
    glow: 0.22,
    close: { size: FADE_OUT },
  });

  // 2. The tapioca pearls: loose on a wide ring, packed into a tight knot mid-period, then let go.
  const pearls: PearlPlace[] = [];
  for (let i = 0; i < n; i += 1) {
    const outerA = start + TAU * (i + 0.55 * (fx.rand.next() - 0.5)) / n;
    const outerR = R * (0.7 + 0.34 * fx.rand.next());
    const innerA = innerTurn + i * 2.399963229728653 + 0.35 * (fx.rand.next() - 0.5);
    const innerR = Math.min(packRadius * Math.sqrt((i + 0.55) / n), outerR * 0.86) * (0.86 + 0.14 * fx.rand.next());
    const pearlSize = S * (i === 0 ? 1.1 : i % 3 === 0 ? 0.84 : 0.9 + 0.12 * fx.rand.next());
    const phase = fx.rand.angle();
    const roll = fx.rand.range(-0.42, 0.42);
    pearls.push({ outerA, outerR, innerA, innerR, half: pearlSize / 0.82, phase, roll });
  }
  for (const pearl of pearls) {
    const pos = (u: number): Vec2 => {
      const g = gather(u);
      const w = Math.sin(TAU * u) * sway;
      const bob = Math.sin(TAU * 2 * u + pearl.phase) * (calm ? 0.02 : 0.05);
      const ao = pearl.outerA + w * 0.6 + bob;
      const ai = pearl.innerA + w * 0.95 + bob;
      const ro = pearl.outerR * (1 + 0.015 * Math.sin(TAU * 2 * u + pearl.phase));
      const ri = pearl.innerR * (1 + 0.04 * Math.sin(TAU * 3 * u + pearl.phase));
      const ox = ro * Math.cos(ao);
      const oy = ro * Math.sin(ao);
      const ix = ri * Math.cos(ai);
      const iy = ri * Math.sin(ai);
      return [ox + (ix - ox) * g, oy + (iy - oy) * g];
    };
    fx.shape(tapiocaPearl, {
      name: 'pearls', pos,
      size: (u) => pearl.half * (1 + 0.05 * gather(u) + 0.015 * Math.sin(TAU * u + pearl.phase)),
      rot: (u) => (calm ? 0 : pearl.roll) + (calm ? 0.03 : 0.1) * Math.sin(TAU * u + pearl.phase),
      color: 'primary', color2: 'secondary', color3: 'core',
      p: {
        gloss: (u) => gloss * (0.82 + 0.22 * gather(u)),
        gleam: (u) => (0.06 + 0.5 * gather(u)) * Math.max(0, Math.sin(TAU * 2 * u + pearl.phase * 2)) ** 2,
        bounce: 0.5,
      },
      glow: 0.08,
      close: { size: FADE_OUT },
    });
  }

  // 3. Tiny bubbles drifting on the current around the pearls.
  fx.sprites({
    name: 'fizz', sprite: 'mote',
    rate: fizz * Math.min(1.6, fx.intensity),
    life: [0.6, 1.0],
    from: { shape: 'ring', r: R * 0.62 },
    speed: [0.04, 0.16],
    drag: 0.8,
    orbit: [0.6, 1.4],
    wobble: { amp: 0.045 * k, freq: 2.1 },
    size: [0.05 * k, 0.1 * k],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.72, 0.92], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 0.88], [0.72, 0.82], [1, 0]),
    color: ['accent', 'core'],
    glow: 0.58,
    close: { size: keys([0, 1], [0.3, 0.5], [0.8, 0], [1, 0]) },
  });

  // 4. Star glints around the cluster that flare as the pearls press together.
  fx.shape(bobaSparkle, {
    name: 'glints',
    size: R * 0.92,
    color: 'core', color2: 'accent',
    p: {
      grow: (u) => 0.08 + (calm ? 0.62 : 0.92) * gather(u),
      spread: 0.6,
      spin: (u) => (calm ? 0 : 0.35 * Math.sin(TAU * u)),
    },
    glow: 0.7,
    close: { size: keys([0, 1], [0.3, 0.45], [0.8, 0], [1, 0]) },
  });

  fx.sound('bubble', { loop: true, volume: 0.3, pitch: 1.05 });
  fx.sound('pop', { when: 'stop', at: 0.08, volume: 0.24, pitch: 1.25 });
}

export default defineEffect({
  id: 'liquid.boba-clump',
  title: 'Boba pearls clump and disperse',
  category: 'liquid',
  use: 'Place at the centre of a cup or pool of liquid to show solid tapioca pearls drawn into a tight cluster and then pushed apart again.',
  find: {
    en: ['boba clumping together then dispersing', 'tapioca pearls bunch and scatter in liquid', 'solid pearls gather into a cluster then spread', 'pearls swirl together and disperse', 'bubbles tea pearls clump then let go'],
    zh: ['珍珠聚拢后散开', '奶茶珍珠聚成一团再散开', '木薯珍珠在液体中聚集又分离', '固体珍珠先聚后散', '珍珠打转聚拢再散开'],
  },
  events: ['ambient.dust', 'charge.gather'],
  timing: 'loop', duration: PERIOD, release: RELEASE, attack: 0.25,
  extent: 2.25, extentMax: 3.05,
  elemental: true,
  kind: 'motes', objects: [],
  params: {
    count: { default: 10, min: 6, max: 12, about: 'Number of tapioca pearls that gather into the knot.' },
    size: { default: 0.28, min: 0.2, max: 0.38, about: 'Half-width of a large pearl in effect units.' },
    spread: { default: 1.6, min: 1.15, max: 2.2, about: 'Radius of the loose ring of pearls before they gather.' },
    clump: { default: 0.76, min: 0.4, max: 0.94, about: 'How tightly the pearls pack together at the centre; higher is tighter.' },
    swirl: { default: 0.55, min: 0, max: 1.4, about: 'How far the pearls swing around the centre in radians; 0 gathers straight in and out.' },
    hold: { default: 0.35, min: 0.08, max: 0.7, about: 'Seconds the pearls stay packed together before they disperse.' },
    gloss: { default: 0.52, min: 0.28, max: 0.88, about: 'Size of the wet gleam and highlight on each pearl.' },
    fizz: { default: 7, min: 2, max: 12, about: 'Tiny liquid bubbles per second drifting on the current.' },
  },
  variants: {
    mini: {
      about: 'Many small pearls gather quickly into a tight knot and scatter just as fast.',
      colors: ['#c8873a', '#6a3714', '#ffe6a8'],
      speed: 1.25,
      params: { count: 12, size: 0.21, spread: 1.25, clump: 0.9, hold: 0.14, swirl: 0.95, fizz: 9 },
    },
    syrup: {
      about: 'A few huge amber pearls drift in a slow, wide swirl through thick syrup.',
      colors: ['#d89a38', '#7a3f10', '#ffd98a'],
      speed: 0.7,
      params: { count: 6, size: 0.37, spread: 1.95, clump: 0.62, hold: 0.62, swirl: 1.15, gloss: 0.88, fizz: 3 },
    },
    storm: {
      about: 'A dense violet swirl of pearls churns wide before snapping together and bursting free.',
      colors: ['#8a5cff', '#2a1766', '#ff86e0'],
      speed: 1.4,
      params: { count: 11, size: 0.31, spread: 2.15, clump: 0.8, hold: 0.1, swirl: 1.35, gloss: 0.72, fizz: 11 },
    },
  },
  build: (fx) => draw(fx, false),
  reduced: (fx) => draw(fx, true),
});
