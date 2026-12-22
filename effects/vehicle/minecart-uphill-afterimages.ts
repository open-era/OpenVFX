import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Controls = 'count' | 'climb' | 'cartSize' | 'slope' | 'spacing' | 'echoFade' | 'fan' | 'dust' | 'sparks';

/** How long one climb plays, in seconds. */
const DUR = 1.45;
/** The cart climbs for this share of the play, then holds while the trail settles. */
const TRAVEL = 0.72;
/** Normalized time the whole scene starts to fade away, and how long that fade takes. */
const EXIT_AT = 0.74;
const EXIT_SPAN = 0.25;
/** The flat 2D host looks down 30 degrees at ground meshes, compressing height by cos(30). */
const FLAT_H = Math.sqrt(0.75);

// Minecart model in local units at cartSize 1. Local x runs uphill along the rail, local z stands up
// from the wheel contact line, and depth runs across the track.
const CHASSIS_HALF = 0.46;
const CHASSIS_BOT = 0.215;
const CHASSIS_TOP = 0.34;
const TUB_BOT = 0.33;
const TUB_TOP = 0.78;
const RIM_TOP = 0.86;
const RIM_HALF = 0.67;
const TUB_HALF_BOT = 0.4;
const TUB_HALF_TOP = 0.6;
const TUB_DEPTH = 0.62;
const CHASSIS_DEPTH = 0.44;
const WHEEL_R = 0.15;
const WHEEL_X = 0.36;
const WHEEL_Z = 0.15;
const WHEEL_DEPTH = 0.5;
const ECHO_DEPTH = 0.56;
const RAIL_GAUGE = 0.22;
const RAIL_HALF_H = 0.016;
const RAIL_DEPTH = 0.022;

function circleOutline(cx: number, cz: number, r: number, n: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

const TUB_GEOMETRY: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-TUB_HALF_BOT, TUB_BOT], [TUB_HALF_BOT, TUB_BOT],
    [TUB_HALF_TOP, TUB_TOP], [RIM_HALF, TUB_TOP],
    [RIM_HALF, RIM_TOP], [-RIM_HALF, RIM_TOP],
    [-RIM_HALF, TUB_TOP], [-TUB_HALF_TOP, TUB_TOP],
  ],
  depth: TUB_DEPTH,
  bevel: 0.02,
};

const CHASSIS_GEOMETRY: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-CHASSIS_HALF, CHASSIS_BOT], [CHASSIS_HALF, CHASSIS_BOT], [CHASSIS_HALF, CHASSIS_TOP], [-CHASSIS_HALF, CHASSIS_TOP]],
  depth: CHASSIS_DEPTH,
  bevel: 0.014,
};

const WHEEL_REAR_GEOMETRY: MeshSpec['geometry'] = {
  kind: 'extrude', outline: circleOutline(-WHEEL_X, WHEEL_Z, WHEEL_R, 16), depth: WHEEL_DEPTH,
};

const WHEEL_FRONT_GEOMETRY: MeshSpec['geometry'] = {
  kind: 'extrude', outline: circleOutline(WHEEL_X, WHEEL_Z, WHEEL_R, 16), depth: WHEEL_DEPTH,
};

// One simple outline tracing the union of bucket, chassis and both wheels, for the solid afterimage copies.
function echoOutline(): Vec2[] {
  const pts: Vec2[] = [];
  const put = (x: number, z: number): void => { pts.push([x, z]); };
  const slant = (TUB_HALF_TOP - TUB_HALF_BOT) / (TUB_TOP - TUB_BOT);
  const tubAtChassis = TUB_HALF_BOT + (CHASSIS_TOP - TUB_BOT) * slant;
  const dxEdge = CHASSIS_HALF - WHEEL_X;
  const dzEdge = Math.sqrt(WHEEL_R * WHEEL_R - dxEdge * dxEdge);
  const zEdge = WHEEL_Z + dzEdge;
  const aEdgeR = Math.atan2(dzEdge, dxEdge);
  const dzBot = CHASSIS_BOT - WHEEL_Z;
  const dxBot = Math.sqrt(WHEEL_R * WHEEL_R - dzBot * dzBot);
  const aBotR = Math.atan2(dzBot, -dxBot);
  const aBotL = Math.atan2(dzBot, dxBot);
  const aEdgeL = Math.atan2(dzEdge, -dxEdge);
  const steps = 10;
  put(-RIM_HALF, RIM_TOP); put(RIM_HALF, RIM_TOP); put(RIM_HALF, TUB_TOP); put(TUB_HALF_TOP, TUB_TOP);
  put(tubAtChassis, CHASSIS_TOP); put(CHASSIS_HALF, CHASSIS_TOP); put(CHASSIS_HALF, zEdge);
  for (let i = 1; i <= steps; i += 1) {
    const a = aEdgeR + (aBotR - Math.PI * 2 - aEdgeR) * (i / steps);
    put(WHEEL_X + Math.cos(a) * WHEEL_R, WHEEL_Z + Math.sin(a) * WHEEL_R);
  }
  put(dxBot - WHEEL_X, CHASSIS_BOT);
  for (let i = 1; i <= steps; i += 1) {
    const a = aBotL + (aEdgeL - Math.PI * 2 - aBotL) * (i / steps);
    put(-WHEEL_X + Math.cos(a) * WHEEL_R, WHEEL_Z + Math.sin(a) * WHEEL_R);
  }
  put(-CHASSIS_HALF, CHASSIS_TOP); put(-tubAtChassis, CHASSIS_TOP);
  put(-TUB_HALF_TOP, TUB_TOP); put(-RIM_HALF, TUB_TOP);
  return pts;
}

