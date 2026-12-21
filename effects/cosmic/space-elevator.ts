import { defineEffect, ease, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { floorScale, spaceClimber } from '../../shapes/space-elevator.ts';

type Param =
  | 'tetherHeight'
  | 'cableWidth'
  | 'cabinSize'
  | 'cabins'
  | 'sway'
  | 'baseRadius'
  | 'ticks'
  | 'stars'
  | 'sparks';

const DURATION = 3;
const RELEASE = 0.5;
const ATTACK = 0.2;
const BASE_Y = 0.22;
const TOP_PAD = 0.34;
const CENTER_Y = 1.85;

function paint(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const H = p.tetherHeight;
  const halfH = H / 2;
  const cableW = p.cableWidth * k;
  const cabin = p.cabinSize * k;
  const baseR = p.baseRadius * k;
  const swayAmp = p.sway * (calm ? 0.35 : 1);
  const swayPhase = fx.rand.angle();
  const pods = Math.max(1, Math.min(3, Math.round(p.cabins)));
  const ticks = Math.max(3, Math.min(12, Math.round(p.ticks)));
  const starRate = Math.max(1, p.stars * fx.intensity * (calm ? 0.55 : 1));
  const sparkRate = Math.max(1, p.sparks * fx.intensity * (calm ? 0.4 : 1));

  // One shared sway path so the cable, floor ticks and cabins ride the same line.
  const cableX = (s: number, u: number): number =>
    swayAmp * Math.sin(Math.PI * Math.min(1, Math.max(0, s))) * Math.sin(TAU * u + swayPhase);
  const close = { size: (u: number): number => Math.max(0, 1 - u), alpha: (u: number): number => Math.max(0, 1 - u) };
  const closeSize = { size: (u: number): number => Math.max(0, 1 - u) };

  // 1. The orbital tether: a thick outer jacket, a bright inner rail and fixed floor ticks that light as the climber passes.
  if (soft) {
    fx.shape(glow, {
      name: 'stars',
      pos: [0, H * 0.64],
      size: [1.25, H * 0.42],
      color: 'secondary',
      color2: 'primary',
      alpha: 0.3,
      glow: 0.5,
      p: { radius: 1, power: 2.4 },
      close,
    });
  }
  fx.ribbon({
    name: 'tether',
    path: (s, u) => [cableX(s, u), s * H],
    head: 1,
    tail: 0,
    segments: 28,
    width: cableW,
    taper: () => 1,
    color: ['secondary', 'primary', 'secondary'],
    glow: soft ? 0.3 : 0.12,
    close,
  });
  fx.ribbon({
    name: 'tether',
    path: (s, u) => [cableX(s, u), s * H],
    head: 1,
    tail: 0,
    segments: 28,
    width: cableW * 0.44,
    taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s),
    color: ['accent', 'core', 'accent'],
    glow: soft ? 0.75 : 0.35,
    close,
  });
  fx.shape(floorScale, {
    name: 'tether',
    pos: [0, halfH],
    size: [0.42, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.4 : 0.15,
    p: {
      ticks,
      climb: (u: number) => (BASE_Y + ease.inOut(u) * (H - BASE_Y - 0.12)) / H,
      gap: Math.max(0.02, (cableW * 0.62 + 0.022) / halfH),
      sway: swayAmp / halfH,
      wave: (u: number) => Math.sin(TAU * u + swayPhase),
      bloom: 1,
    },
    close,
  });

  // 2. The climbing cabins: each fades in at the base, rides the cable up and fades out near the orbital dock.
  for (let i = 0; i < pods; i++) {
    const offset = i / pods;
    const phase = (u: number): number => {
      const v = u + offset;
      return v - Math.floor(v);
    };
    const climb = (u: number): number => ease.inOut(phase(u));
    const podY = (u: number): number => BASE_Y + climb(u) * (H - BASE_Y - 0.12);
    const podAt = (u: number): Vec2 => {
      const y = podY(u);
      return [cableX(y / H, u), y];
    };
    const fade = (u: number): number => {
      const ph = phase(u);
      const edge = ph < 0.06 ? ph / 0.06 : ph > 0.94 ? (1 - ph) / 0.06 : 1;
      return edge * edge * (3 - 2 * edge);
    };
    const lean = (u: number): number => {
      const y = podY(u);
      const s = Math.min(1, y / H);
      const dx = (swayAmp * Math.PI * Math.cos(Math.PI * s) * Math.sin(TAU * u + swayPhase)) / H;
      return -Math.atan(dx);
    };
    fx.shape(spaceClimber, {
      name: 'climber',
      pos: podAt,
      rot: lean,
      size: [cabin * 0.62, cabin],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      alpha: fade,
      glow: soft ? 0.55 : 0.08,
      p: { lit: 1 },
      close,
    });
    // Thruster plume below the cabin: a volume in three.js, an ordinary billow elsewhere.
    fx.volume({
      name: 'exhaust',
      material: 'fire',
      fallback: billow,
      pos: (u: number) => {
        const y = podY(u);
        return [cableX(y / H, u), y - cabin * 1.05] as Vec2;
      },
      size: (u: number) => cabin * 0.72 * (0.72 + 0.28 * Math.sin(TAU * phase(u) + 1.1)),
      thickness: 0.65,
      density: 0.55,
      turbulence: 0.55,
      flow: 1.1,
      alpha: (u: number) => 0.4 * fade(u),
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      p: { age: (u: number) => 0.25 + 0.55 * phase(u), light: (u: number) => 1.1 + 0.5 * Math.sin(TAU * phase(u)) },
      close: { size: close.size, alpha: (u: number) => Math.max(0, 1 - u) },
    });
  }

  // 3. The ground anchor: a solid coping ring on the floor plus a soft pool of light under it.
  fx.mesh({
    name: 'base',
    geometry: 'ring3',
    size: baseR,
    pos: [0, 0, 0],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.7,
    emissive: 0.55,
    close: closeSize,
    fallback: {
      shape: ring,
      spec: {
        size: baseR,
        color: 'primary',
        color2: 'secondary',
        glow: 0.7,
        p: { radius: 0.62, width: 0.14 },
        close,
      },
    },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'base',
      space: 'ground',
      pos: [0, 0.02],
      size: (u: number) => baseR * 2.0 * (0.94 + 0.06 * Math.sin(TAU * u)),
      color: 'secondary',
      color2: 'accent',
      alpha: 0.62,
      glow: 0.7,
      p: { radius: 1, power: 2.2 },
      close,
    });
  }
  fx.shape(ring, {
    name: 'base',
    space: 'ground',
    pos: [0, 0.02],
    size: (u: number) => baseR * (1.18 + 0.55 * u),
    color: 'accent',
    color2: 'primary',
    alpha: (u: number): number => Math.sin(Math.PI * u) * 0.8,
    glow: 0.8,
    p: { radius: 0.6, width: (u: number): number => 0.12 * (1 - 0.5 * u) + 0.02 },
    close,
  });

  // 4. Space backdrop: star motes scattered through the scene's depth, drifting slowly downward as the car climbs.
  fx.field({
    name: 'stars',
    sprite: 'mote',
    rate: starRate,
    life: [1, 1.5],
    from: { shape: 'box', at: [0, H / 2], w: 2.8, h: H + 0.4 },
    depth: 1.4,
    dir: -Math.PI / 2,
    spread: 0.28,
    speed: [0.05, 0.16],
    size: [0.032 * k, 0.08 * k],
    aspect: [0.8, 1.5],
    sizeOver: (u: number): number => 0.8 + 0.2 * Math.sin(Math.PI * u),
    alphaOver: keys([0, 0], [0.16, 1], [0.82, 1], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 1,
    close,
  });

  // 5. Buoyant sparks shed around the anchor, launched in a 3D sphere and drifting upward around the cable.
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    rate: sparkRate,
    life: [0.7, 1.5],
    from: { shape: 'disc', at: [0, 0.3], r: baseR * 0.5 },
    flight: { from3d: { shape: 'sphere', at: [0, 0.3, 0], r: baseR * 0.5 }, tilt: 0.35, dragZ: 1.25, flowZ: calm ? 0 : 0.18 },
    speed: [0.35, 1.1],
    gravity: -0.55,
    drag: 1.25,
    size: [0.022 * k, 0.052 * k],
    aspect: [1.5, 3.0],
    rot: 'velocity',
    sizeOver: (u: number): number => 1 - 0.65 * u,
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 1,
    close,
  });

  fx.sound('hum', { loop: true, volume: 0.26, pitch: 0.62 });
}

