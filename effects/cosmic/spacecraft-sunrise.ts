import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import {
  bandedWorld, orbitalProbe, probeDish, probeHull, probeMast, probeWing, solarCross, worldSolid,
} from '../../shapes/spacecraft-sunrise.ts';

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

// 3D-first: the spacecraft, its world and the orbital trail stand in space above the floor. The flat host reads a
// ground layer as (x, height, -y) in space, so the whole scene is lifted by HEIGHT and carried on a horizontal ring
// at RING height around the world, one world-space point per drawn point: the painted faces stand upright on that
// ring, the orbit and wake ribbons run round it, the banded world is a turned sphere whose painted face sits in
// front of it at the same centre, and the probe is a set of extruded and turned solids riding the same ring.
const HEIGHT = 1.7;
/** Height of the ring plane in effect units: 0.5 / cos 30 so the flat 30 degree floor view maps it back to 2D y 0. */
const RING = HEIGHT / Math.sqrt(3);
// The probe's rail is a far-off centre: radius and rot carry it round its orbit while its facing stays square to
// the camera, so its solids stand upright and roll exactly as the painted face does.
const RAIL = -120;
const WING_R = probeWing(1);
const WING_L = probeWing(-1);

function flight(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, tilt, depth, craft, planet, cells, flare, crossing, travel, wake } = fx.p as Record<
      'radius' | 'tilt' | 'depth' | 'craft' | 'planet' | 'cells' | 'flare' | 'crossing' | 'travel' | 'wake', number>;
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const phase = fx.rand.angle();
    const bank = (fx.rand.next() - 0.5) * 0.36;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const life = (u: number) => smooth(u / 0.125) * smooth((0.96 - u) / 0.21);
    const pass = (u: number) => smooth((u - 0.04) / 0.12) * smooth((0.91 - u) / 0.17);
    const sun = (u: number) => smooth((u - crossing + 0.2) / 0.22);
    const peak = (u: number) => Math.exp(-(((u - crossing) / (calm ? 0.15 : 0.087)) ** 2));
    const angle = (u: number) => (u - crossing) * (calm ? 0.65 : travel) + 0.16;
    function orbit(a: number): [number, number] {
      const x = radius * k * Math.cos(a), y = radius * k * depth * Math.sin(a);
      return [c * x - s * y, s * x + c * y];
    }
    const pos = (u: number) => orbit(angle(u));
    const roll = (u: number) => tilt + bank + 0.36 * Math.sin(angle(u) - 0.45);
    const span = (u: number) => craft * k * pass(u) * (1 - 0.15 * Math.sin(angle(u)));
    const flat = fx.look.solid > 0;
    const base: Role = fx.look.backdrop === 'light' ? 'light' : 'ink';
    // Solids take the backdrop role so their flat silhouettes vanish under the glowing painted faces; when a game
    // recolours the part they take the theme's reachable roles instead, so every colour reaches the solid too.
    const recolourP = fx.recoloured('planet');
    const recolourC = fx.recoloured('spacecraft');
    const planetRadius = (u: number) => 0.91 * planet * k * life(u);
    /** A point of the scene in ground-space shape axes: [right, away (=-depth), height]. */
    const onRing = (x: number, y: number): [number, number, number] => [x, HEIGHT + y, RING];
    const orbit3 = (a: number): [number, number, number] => {
      const [x, y] = orbit(a);
      return onRing(x, y);
    };
    const trackWidth = (u: number) => (flat ? 0.082 : 0.07) * k * life(u);
    // Solids first, under the glowing painted layers they back, so the flat sheet composites them the same way.
    fx.mesh({ name: 'planet', dur, geometry: worldSolid, size: planetRadius, pos: onRing(0, 0), variation: 0,
      color: recolourP ? 'secondary' : base, color2: recolourP ? 'primary' : base,
      color3: recolourP ? 'accent' : 'primary', rim: 1.1, emissive: 0.14, fallback: 'none' });
    const solidCraft = {
      name: 'spacecraft', dur, size: (u: number) => span(u), pos: [RAIL, HEIGHT, RING] as const,
      radius: (u: number) => { const [x, y] = pos(u); return Math.hypot(x - RAIL, 2 * y); },
      rot: (u: number) => { const [x, y] = pos(u); return Math.atan2(2 * y, x - RAIL); },
      tilt: (u: number) => -roll(u), variation: 0,
      color: (recolourC ? 'primary' : base) as Role, color2: (recolourC ? 'secondary' : base) as Role,
      color3: (recolourC ? 'accent' : 'primary') as Role, rim: 1.6, emissive: 0.2, fallback: 'none' as const,
    };
    fx.mesh({ ...solidCraft, geometry: probeHull });
    fx.mesh({ ...solidCraft, geometry: WING_R, rim: 1.8, emissive: 0.16 });
    fx.mesh({ ...solidCraft, geometry: WING_L, rim: 1.8, emissive: 0.16 });
    fx.mesh({ ...solidCraft, geometry: probeMast });
    fx.mesh({ ...solidCraft, geometry: probeDish });
    fx.ribbon({ name: 'orbit', space: 'ground', dur, segments: 88, path: t => orbit3(TAU * t),
      width: trackWidth, alpha: life, taper: () => 1, color: ['accent', 'secondary', 'primary', 'accent'], glow: 0.22 });
    // The banded world as a turned sphere solid, with its painted face upright at the sphere's centre.
    fx.shape(bandedWorld, { name: 'planet', space: 'ground', facing: 'upright', dur,
      pos: onRing(0, 0), size: u => planet * k * life(u), rot: tilt - 0.49,
      color: 'secondary', color2: 'primary', color3: 'accent', p: { drift: u => phase + (calm ? 0 : 1.75 * u) } });
    fx.ribbon({ name: 'wake', space: 'ground', dur, alpha: pass, segments: 44,
      path: (t, u) => orbit3(angle(u) - wake * (1 - t) * (calm ? 0.46 : 1)),
      width: u => k * pass(u) * (0.115 + 0.065 * sun(u)), taper: t => t * (2 - t),
      color: ['secondary', 'accent', 'core'], glow: 0.68 });
    if (!flat) {
      fx.shape(glow, { name: 'sunlight', space: 'ground', facing: 'camera', dur,
        pos: u => { const [x, y] = pos(u); return onRing(x, y); },
        size: u => k * pass(u) * flare * (0.43 + peak(u)),
        color: 'primary', alpha: u => 0.62 * sun(u) + 0.27 * peak(u), glow: 0.85 });
    }
    // The painted probe card is the artwork of the flat sheet; in space the solids carry the craft, so the card
    // sits under the floor there and only the lit body shows.
    fx.shape(orbitalProbe, { name: 'spacecraft', space: 'ground', facing: 'upright', dur,
      pos: u => { const [x, y] = pos(u); return [x, HEIGHT + y, -5]; },
      size: u => 1.23 * span(u), rot: roll,
      color: 'secondary', color2: 'primary', color3: 'core',
      p: { sun, cells: Math.round(cells), sweep: u => 2.5 * smooth((u - crossing + 0.16) / 0.29) - 1.25 } });
    // The glint walks across the glass, then rests briefly on the outer frame.
    function reflection(u: number): [number, number] {
      const [x, y] = pos(u);
      const dx = span(u) * (1.5 * smooth((u - crossing + 0.16) / 0.29) - 0.75);
      return [x + dx * Math.cos(roll(u)), y + dx * Math.sin(roll(u))];
    }
    fx.shape(solarCross, { name: 'sunlight', space: 'ground', facing: 'camera', dur,
      pos: u => { const [x, y] = reflection(u); return onRing(x, y); },
      rot: u => 0.17 + 0.09 * sun(u),
      size: u => k * flare * pass(u) * (0.12 * sun(u) + (calm ? 0.38 : 0.89) * peak(u)),
      color: 'core', color2: 'accent', glow: 0.84, p: { waist: flat ? 0.24 : 0.17 } });
    fx.sound('hit', { at: crossing * dur, volume: 0.13, pitch: 1.8 });
  };
}