const ECHO_GEOMETRY: MeshSpec['geometry'] = { kind: 'extrude', outline: echoOutline(), depth: ECHO_DEPTH };

// A unit-length rail bar: size along its length scales its thickness and depth together.
const RAIL_GEOMETRY: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.5, -RAIL_HALF_H], [0.5, -RAIL_HALF_H], [0.5, RAIL_HALF_H], [-0.5, RAIL_HALF_H]],
  depth: RAIL_DEPTH,
  bevel: 0.004,
};

function make(fx: Fx) {
  const p = fx.p as Record<Controls, number>;
  const calm = fx.reduced === true;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const S = p.cartSize * (0.86 + 0.14 * k) * (0.96 + 0.08 * fx.rand.next());
  const rad = (p.slope * Math.PI) / 180 + fx.rand.range(-0.018, 0.018);
  const cr = Math.cos(rad);
  const sr = Math.sin(rad);
  const climb = p.climb * (calm ? 0.5 : 1) * (0.92 + 0.08 * k);
  const copies = calm ? Math.max(1, Math.min(2, Math.round(p.count))) : Math.round(p.count);
  const spacing = p.spacing * (0.62 + 0.38 * S) * (calm ? 0.82 : 1);
  const echoFade = p.echoFade;
  const fan = p.fan * S;
  // The cart starts with its rear rim over the foot of the track so nothing dips below the floor.
  const s0 = 0.69 * S;
  const trackEnd = s0 + climb + RIM_HALF * S + 0.18 * S;
  const railLen = Math.max(0.9, trackEnd);

  const timeAt = (u: number): number => u * DUR;
  const exitAt = (t: number): number => 1 - ease.smooth(clamp01((t - EXIT_AT * DUR) / (EXIT_SPAN * DUR)));
  const progress = (t: number): number => ease.outCubic(clamp01(t / (DUR * TRAVEL)));
  const distAt = (t: number): number => climb * progress(t);
  const track2d = (s: number): Vec2 => [s * cr, FLAT_H * s * sr];

  // The two steel rails are solid bars lying up the incline, separated across the track in depth.
  for (const side of [-1, 1]) {
    fx.mesh({
      name: 'rails', geometry: RAIL_GEOMETRY, dur: DUR,
      size: (u) => railLen * exitAt(timeAt(u)),
      pos: (u) => {
        const cur = railLen * exitAt(timeAt(u));
        return [0.5 * cur * cr + RAIL_HALF_H * cur * sr, side * RAIL_GAUGE * S, 0.5 * cur * sr - RAIL_HALF_H * cur * cr];
      },
      tilt: -rad,
      alpha: (u) => exitAt(timeAt(u)),
      color: 'secondary', color2: 'primary', color3: 'core',
      rim: 0.55, emissive: 0.45,
      fallback: 'none',
    });
  }

  // Ghost copies of the whole cart peel off the foot and recede down the incline, each one a step further
  // back in depth, slightly yawed and narrower, so the wake opens into space while the 2D view reads the slope.
  for (let i = copies; i >= 1; i -= 1) {
    const back = (i + 0.35) * spacing;
    const frac = copies > 1 ? (i - 1) / (copies - 1) : 0;
    const strength = echoFade * (1 - 0.72 * frac);
    const width = S * (1 - 0.2 * frac);
    const away = fan * i;
    const yaw = (frac - 0.5) * 0.5;
    fx.mesh({
      name: 'echoes', geometry: ECHO_GEOMETRY, dur: DUR,
      pos: (u) => {
        const s = s0 + Math.max(0, distAt(timeAt(u)) - back);
        return [s * cr, away, s * sr];
      },
      rot: yaw, tilt: -rad,
      size: width,
      alpha: (u) => {
        const t = timeAt(u);
        const appear = ease.out(clamp01((distAt(t) - back + 0.3) / Math.max(0.16, spacing * 0.75)));
        return strength * appear * exitAt(t);
      },
      color: 'accent', color2: 'primary', color3: 'core',
      rim: 0.55, emissive: 0.5 - 0.22 * frac,
      fallback: 'none',
    });
  }

  // The solid minecart itself: underframe, two wheel drums and the steel hopper bucket.
  const cartPos = (u: number): [number, number, number] => {
    const s = s0 + distAt(timeAt(u));
    return [s * cr, 0, s * sr];
  };
  const cartAlpha = (u: number): number => exitAt(timeAt(u));
  fx.mesh({
    name: 'minecart', geometry: CHASSIS_GEOMETRY, dur: DUR, pos: cartPos, tilt: -rad,
    size: S, alpha: cartAlpha,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.5, emissive: 0.06,
    fallback: 'none',
  });
  fx.mesh({
    name: 'minecart', geometry: WHEEL_REAR_GEOMETRY, dur: DUR, pos: cartPos, tilt: -rad,
    size: S, alpha: cartAlpha,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.5, emissive: 0.14,
    fallback: 'none',
  });
  fx.mesh({
    name: 'minecart', geometry: WHEEL_FRONT_GEOMETRY, dur: DUR, pos: cartPos, tilt: -rad,
    size: S, alpha: cartAlpha,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.5, emissive: 0.14,
    fallback: 'none',
  });
  fx.mesh({
    name: 'minecart', geometry: TUB_GEOMETRY, dur: DUR, pos: cartPos, tilt: -rad,
    size: S, alpha: cartAlpha,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.62, emissive: 0.08,
    fallback: 'none',
  });

  const footX = s0 * cr;
  const footY = s0 * sr;

  // A lit patch of kicked-up dust on the floor right where the wheels launch from.
  fx.shape(glow, {
    name: 'dust', space: 'ground', dur: DUR,
    pos: [footX + 0.08 * S * cr, 0],
    size: [
      (u) => S * (0.55 + 0.42 * progress(timeAt(u))),
      (u) => S * (0.2 + 0.16 * progress(timeAt(u))),
    ],
    alpha: (u) => {
      const t = timeAt(u);
      return 0.5 * ease.out(clamp01(t / 0.12)) * exitAt(t) * (0.7 + 0.3 * (1 - progress(t)));
    },
    color: 'primary', color2: 'core',
    glow: 0.4,
    p: { radius: 0.95, power: 1.7 },
  });

  // Dust puffs billow off the track behind the cart in real space, with the planar projection wound uphill first.
  const dustCount = Math.round(p.dust * (calm ? 0.5 : 1) * (flat ? 0.72 : 1));
  const dustSpan = Math.max(0.3, climb * 0.8);
  const dustMid = s0 + 0.45 * dustSpan;
  fx.sprites({
    name: 'dust', sprite: 'puff', count: dustCount, emit: calm ? 0.22 : 0.55,
    life: [0.38, 0.7],
    from: { shape: 'line', from: track2d(s0), to: track2d(s0 + dustSpan) },
    flight: { from3d: { shape: 'sphere', at: [dustMid * cr, dustMid * sr + 0.12 * S, 0], r: Math.max(0.3, dustSpan * 0.5) } },
    dir: 2.2, spread: 1.5,
    speed: [0.2 * S, 0.78 * S],
    gravity: 0.45, drag: 1.15,
    size: [0.075 * S * (flat ? 0.62 : 1), 0.16 * S * (flat ? 0.62 : 1)],
    sizeOver: keys([0, 0.45], [0.25, 1], [0.7, 1.15], [1, 0.85]),
    aspect: [1, 1.6],
    rot: [0, 6.283],
    spin: [-1.4, 1.4],
    color: ['accent', 'primary', 'core', 'secondary'],
    alpha: 0.9,
    alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.82], [1, 0]),
    glow: 0.26,
    depthOffset: (q) => (q.r[3] - 0.5) * 0.5 * S,
  });

  // Grit sparks strike off the wheel flanges and scatter back down the incline as the cart climbs.
  const sparkCount = calm ? Math.min(8, Math.round(p.sparks * 0.5)) : Math.round(p.sparks);
  const midS = s0 + 0.5 * climb;
  fx.sprites({
    name: 'sparks', sprite: 'spark', count: sparkCount, emit: calm ? 0.3 : 0.62,
    life: [0.2, 0.42],
    from: { shape: 'line', from: track2d(s0 + 0.05 * S), to: track2d(s0 + Math.max(0.2, climb)) },
    flight: { from3d: { shape: 'sphere', at: [midS * cr, midS * sr + 0.12 * S, 0], r: Math.max(0.25, climb * 0.45) } },
    dir: 3.6, spread: 1.3,
    speed: [0.5 * S, 1.45 * S],
    gravity: 1.5, drag: 0.8,
    size: [0.03 * S, 0.065 * S],
    aspect: [2.4, 3.8],
    rot: 'velocity',
    velocityStretch: { amount: 0.45, max: 3.5 },
    sizeOver: (u) => 1 - 0.55 * u,
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.85], [1, 0]),
    glow: 1,
    depthOffset: (q) => (q.r[3] - 0.5) * 0.45 * S,
  });

  fx.feel({ at: 0.05, shake: 0.12 });
  fx.sound('whoosh', { volume: 0.45, pitch: 0.8 });
}

