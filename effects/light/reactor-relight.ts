import { defineEffect, TAU } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { fluxFront, ignitionRail, poleShoes } from '../../shapes/reactor-relight.ts';

/** Turned steel containment drum beneath the pole shoes (24 segments, 144 triangles = 432 vertices). */
const REACTOR_BASE = {
  kind: 'lathe' as const,
  segments: 24,
  profile: [
    [0, 0],
    [0.86, 0],
    [0.86, 0.11],
    [0.81, 0.16],
    [0, 0.16],
  ] as readonly (readonly [number, number])[],
};

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'light.reactor-relight', category: 'light', title: 'Reactor relight',
  use: 'Play at the centre of a dormant reactor when its rim catches and the core comes back online.',
  find: {
    en: ['eclipsed reactor relights from rim', 'reactor restart', 'inward ignition wave', 'dark core rekindles', 'fusion engine power up'],
    zh: ['反应堆从边缘重新点亮', '核心重启', '聚变点火', '向内汇聚的能量环'],
  },
  events: ['charge.release', 'pickup.powerup'], elemental: true,
  timing: 'once', duration: 1.65, extent: 1.95, extentMax: 2.85,
  kind: 'glow', objects: ['housing'],
  params: {
    radius: { default: 1.55, min: 0.9, max: 2.1, about: 'Half-width of the reactor assembly in scene units.' },
    poles: { default: 10, min: 6, max: 16, about: 'Number of magnetic contacts feeding the core.' },
    band: { default: 0.083, min: 0.04, max: 0.14, about: 'Thickness of the ignition rail relative to the housing.' },
    sweep: { default: 0.4, min: 0.24, max: 0.5, about: 'Seconds for the two ignition arcs to meet.' },
    travel: { default: 0.43, min: 0.3, max: 0.51, about: 'Seconds for the lit edge to reach the axis.' },
    twist: { default: 0.73, min: -1.25, max: 1.55, about: 'Bend of the plasma channels, with negative values reversing the curl.' },
    reach: { default: 1.17, min: 0.91, max: 1.32, about: 'Radius of the pulse at ignition in assembly radii.' },
  },
  variants: {
    coldStart: { about: 'A slow blue restart with broad contacts and a narrow pilot arc.', colors: ['#48cfff', '#32459c', '#72ffe1'], params: { poles: 6, sweep: 0.5, band: 0.05, travel: 0.51 }, speed: 0.8 },
    overdrive: { about: 'A dense orange coil snaps on with a wide outgoing pulse.', colors: ['#ff742f', '#a51949', '#ffda46'], params: { poles: 16, band: 0.13, sweep: 0.24, travel: 0.3, reach: 1.32 }, speed: 1.25 },
    bareFlux: { about: 'A reverse spiral of exposed plasma for a reactor with its own casing.', parts: { housing: { off: true } }, params: { twist: -1.25, poles: 8, band: 0.11 } },
  },
  build(fx) {
    const { radius, poles, band, sweep, travel, twist, reach } = fx.p as Record<'radius' | 'poles' | 'band' | 'sweep' | 'travel' | 'twist' | 'reach', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const rot = fx.rand.angle();
    const count = Math.round(poles);
    const start = 0.15;
    const inward = start + sweep + 0.04;
    const ignition = inward + travel * 0.84;
    const end = 1.55;
    // Every layer uses the same clock for the shared contraction after the restart.
    const envelope = (t: number) => R * (1 - smooth((t - 1.23) / (end - 1.23)));
    const charge = (t: number) => -0.055 + 1.13 * smooth((t - start) / sweep);
    const housingSize = (u: number) => envelope(u * end) * (0.84 + 0.16 * smooth(u * end / start));
    const rimSize = (u: number) => envelope(start + u * (end - start));
    const plasmaSize = (u: number) => envelope(inward + u * (end - inward));
    const emitEnv = (u: number) => envelope(ignition + u * (end - ignition));
    fx.mesh({
      name: 'housing', dur: end, rot, geometry: REACTOR_BASE, size: housingSize,
      variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0.08, rim: 0.45,
      fallback: 'none',
    });
    fx.shape(poleShoes, {
      name: 'housing', dur: end, space: 'ground', pos: u => [0, 0, 0.164 * housingSize(u)], rot, size: housingSize,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { poles: count, sweep: u => charge(u * end), power: u => smooth((u * end - inward) / travel) },
    });
    fx.shape(ignitionRail, {
      name: 'rim', at: start, dur: end - start, space: 'ground', pos: u => [0, 0, 0.178 * rimSize(u)], rot, size: rimSize,
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.56,
      p: { sweep: u => charge(start + u * (end - start)), band },
    });
    fx.shape(fluxFront, {
      name: 'plasma', at: inward, dur: end - inward, space: 'ground', pos: u => [0, 0, 0.192 * plasmaSize(u)], rot, size: plasmaSize,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.22,
      p: { poles: count, twist, progress: u => smooth(u * (end - inward) / travel),
        heat: u => smooth((inward + u * (end - inward) - ignition + 0.035) / 0.13) },
    });
    fx.shape(disc, {
      name: 'emitter', at: ignition, dur: end - ignition, space: 'ground', pos: u => [0, 0, 0.215 * emitEnv(u)],
      size: u => emitEnv(u) * smooth(u * (end - ignition) / 0.08) * (0.17 + 0.055 * (1 - u) ** 3),
      color: 'primary', color2: 'primary', glow: 0.43, p: { radius: 0.8, hole: -0.1 },
    });
    fx.shape(ring, {
      name: 'pulse', at: ignition, dur: 0.34, space: 'ground', pos: [0, 0, 0.23 * R], size: R * reach, color: 'primary', glow: 0.72,
      p: { radius: u => 0.12 + 0.8 * (1 - (1 - u) ** 3), width: u => 0.105 * (1 - u) ** 2 },
      alpha: u => 1 - u * u,
    });
    // Rising 3D magnetic shockwave crown lifting off the reactor deck as the pulse expands.
    fx.ribbon({
      name: 'pulse', at: ignition, dur: 0.34, space: 'ground',
      path: (s, u) => {
        const ang = s * TAU;
        const rad = R * reach * (0.12 + 0.8 * (1 - (1 - u) ** 3));
        const lift = R * (0.23 + 0.48 * (1 - (1 - u) ** 2));
        return [Math.cos(ang) * rad, Math.sin(ang) * rad, lift];
      },
      width: u => R * 0.095 * (1 - u) ** 1.6,
      taper: () => 1,
      color: ['primary', 'core', 'accent'],
      alpha: u => 0.85 * (1 - u * u),
      glow: 0.82,
      segments: 24,
    });
    fx.light({ name: 'plasma', at: ignition, dur: 0.32, color: 'accent', radius: R * 1.6, intensity: u => (1 - u) ** 2 });
    fx.sound('hit', { at: ignition, volume: 0.55 });
    fx.signal('online', ignition);
  },
});