export default defineEffect<Param>({
  id: 'cosmic.space-elevator',
  title: 'Space elevator ascent',
  category: 'cosmic',
  use: 'Place the ground anchor where an orbital elevator stands to show a climber cabin riding its tether into space.',
  find: {
    en: [
      'space elevator ascending tether',
      'orbital cable climb',
      'climber car on cable',
      'vertical elevator to space',
      'skyhook ascent',
    ],
    zh: ['太空电梯上升缆绳', '轨道电梯轿厢', '垂直缆索上升', '太空天梯'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.6,
  extentMax: 3.6,
  center: [0, CENTER_Y],
  kind: 'pathpulse',
  objects: ['tether', 'climber', 'base'],
  params: {
    tetherHeight: { default: 3.8, min: 2.8, max: 4.8, about: 'Height of the orbital cable above the ground anchor, in units.' },
    cableWidth: { default: 0.095, min: 0.06, max: 0.14, about: 'Width of the cable jacket in units; the bright inner rail scales with it.' },
    cabinSize: { default: 0.34, min: 0.24, max: 0.46, about: 'Half-height of the climber cabin in units.' },
    cabins: { default: 1, min: 1, max: 3, about: 'Cabins riding the cable at once, spaced along the climb; 1 for a single climber. Rounded to a whole number.' },
    sway: { default: 0.08, min: 0, max: 0.2, about: 'Sideways sway of the cable and cabins in units; 0 holds the tether straight.' },
    baseRadius: { default: 0.62, min: 0.38, max: 0.9, about: 'Radius of the ground anchor ring and its pool of light in units.' },
    ticks: { default: 7, min: 3, max: 12, about: 'Floor ticks marked along the cable; the nearest tick lights as the cabin passes it. Rounded to a whole number.' },
    stars: { default: 90, min: 35, max: 160, about: 'Star motes scattered through the space around the cable.' },
    sparks: { default: 22, min: 8, max: 46, about: 'Sparks shed around the ground anchor each second.' },
  },
  variants: {
    express: {
      about: 'A fast multi-car express: three slim cabins share a tall cable with a dense floor scale.',
      colors: ['#7cf3ff', '#2a6cff', '#d9fbff', '#ffffff'],
      params: { cabins: 3, tetherHeight: 4.3, cableWidth: 0.065, cabinSize: 0.28, ticks: 10, sparks: 34, sway: 0.05 },
    },
    grandLift: {
      about: 'A tall, broad elevator with one wide cabin, strong sway and a large glowing base.',
      speed: 0.8,
      params: { tetherHeight: 4.7, cableWidth: 0.135, cabinSize: 0.45, sway: 0.17, baseRadius: 0.86, ticks: 9, sparks: 18 },
    },
    midnight: {
      about: 'A deep indigo night climb with sparse stars, few floor ticks and a small quiet base.',
      colors: ['#6d7cff', '#1e1b70', '#c8b8ff', '#fff8ff'],
      params: { stars: 40, ticks: 5, sparks: 20, sway: 0.02, baseRadius: 0.48, tetherHeight: 3.4 },
    },
    signalRun: {
      about: 'Twin cabins racing up a bright signal-laden cable with many floor ticks and lively sparks.',
      params: { cabins: 2, ticks: 12, sparks: 42, cableWidth: 0.075, cabinSize: 0.27, sway: 0.12 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