export default defineEffect({
  id: 'vehicle.minecart-uphill-afterimages',
  title: 'Minecart uphill afterimages',
  category: 'vehicle',
  kind: 'echo',
  objects: ['minecart'],
  use: 'Place at the foot of an incline facing right when a minecart launches uphill and its ghost copies trail back down the rail.',
  find: {
    en: ['minecart trailing afterimages uphill', 'mine cart uphill speed echoes', 'rail cart climbing incline ghost copies', 'minecart boost trail'],
    zh: ['矿车上坡残影', '矿车爬坡拖影', '轨道车加速幻影', '上坡矿车速度线'],
  },
  events: ['dash'],
  timing: 'once',
  duration: DUR,
  center: [1.62, 1.02],
  extent: 2.25,
  extentMax: 3.3,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of ghost minecart copies trailing down the slope.' },
    climb: { default: 2.2, min: 1.5, max: 3.2, about: 'Distance in units the cart climbs along the incline.' },
    cartSize: { default: 1, min: 0.72, max: 1.32, about: 'Size of the minecart and its ghost copies.' },
    slope: { default: 20, min: 8, max: 30, about: 'Incline angle of the rail in degrees.' },
    spacing: { default: 0.66, min: 0.44, max: 0.88, about: 'Gap along the slope between successive ghost copies.' },
    echoFade: { default: 0.78, min: 0.4, max: 1, about: 'Strength of the trailing copies before they fade out.' },
    fan: { default: 0.14, min: 0, max: 0.28, about: 'Depth fan per copy away from the track plane; 0 keeps the copies in the plane of the rails.' },
    dust: { default: 56, min: 20, max: 100, about: 'Number of dust puffs billowing off the foot of the track.' },
    sparks: { default: 24, min: 8, max: 44, about: 'Number of grit sparks thrown back down the slope.' },
  },
  variants: {
    ghostly: { about: 'Many pale blue copies drift down a gentle slope with little dust.', colors: ['#6fd8ff', '#2c59b8', '#d9fbff'], params: { count: 5, climb: 2.8, echoFade: 0.62, spacing: 0.48, fan: 0.22, dust: 22, sparks: 8 } },
    steep: { about: 'A steep, heavy climb with thick dust and a tall amber burst.', colors: ['#ffb43a', '#d0442a', '#fff1b8'], params: { slope: 29, climb: 3, cartSize: 1.2, dust: 92, fan: 0.18 }, speed: 1.15 },
    quick: { about: 'A small light cart shoots up fast on a shallow slope.', colors: ['#7dff8a', '#1f9c62', '#eaffd0'], params: { cartSize: 0.78, climb: 1.7, slope: 12, count: 2, spacing: 0.46, dust: 26, sparks: 14 }, speed: 1.35 },
    freight: { about: 'A slow, heavy freight cart with long spaced violet copies.', colors: ['#c68cff', '#5a34a8', '#ffd6ff'], params: { cartSize: 1.28, climb: 2.9, slope: 16, count: 4, spacing: 0.62, echoFade: 0.95, fan: 0.24 }, speed: 0.72 },
  },
  build(fx) { make(fx); },
});
