import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { cairnLight, cairnPool, cairnStack } from '../../shapes/glowing-cairn-trail.ts';

type Params =
  | 'routeLength'
  | 'cairnSize'
  | 'stones'
  | 'depth'
  | 'trailWidth'
  | 'pulseLength'
  | 'travel'
  | 'glow'
  | 'motes';

/** Seconds a full cycle lasts: the light draws the trail, holds it lit, then gathers it back. */
const PERIOD = 3;
/** Height of the glowing trail above the floor so it never fights the ground art. */
const TRAIL_LIFT = 0.025;
/** Lathe segments of every cairn solid (10 keeps the stacked-stone silhouettes chunky while staying light). */
const LATHE_SEGMENTS = 10;
/** Share of the period when the trail starts to draw from the first cairn. */
const DRAW_FROM = 0.055;
/** Share of the period by which the trail has gathered back to the last cairn. */
const GATHER_TO = 0.985;
/** Base ember level of each cairn light before and after the trail passes it. */
const BASE_LIT = 0.16;

/** One stacked-stone cairn: `tiers` rounded stones with waists between them, wide at the base and small on top. */
function makeCairn(tiers: number): MeshSpec['geometry'] {
  const profile: [number, number][] = [];
  const weights: number[] = [];
  let sum = 0;
  for (let k = 0; k < tiers; k += 1) {
    const t = k / Math.max(1, tiers - 1);
    const w = 1.05 - 0.22 * t;
    weights.push(w);
    sum += w;
  }
  let y = 0;
  for (let k = 0; k < tiers; k += 1) {
    const t = k / Math.max(1, tiers - 1);
    const dh = (weights[k] as number) / sum;
    const wob = 0.92 + 0.08 * Math.sin(k * 1.9 + tiers * 2.3);
    const r = 0.48 * (1 - 0.44 * t) * wob;
    if (k === tiers - 1) {
      profile.push([r * 0.70, y]);
      profile.push([r, y + 0.30 * dh]);
      profile.push([r * 0.86, y + 0.55 * dh]);
      profile.push([r * 0.48, y + 0.82 * dh]);
      profile.push([0, 1]);
    } else {
      profile.push([r * 0.70, y]);
      profile.push([r, y + 0.30 * dh]);
      profile.push([r * 0.96, y + 0.66 * dh]);
      profile.push([r * 0.70, y + dh]);
    }
    y += dh;
  }
  return { kind: 'lathe', segments: LATHE_SEGMENTS, profile };
}

/** Module-level immutables cached by the engine: kept out of `build` so a play never allocates a new solid. */
const CAIRN_SOLIDS: readonly MeshSpec['geometry'][] = [makeCairn(2), makeCairn(3), makeCairn(4), makeCairn(5), makeCairn(6)];
const solidOf = (tiers: number): MeshSpec['geometry'] => CAIRN_SOLIDS[Math.min(6, Math.max(2, Math.round(tiers))) - 2] as MeshSpec['geometry'];

/** Smooth quadratic through three values at s = 0, 0.5 and 1. */
function through3(v0: number, v1: number, v2: number): (s: number) => number {
  const c = 2 * v2 - 4 * v1 + 2 * v0;
  const b = v2 - v0 - c;
  return (s: number): number => v0 + b * s + c * s * s;
}

/** Inverse of ease.inOut, for turning a route position into the moment the light reaches it. */
function invInOut(y: number): number {
  return y < 0.5 ? Math.sqrt(y * 0.5) : 1 - Math.sqrt((1 - y) * 0.5);
}

/** Closing curve: everything shrinks cleanly to nothing before the release ends, in soft and flat themes alike. */
function closeShrink(e: number): number {
  return 1 - ease.in(clamp01(e / 0.7));
}

