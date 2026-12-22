import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { hauntedStair } from '../../shapes/shadow-haunted-houses.ts';

/** One cycle, in seconds: it divides into 1 to 4 footfalls that each last a whole number of drawings at 12 and 15 a second. */
const PERIOD = 4;
const RELEASE = 0.6;
/** Half-size of the stair's quad in units: the shape draws the stair inside it in its own units (-1..1). */
const Q = 2;
/** Stair geometry in the quad's units (-1..1), matching shapes/shadow-haunted-houses.ts. */
const FLOOR_Y = -0.78;
const POST_X = -0.76;
const RAIL_Y0 = -0.10;
const RAIL_SLOPE = 0.5667;
const FLOOR = { x: POST_X, y: FLOOR_Y };
const RAIL_END = { x: POST_X, y: RAIL_Y0 };
/** Seconds after the foot lands before the ripples set off down the banister. */
const START = 0.1;

type Params = 'steps' | 'weight' | 'rippleSpeed' | 'dust' | 'reach' | 'pulses' | 'rings' | 'lift';

/** Tread centre and the point on the banister directly above it, in quad uv units. */
function treadAt(k: number): { tread: [number, number]; railTop: [number, number] } {
  const x = -0.74 + 0.30 * k + 0.15;
  const y = FLOOR_Y + 0.17 * (k + 1);
  const ry = RAIL_Y0 + RAIL_SLOPE * (x - POST_X);
  return { tread: [x * Q, y * Q], railTop: [x * Q, ry * Q] };
}

/** Which treads an unseen walker steps on across one cycle. */
function treadPlan(n: number): readonly number[] {
  if (n <= 1) return [2];
  if (n === 2) return [1, 3];
  if (n === 3) return [1, 2, 3];
  return [0, 1, 2, 3];
}

