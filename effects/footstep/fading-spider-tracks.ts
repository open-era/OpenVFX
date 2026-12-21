import { clamp01, defineEffect } from '../../core/index.ts';
import { spiderTracks } from '../../shapes/spider-tracks.ts';

const DURATION = 3.2;
// All prints have softened to nothing by this moment; the last 0.2 s is the quad's own quiet release.
const FADE_END = 3.0;

export default defineEffect({
  id: 'footstep.fading-spider-tracks',
  title: 'Fading spider tracks in sand',
  category: 'footstep',
  use: 'Play on a sandy patch of ground to reveal a spider skittering across and its rows of tiny leg prints softening away in the sand.',
  find: {
    en: ['fading spider tracks in sand', 'tiny spider leg prints on sand', 'spider trail fading away', 'small eight-legged tracks in dust', 'vanishing insect prints in sand'],
    zh: ['沙地上渐渐消失的蜘蛛足迹', '沙中渐隐的蜘蛛脚印', '细小的蜘蛛爪印', '沙地上的蜘蛛爬痕'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 4.6,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    steps: { default: 9, min: 6, max: 12, about: 'Number of leg-print clusters along the trail.' },
    stride: { default: 0.46, min: 0.36, max: 0.66, about: 'Forward distance between successive clusters in game units.' },
    weave: { default: 0.5, min: 0.22, max: 0.9, about: 'Side-to-side wander of the trail in game units.' },
    printSize: { default: 1, min: 0.8, max: 1.25, about: 'Scale of each leg-print cluster.' },
    legs: { default: 4, min: 3, max: 5, about: 'Number of leg dabs in each row of a cluster.' },
    spread: { default: 0.5, min: 0.4, max: 0.64, about: 'How far apart the two rows of leg dabs sit inside a cluster.' },
    walk: { default: 1.1, min: 0.75, max: 1.35, about: 'Seconds for the spider to cross the patch.' },
    linger: { default: 0.7, min: 0.35, max: 1.1, about: 'Seconds each print holds before it starts softening away.' },
    grains: { default: 10, min: 3, max: 14, about: 'Grains of sand kicked up by each step.' },
    drift: { default: 90, min: 30, max: 150, about: 'Fine sand grains skimming across the patch in the breeze.' },
    breeze: { default: 1, min: 0.5, max: 1.6, about: 'Speed of the wind skimming sand over the prints.' },
  },
  variants: {
    skitter: {
      about: 'A dense scatter of tiny green prints skitters across a short patch and fades fast.',
      colors: ['#8fe36b', '#3f7d3a', '#f4ffb0', '#ffffff'],
      speed: 1.2,
      params: { steps: 12, stride: 0.36, weave: 0.74, printSize: 0.82, legs: 4, spread: 0.44, walk: 0.78, linger: 0.42, grains: 6, drift: 70, breeze: 1.25 },
    },
    deepSand: {
      about: 'Fewer broad violet leg prints sink deep into dark sand and linger behind the walker.',
      colors: ['#c79bff', '#6b4c9a', '#ffe9c7', '#fff8ee'],
      params: { steps: 7, stride: 0.56, weave: 0.38, printSize: 1.18, legs: 5, spread: 0.58, walk: 1.3, linger: 1.05, grains: 12, drift: 40, breeze: 0.72 },
    },
    windSwept: {
      about: 'A brisk ochre wind blows fine sand over pale prints and erases them quickly.',
      colors: ['#f0c37c', '#a97b4f', '#fff2ba', '#fffdf2'],
      params: { steps: 10, stride: 0.48, weave: 0.82, printSize: 1, legs: 4, spread: 0.5, walk: 1.16, linger: 0.5, grains: 9, drift: 150, breeze: 1.55 },
    },
  },
  build(fx) {
    const { steps, stride, weave, printSize, legs, spread, walk, linger, grains, drift, breeze } = fx.p as Record<
      'steps' | 'stride' | 'weave' | 'printSize' | 'legs' | 'spread' | 'walk' | 'linger' | 'grains' | 'drift' | 'breeze',
      number
    >;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(steps));
    const len = Math.max(0.4, (n - 1) * stride);
    const base = 0.44 * printSize * k;
    // Margin fits a whole cluster at any heading its fan can take, plus the soft edge of a dab.
    const halfW = len / 2 + base * 1.6;
    const halfH = weave + base * 1.6;
    // The last sliver of the layer collapses the empty quad so nothing lingers in the final frame.
    const tail = (u: number) => clamp01((1 - u) / 0.03);
    const phase = fx.rand.range(0, Math.PI * 2);
    const sunAngle = 2.05;
    const sunX = Math.cos(sunAngle), sunY = Math.sin(sunAngle);
    const bendFreq = 4.2;

    // The presses run along the same meander the trail shape draws on the ground plane.
    const trail: { x: number; y: number; heading: number; birth: number }[] = [];
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      const x = (t - 0.5) * len;
      const y = weave * Math.sin(phase + t * bendFreq);
      const slope = weave * bendFreq * Math.cos(phase + t * bendFreq) / len;
      trail.push({ x, y, heading: Math.atan2(slope, 1), birth: 0.06 + walk * t });
    }

    // ---- The trail of leg prints, laid on the ground plane from the start and timed inside its shader.
    fx.shape(spiderTracks, {
      name: 'prints', space: 'ground', dur: DURATION, pos: [0, 0],
      size: [u => halfW * tail(u), u => halfH * tail(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      p: { steps: n, stride, weave, cluster: base, legs, spread, walk, linger, dur: FADE_END, phase, sunX, sunY },
    });

    // ---- Sand kicked up by the legs at each press, launched into the air above the ground plane and settling back.
    for (const s of trail) {
      fx.field({
        name: 'grains', space: 'ground', sprite: 'mote', at: s.birth + 0.02, emit: 0.03,
        count: Math.max(1, Math.round(grains * fx.intensity)),
        life: [0.24, 0.52],
        from3d: { shape: 'sphere', at: [s.x, s.y, 0.04], r: base * 0.34 },
        dir: s.heading + Math.PI, spread: 5.4, tilt: 0.62, speed: [0.7, 2.0],
        drag: 4.6, gravityZ: -3.8,
        size: [0.036 * printSize, 0.08 * printSize], sizeOver: u => 1 - u * u,
        color: ['accent', 'core', 'primary'], glow: 0.22,
      });
    }

    // ---- Small puffs of dust lift off the sand and settle as each pair of rows lands.
    for (const s of trail) {
      fx.sprites({
        name: 'puffs', space: 'ground', sprite: 'puff', at: s.birth + 0.015, emit: 0.05,
        count: Math.max(1, Math.round(Math.max(1, Math.round(grains / 2)) * fx.intensity)),
        life: [0.34, 0.68],
        from: { shape: 'disc', r: base * 0.4, at: [s.x, s.y] },
        dir: s.heading + Math.PI, spread: 3.6, speed: [0.2, 0.7], drag: 3.2,
        size: [0.075 * printSize, 0.16 * printSize], sizeOver: u => (1 - u * u) * (0.55 + 0.45 * u),
        alpha: 0.55, alphaOver: u => Math.min(clamp01(u * 5), clamp01((1 - u) * 2.2)),
        color: ['primary', 'secondary', 'accent'], glow: 0.08,
      });
    }

    // ---- A thin sheet of sand skimming downwind over the patch, sifting over the prints as they soften.
    fx.sprites({
      name: 'drift', space: 'ground', sprite: 'mote', at: 0.45, emit: 1.72,
      count: Math.max(1, Math.round(drift * fx.intensity)),
      life: [0.5, 0.9],
      from: { shape: 'box', w: len * 0.8 + 0.2, h: weave * 2 + 0.36 },
      dir: 0, spread: 0.42, speed: [0.4 * breeze, 0.8 * breeze], drag: 0.35,
      size: [0.03, 0.065], sizeOver: u => 1 - 0.7 * u * u,
      aspect: [1.1, 1.8],
      alpha: 0.95, alphaOver: u => Math.min(clamp01(u * 6), clamp01((1 - u) * 2.4)),
      color: ['primary', 'accent', 'secondary'], glow: 0.2,
    });

    for (const s of trail) {
      fx.sound('step', { at: s.birth, volume: 0.07, pitch: fx.rand.range(1.7, 2.05) });
    }
  },
});