export default defineEffect({
  id: 'cosmic.spacecraft-sunrise',
  title: 'Orbiting spacecraft brightens',
  category: 'cosmic',
  use: 'Place at the centre of a star map orbit when a satellite emerges from shadow and catches the sun.',
  find: {
    en: ['orbiting spacecraft brightens', 'satellite glint', 'solar panel reflection', 'orbiter leaving eclipse', 'spaceship in sunlight'],
    zh: ['环绕行星的航天器变亮', '卫星闪光', '太阳能板反光', '飞船飞出阴影', '卫星轨道'],
  },
  events: ['spawn'], timing: 'once', duration: 2.8,
  center: [0, HEIGHT], extent: 3.1, extentMax: 4.15, kind: 'orbit', objects: ['planet', 'spacecraft'],
  params: {
    radius: { default: 1.94, min: 1.62, max: 2.4, about: 'Semi-major axis of the orbital path.' },
    tilt: { default: 0.33, min: -0.65, max: 0.83, about: 'Angle of the entire orbit in radians.' },
    depth: { default: 0.58, min: 0.42, max: 0.92, about: 'Ratio of the short axis to the long axis.' },
    craft: { default: 0.85, min: 0.58, max: 1.1, about: 'Half span of the spacecraft with deployed panels.' },
    planet: { default: 0.79, min: 0.48, max: 0.98, about: 'Radius of the banded world at the focus of the pass.' },
    cells: { default: 3, min: 2, max: 6, about: 'Number of photovoltaic columns across each wing.' },
    flare: { default: 0.95, min: 0.55, max: 1.22, about: 'Reach of the sunlight reflected from the arrays.' },
    crossing: { default: 0.52, min: 0.37, max: 0.66, about: 'Fraction of the pass at which the spacecraft catches the sun.' },
    travel: { default: 5.8, min: 3.8, max: 7.3, about: 'Angle in radians travelled during the pass.' },
    wake: { default: 1.75, min: 0.78, max: 3.1, about: 'Length of the bright trailing arc in radians.' },
  },
  variants: {
    dawn: { about: 'A slow gold sunrise over a near-circular violet orbit.', colors: ['#ffbc52', '#654294', '#fd6948', '#fff4cc'],
      speed: 0.76, params: { depth: 0.88, tilt: -0.5, flare: 1.2, crossing: 0.61 } },
    scoutingProbe: { about: 'A tiny cyan scout cuts a long arc on a fast low pass.', speed: 1.36,
      colors: ['#3edaff', '#254abc', '#73ffba', '#eeffff'], params: { craft: 0.62, travel: 7.1, wake: 2.95, depth: 0.46, tilt: -0.28 } },
    deepSpace: { about: 'A wide silver array glints in open space without a planet or orbit guide.',
      parts: { planet: { off: true }, orbit: { off: true } }, params: { craft: 1.09, radius: 1.65, tilt: 0.78, cells: 5 },
      colors: ['#adc4ff', '#6651ae', '#ff7dcd', '#ffffff'] },
  },
  build: flight(false), reduced: flight(true),
});
