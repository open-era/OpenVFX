import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { lookingGlass, mirrorBezel, peelingShade } from '../../shapes/mirror-lift.ts';

// 3D-first: the mirror is a solid prop standing upright in the scene. The drawn glass and bezel are its
// painted front faces, set just in front of the solid slabs. The mirror stays centred where it always was;
// depth goes into z only.
const MIRROR_ASPECT = 1.24;
const OVAL_SEGMENTS = 48;
// Flat hosts draw a solid's silhouette FLAT_H shorter vertically, so outline heights are divided by it and the
// cutout lands exactly on the drawing. Keep the glass slab inside the painted glass's
// opaque area and build the bezel as a ring band whose flat cap is only the opaque part of the painted
// bezel, so no solid silhouette leaks through the soft edge of the drawn artwork in 2D.
const FLAT_H = Math.sqrt(0.75);
const GLASS_INSET = 0.86;
const BEZEL_OUTER = 0.835;
const BEZEL_INNER = 0.825;

// Extruded oval glass slab matching the drawn glass oval (uv radius 0.786 of the half-size).
function glassSolid() {
  const outline: [number, number][] = [];
  for (let i = 0; i < OVAL_SEGMENTS; i++) {
    const t = (i * TAU) / OVAL_SEGMENTS;
    outline.push([0.786 * GLASS_INSET * Math.cos(t), 0.786 * MIRROR_ASPECT * GLASS_INSET * Math.sin(t) / FLAT_H]);
  }
  return { kind: 'extrude' as const, outline, depth: 0.2, bevel: 0.02 };
}

// Solid oval bezel ring around the glass. A simple concave outline (annulus cut open by a narrow
// radial gap on the far side) extrudes to a thick ring whose 2D cap is only the band itself.
function bezelSolid() {
  const gap = 0.02;
  const start = Math.PI + gap * 0.5, sweep = TAU - gap;
  const outline: [number, number][] = [];
  const at = (r: number, t: number): [number, number] => [r * Math.cos(t), r * MIRROR_ASPECT * Math.sin(t) / FLAT_H];
  for (let i = 0; i <= OVAL_SEGMENTS; i++) outline.push(at(BEZEL_OUTER, start + (sweep * i) / OVAL_SEGMENTS));
  for (let i = OVAL_SEGMENTS; i >= 0; i--) outline.push(at(BEZEL_INNER, start + (sweep * i) / OVAL_SEGMENTS));
  return { kind: 'extrude' as const, outline, depth: 0.34, bevel: 0.002 };
}

const GLASS_SOLID = glassSolid();
const BEZEL_SOLID = bezelSolid();

function reflect(fx: Fx, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const count = Math.round(p.count!);
  const start = fx.rand.next() * TAU;
  const show = keys([0, 0], [0.07, 0.82], [0.15, 1], [0.71, 1], [0.8, 0.92], [0.95, 0]);
  const rock = (u: number) => calm ? 0 : Math.sin(u * p.beats! * TAU);
  const tilt = (u: number) => p.tilt! * rock(u);
  const width = (u: number) => p.radius! * k * show(u);
  const height = (u: number) => width(u) * 1.24;
  // The solid shrinks a little faster than the painted faces on the way in and out, so it stays inside them.
  const solidSize = (u: number) => width(u) * Math.sqrt(show(u));

  // Solid mirror body and bezel standing upright in space; the painted faces ride just in front.
  fx.mesh({
    name: 'glassBody', dur: fx.duration, geometry: GLASS_SOLID, size: solidSize,
    tilt: (u: number) => -tilt(u), pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0, variation: 0,
    fallback: 'none',
  });
  fx.mesh({
    name: 'bezelBody', dur: fx.duration, geometry: BEZEL_SOLID, size: solidSize,
    tilt: (u: number) => -tilt(u), pos: [0, 0, 0],
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.7, emissive: 0, variation: 0,
    fallback: 'none',
  });
  fx.shape(lookingGlass, {
    name: 'glass', dur: fx.duration, size: [width, height], rot: tilt,
    facing: 'upright', pos: (u: number): Vec3 => [0, 0, 0.1 * width(u) + 0.008],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { sweep: u => -0.36 + (calm ? 0 : (u - 0.4) * 0.86 + 0.64 * tilt(u)) },
  });
  fx.shape(mirrorBezel, {
    name: 'frame', dur: fx.duration, size: [width, height], rot: tilt,
    facing: 'upright', pos: (u: number): Vec3 => [0, 0, 0.17 * width(u) + 0.012],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { rim: p.rim! },
  });

  // The root rides the glass at first. As each shade peels off, its head
  // keeps the lateral impulse but its tail lags behind the turning frame.
  for (let i = 0; i < count; i++) {
    const lane = count === 1 ? 0 : (2 * i / (count - 1) - 1);
    const phase = start + i * 2.4;
    const delay = 0.1 + 0.14 * Math.abs(lane) + 0.05 * fx.rand.next();
    const span = 0.91 - delay + 0.04 * fx.rand.next();
    const clock = (u: number) => delay + span * u;
    const lift = (u: number) => {
      const t = Math.min(1, u * 1.12);
      return t * t * (3 - 2 * t);
    };
    const envelope = keys([0, 0], [0.16, 0.82], [0.32, 1], [0.72, 1], [0.85, 0.8], [0.97, 0]);
    const breadth = k * p.size! * (1 - 0.09 * Math.abs(lane)) * Math.min(1.25, 3.2 / count);
    const sx = (u: number) => breadth * envelope(u);
    const sy = (u: number) => sx(u) * (1.1 + (calm ? 0.32 : 0.85 * Math.sin(Math.PI * u)));
    // Each shade stands upright on its own depth lane and turns slightly away from the glass, so the
    // card is a real plane in the scene rather than a billboard; only its depth changes in 3D.
    const yaw = calm ? 0 : lane * 0.26;
    const facing: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
    fx.shape(peelingShade, {
      name: 'shadows', at: delay * fx.duration, dur: span * fx.duration,
      size: [sx, sy],
      facing,
      pos: (u: number): Vec3 => {
        const t = clock(u);
        const rise = lift(u);
        const angle = tilt(t);
        const x = p.radius! * lane * (0.39 + p.spread! * rise);
        const y = p.radius! * (0.05 - 0.32 * Math.abs(lane));
        const sway = calm ? 0 : 0.1 * Math.sin(phase + TAU * u) + 0.52 * angle;
        // They peel off the glass face and drift out toward the viewer; outer lanes fan apart in depth.
        const z = k * (0.17 * p.radius! + rise * (0.34 + 0.28 * lane));
        return [k * (x * Math.cos(angle) - y * Math.sin(angle) - sway),
          k * (y * Math.cos(angle) + x * Math.sin(angle) + p.lift! * (calm ? 0.28 + 0.3 * rise : rise)),
          z];
      },
      rot: u => tilt(clock(u)) * 0.64 - lane * 0.22 * lift(u),
      color: fx.recoloured('shadows') ? 'secondary' : 'dark', color2: 'accent', color3: 'core', glow: 0,
      p: { phase: u => phase + (calm ? 0 : 6 * u), curl: calm ? 0.08 : 0.29, stretch: u => 1.1 + (calm ? 0.32 : 0.85 * Math.sin(Math.PI * u)) },
    });
  }
  fx.sound('rise', { at: 0.12 * fx.duration, volume: 0.55 });
}

