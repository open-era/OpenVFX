import { defineEffect, keys, TAU, type Fx, type Vec3 } from '../../core/index.ts';
import { breakerLace, undertow, wreckTimber } from '../../shapes/water-tumbling-flotsam.ts';

type Param = 'radius' | 'count' | 'size' | 'height' | 'dip' | 'roll' | 'drift' | 'foam';

function makeSwell(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { radius, count, size, height, dip, roll, drift, foam } = fx.p as Record<Param, number>;
    const span = radius * Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
    const seed = fx.rand.angle();
    const phase = (u: number) => seed + (calm ? 0.24 * Math.sin(TAU * u) : 2 * TAU * u);
    const amplitude = height * (calm ? 0.68 : 1);
    const surface = { phase, height: amplitude };
    // In space the swell is a vertical water sheet set back behind the wreckage and the foam lip hangs just in
    // front of that sheet. Each plank turns in its own tilted plane at its own depth in front of both, so the row
    // reads as plates tumbling through the water instead of one camera-facing card. 2D hosts ignore z and facing.
    const zWater = -span * 0.3;
    const zFoam = -span * 0.25;
    const water = {
      dur: 6, size: [span, span * 0.64] as const, glow: 0,
      close: { size: keys([0, 1], [0.25, 0.96], [0.75, 0.12], [0.9, 0]) },
    };
    fx.shape(undertow, {
      ...water, name: 'swell', pos: [0, 0, zWater], facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent', p: surface,
    });

    for (let i = 0; i < n; i++) {
      const lane = ((i + 0.5) / n - 0.5) * 1.68;
      const r = size * fx.rand.range(0.85, 1.09) * Math.min(1, 4 / n);
      const tilt = fx.rand.range(-0.75, 0.75);
      const delay = seed + i * 2.4 + fx.rand.range(-0.25, 0.25);
      const direction = i % 3 === 0 ? 1 : -1;
      const cycle = (u: number) => calm ? 0.16 * Math.sin(TAU * u) : TAU * u;
      const x = (u: number) => lane + drift * Math.sin(delay + cycle(u));
      // The wood lags behind a passing crest. Its wet face is cut against the actual surface in the shader.
      const angle = (u: number) => tilt + direction * cycle(u) + roll * Math.sin(delay + 2 * cycle(u));
      const plunge = (u: number) => (0.5 - 0.5 * Math.cos(delay + 2 * cycle(u))) ** 2;
      const y = (u: number) => {
        const px = x(u);
        const a = 7.5 * px - phase(u);
        const crest = amplitude * (Math.sin(a) - 0.23 * Math.cos(2 * a + 0.55) + 0.19 * Math.sin(12 * px + phase(u)));
        const rise = r * (0.15 + 0.31 * Math.abs(Math.sin(angle(u))));
        return crest + rise - (calm ? 0.054 : dip + rise * 0.72) * plunge(u);
      };
      // Each piece keeps its own depth in front of the water and slips back toward the sheet as it dives under a
      // crest. Its face fans out along the row and tips about the horizontal, rolling in its own tilted plane.
      const zBase = span * (0.02 + 0.12 * lane + 0.04 * Math.sin(i * 2.3 + 0.6));
      const z = (u: number) => zBase + span * (0.03 - 0.09 * plunge(u));
      const yaw = 0.16 + 0.24 * lane;
      const pitch = 0.3 * Math.sin(i * 1.9 + 0.4);
      const facing: Vec3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
      fx.shape(wreckTimber, {
        name: 'wreckage', dur: 6, size: span * r, pos: (u: number): Vec3 => [span * x(u), span * y(u), z(u)], facing,
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { ...surface, x, y, radius: r, angle, girth: fx.rand.range(0.26, 0.4), split: fx.rand.range(0.08, 0.28) },
        close: { size: keys([0, 1], [0.14, 0.68], [0.35, 0]) },
      });
    }
    fx.shape(breakerLace, {
      ...water, name: 'whitecaps', pos: [0, 0, zFoam], facing: 'upright',
      color: 'primary', color2: 'core', p: { ...surface, foam },
    });
    fx.sound('rain', { loop: true, volume: 0.13, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'water.tumbling-flotsam',
  title: 'Rotating debris dipping under waves',
  category: 'water',
  use: 'Place at the waterline in a side view to show broken planks rolling under passing crests and bobbing back up.',
  find: {
    en: ['rotating debris dipping under waves', 'wreckage tumbling in surf', 'flotsam rolling beneath swells', 'driftwood submerging and resurfacing'],
    zh: ['浪中翻滚的碎木', '漂浮物没入波浪', '海浪中时隐时现的残骸', '随波翻转的木板'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 6, release: 0.8, extent: 3.2, extentMax: 4.6,
  kind: 'debris', objects: [],
  params: {
    radius: { default: 3, min: 1.8, max: 4, about: 'Half the span of the moving waterline in units.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of broken planks caught in the swell.' },
    size: { default: 0.23, min: 0.15, max: 0.29, about: 'Plank radius as a fraction of the wave span.' },
    height: { default: 0.13, min: 0.06, max: 0.18, about: 'Height of the travelling crests relative to the half-span.' },
    dip: { default: 0.15, min: 0.06, max: 0.22, about: 'Depth of the rolling dive under each crest.' },
    roll: { default: 0.57, min: 0.1, max: 1.15, about: 'Extra radians of rocking as a plank turns over.' },
    drift: { default: 0.078, min: 0.018, max: 0.13, about: 'Sideways travel of each piece in the backwash.' },
    foam: { default: 1, min: 0.55, max: 1.55, about: 'Thickness of the foamy edge and size of the beads.' },
  },
  variants: {
    shipwreck: {
      about: 'Big oak beams roll slowly in a deep blue sea after a ship breaks up.',
      colors: ['#28bacc', '#18416d', '#dc8844', '#fff5d5'], speed: 0.76,
      params: { count: 3, size: 0.29, drift: 0.1, dip: 0.19 },
    },
    rapids: {
      about: 'A fast line of splinters churns in high, foamy river rapids.',
      colors: ['#33c8a3', '#125270', '#ffe299', '#edffff'], speed: 1.35,
      params: { count: 6, height: 0.18, foam: 1.52, roll: 1.05 },
    },
    slackTide: {
      about: 'Two widely spaced scraps rock in the shallow ripples of a quiet inlet.',
      params: { count: 2, height: 0.064, foam: 0.62, roll: 0.19, dip: 0.074 }, speed: 0.55,
      colors: ['#80b4e5', '#375084', '#f1ba93', '#e8faff'],
    },
    foamyShells: {
      about: 'Small pale seashells roll and tumble in thick white foam along a bright turquoise surf.',
      colors: ['#9ff0e0', '#2a9aa8', '#ffd6b8', '#fffef8'], speed: 0.94,
      params: { count: 5, size: 0.166, height: 0.112, foam: 1.55, roll: 0.88, dip: 0.12, drift: 0.105 },
    },
  },
  build: makeSwell(false), reduced: makeSwell(true),
});