function buildStair(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const n = calm ? 1 : Math.round(fx.p.steps);
  const D = PERIOD / n;
  const m = calm ? 1 : Math.round(fx.p.pulses);
  const nr = calm ? Math.min(2, Math.round(fx.p.rings)) : Math.round(fx.p.rings);
  const plan = treadPlan(n);
  // The step's weight can be set live: it scales what is drawn from the number given at build, so the default holds.
  const wt = (): number => fx.input('weight', fx.p.weight);
  const treadW = 0.15 * Q;
  const floorPos: [number, number] = [FLOOR.x * Q, (FLOOR.y + 0.04) * Q];
  const closeFast = keys([0, 1], [0.22, 0]);
  const closeStair = keys([0, 1], [0.15, 1], [0.85, 0]);

  // ---- the stair, with front, mid and back upright walls across Z so the treads read with real depth
  for (const [sz, sa] of [[0.34, 1], [0, flat ? 1 : 0.72], [-0.34, flat ? 1 : 0.82]] as const) {
    fx.shape(hauntedStair, {
      name: 'stair', facing: 'upright', pos: [0, 0, sz], size: Q, alpha: sa,
      color: 'secondary', color2: 'accent', color3: 'core',
      close: { size: closeStair },
    });
  }

  const gap = 0.18;
  const life = Math.max(0.45, Math.min(1.15, D - 0.12 * nr));
  const len2 = (RAIL_END.y - FLOOR.y) * Q;

  for (let s = 0; s < plan.length; s += 1) {
    const k = plan[s] ?? 2;
    const { tread, railTop } = treadAt(k);
    const stepAt = s * D;

    // ---- the foot lands: a crisp tread flash (flat-safe disc, never soft glow) and a soft light pulse
    const flashDur = Math.min(0.24, D * 0.28);
    fx.shape(disc, {
      name: 'impact', facing: 'upright', at: stepAt, dur: PERIOD,
      pos: [tread[0], tread[1] + 0.03, 0],
      size: [
        (u) => {
          const lt = clamp01((u * PERIOD) / flashDur);
          return u * PERIOD < flashDur ? 0.44 * Math.sqrt(wt()) * keys([0, 0.3], [0.22, 1], [1, 0])(lt) : 0;
        },
        (u) => {
          const lt = clamp01((u * PERIOD) / flashDur);
          return u * PERIOD < flashDur ? 0.15 * Math.sqrt(wt()) * keys([0, 0.3], [0.22, 1], [1, 0])(lt) : 0;
        },
      ],
      color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => {
        const lt = clamp01((u * PERIOD) / flashDur);
        if (u * PERIOD >= flashDur) return 0;
        return flat ? 1 : keys([0, 0.9], [0.35, 1], [1, 0])(lt);
      },
      p: { radius: 0.62, hole: -0.1, bloom: 0.85 },
      close: { size: closeFast },
    });
    fx.light({
      name: 'impact', at: stepAt, dur: PERIOD, pos: [tread[0], tread[1] + 0.08],
      color: 'primary', radius: 1.4,
      intensity: (u) => (u * PERIOD < flashDur ? 1.1 * Math.sqrt(wt()) * (1 - (u * PERIOD) / flashDur) : 0),
    });

    // ---- concentric rings of dust lifted off the stepped tread
    for (let i = 0; i < nr; i += 1) {
      const delay = i * 0.1;
      const t = (u: number): number => clamp01((u * PERIOD - delay) / life);
      const live = (u: number): number => (u * PERIOD >= delay && u * PERIOD < delay + life ? 1 : 0);
      const scaleCurve = flat
        ? keys([0, 0.35], [0.15, 1], [0.75, 1], [1, 0])
        : keys([0, 0.4], [0.15, 1], [0.8, 1], [1, 0.35]);
      const rz = (i - (nr - 1) * 0.5) * 0.16;
      fx.shape(ring, {
        name: 'dustRings', facing: 'upright', at: stepAt, dur: PERIOD,
        pos: (u) => [tread[0], tread[1] + 0.04 + fx.p.lift * 0.26 * ease.outCubic(t(u)) * Math.sqrt(wt()), rz * (1 + 0.25 * t(u))],
        size: [
          (u) => live(u) * (0.17 + 0.50 * fx.p.reach * Math.sqrt(wt()) * (1 + 0.12 * i) * ease.outCubic(t(u) ** 0.8)) * scaleCurve(t(u)),
          (u) => live(u) * (0.06 + 0.25 * fx.p.reach * Math.sqrt(wt()) * ease.outCubic(t(u))) * scaleCurve(t(u)),
        ],
        color: 'primary', color2: 'core',
        alpha: (u) => live(u) * (flat ? 1 : keys([0, 0], [0.08, 1], [0.65, 0.75], [1, 0])(t(u))),
        glow: 0.85,
        p: {
          radius: 0.48,
          width: (u) => (flat ? keys([0, 0.22], [0.7, 0.14], [1, 0.02])(t(u)) : ramp(0.22, 0.08)(t(u))),
          bloom: 0.65,
        },
        close: { size: closeFast },
      });
    }

    // ---- dust puffs thrown up off the tread, settling again with gravity
    if (fx.p.dust > 0) {
      fx.sprites({
        name: 'dust', at: stepAt, dur: PERIOD, sprite: 'puff',
        count: (calm ? 7 : 18) * fx.p.dust * fx.intensity, emit: 0.06,
        life: [0.5, Math.min(1.15, D * 0.85)],
        from: { shape: 'line', from: [tread[0] - treadW, tread[1] + 0.02], to: [tread[0] + treadW, tread[1] + 0.02] },
        depthOffset: (pt) => (pt.r[0] - 0.5) * 0.68,
        dir: Math.PI / 2, spread: 2.0,
        speed: [0.55 * fx.p.lift * Math.sqrt(fx.p.weight), 1.65 * fx.p.lift * Math.sqrt(fx.p.weight)],
        drag: 1.5, gravity: 0.9,
        size: [0.13, 0.26], sizeOver: flat ? keys([0, 0.5], [0.25, 1], [0.75, 0.8], [1, 0]) : ramp(0.7, 1.65, ease.out),
        color: ['primary', 'core', 'accent'],
        alpha: 0.9, alphaOver: flat ? undefined : fade(0.08, 0.6), glow: 0.55,
        close: { size: closeFast },
        each: (p) => { const f = Math.sqrt(wt() / fx.p.weight); p.size *= f; },
      });
    }

    // ---- ripples that slide down the banister rail from above the stepped tread, down the newel post to the hall floor
    const railDx = RAIL_END.x * Q - railTop[0];
    const railDy = RAIL_END.y * Q - railTop[1];
    const len1 = Math.hypot(railDx, railDy);
    const total = len1 + len2;
    const angle1 = Math.atan2(railDy, railDx);
    const travel = Math.max(0.32, Math.min((calm ? 1.8 : 1.35) / fx.p.rippleSpeed, 0.85 * D - START - gap * (m - 1)));
    const where = (t: number): { pos: [number, number]; rot: number } => {
      const dist = t * total;
      if (dist <= len1) {
        const f = len1 > 1e-4 ? dist / len1 : 1;
        return { pos: [railTop[0] + railDx * f, railTop[1] + railDy * f], rot: angle1 };
      }
      return { pos: [RAIL_END.x * Q, RAIL_END.y * Q - (dist - len1)], rot: -Math.PI / 2 };
    };
    for (let i = 0; i < m; i += 1) {
      const delay = START + i * gap;
      const t = (u: number): number => clamp01((u * PERIOD - delay) / travel);
      const live = (u: number): number => (u * PERIOD >= delay && u * PERIOD < delay + travel ? 1 : 0);
      const wide = flat
        ? keys([0, 0.35], [0.12, 1], [0.78, 1], [1, 0])
        : keys([0, 0.45], [0.1, 1], [0.72, 1], [1, 0.15]);
      fx.shape(ring, {
        name: 'ripples', facing: 'upright', at: stepAt, dur: PERIOD,
        pos: (u) => {
          const w = where(t(u)).pos;
          return [w[0], w[1], 0.39];
        },
        rot: (u) => where(t(u)).rot,
        size: [
          (u) => live(u) * 0.16 * Math.sqrt(wt()) * wide(t(u)),
          (u) => live(u) * 0.42 * Math.sqrt(wt()) * wide(t(u)),
        ],
        color: 'core', color2: 'primary',
        alpha: (u) => live(u) * (flat ? 1 : keys([0, 0], [0.08, 1], [0.65, 0.9], [1, 0])(t(u))),
        glow: 0.75,
        p: { radius: 0.48, width: 0.22, bloom: 0.65 },
        close: { size: closeFast },
      });
    }

    // ---- when the first ripple hits the hall floor at the newel post, an echo ring opens cleanly inside the frame
    const floorDur = Math.min(0.55, Math.max(0.28, D - (START + travel) - 0.04));
    const arrive = Math.min(D - floorDur - 0.03, START + travel);
    const open = (u: number): number => clamp01((u * PERIOD - arrive) / floorDur);
    const floorLive = (u: number): number => (u * PERIOD >= arrive && u * PERIOD < arrive + floorDur ? 1 : 0);
    const floorScale = flat ? keys([0, 0.45], [0.2, 1], [0.75, 1], [1, 0]) : keys([0, 1], [0.72, 1], [1, 0.25]);
    fx.shape(ring, {
      name: 'ripples', facing: 'upright', at: stepAt, dur: PERIOD, pos: [floorPos[0], floorPos[1], 0.39],
      size: [
        (u) => floorLive(u) * (0.14 + 0.36 * Math.sqrt(wt()) * ease.outCubic(open(u))) * floorScale(open(u)),
        (u) => floorLive(u) * (0.07 + 0.18 * Math.sqrt(wt()) * ease.outCubic(open(u))) * floorScale(open(u)),
      ],
      color: 'primary', color2: 'core',
      alpha: (u) => floorLive(u) * (flat ? 1 : keys([0, 0], [0.1, 0.95], [1, 0])(open(u))),
      glow: 0.75,
      p: { radius: 0.48, width: (u) => ramp(0.22, flat ? 0.05 : 0.08)(open(u)), bloom: 0.6 },
      close: { size: closeFast },
    });

    if (s === 0) {
      fx.sound('heavy', { volume: Math.min(1, 0.3 + 0.3 * fx.p.weight) });
      if (!calm) fx.feel({ shake: 0.03 * fx.p.weight });
    }
  }
}

