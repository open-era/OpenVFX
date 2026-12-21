import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { hoofPress, mudBed, mudRings } from '../../shapes/mud-hoof-ripples.ts';

type Param = 'count' | 'stride' | 'stance' | 'ripple' | 'rings' | 'width' | 'hoof' | 'clods';

const DURATION = 2.6;

function build(fx: Fx<Param>) {
  const { count, stride, stance, ripple, rings, width, hoof, clods } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const n = Math.max(2, Math.round(count));
  const waves = Math.max(2, Math.round(rings));
  const angle = 0.36 + fx.rand.range(-0.055, 0.055);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const reach = ripple * k;
  const hz = hoof * k;
  const trackPhase = fx.rand.range(0, 18);
  const bedPhase = fx.rand.range(0.5, 17);

  // A soaked patch of mire under the whole track, dark in the middle and ragged at the edges.
  const halfLen = ((n - 1) / 2 * stride + hoof + 0.26 * ripple) * k;
  const halfWide = (stance + hoof + 0.26 * ripple) * k;
  fx.shape(mudBed, {
    name: 'mire', space: 'ground', rot: angle,
    size: [halfLen, halfWide], dur: DURATION,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: keys([0, 0], [0.1, 1], [0.78, 1], [0.97, 0]),
    p: { phase: bedPhase, rough: 0.9, wet: 0.6 },
  });

  const beat = 0.13;
  const prints: { x: number; y: number; at: number; r: number; rot: number; phase: number; side: number; t: number }[] = [];
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const forward = (i - (n - 1) / 2) * stride * k;
    const lateral = side * stance * k * fx.rand.range(0.92, 1.08);
    const x = dx * forward - dy * lateral;
    const y = dy * forward + dx * lateral;
    const r = hz * fx.rand.range(0.94, 1.05);
    const rot = angle - Math.PI / 2 + side * fx.rand.range(0.04, 0.15);
    prints.push({
      x, y, at: i * beat, r, rot, phase: trackPhase + fx.rand.range(0, 4), side,
      t: n > 1 ? i / (n - 1) : 0,
    });
  }

  for (const p of prints) {
    const dur = DURATION - p.at;
    const press = (u: number) => 0.62 + 0.38 * ease.outCubic(clamp01(u / 0.1));
    fx.shape(hoofPress, {
      name: 'hoofprints', space: 'ground', pos: [p.x, p.y], rot: p.rot, at: p.at, dur,
      size: u => p.r * press(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: keys([0, 0], [0.03, 1], [0.74, 1], [0.96, 0]),
      p: { phase: p.phase, wet: 0.55 },
    });
    fx.sound('step', { at: p.at + 0.01, pitch: 0.72 + 0.06 * p.t + p.side * 0.02, volume: calm ? 0.22 : 0.3 });
    fx.sound('splash', { at: p.at + 0.04, pitch: 0.78 + 0.1 * p.t, volume: 0.15 });
  }

  // Concentric muddy rings around each print: fast out, slowing and thinning as they spread.
  const spacing = calm ? 0.17 : 0.13;
  const ringLife = calm ? 1.35 : 1.66;
  const shownWaves = calm ? Math.min(2, waves) : waves;
  for (const p of prints) {
    const r0 = Math.min(0.58, (0.78 * p.r) / reach);
    const dur = Math.min(DURATION - p.at - 0.02, (shownWaves - 1) * spacing + ringLife);
    fx.shape(mudRings, {
      name: 'ripples', space: 'ground', pos: [p.x, p.y], at: p.at, dur,
      size: reach, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        radius: r0, reach: calm ? 0.62 : 0.86, width, spacing,
        waves: shownWaves, life: ringLife, wobble: 0.04, phase: p.phase * 0.9,
      },
    });
  }

  // Loose clods of mud kicked outwards from the edge of each print and skidding to a stop.
  for (const p of prints) {
    fx.sprites({
      name: 'clods', sprite: 'mote', space: 'ground', at: p.at + 0.025,
      count: Math.round(clods * fx.intensity),
      from: { shape: 'ring', r: p.r * 0.86, at: [p.x, p.y] },
      speed: calm ? [0.2 * k, 0.55 * k] : [0.8 * k, 2.3 * k],
      drag: 3.4, life: calm ? [0.4, 0.62] : [0.3, 0.58],
      size: [p.r * 0.18, p.r * 0.38],
      sizeOver: keys([0, 0.35], [0.12, 1], [1, 0]),
      alphaOver: keys([0, 0.6], [0.08, 1], [0.55, 0.9], [1, 0]),
      aspect: [1.1, 1.6], rot: [0, TAU], spin: [-2.5, 2.5],
      color: ['primary', 'secondary'], glow: 0,
    });
  }
}

export default defineEffect({
  id: 'footstep.muddy-hoof-ripples',
  title: 'Muddy ripples around hoofprints',
  category: 'footstep',
  use: 'Place at a fresh track of hoofprints in wet mud to spread muddy rings and kicked clods around each print as the horse steps through.',
  find: {
    en: ['muddy ripples around hoofprints', 'hoofprints in wet mud', 'mud rings around horse tracks', 'mud ripples under hooves', 'hoofprints splashing in mud'],
    zh: ['泥泞中马蹄印周围的涟漪', '马蹄印荡开的泥波', '湿泥里的马蹄印', '马蹄踏进泥坑', '泥浆涟漪'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  extentMax: 2.8,
  elemental: true,
  kind: 'rings',
  objects: ['hoofprints'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of hoofprints along the muddy track.' },
    stride: { default: 0.62, min: 0.5, max: 0.84, about: 'Distance between consecutive prints along the track in units.' },
    stance: { default: 0.24, min: 0.16, max: 0.34, about: 'Sideways offset of each print from the track centre line in units.' },
    ripple: { default: 1, min: 0.78, max: 1.3, about: 'Outward reach of each print’s muddy rings in units.' },
    rings: { default: 3, min: 2, max: 5, about: 'Number of concentric muddy rings spreading from each print.' },
    width: { default: 0.11, min: 0.07, max: 0.17, about: 'Thickness of each muddy ring relative to its reach.' },
    hoof: { default: 0.23, min: 0.16, max: 0.28, about: 'Half size of each sunken hoofprint in units.' },
    clods: { default: 8, min: 3, max: 14, about: 'Mud clods kicked outwards by each hoofbeat.' },
  },
  variants: {
    gallop: {
      about: 'Four quick prints throw wide fast rings and a spray of clods under a trotting horse.',
      speed: 1.3, pitch: 1.15,
      colors: ['#c98a4b', '#7a4526', '#f6cf8a'],
      params: { count: 4, stride: 0.72, stance: 0.3, ripple: 1.12, rings: 4, width: 0.085, hoof: 0.2, clods: 11 },
    },
    deepBog: {
      about: 'Heavy hooves sink deep into green bog with broad slow rings and very little spray.',
      speed: 0.8, pitch: 0.72,
      colors: ['#7e8a46', '#3a4421', '#c3c97a'],
      params: { count: 3, stride: 0.58, stance: 0.32, ripple: 1.24, rings: 2, width: 0.16, hoof: 0.275, clods: 4 },
    },
    rainSoaked: {
      about: 'Fine closely spaced rings spread across a rain-soaked mire with no clods thrown.',
      colors: ['#5f93a8', '#274458', '#bfe4ef'],
      parts: { clods: { off: true } },
      params: { count: 3, stride: 0.66, stance: 0.22, ripple: 1.26, rings: 5, width: 0.075, hoof: 0.22, clods: 5 },
    },
  },
  build,
  reduced: build,
});
