import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { dustWash, tumbleDrone } from '../../shapes/tumbling-drone.ts';

type Params = 'span' | 'dip' | 'tumbles' | 'size' | 'wash' | 'dust' | 'debris' | 'trail';

const DURATION = 2.6;
/** Normalized moment when the airframe bottoms out, just above the floor, and starts its pull-up. */
const BOTTOM = 0.46;
/** Height at which the four rotor discs sit in the drone shape, scaled by the size parameter. */
const UP = Math.PI / 2;

/**
 * Shared builder for the full play and the calm (reduced-motion) play. `calm` keeps the same dive, low pull-up and
 * ground wash, without the end-over-end tumble, the fast rolls or the hardest throws.
 */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { span, dip, tumbles, size, wash, dust, debris, trail } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const glow = soft ? 1 : 0;
  const phase = fx.rand.next();
  const swirl = fx.rand.range(0.9, 1.8);
  const calmMove = calm ? 0.55 : 1;
  // Paint the cast shadow with a role a recolour reaches when the game gave colours, else with the theme's dark.
  const shade: Role = fx.recoloured() || fx.recoloured('shadow', true) ? 'secondary' : 'dark';

  const arc = (0.85 + 0.48 * span) * (calm ? 0.82 : 1);
  const sAt = (u: number): number => clamp01(u) * 2 - 1;
  const xAt = (u: number): number => span * sAt(u);
  const yAt = (u: number): number => dip + arc * sAt(u) * sAt(u);

  const enter = (u: number): number => 0.62 + 0.38 * ease.outCubic(clamp01(u / 0.08));
  const leave = (u: number): number => 1 - ease.smooth(clamp01((u - 0.9) / 0.1));
  const hull = (u: number): number => size * k * enter(u) * leave(u);

  const recover = (u: number): number => ease.smooth(clamp01((u - 0.33) / 0.2));
  const pitchAt = (u: number): number => {
    const spin = TAU * (calm ? 0.1 : tumbles) * ease.smooth(clamp01(u / 0.54));
    const pull = (calm ? 0.24 : 0.48) * Math.sin(Math.PI * clamp01((u - 0.33) / 0.27));
    const climb = (calm ? 0.18 : 0.5) * ease.smooth(clamp01((u - 0.56) / 0.16));
    return spin + pull + climb;
  };
  const rollAt = (u: number): number => {
    const r = recover(u);
    const settle = r * (1 - ease.smooth(clamp01((u - 0.62) / 0.3)));
    const wobble = 0.2 * Math.sin(TAU * 2.2 * (u - 0.54)) * settle;
    const tumble = (calm ? 0 : 0.92) * Math.sin(TAU * 1.4 * u + phase * TAU) * (1 - r);
    return tumble + wobble;
  };
  const yawAt = (u: number): number => {
    const r = recover(u);
    return ((calm ? 0.12 : 0.82) * Math.sin(TAU * 0.7 * u + phase * 4.1) + 0.24) * (1 - r);
  };
  const rotorAt = (u: number): number => u * 38 + phase * 8;

  // ---- 1. The drone: a real 3D quadcopter projected through its tumbling pitch, roll and yaw.
  fx.shape(tumbleDrone, {
    name: 'drone',
    pos: (u: number) => [xAt(u), yAt(u)],
    size: (u: number) => hull(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.12 : 0,
    p: { pitch: pitchAt, roll: rollAt, yaw: yawAt, rotor: rotorAt },
  });

  // ---- 2. Cast shadow: a ground ellipse that follows the airframe and tightens as it skims the floor.
  const shadowW = (u: number): number => size * k * enter(u) * leave(u) * (0.7 + 0.14 * Math.min(2.6, yAt(u)));
  const shadowA = (u: number): number =>
    0.66 * (1 - 0.74 * clamp01((yAt(u) - dip) / Math.max(0.35, arc))) *
    ease.outCubic(clamp01(u / 0.06)) * (1 - ease.smooth(clamp01((u - 0.84) / 0.14)));
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    pos: (u: number) => [xAt(u), 0],
    size: [(u: number) => shadowW(u), (u: number) => shadowW(u) * 0.3],
    color: shade,
    color2: shade,
    glow: 0,
    alpha: shadowA,
    p: { radius: 0.86, hole: -0.1, bloom: 0 },
  });

  // ---- 3. Rotor wash: a flat ring of blown dust racing outward across the floor at the low point.
  const washR = wash * k;
  fx.shape(dustWash, {
    name: 'wash',
    space: 'ground',
    at: 0.4 * DURATION,
    dur: 0.44 * DURATION,
    pos: [0, 0.02],
    size: [washR * 1.12, washR * 0.42],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 0.14], [0.07, 1], [0.6, 0.8], [1, 0]),
    glow: soft ? 0.26 : 0,
    p: { spokes: Math.round(12 + wash * 3), swirl, spread: 0.94 },
  });

  // ---- 4. Kicked-up dust bank: an upright ray-marched volume (billow fallback) over the low point.
  fx.volume({
    material: 'earth',
    name: 'dust',
    fallback: billow,
    at: 0.4 * DURATION,
    dur: 0.5 * DURATION,
    pos: (u: number) => [0.14 * span * ease.out(u), (0.14 + 0.44 * ease.out(u)) * (0.82 + 0.18 * dust) * k],
    size: [(u: number) => washR * (0.34 + 0.62 * ease.out(u)) * (0.88 + 0.12 * dust), (u: number) => (0.3 + 0.44 * ease.out(u)) * k],
    thickness: 0.72,
    density: (u: number) => 1.05 * dust * (1 - 0.22 * u),
    turbulence: 0.85,
    flow: 0.5,
    alpha: keys([0, 0.9], [0.1, 1], [0.62, 0.85], [1, 0]),
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.12 : 0,
    p: { age: (u: number) => u, light: (u: number) => 0.8 + 1.2 * u, relief: 1 },
  });

  // ---- 5. Dust puffs: 3D particles fanned up and outward from the floor around the pull-up point.
  fx.field({
    name: 'dust',
    sprite: 'puff',
    at: 0.4 * DURATION,
    emit: 0.15 * DURATION,
    count: Math.round((8 + 14 * dust) * fx.intensity),
    life: [0.62, 1.02],
    from3d: { shape: 'cone', r: washR * 0.78, h: 0.52 * washR, at: [0, 0.06, 0] },
    speed: [0.45 * washR * calmMove, 1.35 * washR * calmMove],
    gravity: 0.55,
    drag: 1.45,
    size: [0.11, 0.23],
    sizeOver: keys([0, 0.32], [0.22, 1], [0.7, 1.12], [1, 0.2]),
    alpha: soft ? 0.78 : 1,
    alphaOver: keys([0, 0], [0.16, 1], [0.66, 0.82], [1, 0]),
    spin: [-1.5, 1.5],
    rot: [0, TAU],
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.2 : 0,
  });

  // ---- 6. Grit and grass chips: small shards thrown off the floor, tumbling back down under real gravity.
  fx.field({
    name: 'grit',
    sprite: 'shard',
    at: 0.405 * DURATION,
    emit: 0.14 * DURATION,
    count: Math.max(1, Math.round(debris * fx.intensity * (calm ? 0.6 : 1))),
    life: [0.42, 0.78],
    from3d: { shape: 'cone', r: washR * 0.85, h: 0.34 * washR, at: [0, 0.05, 0] },
    speed: [1.6 * calmMove, 4.2 * calmMove],
    gravity: 5.2,
    drag: 1.2,
    size: [0.034, 0.072],
    sizeOver: keys([0, 0.26], [0.14, 1], [0.76, 0.86], [1, 0.1]),
    alphaOver: keys([0, 0], [0.1, 1], [0.76, 0.9], [1, 0]),
    aspect: [1.25, 2.2],
    spin: [-9, 9],
    rot: [0, TAU],
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.45 : 0,
  });

  // ---- 7. Sparks: one rotor skips the floor as the nose comes up.
  fx.field({
    name: 'sparks',
    sprite: 'spark',
    at: 0.42 * DURATION,
    emit: 0.085 * DURATION,
    count: Math.max(1, Math.round(12 * fx.intensity * (calm ? 0.5 : 1))),
    life: [0.22, 0.44],
    from3d: { shape: 'cone', r: washR * 0.34, h: 0.12 * washR, at: [0, 0.1, 0] },
    speed: [2.2 * calmMove, 5.4 * calmMove],
    gravity: 2.6,
    drag: 1.9,
    size: [0.026, 0.052],
    sizeOver: keys([0, 0.2], [0.15, 1], [0.7, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.7, 0.85], [1, 0]),
    aspect: [2.4, 4.4],
    rot: 'velocity',
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0,
  });

  // ---- 8. Slipstream trail: a ribbon along the dive and pull-up path, its tail closing into the head at the end.
  const lag = calm ? 0.17 : 0.27;
  const spanWindow = (u: number): number =>
    lag * ease.smooth(clamp01(u / 0.1)) * (1 - ease.smooth(clamp01((u - 0.82) / 0.18)));
  const trailPoint = (s: number, u: number): [number, number] => {
    const w = spanWindow(u);
    const q = clamp01(u - w + s * w);
    return [xAt(q), yAt(q)];
  };
  fx.ribbon({
    name: 'trail',
    path: trailPoint,
    width: (u: number) => trail * 0.28 * k * ease.outCubic(clamp01(u / 0.12)) * (1 - ease.smooth(clamp01((u - 0.84) / 0.16))),
    taper: (s: number) => 0.22 + 0.78 * Math.pow(s, 0.7),
    color: ['secondary', 'accent', 'primary', 'core'],
    alpha: keys([0, 0], [0.06, 1], [0.84, 1], [1, 0]),
    glow: soft ? 0.62 : 0,
    segments: 28,
  });

  // ---- Camera feel and sound.
  if (!calm) fx.feel({ at: 0.43 * DURATION, shake: 0.1 });
  fx.sound('whoosh', { at: 0.05, volume: 0.42, pitch: 0.88 });
  fx.sound('wind', { at: 0.38 * DURATION, volume: 0.5, pitch: 0.82 });
  fx.sound('rise', { at: 0.46 * DURATION, volume: 0.32, pitch: 1.12 });
}

