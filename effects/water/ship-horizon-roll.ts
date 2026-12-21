import { defineEffect, TAU, type Fx } from '../../core/index.ts';
import { rollingSea, seaGlitter, seaSky, shipPort } from '../../shapes/water-ship-horizon-roll.ts';

// Both projections measure the view from the foot of the frame.
const mount = 2.83;

function build(fx: Fx) {
  const { radius, roll, heave, chop, rows, sun, rim, dwell } = fx.p as Record<
    'radius' | 'roll' | 'heave' | 'chop' | 'rows' | 'sun' | 'rim' | 'dwell', number>;
  const phase = fx.rand.next() * TAU;
  const sunX = 0.15 + fx.rand.next() * 0.21;
  const calm = fx.reduced ? 0 : 1;
  const cycle = (u: number) => u * TAU + phase;
  // Bias each turn toward a long, nearly still crest before the next crossing.
  const tilt = (u: number) => {
    const s = Math.sin(cycle(u));
    return roll * calm * s * (1 + dwell * (1 - s * s));
  };
  const lift = (u: number) => heave * calm * Math.sin(2 * cycle(u) + 0.65);
  const wave = (u: number) => phase + calm * 1.8 * Math.sin(2 * cycle(u) - 0.3);
  const view = { roll: tilt, heave: lift };
  const scale = radius * Math.sqrt(fx.intensity);
  // A flat mesh is projected from 30 degrees above the floor. Set the
  // setback once so the projected centre agrees with the upright artwork.
  const setback = 2 * mount * (1 - Math.cos(Math.PI / 6));
  const frame = {
    facing: 'upright' as const, pos: [0, mount, -setback] as const,
    size: scale, glow: 0,
    close: fx.reduced
      ? { p: { aperture: (u: number) => Math.max(0, 1 - 1.35 * u) },
          size: (u: number) => Math.max(0, Math.min(1, 5 - 5.5 * u)) }
      : { size: (u: number) => Math.max(0, 1 - u * 1.2) ** 2 },
  };
  // Two semicircular castings leave an open bore for the rocking sea. The
  // engraved face sits just clear of the bevel, across the join at each lug.
  const thickness = 1.15 * rim;
  for (const side of [-1, 1]) {
    const outline: [number, number][] = [];
    for (const r of [0.814 + rim, 0.814]) {
      for (let j = 0; j <= 20; j++) {
        const a = Math.PI * (r > 0.814 ? j : 20 - j) / 20;
        outline.push([r * Math.cos(a), side * r * Math.sin(a)]);
      }
    }
    fx.mesh({
      name: 'porthole', pos: [0, setback, mount], size: scale, close: { size: frame.close.size },
      geometry: { kind: 'extrude', outline, depth: thickness, bevel: rim * 0.13 },
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, fallback: 'none',
    });
  }
  fx.shape(seaSky, {
    ...frame, name: 'sky', color: 'accent', color2: 'secondary', color3: 'core',
    p: { ...view, sunX, sun, drift: u => 0.095 * calm * Math.sin(cycle(u) + 0.8) },
  });
  // Let the aperture open before the first glint. Offset the phase as well so
  // subsequent cycles stay in sync without pulsing at their boundaries.
  const delay = fx.reduced ? 0 : 0.01;
  const spatial = {
    sprite: 'disc' as const, at: delay * fx.duration, dur: fx.duration, life: fx.duration, alphaOver: 1,
    from: { shape: 'point' as const, at: [0, mount] as const },
    flight: { from3d: { shape: 'sphere' as const, at: [0, mount, -setback] as const, r: 0 } },
    close: { size: (u: number) => Math.max(0, 1 - 10 * u) },
  };
  // Keep the layout stable across loop boundaries, including in the calm build.
  const flecks = Array.from({ length: Math.round(rows * 3) }, () => ({
    phase: fx.rand.angle(), offset: fx.rand.range(-0.12, 0.12), aspect: fx.rand.range(3, 8),
  }));
  // Wisps behind the swell drift with the upper clouds, beyond the farthest glints.
  fx.sprites({
    ...spatial, name: 'sky', color: 'accent', glow: 0, alpha: 0.5,
    count: 4, size: scale * 0.031,
    depthOffset: p => -scale * (0.32 + 0.1 * (p.i + 0.5) / p.n),
    each(p) {
      const u = p.u + delay;
      const a = tilt(u), c = Math.cos(a), s = Math.sin(a);
      const t = (p.i + 0.5) / p.n;
      const x = -0.38 + 0.25 * t + 0.06 * calm * Math.sin(cycle(u) + 0.8);
      const y = 0.32 + 0.07 * Math.sin(t * Math.PI);
      p.x += scale * (x * c - y * s);
      p.y += scale * (lift(u) + x * s + y * c);
      p.rot = a;
      p.aspect = 3 + 3 * t;
    },
  });
  fx.shape(rollingSea, {
    ...frame, name: 'sea', color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...view, chop, phase: wave },
  });
  fx.shape(seaGlitter, {
    ...frame, name: 'reflections', color: 'core', color2: 'primary', color3: 'accent',
    p: { ...view, sunX, rows, phase: wave, shimmer: chop * 1.8 },
  });
  // The broad bands stay in the distant view. Narrow wave lips catch light at
  // successive depths, from just beyond the glass back towards the waterline.
  fx.sprites({
    ...spatial, name: 'reflections', color: 'core', glow: 0.18,
    count: flecks.length, size: scale * 0.014,
    depthOffset: p => scale * (0.42 * (p.i + 0.5) / p.n - 0.32),
    each(p) {
      const u = p.u + delay;
      const a = tilt(u), c = Math.cos(a), s = Math.sin(a);
      const fleck = flecks[p.i % flecks.length]!;
      const ripple = wave(u) + fleck.phase;
      const t = (p.i + 0.5) / p.n;
      const d = 0.19 + 0.32 * t + chop * 0.5 * Math.sin(ripple);
      const x = (p.i % 3 === 0 ? -0.31 : sunX) + fleck.offset + chop * Math.cos(ripple);
      p.x += scale * (x * c + d * s);
      p.y += scale * (lift(u) + x * s - d * c);
      p.rot = a;
      p.aspect = fleck.aspect;
      p.size *= (0.6 + t) * (0.7 + 0.3 * Math.sin(ripple));
    },
  });
  fx.shape(shipPort, {
    ...frame, pos: [0, mount, -setback + scale * thickness * 0.51],
    name: 'porthole', color: 'secondary', color2: 'primary', color3: 'accent', p: { rim },
  });
  fx.sound('rain', { loop: true, volume: 0.16, pitch: 0.64 });
}

