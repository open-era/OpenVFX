import { defineEffect, keys, TAU } from '../../core/index.ts';
import { suspendedPowder } from '../../shapes/suspended-powder.ts';

const period = 2;

export default defineEffect({
  id: 'ambient.electric-dust-halo',
  title: 'Flickering electric halo around dust',
  category: 'ambient',
  use: 'Centre this crackling halo on a pocket of airborne dust near a charged surface or gathering spell.',
  find: {
    en: ['flickering electric halo around dust', 'static corona around a dust cloud', 'electrified powder', 'lightning ring around suspended grit'],
    zh: ['尘埃周围闪烁的电光环', '带电尘团', '粉尘电晕', '环绕浮尘的闪电'],
  },
  events: ['ambient.dust', 'charge.gather'],
  timing: 'loop', duration: period, release: 0.52,
  extent: 1.68, extentMax: 2.44,
  kind: 'rings', objects: [], elemental: true,
  params: {
    radius: { default: 1.16, min: 0.8, max: 1.58, about: 'Mean radius of the electric halo in units.' },
    spread: { default: 0.94, min: 0.72, max: 1.1, about: 'Width of the drifting powder bank relative to the halo.' },
    density: { default: 1, min: 0.58, max: 1.34, about: 'Thickness and opacity of the suspended dust.' },
    count: { default: 98, min: 44, max: 156, about: 'Number of loose grains emitted per second.' },
    grain: { default: 1, min: 0.65, max: 1.45, about: 'Size of the flecks and texture in the powder.' },
    arcs: { default: 5, min: 3, max: 8, about: 'Number of independently flickering sections of the halo.' },
    width: { default: 0.087, min: 0.052, max: 0.12, about: 'Thickness of the live channels relative to the radius.' },
    kink: { default: 0.105, min: 0.05, max: 0.16, about: 'Depth of the angular bends in the electric rim.' },
    flicker: { default: 4, min: 2, max: 6, about: 'Charge surges per arc over each two-second cycle.' },
  },
  variants: {
    desert: {
      about: 'A broad ochre cloud with coarse sand and thin amber discharges for a dry storm.',
      colors: ['#f2af54', '#85412e', '#ffdf84', '#ffffda'],
      params: { grain: 1.32, spread: 1.1, width: 0.055, arcs: 3, density: 1.25 },
    },
    overload: {
      about: 'Tight violet forks crowd around a small mass of blue dust just before discharge.',
      colors: ['#788dff', '#4522ab', '#da77ff', '#e5fcff'],
      params: { arcs: 8, width: 0.092, kink: 0.15, flicker: 6, spread: 0.78 },
    },
    residue: {
      about: 'A small, slow green corona clings to a thin trace of fine powder.',
      colors: ['#5cdca0', '#147877', '#c1ec5c'], speed: 0.6,
      params: { radius: 0.84, grain: 0.74, count: 57, density: 0.68, kink: 0.065, flicker: 2 },
    },
  },
  build(fx) {
    const { radius, spread, density, count, grain, arcs, width, kink, flicker } = fx.p as Record<
      'radius' | 'spread' | 'density' | 'count' | 'grain' | 'arcs' | 'width' | 'kink' | 'flicker', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const seed = fx.rand.next();
    const phase = (u: number) => TAU * (u + seed);
    const dust = r * spread;
    const close = { size: keys([0, 1], [0.24, 0.91], [0.76, 0]) };
    // The dust bank is a real volume of powder around the halo, with the granular drawing as its ordinary fallback.
    fx.volume({
      name: 'cloud', material: 'earth', fallback: suspendedPowder, dur: period, size: dust * 1.19, close,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.12,
      thickness: 1, turbulence: 1.05, flow: 0.25,
      p: { seed, density, grain, phase: u => calm ? 0.08 * Math.sin(phase(u)) : phase(u) },
    });
    fx.sprites({
      name: 'grit', sprite: 'mote', rate: count * fx.intensity, life: [0.57, 1],
      from: { shape: 'disc', r: dust * 0.76 }, speed: [0.02 * dust, 0.26 * dust],
      // In the floor view the grit fills the dust bank in three dimensions and drifts out of plane;
      // the planar disc above stays the flat projection.
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: dust * 0.76 }, tilt: 0.35, dragZ: 1.6, flowZ: 0.05 * dust },
      orbit: calm ? 0.04 : [0.22, 0.83], gravity: 0.24 * dust, drag: 1.6,
      size: [0.018 * dust * grain, 0.055 * dust * grain], sizeOver: keys([0, 0], [0.17, 1], [0.65, 0.9], [1, 0]),
      color: ['secondary', 'accent', 'primary'], glow: 0.36, close: { size: keys([0, 1], [0.34, 0]) },
    });

    // Each fork shares an actual vertex with its parent. Only the local charge changes rapidly;
    // the cloud and the gaps between channels drift on a much slower clock.
    const n = Math.round(arcs);
    const span = TAU / n;
    const steps = 2 * Math.ceil(34 / n);
    const weight = Math.sqrt(radius) * Math.sqrt(fx.intensity) * width * (fx.look.solid > 0 ? 1.28 : 1.15);
    const drain = {
      size: keys([0, 1], [0.15, 0.82], [0.46, 0]),
      alpha: keys([0, 1], [0.18, 0.94], [0.46, 0]),
    };
    const tiltAz = 0.62 + seed * TAU;
    for (let i = 0; i < n; i++) {
      const offset = TAU * fx.rand.next();
      const start = seed * TAU + i * span;
      const pulse = (u: number) => calm ? 0.78 : 0.5 + 0.5 * Math.sin(u * TAU * Math.round(flicker) + offset);
      const charge = (u: number) => 0.51 + 0.49 * pulse(u) ** 2;
      const teeth = Array.from({ length: steps + 1 }, () => fx.rand.next() * 2 - 1);
      const angle = (s: number, u: number) => start + span * (s * 0.94 + 0.02) + (calm ? 0 : 0.13 * Math.sin(phase(u)));
      const path = (s: number, u: number): [number, number, number] => {
        const tooth = s * steps;
        const j = Math.min(steps - 1, Math.floor(tooth));
        const bias = teeth[j]! + (teeth[j + 1]! - teeth[j]!) * (tooth - j);
        const a = angle(s, u) + bias * span * 0.4 / steps;
        const ripple = calm ? 0 : TAU * Math.round(flicker) * u;
        const bend = 0.64 * Math.sin(2.64 * tooth + offset + ripple) + 0.65 * bias;
        const reach = r * (1 + kink * bend);
        // The rim wraps around the dust bank in space: a ring tilted in depth, its teeth crackling out of plane.
        const z = r * (0.46 * Math.cos(a - tiltAz) + 1.5 * kink * Math.sin(2.64 * tooth + offset + ripple + 1.2));
        return [reach * Math.cos(a), reach * Math.sin(a), z];
      };
      const taper = (s: number) => Math.min(1, 7 * s, 8 * (1 - s));
      const channel = { name: 'halo', dur: period, path, segments: steps, taper, close: drain };
      fx.ribbon({ ...channel, color: ['secondary', 'primary', 'accent', 'primary'],
        width: u => weight * (0.36 + 1.14 * charge(u)), glow: 0.72 });
      fx.ribbon({ ...channel, color: ['primary', 'core', 'core', 'accent'],
        width: u => weight * 0.59 * charge(u), glow: 1 });
      const side = i % 2 === 0 ? -1 : 1;
      fx.ribbon({
        name: 'forks', dur: period, head: 1, tail: 0, segments: 9, close: drain,
        path: (s, u) => {
          const [x, y, z] = path(0.5, u);
          const a = angle(0.5, u);
          const drift = s * side * r * (side < 0 ? 0.46 : 0.26);
          const slip = r * (0.25 * s + kink * 0.47 * Math.sin(15 * s));
          const branchZ = r * (0.34 * side * s + 0.65 * kink * Math.sin(15 * s + offset));
          return [x + drift * Math.cos(a) - slip * Math.sin(a), y + drift * Math.sin(a) + slip * Math.cos(a), z + branchZ];
        },
        width: u => weight * 1.18 * charge(u), taper: s => 1 - s * s,
        color: ['accent', 'core', 'primary'], glow: 0.88,
      });
    }
    fx.sound('hum', { loop: true, volume: 0.24 });
  },
});
