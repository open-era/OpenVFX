import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bentFogPlume, floorFogPatch } from '../../shapes/wind-bent-fog.ts';

type P = 'density' | 'wind' | 'bend' | 'puffs' | 'puffSize' | 'thickness' | 'wisps' | 'curl';

// 3 s: a whole number of drawings in both stepped themes (45 at 15 fps, 36 at 12 fps), and a multiple of every
// particle layer's longest life (1.5 s, 0.75 s), so the loop closes without a jump.
const PERIOD = 3;
const RELEASE = 0.8;
const UP = Math.PI / 2;

/** Shared builder for the full-motion and reduced-motion plays; `calm` slows the wind and smooths the stream. */
function windFog(calm: boolean) {
  return function build(fx: Fx<P>): void {
    const { density, wind, bend, puffs, puffSize, thickness, wisps, curl } = fx.p as Record<P, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const motion = calm ? 0.42 : 1;
    const wv = wind * motion;

    // The crosswind pushes the puffs sideways while they climb: with drag, each puff starts near vertical,
    // curves over to the right and flattens into a downwind plume. Drag scales with wind so the arc keeps its
    // shape while a stronger wind streams it further and faster.
    const gx = 5.2 * wv * (0.75 + 0.25 * wind);
    const gy = -0.5 * bend * motion;
    const drag = 2.0 * wv;
    const climbFactor = wv * (0.75 + 0.25 * bend);
    const rise: [number, number] = [0.45 * climbFactor, 1.15 * climbFactor];

    const phase = fx.rand.next();
    const gPhase = fx.rand.next();

    // 1. Source bank: an upright ray-marched box of thick vapour whose plume rises and arches sideways, with
    //    the bent plume drawn as an ordinary shape wherever ray marching is not available.
    fx.volume({
      name: 'fogBank', material: 'steam', fallback: bentFogPlume,
      pos: [-0.05, 1.24 * k], size: [1.35 * k, 1.28 * k],
      thickness: 0.8 * thickness,
      density: (1.3 + 0.9 * density) * (calm ? 0.9 : 1),
      turbulence: (0.9 + 0.3 * curl) * (calm ? 0.72 : 1),
      flow: 0.45 * motion,
      color: 'secondary', color2: 'accent', color3: 'core',
      glow: soft ? 0.12 : 0,
      p: { bend, thick: density, thin: 1, phase, scroll: 1 },
      close: {
        size: keys([0, 1], [0.45, 0.78], [0.85, 0.4], [1, 0]),
        p: { thin: keys([0, 1], [0.55, 0.9], [1, 0]) },
      },
    });

    // 2. Low mist sheet on the floor under the plume, drifting downwind where the fog touches the ground.
    fx.shape(floorFogPatch, {
      name: 'groundMist', space: 'ground', pos: [0.62 * k, 0],
      size: [1.8 * k, 0.46 * thickness * k],
      color: 'accent', color2: 'secondary', color3: 'core',
      glow: soft ? 0.08 : 0,
      alpha: flat ? 1 : 0.6,
      p: { scroll: 1, scale: 1, density, phase: gPhase, thin: 1 },
      close: {
        size: keys([0, 1], [0.5, 0.76], [1, 0]),
        alpha: flat ? 1 : keys([0, 1], [0.55, 0.8], [1, 0]),
        p: { thin: keys([0, 1], [0.6, 0.9], [1, 0]) },
      },
    });

    // 3. Wind streamlines: three curved bands in space that whip up over the fog bank and arc downwind,
    //    at different depths so they wrap around the thick body.
    for (let i = 0; i < 3; i++) {
      const rp = fx.rand.next();
      const zb = (i - 1) * 0.7 * thickness + fx.rand.range(-0.12, 0.12);
      const y0 = (0.5 + 0.1 * i) * k;
      const lift = 1.3 * bend * (0.84 + 0.16 * i) * k;
      fx.ribbon({
        name: 'windBands', segments: 28,
        color: ['core', 'accent', 'primary'],
        path: (s, u) => {
          const ang = TAU * (u + rp);
          const x = -1.75 + 5.35 * Math.pow(s, 1.22) * k;
          const climb = Math.pow(Math.min(1, s / 0.36), 1.35);
          const sag = 1 - 0.52 * Math.pow(Math.max(0, (s - 0.38) / 0.62), 1.25);
          const y = y0 + lift * climb * sag
            + 0.1 * motion * Math.sin(ang + s * 6.5) * Math.min(1, s * 4);
          const z = zb + 0.4 * thickness * Math.sin(ang + s * 4.2) * Math.min(1, s * 3) + zb * 0.25 * (s - 0.5);
          return [x, y, z];
        },
        width: u => 0.26 * k * (0.82 + 0.18 * Math.cos(TAU * (u + rp))),
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.5),
        alpha: soft ? 0.38 : 1,
        glow: soft ? 0.4 : 0,
        close: {
          size: keys([0, 1], [0.45, 0.74], [0.9, 0.2], [1, 0]),
          alpha: keys([0, 1], [0.45, 0.82], [0.9, 0.16], [0.97, 0], [1, 0]),
        },
      });
    }

    // 4. Streaming fog puffs: thick vapour born in the source bank, bending sideways with the crosswind and
    //    spreading through depth as one instanced stream.
    fx.field({
      name: 'fogStream', sprite: 'puff', material: 'steam',
      rate: puffs * k,
      life: [1, 1.5],
      from3d: { shape: 'box', w: 0.9 * k, h: 1.05 * k, d: 1.7 * thickness * k, at: [-0.15, 1.0 * k, 0] },
      dir: UP, spread: 0.55,
      speed: rise, gravity: [gx, gy], drag,
      flow: { strength: 0.16 * curl * wv, scale: 0.72, scroll: 0.55, z: 0.15 * curl * motion },
      size: [puffSize * 0.62 * k, puffSize * k],
      sizeOver: keys([0, 0.3], [0.14, 0.86], [0.68, 1.06], [1, 1.12]),
      alpha: soft ? 0.62 : 1,
      alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.84], [1, 0]),
      color: ['secondary', 'primary', 'accent', 'core'],
      glow: soft ? 0.12 : 0,
      close: { size: keys([0, 1], [0.42, 0.74], [1, 0]) },
    });

    // 5. Torn wisps: fine bright shreds sheared off the bend and carried sideways as fast streaks.
    fx.sprites({
      name: 'wisps', sprite: 'mote', rate: wisps * k,
      life: [0.6, 0.75],
      from: { shape: 'box', at: [-0.05, 0.98 * k], w: 0.92 * k, h: 0.86 * k },
      flight: { from3d: { shape: 'sphere', at: [-0.05, 0.98 * k, 0], r: 0.62 * thickness * k },
        tilt: 0.16, dragZ: 1.15, flowZ: 0.22 * curl * motion },
      dir: 0.12, spread: 0.55,
      speed: [1.0 * wv, 2.1 * wv],
      gravity: [1.2 * wv * (0.75 + 0.25 * wind), -0.55 * bend * motion], drag: 2.2,
      rot: 'velocity', aspect: [3.2, 5.5],
      velocityStretch: { amount: 0.09, max: 2 },
      size: [0.04, 0.078],
      sizeOver: keys([0, 0.22], [0.15, 1], [0.68, 0.85], [1, 0.1]),
      alpha: soft ? 0.85 : 1,
      alphaOver: keys([0, 0], [0.1, 1], [0.68, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0,
      close: { size: keys([0, 1], [0.34, 0], [1, 0]) },
    });

    fx.sound('wind', { loop: true, volume: 0.24, pitch: 0.82 });
  };
}

