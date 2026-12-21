import { clamp01, defineEffect, ease, fade, fall } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { groundFilm, tardigradeBody } from '../../shapes/tardigrade-legs-uncurl.ts';

type Params =
  | 'legLength' | 'legWidth' | 'curl' | 'stagger' | 'uncurlTime'
  | 'bodyLength' | 'girth' | 'pairs' | 'motes' | 'droplets';

// The gesture lasts 2.7 s: the first pair starts at START, each later pair waits `stagger`, and each pair takes
// `uncurlTime` to open. Everything holds extended and fades over the last FADE seconds.
const DURATION = 2.7;
const START = 0.14;
const FADE = 0.36;
const FADE_IN = 0.05;
// Half-size of the body quad in effect units per bodyLength: the lobes fill about 86% of it.
const BODY_SPAN = 1.42;
// Where the four hip pairs sit along the body, front (head side) to rear.
const STATION = [0.50, 0.06, -0.40, -0.86] as const;
// Outward tilt of each pair: front legs reach toward the head, rear legs sweep back toward the tail.
const SWEEP = [0.42, 0.18, -0.10, -0.52] as const;
// Relative length of each pair in effect units.
const PAIR_LEN = [0.88, 0.96, 0.96, 0.90] as const;

function cubic(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, s: number): Vec2 {
  const t = 1 - s;
  const a = t * t * t; const b = 3 * t * t * s; const c = 3 * t * s * s; const d = s * s * s;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

/** Leg width from thigh (1) to claw tip (0.42), with a small claw bulge near the end. */
function legTaper(s: number): number {
  const claw = (s - 0.87) / 0.075;
  return 0.42 + 0.58 * Math.pow(1 - s, 0.75) + 0.16 * Math.exp(-claw * claw);
}

export default defineEffect({
  id: 'nature.tardigrade-legs-uncurl',
  title: 'Tardigrade legs uncurl in pairs',
  category: 'nature',
  use: 'Play at the spot a tardigrade appears on moss or in a water film as its four pairs of curled legs unfurl one pair after another from the head back.',
  find: {
    en: ['tardigrade legs uncurl in pairs', 'water bear', 'moss piglet', 'tardigrade', 'microscopic creature', 'legs uncurl', 'eight legs stretch out', 'curled legs open in sequence'],
    zh: ['缓步动物腿成对展开', '水熊虫', '苔藓小猪', '八条腿依次伸展', '腿卷曲后成对展开', '微生物'],
  },
  events: ['spawn', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  extentMax: 2.05,
  kind: 'figure',
  objects: ['body', 'legs'],
  params: {
    legLength: { default: 1, min: 0.55, max: 1.5, about: 'Reach of an extended leg in effect units: 0.55 stubby, 1.5 long strides.' },
    legWidth: { default: 1, min: 0.7, max: 1.45, about: 'Thickness of the legs from thigh to claw.' },
    curl: { default: 1, min: 0.35, max: 1.6, about: 'How tightly each leg starts curled: 0.35 a loose bend, 1.6 a tight spiral.' },
    stagger: { default: 0.3, min: 0.08, max: 0.4, about: 'Seconds between one pair starting to uncurl and the next.' },
    uncurlTime: { default: 0.8, min: 0.5, max: 0.9, about: 'Seconds one pair takes to unfurl and plant its feet.' },
    bodyLength: { default: 1, min: 0.8, max: 1.25, about: 'Length of the body; the four pairs spread out along it.' },
    girth: { default: 1, min: 0.72, max: 1.3, about: 'Plumpness of the body and how far apart the hips sit.' },
    pairs: { default: 4, min: 2, max: 4, about: 'How many pairs of legs uncurl in sequence from the head back; the rest stay curled.' },
    motes: { default: 16, min: 0, max: 36, about: 'Water-film motes drifting around the creature; 0 for none.' },
    droplets: { default: 14, min: 0, max: 32, about: 'Water beads flicked off the feet as the legs plant; 0 for none.' },
  },
  variants: {
    slowMoss: {
      about: 'A moss-green water bear that takes its time, opening each tightly curled pair slowly among drifting motes.',
      colors: ['#5fd46b', '#1f6b45', '#d9ff8a'],
      params: { curl: 1.45, stagger: 0.38, uncurlTime: 0.88, motes: 26, droplets: 8 },
      speed: 0.85,
    },
    fastFlick: {
      about: 'A quick orange water bear that flicks loose, long legs open in a hurry and sprays water beads as it goes.',
      colors: ['#ff9d2e', '#b03a12', '#ffe66b'],
      params: { stagger: 0.09, uncurlTime: 0.54, curl: 0.55, legLength: 1.25, motes: 8, droplets: 30 },
      speed: 1.1,
    },
    giantMote: {
      about: 'A big, long-legged blue water bear looming in a cloud of floating motes with barely a droplet.',
      colors: ['#7ad7ff', '#1b4f9c', '#fff4a8'],
      params: { bodyLength: 1.22, girth: 1.25, legLength: 1.42, legWidth: 1.3, stagger: 0.22, motes: 34, droplets: 4 },
    },
    tinyBud: {
      about: 'A small pink water bear that opens only its first two tightly curled pairs, with a few soft motes.',
      colors: ['#ff7ac8', '#7a1f6b', '#fff0a0'],
      scale: 0.68,
      params: { pairs: 2, curl: 1.5, legLength: 0.75, stagger: 0.16, uncurlTime: 0.62, motes: 10, droplets: 6 },
    },
  },
  build(fx) {
    const { legLength, legWidth, curl, stagger, uncurlTime, bodyLength, girth, pairs, motes, droplets } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const pairCount = Math.round(pairs);
    const env = (u: number): number => Math.min(clamp01(u / FADE_IN), clamp01((1 - u) / (FADE / DURATION)));
    const legStart = (pair: number): number => START + pair * stagger;
    const plant = (pair: number): number => legStart(pair) + uncurlTime * 0.68;

    // 1. The wet film on the ground: a meniscus rim hugging the body with a small ripple per planted pair.
    const filmSX = (1.32 * bodyLength + 0.30) * k;
    const filmSY = (0.56 * girth + 0.42 + 0.15 * legLength) * k;
    const stationCos = STATION.map((s) => (s * 0.74 * BODY_SPAN * bodyLength) / filmSX / 0.78);
    fx.shape(groundFilm, {
      name: 'ripples', space: 'ground',
      size: [filmSX, filmSY],
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.22,
      alpha: env,
      p: {
        ax: 0.78, ay: 0.78,
        start: START / DURATION,
        gap: stagger / DURATION,
        span: uncurlTime / DURATION,
        pairs: pairCount,
        rid: 0.5 / DURATION,
        expand: 0.2,
        thick: 1,
        s0: stationCos[0]!,
        s1: stationCos[1]!,
        s2: stationCos[2]!,
        s3: stationCos[3]!,
      },
    });

    // 2. The body: a plump segmented water bear lying on the ground plane, head to +x.
    const bodySize = BODY_SPAN * bodyLength * k;
    fx.shape(tardigradeBody, {
      name: 'body', space: 'ground',
      size: [bodySize, bodySize],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
      alpha: env,
      p: {
        length: 0.74,
        girth: (0.387 * girth) / bodyLength,
        start: START / DURATION,
        gap: stagger / DURATION,
        span: uncurlTime / DURATION,
        pairs: pairCount,
        swell: 1,
      },
    });

    // 3. Eight legs in four pairs: ground-plane ribbons placed along the body, each uncurling from its hip.
    const hipY = 0.40 * girth * k;
    const bodyAxis = 0.74 * BODY_SPAN * bodyLength * k;
    for (let pair = 0; pair < 4; pair++) {
      const active = pair < pairCount;
      const x0 = STATION[pair]! * bodyAxis;
      const dx = SWEEP[pair]!;
      const norm = Math.hypot(dx, 1);
      const reach = 0.80 * legLength * PAIR_LEN[pair]! * k;
      const R = 0.25 * reach;
      const arc = 2.1 * curl;
      const wait = legStart(pair);
      for (const side of [1, -1] as const) {
        const hip: Vec2 = [x0, side * hipY];
        const o: Vec2 = [dx / norm, (side * 1) / norm];
        const perp: Vec2 = [-o[1] * side, o[0] * side];
        const e1: Vec2 = [hip[0] + o[0] * 0.32 * reach, hip[1] + o[1] * 0.32 * reach];
        const e2: Vec2 = [hip[0] + o[0] * 0.68 * reach + perp[0] * 0.11 * reach, hip[1] + o[1] * 0.68 * reach + perp[1] * 0.11 * reach];
        const e3: Vec2 = [hip[0] + o[0] * reach, hip[1] + o[1] * reach];
        const theta = Math.atan2(o[1], o[0]);
        const cx = hip[0] + side * R * -Math.sin(theta);
        const cy = hip[1] + side * R * Math.cos(theta);
        fx.ribbon({
          name: 'legs', space: 'ground',
          width: 0.24 * legWidth * k,
          taper: legTaper,
          color: ['primary', 'secondary', 'accent', 'accent'],
          alpha: env,
          glow: 0.35,
          segments: 18,
          path: (s, u) => {
            const t = u * DURATION;
            const c = active ? ease.outCubic(clamp01((t - wait) / uncurlTime)) : 0;
            const ang = theta + side * s * arc;
            const clx = cx - side * R * -Math.sin(ang);
            const cly = cy - side * R * Math.cos(ang);
            const ex = cubic(hip, e1, e2, e3, s);
            return [clx + (ex[0] - clx) * c, cly + (ex[1] - cly) * c];
          },
        });
      }
    }

    // 4. Water-film motes drifting in a volume above the creature.
    fx.field({
      name: 'motes', sprite: 'mote', space: 'ground',
      count: Math.round(motes * fx.intensity), emit: 0.8, life: [0.9, 1.35],
      from3d: { shape: 'box', w: 2.4 * bodyLength * k, h: 0.9 * girth * k, d: 0.75 * k, at: [0, 0, 0.42 * k] },
      speed: [0.10, 0.42], drag: 0.9, dragZ: 0.9,
      gravity: -0.32, gravityZ: 0.22,
      flow: { strength: 0.16, scale: 0.85, scroll: 0.8, z: 0.08 },
      size: [0.045 * k, 0.085 * k], sizeOver: fall(0.15), alphaOver: fade(0.10, 0.35),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });

    // 5. Beads of water flicked away as the pairs plant.
    fx.field({
      name: 'droplets', sprite: 'mote', space: 'ground',
      count: Math.round(droplets * fx.intensity),
      at: START + 0.5 * uncurlTime, emit: 3 * stagger + 0.15, life: [0.30, 0.60],
      from3d: { shape: 'box', w: 2.0 * bodyLength * k, h: 0.75 * girth * k, d: 0.22 * k, at: [0, 0, 0.30 * k] },
      tilt: 0.95, speed: [0.55, 1.35], drag: 1.6, dragZ: 1.2,
      gravity: 1.4, gravityZ: -2.6,
      size: [0.040 * k, 0.075 * k], sizeOver: fall(0.2), alphaOver: fall(0.35),
      color: ['core', 'primary', 'accent'], glow: 0.8,
    });

    // 6. A soft wet bubble for each pair that opens.
    fx.sound('water', { at: 0.02, volume: 0.32 });
    for (let pair = 0; pair < pairCount; pair++) {
      fx.sound('bubble', { at: plant(pair), pitch: 0.86 + 0.09 * pair, volume: 0.42 });
    }
  },
});
