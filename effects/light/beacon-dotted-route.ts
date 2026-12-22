import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { beaconSpill, dottedRoute } from '../../shapes/beacon-dotted-route.ts';

type Params =
  | 'radius' | 'turns' | 'trail' | 'beamWidth' | 'dots' | 'span' | 'route' | 'wander' | 'height' | 'dotSize';

const PERIOD = 4;
const TAU = Math.PI * 2;
/** Endings: hold for a moment, then shrink and fade everything shut before the release ends. */
const SHUT = keys([0, 1], [0.4, 1], [0.8, 0], [1, 0]);

function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, turns, trail, beamWidth, dots, span, route, wander, height, dotSize } = fx.p;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;
  const whole = Math.max(1, Math.round(turns));
  const n = Math.max(1, Math.round(dots));
  const start = fx.rand.angle();
  const dir = fx.rand.sign();
  const spanRad = span * TAU;
  const trailRad = trail * TAU;
  const phase = start - dir * 0.35;
  const mid = start + spanRad * 0.5;
  const sway = 0.72 + 0.12 * whole;
  // Beam direction on the floor, radians: whole turns per cycle, or a gentle sway over the route in reduced motion.
  const angle = (u: number): number => (calm ? mid + sway * Math.sin(TAU * u) : phase + dir * TAU * whole * u);
  const routeR = radius * route;
  const apex = height * 0.84;
  const poolR = 0.16 * radius;
  // Each floor shape's quad half-size holds its furthest light, and the shaders take lengths as shares of it.
  const spillHalf = radius * 1.25;
  const routeHalf = routeR + dotSize * 3.6 + 0.05;

  // ---- The beacon: a turned lantern post standing on the floor, its globe and the light it casts.
  fx.mesh({
    name: 'lamp',
    geometry: {
      kind: 'lathe',
      segments: 16,
      profile: [
        [0.34, 0.0], [0.34, 0.05], [0.26, 0.085], [0.15, 0.16], [0.10, 0.4], [0.115, 0.54],
        [0.19, 0.585], [0.235, 0.63], [0.235, 0.665], [0.20, 0.68], [0.16, 0.70],
      ],
    },
    size: height,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.75, emissive: 0.26, fallback: 'none',
    close: { size: SHUT, alpha: SHUT },
  });
  fx.shape(disc, {
    name: 'lamp',
    pos: [0, apex, 0],
    size: height * 0.30,
    color: 'accent', color2: 'core',
    p: { radius: u => 0.62 + 0.04 * Math.cos(TAU * (calm ? 1 : whole) * u), hole: -0.2, bloom: 0.8 },
    glow: 0.85,
    close: { size: SHUT, alpha: SHUT },
  });
  fx.light({
    name: 'lamp',
    pos: [0, apex],
    color: 'primary',
    radius: radius * 1.05,
    intensity: u => 0.85 + 0.15 * Math.cos(TAU * (calm ? 1 : whole) * u),
    close: { alpha: SHUT },
  });

  // ---- The beam: a 3D shaft from the globe down to the floor, its [x, y, z] path turning with the beam.
  fx.ribbon({
    name: 'beam',
    space: 'ground',
    segments: 10,
    path: (s, u) => {
      const a = angle(u);
      const r = radius * s;
      return [Math.cos(a) * r, Math.sin(a) * r, apex * (1 - s)];
    },
    width: beamWidth * 0.9,
    taper: s => 0.14 + 0.86 * s,
    color: ['core', 'primary', 'accent'],
    glow: 0.6,
    alpha: flat ? 1 : 0.6,
    close: { size: SHUT, alpha: SHUT },
  });

  // ---- The spill: the light the beam throws across the floor, a swept wedge and the pool where it lands.
  fx.shape(beaconSpill, {
    name: 'spill',
    space: 'ground',
    pos: [0, 0, 0],
    size: spillHalf,
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { beam: angle, reach: radius / spillHalf, trail: trailRad, hub: (height * 0.4) / spillHalf, pool: poolR / spillHalf, solid },
    glow: 0.55,
    close: { size: SHUT, alpha: SHUT },
  });

  // ---- The dotted route: dots bowed round the beacon that flare as the beam sweeps over them.
  fx.shape(dottedRoute, {
    name: 'route',
    space: 'ground',
    pos: [0, 0, 0],
    size: routeHalf,
    color: 'secondary', color2: 'accent', color3: 'core',
    p: { beam: angle, dots: n, span: spanRad, radius: routeR / routeHalf, wander, dot: dotSize / routeHalf, trail: trailRad, start, solid },
    glow: 0.8,
    close: { size: SHUT, alpha: SHUT },
  });

  // ---- The motes: dust hanging in the air around the lamp, spread through space.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    rate: 34 * fx.intensity,
    life: [0.5, 1],
    from3d: { shape: 'sphere', r: 0.45, at: [0, apex, 0] },
    speed: [0.1, 0.4],
    drag: 2.6,
    gravity: -0.2,
    flow: { strength: 0.1, scale: 0.45, scroll: 0.8, z: 0.08 },
    size: [0.022, 0.05],
    sizeOver: u => 1 - 0.35 * u,
    alphaOver: fade(0.15, 0.4),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
    close: { size: SHUT, alpha: SHUT },
  });

  fx.sound('sweep', { volume: 0.26, pitch: calm ? 0.75 : 0.9, loop: true });
}

