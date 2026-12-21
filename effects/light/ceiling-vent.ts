import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { ventFace } from '../../shapes/light-ceiling-vent.ts';

export default defineEffect({
  id: 'light.ceiling-vent',
  title: 'Wavering beam through a ceiling vent',
  category: 'light',
  kind: 'lightcast',
  objects: ['grille'],
  use: 'Place on the floor beneath a ceiling vent to cast moving bars of light through dusty air.',
  find: {
    en: ['wavering beam through ceiling vent', 'light through overhead grille', 'swaying shaft of light', 'slatted skylight', 'dust in vent rays'],
    zh: ['天花板通风口透下摇曳的光束', '格栅投光', '天窗光柱', '光束中的浮尘'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.75,
  center: [0, 1.7], extent: 2.34, extentMax: 3.1,
  params: {
    height: { default: 4, min: 3, max: 4.8, about: 'Height of the vent above the floor.' },
    width: { default: 1.7, min: 1.25, max: 2.05, about: 'Width of the opening between the outer rails.' },
    slots: { default: 5, min: 3, max: 7, about: 'Number of openings in the grille.' },
    spread: { default: 1.34, min: 1, max: 1.62, about: 'Fan width at the floor relative to the vent.' },
    sway: { default: 0.62, min: 0.1, max: 0.94, about: 'Distance the pool swings from side to side.' },
    flutter: { default: 1, min: 1, max: 4, about: 'Number of sweeps in one cycle.' },
    aperture: { default: 0.62, min: 0.37, max: 0.82, about: 'Fraction of each slot occupied by a bright ray.' },
    dust: { default: 16, min: 5, max: 32, about: 'Dust motes entering the light per second.' },
  },
  variants: {
    moonlight: { about: 'Three narrow shafts sway slowly in a quiet room.', colors: ['#81bfff', '#5558bf', '#bee6ff'], params: { slots: 3, width: 1.3, sway: 0.24, spread: 1.08, flutter: 1, dust: 7 } },
    attic: { about: 'Low afternoon sun pours through a wide dusty grate.', colors: ['#ffbc63', '#d56a39', '#ffe19a'], params: { height: 3.3, width: 2, aperture: 0.78, dust: 31, spread: 1.54 } },
    fanShadow: { about: 'A fast fan behind a fine grille sends thin stripes skittering across the floor.', params: { slots: 7, aperture: 0.4, flutter: 4, sway: 0.92, spread: 1.22 } },
  },
  build(fx) {
    const { height, width, slots, spread, sway, flutter, aperture, dust } = fx.p as Record<
      'height' | 'width' | 'slots' | 'spread' | 'sway' | 'flutter' | 'aperture' | 'dust', number>;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const n = Math.round(slots);
    const step = width / n;
    const phase = fx.rand.range(0, TAU);
    const cycles = calm ? 1 : Math.round(flutter);
    const angle = (u: number) => phase + TAU * u * cycles;
    const drift = (u: number) => sway * (calm ? 0.14 : 1) * (0.8 * Math.sin(angle(u)) + 0.2 * Math.sin(TAU * u + 0.7));
    const tilt = (u: number) => Math.atan2(drift(u), height);
    const beamWidth = step * aperture * Math.pow(fx.intensity, 0.27);
    const close = { size: keys([0, 1], [0.18, 0.85], [0.67, 0]), alpha: keys([0, 1], [0.34, 1], [0.68, 0]) };
    const dim = { alpha: keys([0, 1], [0.5, 0]) };
    const h = height * Math.sqrt(0.75) + 0.09;
    const depth = 0.46 + 0.16 * step;

    // Cast a comb on the receiving surface. Its centre follows the projected axis.
    fx.shape(flat ? disc : glow, {
      name: 'pool', space: 'ground', pos: u => [drift(u), 0],
      size: [width * spread * (flat ? 0.56 : 0.7), depth * (flat ? 0.58 : 1.3)],
      color: 'secondary', color2: 'primary', p: flat ? { hole: -0.1, radius: 0.96 } : { power: 1.4 },
      alpha: flat ? 1 : 0.55, glow: 0.42, close,
    });
    fx.light({ name: 'pool', pos: [0, 0.22], color: 'primary', intensity: u => 0.52 + 0.1 * Math.sin(angle(u)), radius: width * spread, close: dim });

    // The axis is a translucent solid from the overhead opening down to the moving footprint.
    fx.mesh({
      name: 'shaft', geometry: 'column', pos: [0, 0, height],
      size: u => Math.hypot(height, drift(u)), tilt: u => Math.PI - tilt(u),
      color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.56, rim: 0.12,
      alpha: flat ? 0.11 : 0.16, close: dim, fallback: 'none',
    });
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * step - width / 2;
      // Group all solid emitters before the ribbons so the bands share a draw.
      fx.mesh({
        name: 'rays', geometry: 'spikes', pos: [x, 0, height - 0.035],
        size: u => (0.22 * height + 0.26 * beamWidth) * (0.94 + 0.04 * Math.cos(angle(u) + i)),
        tilt: u => Math.PI - Math.atan2(drift(u) + x * (spread - 1), height),
        color: 'core', color2: 'accent', color3: 'primary', rim: 0.2, emissive: 0.68,
        alpha: flat ? 1 : 0.78, close, fallback: 'none',
      });
    }
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * step - width / 2;
      const focus = fx.rand.range(0.8, 1);
      const ripple = fx.rand.range(0, TAU);
      const light = (u: number) => focus * (0.9 + (calm ? 0.02 : 0.1) * Math.cos(2 * angle(u) + i * 0.86));
      const ray = (s: number, u: number): [number, number] => [
        x * (1 + (spread - 1) * s) + drift(u) * s + (calm ? 0.01 : 0.045) * Math.sin(Math.PI * s) * Math.sin(2 * angle(u) - 5 * s + 0.13 * i),
        h * (1 - s),
      ];
      fx.ribbon({
        name: 'stripes', space: 'ground', segments: 6,
        path: (s, u) => [x * spread + drift(u), depth * (s - 0.5) * 1.82],
        width: u => beamWidth * spread * light(u), taper: s => 1 - 0.24 * (2 * s - 1) ** 6,
        color: ['primary', 'accent', 'core', 'primary'], glow: 0.65, close,
      });
      fx.ribbon({
        name: 'rays', segments: 20, path: ray,
        width: u => beamWidth * light(u) * (flat ? 0.88 : 1.16), taper: s => 1 + (spread - 1) * s,
        color: ['core', 'accent', 'primary', 'primary', 'secondary'], alpha: flat ? 1 : 0.58, glow: 0.41, close,
      });
      fx.ribbon({
        name: 'glints', segments: 12, path: (s, u) => ray(s * 0.78, u),
        width: u => beamWidth * (0.43 + (calm ? 0.02 : 0.16) * Math.sin(2 * angle(u) + ripple)),
        taper: s => Math.min(1, 0.3 + s * 7) * (1 - s) ** 0.88, color: ['core', 'core', 'accent'], glow: 0.86, close,
      });
    }
    fx.shape(ventFace, {
      name: 'grille', pos: [0, h], size: [width / 1.76, depth * 0.49],
      color: 'secondary', color2: 'primary', color3: 'core', p: { slots: n, aperture },
      glow: 0.13, close,
    });
    fx.field({
      name: 'dust', sprite: 'mote', rate: dust * fx.intensity, life: [1.2, 2],
      from3d: { shape: 'box', at: [0, height * 0.48, 0], w: width * 1.08, h: height * 0.69, d: depth * 1.8 },
      speed: [0.02, 0.085], gravity: calm ? 0.018 : 0.082, drag: 0.65, dragZ: 0.55,
      flow: { strength: calm ? 0.01 : 0.092, scale: 0.43, scroll: TAU / 3, z: 0.05 },
      size: flat ? [0.017, 0.038] : [0.026, 0.065], sizeOver: fade(0.24, 0.37),
      color: ['primary', 'core', 'accent'], glow: 0.76, close: { size: keys([0, 1], [0.37, 0]) },
    });
    fx.sound('rain', { loop: true, volume: 0.055, pitch: 0.64 });
  },
});