export default defineEffect({
  id: 'shadow.haunted-houses',
  title: 'Haunted stair',
  category: 'shadow',
  kind: 'rings',
  objects: ['stair'],
  use: 'Something unseen walks an old staircase: play it on the stair, set the weight of each step live, and stop it when the house goes quiet.',
  find: {
    en: ['haunted house', 'haunted stairs', 'footstep', 'ghost footsteps', 'creaking stair', 'unseen presence', 'dust ring', 'banister', 'ripple', 'poltergeist', 'mansion'],
    zh: ['鬼屋', '楼梯', '脚步', '幽灵脚步', '灰尘', '扶手', '涟漪', '闹鬼'],
  },
  events: ['ambient.dust'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.05,
  center: [0, -0.1],
  // A heavy step with every part at its largest: the rings are wider than the tread and the dust climbs high.
  extentMax: 2.6,
  params: {
    steps: { default: 2, min: 1, max: 4, about: 'Footfalls in every 4 second cycle: 1 is a slow, deliberate tread, 4 a hurried one. Rounded to a whole number.' },
    weight: { default: 1, min: 0.4, max: 2, about: 'How heavy each step is: the size of the dust rings and how hard the dust is thrown. The game can change it live with handle.set("weight", n).' },
    rippleSpeed: { default: 1, min: 0.5, max: 2, about: 'How fast the ripples run down the banister to the hall floor.' },
    dust: { default: 1, min: 0, max: 3, about: 'How much dust each step lifts off the tread; 0 for none.' },
    reach: { default: 1, min: 0.6, max: 1.6, about: 'How far the rings of dust widen across the tread and beyond it.' },
    pulses: { default: 3, min: 1, max: 4, about: 'Ripples sent down the banister by each step. Rounded to a whole number.' },
    rings: { default: 3, min: 1, max: 4, about: 'Rings of dust lifted off the tread by each step. Rounded to a whole number.' },
    lift: { default: 1, min: 0.5, max: 2, about: 'How high the dust drifts up off the tread before it settles.' },
  },
  variants: {
    heavy: {
      about: 'One crushing tread at a time: huge rings, a cloud of dust and slow ripples.',
      params: { steps: 1, weight: 2, dust: 2.2, reach: 1.4, rippleSpeed: 0.7 }, shake: 2,
    },
    ghost: {
      about: 'A pale, silent walker: little dust, long rings that rise high and four ripples racing down the rail.',
      colors: ['#bfe6ff', '#6b7fb8', '#e8f4ff', '#ffffff'], params: { dust: 0.3, lift: 2, pulses: 4, rippleSpeed: 1.5, weight: 0.6 },
    },
    hurry: {
      about: 'Someone running up the stairs: four light steps in a cycle, a single ripple each and a thin puff.',
      params: { steps: 4, weight: 0.55, pulses: 1, rings: 1, dust: 0.6, rippleSpeed: 1.8 },
    },
    stairDust: {
      about: 'Each quiet step sends a faint dust ripple across a tread on an existing staircase.',
      colors: ['#a9977e', '#796e60', '#746657', '#e8dac1'], glow: 0, shake: 0, opacity: 0.68,
      params: { steps: 2, weight: 0.7, rings: 1, dust: 0.55, reach: 1.55, lift: 0.75 },
      parts: { stair: { off: true }, impact: { off: true }, ripples: { off: true }, dustRings: { size: 1.55 }, dust: { size: 1.2 } },
    },
    cellar: {
      about: 'A damp cellar stair: a thick brown haze of dust in four slow rings.',
      colors: ['#b59a72', '#4a3524', '#8a6a3c', '#f0e2c0'], params: { dust: 3, rings: 4, lift: 0.7, rippleSpeed: 0.6, reach: 1.3 },
    },
  },
  build(fx) {
    buildStair(fx, false);
  },
  reduced(fx) {
    buildStair(fx, true);
  },
});