export default defineEffect({
  id: 'weather.wind-bent-fog',
  title: 'Thick wind bending fog sideways',
  category: 'weather',
  use: 'Place on open ground in a heavy crosswind to show a thick fog bank rising at its source, bending sideways and streaming away downwind.',
  find: {
    en: ['thick wind bending fog sideways', 'thick fog bent sideways by wind', 'gale bending thick fog', 'sideways wind blowing a fog bank', 'heavy wind streaming fog'],
    zh: ['厚雾被风吹弯', '狂风吹弯厚雾', '横风卷雾', '大风侧吹浓雾', '厚雾侧向流动'],
  },
  events: ['weather.fog', 'weather.storm'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 2.9, extentMax: 4.0, center: [0.9, 1.3],
  kind: 'fog', objects: [], elemental: true,
  params: {
    density: { default: 1.1, min: 0.6, max: 1.7, about: 'Thickness and opacity of the fog bank.' },
    wind: { default: 1, min: 0.55, max: 1.6, about: 'Strength of the crosswind bending the fog sideways.' },
    bend: { default: 1, min: 0.5, max: 1.6, about: 'How sharply the wind arches and bends the fog over.' },
    puffs: { default: 30, min: 14, max: 56, about: 'Fog puffs streaming downwind per second.' },
    puffSize: { default: 0.8, min: 0.55, max: 1, about: 'Half width of the largest fog puffs.' },
    thickness: { default: 1, min: 0.55, max: 1.55, about: 'Front-to-back depth of the fog bank.' },
    wisps: { default: 16, min: 6, max: 30, about: 'Torn bright wisps sheared off per second.' },
    curl: { default: 1, min: 0.4, max: 1.6, about: 'Turbulence that curls the fog and streamlines.' },
  },
  variants: {
    gale: {
      about: 'A hard gale flattens a dense fog bank and streams it far downwind.',
      params: { wind: 1.45, bend: 1.5, density: 1.45, puffs: 52, puffSize: 0.86 },
    },
    lowSoup: {
      about: 'Slow thick ground soup crawls sideways under a mild breeze.',
      params: { wind: 0.62, bend: 0.58, density: 1.55, puffSize: 0.9, thickness: 1.35, wisps: 8 },
    },
    thinVeil: {
      about: 'A thin fast veil of mist streaks sideways with bright torn wisps.',
      params: { density: 0.62, wind: 1.3, bend: 0.85, puffSize: 0.55, puffs: 22, wisps: 28 },
    },
    stormFront: {
      about: 'Dark violet storm fog rolls up and bends hard under a violent gust.',
      colors: ['#b9a6ff', '#4a3f8f', '#ffe6b8', '#fff8ee'],
      params: { density: 1.4, bend: 1.35, puffs: 48, wisps: 24 },
    },
  },
  build: windFog(false),
  reduced: windFog(true),
});
