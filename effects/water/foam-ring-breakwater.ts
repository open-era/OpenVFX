import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { foamRing } from '../../shapes/foam-ring-breakwater.ts';

const DURATION = 2.25;

/** A low armour-stone breakwater crossing the water: stacked blocks cut from one stepped outline. */
const BREAKWATER = {
  kind: 'extrude' as const,
  outline: [
    [-2.65, 0], [2.65, 0], [2.65, 0.10], [2.12, 0.10], [2.12, 0.05], [2.02, 0.05], [2.02, 0.19],
    [1.44, 0.19], [1.44, 0.06], [1.34, 0.06], [1.34, 0.13], [0.86, 0.13], [0.86, 0.05], [0.76, 0.05],
    [0.76, 0.20], [0.16, 0.20], [0.16, 0.07], [0.06, 0.07], [0.06, 0.15], [-0.54, 0.15], [-0.54, 0.05],
    [-0.64, 0.05], [-0.64, 0.19], [-1.18, 0.19], [-1.18, 0.06], [-1.28, 0.06], [-1.28, 0.12], [-1.88, 0.12],
    [-1.88, 0.05], [-1.98, 0.05], [-1.98, 0.17], [-2.48, 0.17], [-2.48, 0.05], [-2.56, 0.05], [-2.56, 0.08],
    [-2.65, 0.08],
  ] as const,
  depth: 0.95,
  bevel: 0.02,
};