export default defineEffect({
  id: 'light.beacon-dotted-route',
  title: 'Beacon dotted route',
  category: 'light',
  use: 'Place at a floor beacon where a route or objective is marked: a rotating beam sweeps the floor and lights each dot of the dotted path as it crosses it.',
  find: {
    en: ['rotating beam highlights dotted path', 'dotted route beacon', 'rotating beam dotted path', 'beacon sweeping dotted route',
      'searchlight over dotted track', 'beam lit dots path', 'lighted dotted trail', 'sweeping beacon path marker'],
    zh: ['旋转光束点亮虚线路径', '信标扫过点状路径', '旋转探照灯点亮路径', '虚线路径高亮光束', '光束点亮路径点'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  extent: 2.75,
  extentMax: 3.9,
  kind: 'lightcast',
  objects: ['lamp'],
  elemental: true,
  params: {
    radius: { default: 2.1, min: 1.5, max: 3.0, about: 'Reach of the beam on the floor, in units.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole turns the beam makes each cycle.' },
    trail: { default: 0.26, min: 0.07, max: 0.62, about: 'Length of the swept light behind the beam as a share of a turn.' },
    beamWidth: { default: 0.9, min: 0.4, max: 1.8, about: 'Width of the beam shaft where it meets the floor, in units.' },
    dots: { default: 12, min: 6, max: 16, about: 'Number of dots along the route; rounded to a whole number.' },
    span: { default: 0.68, min: 0.35, max: 0.92, about: 'Angular length of the dotted route as a share of a turn.' },
    route: { default: 0.74, min: 0.42, max: 0.94, about: 'Distance of the route from the beacon as a share of the beam reach.' },
    wander: { default: 0.22, min: 0, max: 0.5, about: 'How far the route bows inward toward the beacon as a share of its radius; 0 for a plain arc.' },
    height: { default: 1.25, min: 0.75, max: 1.75, about: 'Height of the beacon lantern and the beam apex, in units.' },
    dotSize: { default: 0.1, min: 0.06, max: 0.16, about: 'Radius of each dot on the route, in units.' },
  },
  variants: {
    amberWatch: {
      about: 'An amber harbour beacon sweeps twice a turn over a shorter trailing glow and a fuller route.',
      colors: ['#ffb03a', '#8a3c12', '#fff3cf', '#ffd27a'],
      params: { turns: 2, trail: 0.16, span: 0.82 },
    },
    wideSlow: {
      about: 'A broad slow cyan fan paints the whole route with a long afterglow and a wider beam.',
      colors: ['#6fe8ff', '#1b5f8f', '#e8fbff', '#3cc9ff'],
      speed: 0.8,
      params: { trail: 0.58, beamWidth: 1.7, dots: 16, span: 0.9, radius: 2.4 },
    },
    thinScan: {
      about: 'A thin fast white beam snaps round a small tight route with few, crisp dots.',
      colors: ['#f4f7ff', '#8b93a8', '#ffffff', '#cfd9ff'],
      params: { turns: 3, trail: 0.09, beamWidth: 0.45, dotSize: 0.07, dots: 8, radius: 1.7, span: 0.45, route: 0.6 },
    },
    bare: {
      about: 'Only the rotating beam, its floor light and the dotted route, with the beacon post hidden over the game\'s own prop.',
      colors: ['#9dff7a', '#2f7a3a', '#f4ffe9', '#c8ff9e'],
      params: { trail: 0.34, dots: 14 },
      parts: { lamp: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