/** Shared builder for the moving and the reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.3;
  const routeLen = p.routeLength;
  const cs = p.cairnSize;
  const depth = p.depth;
  const trailW = p.trailWidth;
  const pulseLen = p.pulseLength;
  const travel = p.travel;
  const glow = p.glow;
  const stoneTiers = Math.min(5, Math.max(3, Math.round(p.stones)));
  const tiers = [stoneTiers, Math.min(6, stoneTiers + 1), Math.max(2, stoneTiers - 1)] as const;

  // Seeded choices, drawn once so every play is stable and twelve seeds give twelve different pictures.
  const rev = fx.rand.sign() < 0;
  const wigSign = [fx.rand.sign(), fx.rand.sign()] as const;
  const wigAmp = fx.rand.range(0.78, 1.14);
  const hj = [fx.rand.range(0.94, 1.06), fx.rand.range(0.94, 1.06), fx.rand.range(0.94, 1.06)] as const;
  const jx = [fx.rand.range(-0.045, 0.045) * routeLen, fx.rand.range(-0.045, 0.045) * routeLen, fx.rand.range(-0.045, 0.045) * routeLen] as const;
  const ja = [fx.rand.range(-0.03, 0.03) * depth, fx.rand.range(-0.03, 0.03) * depth, fx.rand.range(-0.03, 0.03) * depth] as const;

  // The three cairns stand along the floor: left, middle in the foreground, right, spread through depth by `depth`.
  const baseX = [-1.48, 0.06, 1.46] as const;
  const baseA = [0.42, -0.48, 0.38] as const;
  const baseH = [1.02, 1.3, 0.88] as const;
  const cxs = baseX.map((v, i) => v * routeLen + (jx[i] as number));
  const cas = baseA.map((v, i) => v * depth + (ja[i] as number));
  const hs = baseH.map((v, i) => v * cs * (hj[i] as number));

  // A smooth route through the three cairn bases, with a seeded weave in depth that closes on every cairn base.
  const rx = through3(cxs[0] as number, cxs[1] as number, cxs[2] as number);
  const ra = through3(cas[0] as number, cas[1] as number, cas[2] as number);
  const wig = (s: number): number => {
    const side = s < 0.5 ? (wigSign[0] as number) : (wigSign[1] as number);
    return wigAmp * depth * side * Math.sin(4 * Math.PI * s);
  };
  const routeX = (s: number): number => rx(s) + 0.34 * wig(s);
  const routeA = (s: number): number => ra(s) + wig(s);

  // ---- Timeline: draw the trail between the cairns, hold it lit, then gather it back to where it started.
  const drawEnd = DRAW_FROM + travel;
  const gatherFrom = Math.min(0.745, drawEnd + 0.18);
  const drawP = (u: number): number => (calm ? 1 : ease.inOut(clamp01((u - DRAW_FROM) / travel)));
  const gatherP = (u: number): number => (calm ? 0 : ease.inOut(clamp01((u - gatherFrom) / (GATHER_TO - gatherFrom))));
  const trailHead = (u: number): number => (rev ? 1 - gatherP(u) : drawP(u));
  const trailTail = (u: number): number => (rev ? 1 - drawP(u) : gatherP(u));

  // The bright comet head riding the drawing tip, then sliding off the far end to vanish.
  const pulseOut = Math.max(0.03, gatherFrom - drawEnd);
  const pulseP = (u: number): number => {
    if (calm || u <= DRAW_FROM) return 0;
    if (u <= drawEnd) return drawP(u);
    return 1 + pulseLen * clamp01((u - drawEnd) / pulseOut);
  };
  const pulseTail = (u: number): number => {
    if (calm) return 0;
    const pp = pulseP(u);
    return rev ? clamp01(1 - pp) : clamp01(pp - pulseLen);
  };
  const pulseHead = (u: number): number => {
    if (calm) return 0;
    const pp = pulseP(u);
    return rev ? clamp01(1 - pp + pulseLen) : clamp01(pp);
  };

  // The light of a cairn: a faint ember, a flare as the trail reaches it, a steady glow while the trail holds, then dim.
  const sPos = [0, 0.5, 1] as const;
  const progressOf = sPos.map((s) => (rev ? 1 - s : s));
  const arrivals = progressOf.map((q) => DRAW_FROM + travel * invInOut(q));
  const gathers = progressOf.map((q) => gatherFrom + (GATHER_TO - gatherFrom) * invInOut(q));
  const lights = sPos.map((_, i) => {
    if (calm) return (u: number): number => BASE_LIT + 0.44 * (0.86 + 0.14 * Math.cos(TAU * (u + i * 0.27)));
    const a = arrivals[i] as number;
    const e = gathers[i] as number;
    const a1 = Math.max(0, a - 0.03);
    const a2 = a + 0.02;
    const a3 = a + 0.13;
    const e0 = Math.max(a3 + 0.01, e - 0.02);
    const e1 = Math.min(0.999, e + 0.08);
    const eEnd = Math.max(e0 + 0.001, e1);
    return keys([0, BASE_LIT], [a1, BASE_LIT], [a2, 1.0], [a3, 0.68], [e0, 0.64], [eEnd, BASE_LIT], [1, BASE_LIT]);
  });

  const trailColor: readonly Role[] = rev ? ['core', 'primary', 'secondary'] : ['secondary', 'primary', 'core'];
  const pulseColor: readonly Role[] = rev ? ['core', 'primary'] : ['primary', 'core'];

  // ---- 1. The trail: a glowing band on the floor between the cairns, hot toward its drawing tip.
  const trailPath = (s: number): [number, number, number] => [routeX(s), routeA(s), TRAIL_LIFT];
  fx.ribbon({
    name: 'trail',
    space: 'ground',
    segments: 36,
    path: trailPath,
    head: trailHead,
    tail: trailTail,
    width: trailW,
    taper: (q: number): number => 0.55 + 0.45 * Math.sin(Math.PI * q) ** 0.6,
    color: trailColor,
    glow: 0.9,
    close: { size: closeShrink, alpha: closeShrink },
  });

  // ---- 2. The comet head: a short bright streak riding the drawing tip of the trail.
  fx.ribbon({
    name: 'trail',
    space: 'ground',
    segments: 18,
    path: (s: number): [number, number, number] => [routeX(s), routeA(s), TRAIL_LIFT + 0.012],
    head: pulseHead,
    tail: pulseTail,
    width: trailW * 1.8,
    color: pulseColor,
    glow: 1,
    close: { size: closeShrink, alpha: closeShrink },
  });

  // ---- 3. The cairns and the lights they carry, each upright on the floor at its place along the route.
  for (let i = 0; i < 3; i += 1) {
    const x = cxs[i] as number;
    const away = cas[i] as number;
    const H = hs[i] as number;
    const tier = tiers[i] as number;
    const litAt = lights[i] as (u: number) => number;
    const litShape = (u: number): number => litAt(u) * (0.55 + 0.45 * glow);
    const poolScale = 0.70 * H * (0.74 + 0.26 * glow);
    const crownScale = 0.24 * H * (0.85 + 0.15 * glow);

    fx.mesh({
      name: 'cairns',
      geometry: solidOf(tier),
      size: H,
      pos: [x, away, 0],
      count: 1,
      variation: 0,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.45,
      emissive: 0.05,
      fallback: {
        shape: cairnStack,
        spec: {
          name: 'cairns',
          pos: [x, away + 0.5 * H],
          size: [0.5 * H, 0.62 * H],
          color: 'secondary',
          color2: 'primary',
          color3: 'accent',
          glow: soft ? 0.2 : 0,
          p: { tiers: tier, lit: litShape, crown: 1 },
          close: { size: closeShrink },
        },
      },
      close: { size: closeShrink },
    });

    fx.shape(cairnLight, {
      name: 'lights',
      space: 'ground',
      pos: [x, away, H * 0.92],
      facing: 'camera',
      size: crownScale,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: soft ? 0.55 : 0.12,
      p: { radius: 0.52, lit: litShape },
      close: { size: closeShrink },
    });

    fx.shape(cairnPool, {
      name: 'lights',
      space: 'ground',
      pos: [x, away, 0.006],
      size: [poolScale, poolScale * 0.72],
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      glow: soft ? 0.45 : 0.1,
      p: { radius: 0.9, lit: litShape },
      close: { size: closeShrink },
    });

    fx.light({
      name: 'lights',
      space: 'ground',
      pos: [x, away, H * 0.8],
      color: 'accent',
      intensity: (u: number): number => litAt(u) * (0.4 + 0.8 * glow) * k,
      radius: 1.0 * cs * k,
      close: { alpha: closeShrink },
    });
  }

  // ---- 4. Motes: loose lights drifting up through the air over the trail and the cairns, spread through space.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    rate: p.motes * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'box', w: 3.05 * routeLen, h: 0.8, at: [0, 0.62 + 0.2 * cs] },
    from3d: { shape: 'box', w: 3.4 * routeLen, h: 0.85, d: 1.5 + 0.7 * depth, at: [0, 0.68 + 0.15 * cs, 0] },
    dir: Math.PI / 2,
    spread: 1,
    speed: [0.05 * k, 0.22 * k],
    gravity: -0.2 * cs,
    drag: 0.7,
    flow: { strength: 0.14, scale: 0.5, scroll: 0.7, z: 0.08 },
    size: [0.032 * k, 0.07 * k],
    sizeOver: (u: number): number => 1 - 0.35 * u,
    alphaOver: fade(0.16, 0.42),
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.9 : 0.15,
    close: { size: keys([0, 1], [0.32, 0], [1, 0]) },
  });

  // ---- Sound: a low hum while the trail holds, and a chime where the light reaches each cairn.
  fx.sound('hum', { loop: true, volume: 0.34, pitch: calm ? 0.88 : 0.94 });
  if (calm) {
    fx.sound('chime', { at: PERIOD * 0.4, pitch: 0.95, volume: 0.28 });
  } else {
    for (let i = 0; i < 3; i += 1) {
      fx.sound('chime', { at: (arrivals[i] as number) * PERIOD, pitch: 1 + 0.14 * i, volume: 0.3 });
    }
  }
}

export default defineEffect<Params>({
  id: 'light.glowing-cairn-trail',
  title: 'Glowing trail between stone cairns',
  category: 'light',
  use: 'A row of stacked-stone cairns with a glowing trail drawing between them, lighting each cairn as the light arrives: a route marker or waypoint guide, or pass objects: false for your own stones.',
  find: {
    en: [
      'glowing trail between stone cairns',
      'glowing trail connects stone cairns',
      'glowing path linking stone cairns',
      'cairn to cairn glowing route',
      'lit path between rock cairns',
      'stone cairn waypoint trail',
      'connecting trail between cairns',
    ],
    zh: ['发光小径连接石堆', '石堆之间发光路线', '连接石堆的荧光小径', '石堆路标发光路径', '石堆间流光路径'],
  },
  events: ['objective', 'ui.target', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.25,
  release: 0.6,
  extent: 2.2,
  extentMax: 3.2,
  kind: 'trace',
  objects: ['cairns'],
  elemental: true,
  params: {
    routeLength: {
      default: 1,
      min: 0.7,
      max: 1.3,
      about: 'How far apart the three cairns stand along the route, as a multiplier of their spacing.',
    },
    cairnSize: {
      default: 1,
      min: 0.7,
      max: 1.35,
      about: 'Overall height and width of the stacked-stone cairns and their lights.',
    },
    stones: {
      default: 4,
      min: 3,
      max: 5,
      about: 'Stone tiers in the tallest cairn; the other two cairns get one more and one fewer, rounded.',
    },
    depth: {
      default: 1,
      min: 0,
      max: 1.4,
      about: 'How deeply the route weaves through the floor: 0 for a straight row, 1 for a woven zigzag.',
    },
    trailWidth: {
      default: 0.24,
      min: 0.12,
      max: 0.34,
      about: 'Width of the glowing trail band on the floor.',
    },
    pulseLength: {
      default: 0.18,
      min: 0.1,
      max: 0.34,
      about: 'How long the bright comet streak riding the drawing tip of the trail is, as a share of the route.',
    },
    travel: {
      default: 0.44,
      min: 0.32,
      max: 0.56,
      about: 'Share of the cycle the trail takes to draw from the first cairn to the last.',
    },
    glow: {
      default: 1,
      min: 0.5,
      max: 1.5,
      about: 'Brightness of the cairn lights and their floor pools.',
    },
    motes: {
      default: 26,
      min: 0,
      max: 44,
      about: 'Motes drifting up over the route per second; 0 for none.',
    },
  },
  variants: {
    amber: {
      about: 'A warm campfire-amber marker trail with fuller glow and a wider band.',
      colors: ['#ffb347', '#7a3a12', '#ffe6a8', '#ff7a2e'],
      params: { glow: 1.2, trailWidth: 0.28, motes: 26 },
    },
    moonlit: {
      about: 'A cool moonlit blue trail with a longer comet head and a deeper weave.',
      colors: ['#7fe7ff', '#234e8a', '#e8fbff', '#3aa8ff'],
      speed: 0.9,
      params: { trailWidth: 0.18, pulseLength: 0.26, depth: 1.15, motes: 14 },
    },
    waypoint: {
      about: 'A compact, quick waypoint marker with smaller cairns, fewer motes and a swift draw.',
      colors: ['#8dffb0', '#1f6b46', '#eafff2', '#3ddc90'],
      scale: 0.8,
      speed: 1.35,
      params: { routeLength: 0.72, cairnSize: 0.8, stones: 3, trailWidth: 0.18, travel: 0.36, motes: 8, glow: 0.9 },
    },
    tall: {
      about: 'A tall, heavy monument row with five-stone cairns, a thick slow trail and strong glow.',
      colors: ['#ffd36b', '#6b4a12', '#fff4c4', '#ffb02e'],
      speed: 0.85,
      params: { cairnSize: 1.25, stones: 5, trailWidth: 0.30, travel: 0.52, glow: 1.3, motes: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
