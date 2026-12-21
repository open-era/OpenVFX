import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { carouselBelt, suitcase, turnFlare } from '../../shapes/ambient-luggage-carousel-turn.ts';

type Param = 'count' | 'radius' | 'span' | 'caseSize' | 'pace' | 'sway' | 'wake' | 'flare' | 'slats';

/** 8/3 s: whole drawings at 15 (toon) and 12 (pixel) frames a second, and a multiple of 1/3 s for the loop. */
const PERIOD = 8 / 3;
const RELEASE = 0.5;
const BELT = 0.32;
const LIP = 0.07;
const BELT_PAD = 1.14;
const CASE_QUAD = 0.60;
const FLARE_MAX_R = 0.93;

type Spot = { x: number; y: number; rot: number };

/** Point and tangent on a stadium loop of straight half-length A and bend radius R, parameter t in turns (0..1). */
function stadiumSpot(t: number, A: number, R: number): Spot {
  const P = 4 * A + TAU * R;
  const s = (((t % 1) + 1) % 1) * P;
  const s1 = 2 * A;
  const s2 = s1 + Math.PI * R;
  const s3 = s2 + 2 * A;
  if (s <= s1) return { x: -A + s, y: -R, rot: 0 };
  if (s <= s2) {
    const th = -Math.PI / 2 + (s - s1) / R;
    return { x: A + R * Math.cos(th), y: R * Math.sin(th), rot: th + Math.PI / 2 };
  }
  if (s <= s3) return { x: A - (s - s2), y: R, rot: Math.PI };
  const th = Math.PI / 2 + (s - s3) / R;
  return { x: -A + R * Math.cos(th), y: R * Math.sin(th), rot: th + Math.PI / 2 };
}

/** Distance to the nearest whole number, 0..0.5. */
function wrapFrac(x: number): number {
  const f = x - Math.floor(x);
  return Math.min(f, 1 - f);
}

/** Smooth bump from 1 at d = 0 down to 0 at d = half. */
function pulseShape(d: number, half: number): number {
  const p = Math.max(0, 1 - d / half);
  return p * p * (3 - 2 * p);
}

const BODY_ROLES: readonly (readonly [Role, Role, Role])[] = [
  ['accent', 'primary', 'secondary'],
  ['secondary', 'accent', 'primary'],
];