export default defineEffect({
  id: 'shadow.mirror-lift',
  title: 'Shadows lifting from a mirror',
  category: 'shadow',
  use: 'Place at the centre of a haunted mirror as the reflections pull loose and float away.',
  find: {
    en: ['shadows lifting from mirror', 'haunted looking glass', 'reflections peeling away', 'mirror wraiths rising'],
    zh: ['镜中黑影升起', '幽灵脱离镜面', '魔镜鬼影', '倒影浮出镜子'],
  },
  events: ['spawn.enemy'],
  timing: 'once', duration: 2.4,
  center: [0, 0.52], extent: 2, extentMax: 2.55,
  kind: 'shadow', objects: ['glass', 'frame'],
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of shadows released by the glass.' },
    radius: { default: 1.18, min: 0.88, max: 1.42, about: 'Half width of the mirror and spacing of the reflections.' },
    rim: { default: 0.115, min: 0.065, max: 0.165, about: 'Thickness of the bevel around the glass.' },
    size: { default: 0.44, min: 0.32, max: 0.56, about: 'Breadth of each shadow before its tail stretches.' },
    lift: { default: 1.92, min: 1.18, max: 2.47, about: 'Distance the shadows lift above their starting reflections.' },
    spread: { default: 0.48, min: 0.18, max: 0.82, about: 'How far the outer shadows fan out as they rise.' },
    tilt: { default: 0.13, min: 0, max: 0.64, about: 'Rocking angle in radians, or 0 for an upright mirror.' },
    beats: { default: 1.4, min: 0.6, max: 4, about: 'Number of swings during the release.' },
  },
  variants: {
    pendulum: {
      about: 'The mirror tilts in time with a pair of swinging shadows for a rhythmic puzzle.',
      params: { tilt: 0.61, beats: 3, count: 2, lift: 1.25, spread: 0.24 },
    },
    loneWatcher: {
      about: 'A single broad shade climbs slowly from a still violet mirror for a quiet haunting.',
      params: { count: 1, tilt: 0, size: 0.56, rim: 0.16 }, speed: 0.78,
      colors: ['#ac8cec', '#24153f', '#df94fc', '#fff8dd'],
    },
    swarm: {
      about: 'Five small shades scatter quickly from a wide green mirror as a seal breaks.',
      params: { count: 5, spread: 0.81, radius: 1.39, size: 0.38, lift: 2.3 }, speed: 1.35,
      colors: ['#56dca7', '#142637', '#f0bc74', '#ddfffb'],
    },
    ceilingLeap: {
      about: 'A single dark shade springs straight up from a narrow pale upright mirror as if leaping to the ceiling.',
      params: { count: 1, tilt: 0, lift: 2.47, size: 0.54, radius: 0.9, rim: 0.07 }, speed: 1.55,
      colors: ['#cdeeff', '#0e1b2e', '#fff0b0', '#f2fbff'],
    },
    statueShadow: {
      about: 'A single dark shade peels off a carved stone slab and swings away like a statue shadow walking off its plinth.',
      params: { count: 1, radius: 1.1, rim: 0.155, size: 0.53, lift: 1.95, spread: 0.52, tilt: 0.56, beats: 0.85 }, speed: 0.9,
      colors: ['#b3ada0', '#33312c', '#d6cfbf', '#fff6df'],
    },
    floatingMirror: {
      about: 'A pale blue mirror hovers above the lake surface while dark water shades lift away from its glass.',
      params: { count: 2, radius: 0.96, lift: 1.24, spread: 0.48, tilt: 0, size: 0.44, rim: 0.12 },
      speed: 0.86,
      colors: ['#a6e1ff', '#0f3349', '#6fd8c8', '#f2fdff'],
      parts: {
        glassBody: { offset: [0, 1] },
        bezelBody: { offset: [0, 1] },
        glass: { offset: [0, 1] },
        frame: { offset: [0, 1] },
        shadows: { offset: [0, 1] },
      },
    },
  },
  build(fx) { reflect(fx, false); },
  reduced(fx) { reflect(fx, true); },
});