export default defineEffect({
  id: 'water.foam-ring-breakwater',
  title: 'Foam Ring on Breakwater',
  category: 'water',
  use: 'Place at the point on a breakwater where a wave slams in: a ring of foam spreads outward across the stonework and the water.',
  find: {
    en: ['foam ring on breakwater', 'foam spreading over breakwater', 'wave foams across a sea wall', 'breakwater wash', 'spreading sea foam ring', 'harbour wall splash'],
    zh: ['防波堤上扩散的泡沫环', '防波堤浪花', '海堤泡沫扩散', '防波堤白沫环', '浪打防波堤'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 3.05,
  extentMax: 3.85,
  kind: 'rings',
  objects: ['breakwater'],
  elemental: true,
  params: {
    reach: { default: 2.4, min: 1.5, max: 3.2, about: 'Outermost radius of the foam ring.' },
    thickness: { default: 0.5, min: 0.22, max: 0.68, about: 'Width of the foam band in units.' },
    spreadTime: { default: 1.55, min: 1.0, max: 1.95, about: 'Seconds the foam takes to spread to its full reach.' },
    froth: { default: 0.62, min: 0, max: 1, about: 'Raggedness of the foam edge and its bubble texture, 0 for a clean band.' },
    ripples: { default: 3, min: 2, max: 4, about: 'Number of water ripples that run out around the breakwater.' },
    rippleReach: { default: 2.9, min: 2.0, max: 3.55, about: 'Radius the water ripples spread to.' },
    spray: { default: 36, min: 14, max: 72, about: 'Number of splash droplets thrown up at impact.' },
    spraySpeed: { default: 3.6, min: 2.4, max: 4.8, about: 'Launch speed of the splash droplets in units per second.' },
    flecks: { default: 900, min: 300, max: 1800, about: 'Number of foam clumps riding the ring across the breakwater.' },
  },
  variants: {
    gentle: {
      about: 'A small, slow wash laps at the breakwater with a pale, thick foam band and a few droplets.',
      colors: ['#7fd6c9', '#0d4a52', '#e9fff7', '#ffffff'],
      params: { reach: 1.65, thickness: 0.62, spreadTime: 1.85, froth: 0.34, ripples: 2, rippleReach: 2.15, spray: 14, spraySpeed: 2.4, flecks: 320 },
    },
    storm: {
      about: 'A storm surge slams the breakwater, hurling dense spray and a wide laced foam ring.',
      colors: ['#4f9ed6', '#10294a', '#8fdcff', '#f4fcff'],
      params: { reach: 3.1, thickness: 0.36, spreadTime: 1.05, froth: 1, ripples: 4, rippleReach: 3.5, spray: 72, spraySpeed: 4.7, flecks: 1750 },
      speed: 1.25, intensity: 1.2, particleSize: 1.2,
    },
    mini: {
      about: 'A compact foam ring and short ripples for small props and close-up dockside tiles.',
      scale: 0.6,
      params: { reach: 1.8, thickness: 0.34, spreadTime: 1.1, spray: 20, flecks: 480, ripples: 2, rippleReach: 2.4, spraySpeed: 2.9 },
    },
    openWater: {
      about: 'The foam ring and ripples with no breakwater, for games that draw their own stonework.',
      parts: { breakwater: { off: true } },
      params: { froth: 0.5, reach: 2.2, spray: 24 },
    },
  },
  build(fx) {
    const { reach, thickness, spreadTime, froth, ripples, rippleReach, spray, spraySpeed, flecks } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.solid <= 0;
    const flat = !soft;
    const R = reach * k;
    const W = thickness * k;
    const span = R + W + 0.35;
    const st = Math.min(spreadTime, DURATION - 0.05);
    const phase = fx.rand.angle();
    const foamWidth = keys([0, 1.35], [0.2, 1.05], [0.65, 1.0], [0.88, 0.75], [1, 0.25]);
    const foamLace = keys([0, 0.02], [0.45, 0.08], [0.75, 0.3], [0.9, 0.78], [1, 1]);
    const foamTrail = keys([0, 0], [0.15, 0.6], [0.7, 0.75], [1, 0.35]);

    // The breakwater: a solid ridge of armour blocks across the water, raised between the two surfaces.
    fx.mesh({
      name: 'breakwater', geometry: BREAKWATER, size: 1, pos: [0, 0, 0],
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: 0.1, fallback: 'none',
    });

    // The foam ring spreads outward over the stonework and the water as a ragged, lacing band.
    fx.shape(foamRing, {
      name: 'foam', space: 'ground', dur: st, pos: [0, 0, 0.23], size: span,
      color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.32 : 0,
      alpha: flat ? 1 : keys([0, 1], [0.7, 1], [1, 0]),
      p: {
        radius: (u: number) => (0.3 * W + (R - 0.85 * W) * ease.out(u)) / span,
        width: (u: number) => (W / span) * foamWidth(u),
        froth,
        lace: foamLace,
        trail: foamTrail,
      },
    });

    // Water ripples run outward around the breakwater, a little behind the foam front.
    const count = Math.max(1, Math.round(ripples));
    for (let i = 0; i < count; i++) {
      const delay = 0.1 + i * 0.1;
      const life = Math.max(0.3, Math.min(st * 1.05, DURATION - delay - 0.12));
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at: delay, dur: life, pos: [0, 0, 0.03], size: rippleReach * k,
        color: i % 2 ? 'accent' : 'secondary', color2: 'accent', glow: soft ? 0.35 : 0,
        alpha: flat ? 1 : keys([0, 1], [0.55, 0.8], [1, 0]),
        p: {
          radius: ramp(0.12, 0.95, ease.out),
          width: keys([0, 0.085], [0.18, 0.05], [0.55, 0.026], [1, 0.008]),
          bloom: 1,
        },
      });
    }

    // Splash droplets fanned upward and through depth from the impact point.
    fx.sprites({
      name: 'spray', at: 0.03, emit: 0.16, count: Math.max(1, Math.round(spray * fx.intensity)), sprite: 'spark',
      from: { shape: 'disc', r: 0.17, at: [0, 0.21] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.24, 0], r: 0.15 } },
      dir: Math.PI / 2, spread: 2.25,
      life: [0.42, 0.8], speed: [spraySpeed * 0.55 * k, spraySpeed * 1.12 * k], gravity: 11, drag: 0.7,
      size: [0.038 * k, 0.082 * k], aspect: [1.15, 2.1],
      sizeOver: keys([0, 0.45], [0.2, 1], [0.68, 0.8], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.3,
    });

    // Foam clumps hop outward in a low arc with the spreading ring, landing on the stonework and water.
    fx.field({
      name: 'foam', space: 'ground', sprite: 'mote',
      count: Math.max(1, Math.round(flecks * fx.intensity)), emit: st * 0.55,
      life: [0.55, 0.95],
      from3d: { shape: 'sphere', r: 0.16, at: [0, 0, 0.21] },
      tilt: 0.34, drag: 0.62, dragZ: 0.62, gravityZ: -2.2,
      speed: [0.38 * R / 0.66, 0.88 * R / 0.66],
      size: [0.022 * k, 0.058 * k],
      sizeOver: keys([0, 0.6], [0.16, 1], [0.66, 0.82], [1, 0]),
      color: ['core', 'primary', 'accent'],
      alphaOver: keys([0, 0.78], [0.16, 1], [0.6, 0.85], [1, 0]),
      glow: 0.25,
    });

    fx.feel({ at: 0.02, shake: 0.1 });
    fx.sound('splash', { at: 0.02, volume: 0.72, pitch: 0.95 + 0.1 * Math.sin(phase) });
    fx.sound('water', { at: 0.34, volume: 0.42, pitch: 1.08 });
  },
});