export default defineEffect({
  id: 'vehicle.drone-tumble-pullup',
  category: 'vehicle',
  title: 'Tumbling drone pull-up',
  use: 'Place at the ground point where a quadcopter loses control, tumbles down and hauls nose-up just above the floor, throwing a burst of dust and grit.',
  find: {
    en: [
      'tumbling drone pulls up low',
      'drone tumble and recovery',
      'quadcopter pulls up near the ground',
      'drone dives and recovers low',
      'fpv drone crash save',
      'rotor wash burst pull up',
    ],
    zh: ['无人机翻滚低空拉起', '四旋翼失控翻滚后拉起', '无人机贴地俯冲拉起', '穿越机坠落拉起', '无人机低空扬尘拉起'],
  },
  events: ['dash'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.5],
  extent: 3,
  extentMax: 3.8,
  kind: 'vapour',
  objects: ['drone'],
  params: {
    span: { default: 2, min: 1.2, max: 2.7, about: 'Half-width of the flight path from where the drone enters to where it climbs out.' },
    dip: { default: 0.42, min: 0.22, max: 0.95, about: 'Lowest height of the pull-up above the floor, in units.' },
    tumbles: { default: 2.2, min: 0.8, max: 3.6, about: 'Full end-over-end rotations before the nose comes up.' },
    size: { default: 1.05, min: 0.72, max: 1.3, about: 'Half-span of the quadcopter airframe in units.' },
    wash: { default: 1.55, min: 0.9, max: 2.3, about: 'Reach of the rotor-wash ring, dust and grit across the floor.' },
    dust: { default: 1, min: 0.25, max: 2, about: 'Amount of kicked-up dust: how many puffs and how thick the low bank is.' },
    debris: { default: 26, min: 8, max: 48, about: 'Number of grit and grass chips thrown off the floor.' },
    trail: { default: 1, min: 0.4, max: 1.8, about: 'Thickness of the slipstream ribbon behind the drone.' },
  },
  variants: {
    hardSave: {
      about: 'A violent triple tumble that barely avoids the floor and blows out a wide ochre cloud.',
      colors: ['#d9a44c', '#8f5326', '#ffe6a3', '#fff8e2'],
      params: { tumbles: 3.3, dip: 0.26, wash: 2.05, dust: 1.7, debris: 40, trail: 1.35 },
      speed: 1.08,
    },
    gentleScout: {
      about: 'A calm single tumble into a high, tidy hover-like pull-up with pale blue air and little dust.',
      colors: ['#7fd4ff', '#2f6fbf', '#d6f3ff', '#ffffff'],
      params: { tumbles: 0.9, dip: 0.7, wash: 1.05, dust: 0.45, debris: 10, trail: 0.55 },
      speed: 0.84,
    },
    nightSparks: {
      about: 'A low neon night skim with a long hot trail, magenta airframe and plenty of sparks and grit.',
      colors: ['#ff4fd8', '#7a2bff', '#ffe26b', '#fff6ff'],
      params: { dip: 0.24, tumbles: 2.8, wash: 1.25, dust: 0.62, debris: 34, trail: 1.55 },
      speed: 1.26,
    },
    bare: {
      about: 'Only the wash, dust bank, grit, sparks and slipstream for games that draw their own drone.',
      objects: false,
      params: { wash: 1.9, dust: 1.55, debris: 36, trail: 1.25 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