/** Shared builder for full motion and the calm reduced-motion version. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { count, radius, span, caseSize, pace, sway, wake, flare, slats } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const cases = Math.max(2, Math.round(count));
  const laps = calm ? 0 : Math.max(1, Math.round(pace));
  const slatCount = Math.max(6, Math.round(slats));
  const A = span * k;
  const R = radius * k;
  const wb = BELT * k;
  const lip = LIP * k;
  const outerY = R + wb + lip;
  const halfH = outerY * BELT_PAD;
  const halfW = (A + outerY) * BELT_PAD;
  const soft = fx.look.edge > 0.2;

  const seed = fx.rand.next();
  const beltSeed = fx.rand.next();
  const p0 = seed;
  const beltPhase0 = beltSeed;

  // ---- 1. The carousel belt: a stadium loop with moving slats, drive chevrons and guide rails.
  const beltClose = { size: keys([0, 1], [0.18, 0.95], [0.78, 0]) };
  fx.shape(carouselBelt, {
    name: 'carousel',
    space: 'ground',
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.30 : 0.04,
    p: {
      straight: A / halfH,
      bend: R / halfH,
      belt: wb / halfH,
      lip: lip / halfH,
      slats: slatCount,
      phase: (u) => beltPhase0 + laps * u,
    },
    close: beltClose,
  });

  // ---- 2. Slide wakes: a glowing ribbon trailing along the belt behind each case.
  const wakeW = 0.30 * k * (0.6 + 0.4 * caseSize);
  const wakeClose = {
    size: keys([0, 1], [0.20, 0.95], [0.78, 0]),
    alpha: keys([0, 1], [0.55, 0]),
  };
  const wakeZoom = calm ? 0.85 : 1;
  for (let i = 0; i < cases; i += 1) {
    const base = p0 + i / cases;
    fx.ribbon({
      name: 'slideWake',
      space: 'ground',
      segments: 20,
      path: (s, u): Vec2 => {
        const t = base + laps * u - wake * wakeZoom * (1 - s);
        const pt = stadiumSpot(t, A, R);
        return [pt.x, pt.y];
      },
      width: wakeW,
      taper: (s) => s ** 1.1,
      color: ['secondary', 'accent', 'core'],
      alpha: 1,
      glow: soft ? 0.82 : 0.16,
      close: wakeClose,
    });
  }

  // ---- 3. Suitcases: each case rides the loop and turns with the tangent, rocking gently as it slides.
  const caseQuad = CASE_QUAD * caseSize * k;
  const P = 4 * A + TAU * R;
  const tRight = (2 * A + Math.PI * R * 0.5) / P;
  const tLeft = (4 * A + Math.PI * R * 1.5) / P;
  const caseGlint = (u: number, i: number, tBend: number): number => {
    if (calm) return 0.60;
    const x = p0 + i / cases + laps * u - tBend;
    return pulseShape(wrapFrac(x), 0.11);
  };
  for (let i = 0; i < cases; i += 1) {
    const base = p0 + i / cases;
    const rockAmp = sway * (calm ? 0.25 : 1);
    const roles = BODY_ROLES[i % BODY_ROLES.length] as readonly [Role, Role, Role];
    fx.shape(suitcase, {
      name: 'luggage',
      space: 'ground',
      pos: (u): Vec2 => {
        const pt = stadiumSpot(base + laps * u, A, R);
        return [pt.x, pt.y];
      },
      rot: (u) => {
        const pt = stadiumSpot(base + laps * u, A, R);
        const rock = rockAmp * Math.sin(TAU * 2 * (base + laps * u) + i * 1.9);
        return pt.rot + rock;
      },
      size: [caseQuad, caseQuad],
      color: roles[0],
      color2: roles[1],
      color3: roles[2],
      glow: soft ? 0.26 : 0.03,
      p: {
        glint: (u) => 0.45 + 0.55 * Math.max(caseGlint(u, i, tRight), caseGlint(u, i, tLeft)),
      },
      close: beltClose,
    });
  }

  // ---- 4. Turn flares: a skid arc blooms around each rounded end as a case passes it.
  const extra = 0.14 + 0.08 * flare;
  const flareHalf = (outerY + extra) / FLARE_MAX_R;
  const flarePow = 0.35 + 0.65 * flare;
  const flareClose = { size: keys([0, 1], [0.20, 0.92], [0.78, 0]) };
  const bendFlare = (u: number, tBend: number): number => {
    if (calm) return (0.25 + 0.20 * flare) * flarePow;
    const v = (p0 + laps * u - tBend) * cases;
    return pulseShape(wrapFrac(v), 0.24) * flarePow;
  };
  for (const side of [1, -1] as const) {
    const tBend = side > 0 ? tRight : tLeft;
    fx.shape(turnFlare, {
      name: 'turnFlare',
      space: 'ground',
      pos: [side * A, 0],
      rot: side > 0 ? 0 : Math.PI,
      size: [flareHalf, flareHalf],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: soft ? 0.55 : 0.05,
      p: {
        rim: outerY / flareHalf,
        pulse: (u) => bendFlare(u, tBend),
      },
      close: flareClose,
    });
  }

  // ---- 5. Turn sparks: small skid sparks skitter off the outer rim at both ends.
  const sparkClose = { size: keys([0, 1], [0.30, 0.90], [0.70, 0]) };
  for (const side of [1, -1] as const) {
    const at: Vec2 = [side * (A + outerY * 0.92), 0];
    fx.sprites({
      name: 'turnSparks',
      sprite: 'spark',
      rate: (6 + cases) * n,
      life: [0.5, PERIOD / 2],
      from: { shape: 'point', at },
      dir: side > 0 ? 0 : Math.PI,
      spread: 0.80,
      speed: calm ? [0.20, 0.50] : [0.30, 0.75],
      drag: 4.6,
      size: [0.036 * k, 0.075 * k],
      aspect: [1.6, 2.2],
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0.18,
      close: sparkClose,
    });
  }

  // ---- Sound: steady motor hum while it runs, a soft click when it stops.
  fx.sound('hum', { loop: true, volume: 0.22, pitch: calm ? 0.82 : 0.95 });
  fx.sound('click', { when: 'stop', volume: 0.40, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.luggage-carousel-turn',
  title: 'Luggage Carousel Turn',
  category: 'ambient',
  use: 'Place over an airport or station baggage carousel so suitcases slide around the belt and lean into each rounded end in turn.',
  find: {
    en: ['sliding luggage in turn', 'baggage carousel', 'suitcase carousel belt', 'luggage going round the belt', 'airport baggage claim', 'suitcases turning on conveyor'],
    zh: ['行李随传送带转弯', '行李转盘', '行李箱滑动转弯', '机场行李传送带', '箱包转圈', '行李车带转向'],
  },
  events: ['slide'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  extent: 2.8,
  extentMax: 3.45,
  kind: 'orbit',
  objects: ['carousel', 'luggage'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of suitcases riding the carousel, rounded to whole cases.' },
    radius: { default: 0.78, min: 0.66, max: 0.92, about: 'Radius of the carousel rounded ends in units.' },
    span: { default: 1.35, min: 1.1, max: 1.6, about: 'Half-length of the straight runs between the ends in units.' },
    caseSize: { default: 1, min: 0.8, max: 1.25, about: 'Scale of each suitcase.' },
    pace: { default: 1, min: 1, max: 3, about: 'Laps the carousel advances per period, rounded to whole laps.' },
    sway: { default: 0.16, min: 0, max: 0.4, about: 'Rocking swing of each case in radians; 0 for cases that ride perfectly upright.' },
    wake: { default: 0.16, min: 0.05, max: 0.34, about: 'Length of the glowing slide trail behind each case, as a share of one lap.' },
    flare: { default: 1, min: 0.4, max: 1.8, about: 'Size of the skid flare that blooms at each end as a case rounds the bend.' },
    slats: { default: 24, min: 12, max: 40, about: 'Number of moving tread slats around the belt, rounded to whole slats.' },
  },
  variants: {
    express: {
      about: 'Six small cases whip round at two laps a period with long glowing wakes and bright turn flares.',
      params: { count: 6, pace: 2, caseSize: 0.85, wake: 0.28, flare: 1.4, span: 1.55, radius: 0.7, slats: 32 },
    },
    oversize: {
      about: 'Three oversized bags lumber around a short tight carousel, swaying heavily at each end.',
      params: { count: 3, caseSize: 1.25, span: 1.12, radius: 0.9, pace: 1, sway: 0.38, wake: 0.12, slats: 16 },
    },
    parade: {
      about: 'Seven compact cases ride nose to tail with dense slats and a small quick turn flare.',
      params: { count: 7, caseSize: 0.8, span: 1.5, radius: 0.74, pace: 1, wake: 0.2, slats: 40, flare: 0.8 },
    },
    returnBelt: {
      about: 'The belt runs backwards in cool cyan light with four slim cases, like a late-night return lane.',
      reverse: true,
      colors: ['#35e0ff', '#2a6cff', '#eaffff'],
      params: { count: 4, caseSize: 0.9, span: 1.45, radius: 0.8, pace: 1, wake: 0.22, flare: 1.1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
