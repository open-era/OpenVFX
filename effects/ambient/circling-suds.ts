import { defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { soapBubble, soapPool } from '../../shapes/circling-suds.ts';

const DURATION = 4;
const RELEASE = 0.7;
const SPAWN = 0.12;
const POP_START = 0.72;
const POP_WIN = 0.16;

type Param = 'count' | 'radius' | 'bubbleSize' | 'height' | 'tilt' | 'burst' | 'bob' | 'shimmer' | 'motes';

function smooth(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

/** Shared builder for the full and the reduced-motion play. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { count, radius, bubbleSize, height, tilt, burst, bob, shimmer, motes } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(12, Math.round(count * k * (calm ? 0.6 : 1))));
  const phase0 = fx.rand.next();
  const R = radius * k;
  const B = bubbleSize * k;
  const H = height * k;
  const BOB = bob * k;
  const vz = R * Math.sin(tilt);
  // Largest reach of a pop: the ring plus its droplets, with the biggest bubble in the ring.
  const popReach = B * 1.12 * (1.12 * (0.78 + 0.42 * burst) + 0.14);
  // Keep the whole ring and its bursts above the floor; it flattens when squeezed down.
  const vy = Math.min(R * Math.cos(tilt), Math.max(0.06 * k, H - popReach - BOB - 0.08 * k));
  const quadK = 2 + 0.7 * burst;
  const ruv = 1 / quadK;
  const cycles = Math.round(shimmer * 2);
  const closeSize = (t: number) => 1 - smooth(t);

  // Pop sounds for the first loop, spaced with the bubbles; a soft bubbling bed underneath.
  for (let i = 0; i < n; i++) {
    fx.sound('pop', { at: DURATION * ((i + 0.5) / n), volume: 0.12, pitch: 1.05 + 0.35 * ((i * 0.618) % 1) });
  }
  fx.sound('bubble', { loop: true, volume: 0.1, pitch: 1.12 });

  // The soapy pool on the floor under the ring is the contact mark.
  const poolHalf = (R * 0.58 + B * 0.12) / 0.86;
  fx.shape(soapPool, {
    name: 'pool',
    space: 'ground',
    size: [poolHalf, poolHalf],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.05,
    p: {
      radius: 0.86,
      hole: 0.45,
      rim: 0.16,
      swirl: 0.85,
      freckles: Math.min(1.4, 0.55 + 0.09 * count),
      phase: (u) => phase0 * TAU + TAU * cycles * u,
    },
    close: { size: closeSize },
  });

  // A ring of suds: each bubble travels its own tilted 3D orbit, grows, circles and bursts.
  for (let i = 0; i < n; i++) {
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const r3 = fx.rand.next();
    const r4 = fx.rand.next();
    const r5 = fx.rand.next();
    const r6 = fx.rand.next();
    const spin0 = fx.rand.next() * TAU;
    const shine = 0.72 + 0.56 * fx.rand.next();
    const rad = R * (0.84 + 0.24 * r1);
    const sizeI = B * (0.82 + 0.3 * r2);
    const hOff = (r3 - 0.5) * 0.2 * B;
    const popAt = (i + 0.5) / n + (r4 - 0.5) * 0.025;
    const off = ((POP_START - popAt) % 1 + 1) % 1;
    const theta0 = i / n + phase0 + (r5 - 0.5) * 0.05;
    const bobPh = r6;
    const accent = i % 2 === 1;
    // Local cycle of this bubble: s = 0 birth, POP_START burst, then gone until the next loop.
    const anim = (u: number) => {
      const s = ((u + off) % 1 + 1) % 1;
      const breathe = 1 + 0.045 * Math.sin(TAU * (2 * u + bobPh));
      if (s < POP_START) {
        return { film: ease.outCubic(Math.min(1, s / SPAWN)) * breathe, pop: -1 };
      }
      if (s < POP_START + POP_WIN) {
        const age = Math.min(0.97, (s - POP_START) / POP_WIN);
        const film = 1 - ease.in(Math.min(1, age / 0.3));
        return { film, pop: age };
      }
      return { film: 0, pop: -1 };
    };
    const pos = (u: number): [number, number, number] => {
      const ang = calm
        ? TAU * (i / n + theta0) + 0.16 * Math.sin(TAU * (u + bobPh))
        : TAU * (u + i / n + theta0);
      const a = Math.sin(ang);
      const lift = BOB * Math.sin(TAU * (2 * u + bobPh)) * (calm ? 0.5 : 1);
      return [rad * Math.cos(ang), H + hOff + vy * (rad / R) * a + lift, vz * (rad / R) * a];
    };
    fx.shape(soapBubble, {
      name: 'suds',
      pos,
      size: sizeI * quadK,
      color: accent ? 'accent' : 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.22,
      p: {
        radius: ruv,
        film: (u) => anim(u).film,
        pop: (u) => anim(u).pop,
        burst,
        shine,
        phase: (u) => spin0 + TAU * cycles * u,
      },
      close: { size: closeSize },
    });
  }

  // Tiny suds motes drifting up around the ring, spread through its depth.
  if (motes > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: motes * k * (calm ? 0.5 : 1),
      life: [0.7, 1.0],
      from: { shape: 'ring', r: R * 0.92, at: [0, H] },
      speed: [0.05 * k, 0.22 * k],
      gravity: -0.22 * k,
      drag: 1.4,
      wobble: { amp: 0.055 * k, freq: 1.6 },
      size: [0.045 * k, 0.095 * k],
      sizeOver: fade(0.16, 0.45),
      alphaOver: fade(0.16, 0.45),
      color: ['core', 'accent', 'primary'],
      glow: 0.7,
      depthOffset: (p) => (p.r[3] - 0.5) * 2 * vz,
      close: { size: closeSize },
    });
  }
}

export default defineEffect({
  id: 'ambient.circling-suds',
  title: 'Suds circling and popping',
  category: 'ambient',
  kind: 'orbit',
  objects: [],
  elemental: true,
  use: 'Place on a bath, sink or soapy pool for a ring of suds that circles above the water while its bubbles burst one by one.',
  find: {
    en: ['suds circling and popping', 'soap bubbles circling', 'foam ring popping', 'bath suds popping one by one', 'bubbles orbiting and bursting'],
    zh: ['泡沫盘旋并破裂', '肥皂泡转圈爆开', '泡泡环绕破裂', '浴缸泡泡盘旋'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.72,
  extentMax: 2.6,
  center: [0, 1.1],
  params: {
    count: { default: 7, min: 3, max: 11, about: 'Number of suds bubbles circling in the ring.' },
    radius: { default: 1, min: 0.6, max: 1.55, about: 'Radius of the circling ring in units.' },
    bubbleSize: { default: 0.27, min: 0.14, max: 0.42, about: 'Radius of each soap bubble in units.' },
    height: { default: 1.7, min: 0.85, max: 1.75, about: 'Height of the ring centre above the floor in units.' },
    tilt: { default: 1, min: 0.3, max: 1.25, about: 'How far the ring leans back into depth in radians; 0 is face-on and 1.57 lies flat.' },
    burst: { default: 1, min: 0.4, max: 1.8, about: 'Reach of the pop ring thrown out when a bubble bursts, relative to the bubble size.' },
    bob: { default: 0.08, min: 0, max: 0.16, about: 'How far each bubble bobs up and down as it circles; 0 keeps a level ring.' },
    shimmer: { default: 1, min: 0, max: 2.2, about: 'How many times the soap film colours swirl each loop; 0 freezes them.' },
    motes: { default: 6, min: 0, max: 16, about: 'Tiny drifting suds motes per second around the ring; 0 for none.' },
  },
  variants: {
    sinkBubble: {
      about: 'Fat, low suds hover in a wide ring just above the water and burst into big bright rings.',
      params: { count: 5, radius: 1.3, bubbleSize: 0.35, height: 0.85, tilt: 1.12, burst: 1.65, bob: 0.04, motes: 3 },
    },
    latherCrown: {
      about: 'A dense crown of small pale suds whirls high over a broad frothy pool.',
      colors: ['#eaf9ff', '#79c6f2', '#ffd6ef'],
      params: { count: 11, radius: 0.82, bubbleSize: 0.19, height: 1.32, tilt: 0.62, burst: 0.7, motes: 14, shimmer: 1.8 },
    },
    milkFroth: {
      about: 'Warm milky foam circles in a wide slow ring over a creamy pool.',
      colors: ['#fff3e2', '#d8b48c', '#ffe9c6'],
      params: { radius: 1.22, height: 0.92, bubbleSize: 0.31, tilt: 0.98, bob: 0.12, burst: 0.85 },
    },
    smallBasin: {
      about: 'A small tight ring of fine suds suits a small basin or teacup.',
      scale: 0.62,
      params: { count: 5, radius: 0.78, bubbleSize: 0.2, height: 0.92, motes: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