export default defineEffect({
  id: 'water.ship-horizon-roll', title: 'Slowly rocking sea horizon', category: 'water',
  use: 'Place at the centre of a ship’s porthole to watch the sea horizon roll with the swell, hiding the frame if the cabin already has one.',
  find: {
    en: ['ship horizon rocking slowly', 'rolling sea horizon', 'ocean sway through a porthole', 'shipboard view', 'boat cabin swell'],
    zh: ['船上海平线缓慢摇晃', '舷窗外的海面', '船舱视角', '海平线起伏'],
  },
  events: ['weather.storm'], timing: 'loop', duration: 6, release: 0.65,
  extent: 3, extentMax: 4, center: [0, mount], kind: 'reflect', objects: ['sky', 'porthole'],
  params: {
    radius: { default: 3, min: 1.8, max: 4, about: 'Outer radius of the shipboard view in units.' },
    roll: { default: 0.24, min: 0.065, max: 0.42, about: 'Maximum port or starboard tilt in radians.' },
    heave: { default: 0.06, min: 0.012, max: 0.13, about: 'Vertical travel of the waterline in window radii.' },
    dwell: { default: 0.2, min: 0.02, max: 0.48, about: 'How long the hull leans before rolling back.' },
    chop: { default: 0.03, min: 0.008, max: 0.065, about: 'Height of the surface ridges and sideways motion of the glints.' },
    rows: { default: 7, min: 4, max: 10, about: 'Number of broken reflection bands per radius.' },
    sun: { default: 0.125, min: 0.06, max: 0.2, about: 'Radius of the low sun relative to the window.' },
    rim: { default: 0.115, min: 0.075, max: 0.155, about: 'Thickness of the fixed porthole and its fasteners.' },
  },
  variants: {
    glassy: { about: 'A sheltered anchorage with a barely drifting horizon and broad reflections.', speed: 0.72,
      colors: ['#49c8c7', '#104964', '#93dbe2', '#fff4bc'], params: { roll: 0.08, heave: 0.018, chop: 0.009, rows: 4 } },
    heavySeas: { about: 'Steep banks of slate water swing past a narrow rim in rough seas.', speed: 1.24,
      colors: ['#418dac', '#182641', '#859bad', '#c9eaf4'], params: { roll: 0.41, heave: 0.12, chop: 0.06, rows: 10, rim: 0.08, sun: 0.07 } },
    sunset: { about: 'A large evening sun rolls over copper water in an unobstructed view.',
      colors: ['#e77851', '#502c60', '#ffad55', '#fff5ba'], params: { sun: 0.195, dwell: 0.42, rows: 6 }, parts: { porthole: { off: true } } },
  },
  build, reduced: build,
});
