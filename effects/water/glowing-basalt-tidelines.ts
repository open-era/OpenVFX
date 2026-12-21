import { defineEffect, TAU, fade, type Fx } from '../../core/index.ts';
import { basaltCluster, basaltTide } from '../../shapes/glowing-basalt-tidelines.ts';

type Params = 'columns' | 'height' | 'reach' | 'lines' | 'thickness' | 'wobble' | 'lap' | 'pulse' | 'droplets';

const PERIOD = 3;
const MAX_LIFE = 1.5;

function make(fx: Fx<Params>, calm: boolean): void {
  const { columns, height, reach, lines, thickness, wobble, lap, pulse, droplets } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const play = fx.rand.next() * TAU;
  const R = reach * k;
  const H = height * k;
  const rockR = R * 0.42;
  const rockOuter = Math.min(rockR + 0.28 * H, R * 0.66);
  const waterRing = rockOuter + 0.07;
  const quad = R * 1.36;

  // 1. Basalt columns: individual faceted stone pillars standing in world space. Each is one column batch of
  //    one so its seeded place and height are fixed for the whole play (a multi-copy batch re-jitters every loop).
  const colCount = Math.max(4, Math.round(columns));
  const close = { size: (u: number) => Math.max(0, 1 - 1.6 * u) };
  for (let i = 0; i < colCount; i += 1) {
    const a = play + (TAU * i) / colCount + fx.rand.range(-0.16, 0.16);
    const dist = rockR * fx.rand.range(0.88, 1.1);
    const h = H * fx.rand.range(0.6, 1);
    fx.mesh({
      name: 'basalt', geometry: 'column', count: 1,
      pos: [Math.cos(a) * dist, Math.sin(a) * dist, 0], size: h,
      rot: play + i * 0.7, tilt: fx.rand.range(-0.04, 0.04),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.86, emissive: 0.14,
      close,
      fallback: i === 0
        ? { shape: basaltCluster, spec: {
          size: [rockR + 0.3 * H, 0.62 * H], pos: [0, 0.52 * H],
          color: 'secondary', color2: 'primary', color3: 'accent', p: { columns, play },
          close: { size: u => Math.max(0, 1 - 1.6 * u) },
        } }
        : 'none',
    });
  }

  // 2. Glowing tide lines lapping around the basalt foot, painted on the ground plane. The quad carries a margin
  //    so the soft halo of the outer line is never cut by the quad's edge.
  fx.shape(basaltTide, {
    name: 'tideLines', space: 'ground', size: quad,
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.72,
    p: {
      rock: rockOuter / quad, reach: (R * 0.9) / quad, lines,
      width: (thickness * k) / quad, wobble, lap: calm ? lap * 0.35 : lap,
      phase: play, pulse: calm ? pulse * 0.45 : pulse,
    },
    close: {
      size: u => Math.max(0, 1 - 1.05 * u),
      p: { width: u => Math.max(0, 1 - 1.25 * u) },
    },
  });

  // 3. Glowing spray lifting off the waterline: a 3D slab around the foot, projected as a ring in 2D.
  fx.field({
    name: 'droplets', space: 'ground', sprite: 'mote',
    rate: (droplets * fx.intensity) / 1.15, life: [0.8, MAX_LIFE],
    from: { shape: 'ring', r: waterRing },
    from3d: { shape: 'box', w: 2 * waterRing, h: 2 * waterRing, d: 0.45, at: [0, 0, 0.2] },
    tilt: 0.85, spread: TAU, speed: [0.35, 1.05], drag: 2.2, dragZ: 1.6,
    gravity: 0, gravityZ: -0.35,
    size: [0.038 * k, 0.09 * k], sizeOver: u => 0.75 + 0.25 * Math.sin(Math.PI * u),
    aspect: [1, 1.4], spin: [-1.5, 1.5],
    color: ['core', 'primary', 'accent'], alphaOver: fade(0.14, 0.72), glow: 0.9,
    close: { size: u => Math.max(0, 1 - 1.5 * u) },
  });

  fx.sound('water', { loop: true, volume: 0.34, pitch: 0.9 });
  fx.sound('shimmer', { loop: true, volume: 0.16, pitch: 1.1 });
}

export default defineEffect({
  id: 'water.glowing-basalt-tidelines',
  title: 'Glowing basalt tide lines',
  category: 'water',
  use: 'Place on a basalt shore or rock ring where luminous tide lines lap and glow around the foot of the rock as the water breathes.',
  find: {
    en: ['glowing waterlines on basalt', 'luminous tide lines around rock', 'basalt columns glowing water edge', 'bioluminescent shoreline lapping rock', 'tide line glow on basalt'],
    zh: ['玄武岩发光水线', '岩石边缘发光潮线', '玄武岩柱潮汐光带', '荧光海岸线', '岩壁水线发光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: 0.6,
  extent: 2.9,
  center: [0, 0.35],
  extentMax: 4,
  kind: 'rim',
  objects: ['basalt'],
  elemental: true,
  params: {
    columns: { default: 8, min: 4, max: 12, about: 'Number of basalt columns standing in the ring.' },
    height: { default: 1.55, min: 1, max: 2.2, about: 'Height of the tallest basalt columns in units.' },
    reach: { default: 1.85, min: 1.35, max: 2.5, about: 'How far the outer glowing tide line laps from the rock.' },
    lines: { default: 3, min: 2, max: 5, about: 'Number of glowing waterlines wrapping the basalt.' },
    thickness: { default: 0.055, min: 0.026, max: 0.1, about: 'Half-width of each glowing waterline in units.' },
    wobble: { default: 0.62, min: 0.1, max: 1, about: 'How much the tide lines scallop and bend around the rock.' },
    lap: { default: 0.55, min: 0.15, max: 1, about: 'How far each line slides in and out with the tide.' },
    pulse: { default: 0.5, min: 0, max: 1, about: 'Depth of the glow pulsing with the tide; 0 for a steady glow.' },
    droplets: { default: 52, min: 16, max: 96, about: 'Number of glowing spray droplets lifting off the waterline.' },
  },
  variants: {
    slowTide: {
      about: 'A slow calm tide pulses the glowing lines gently around the dark rocks.',
      speed: 0.55, params: { lap: 0.28, pulse: 0.85, droplets: 26 },
    },
    highTide: {
      about: 'A high tide with five broad bright waterlines lapping far out and taller basalt.',
      params: { reach: 2.4, lines: 5, thickness: 0.085, lap: 0.92, height: 2.05, columns: 10, droplets: 72 },
    },
    emberTide: {
      about: 'A volcanic tide glows warm orange and amber around a scorched basalt ring.',
      colors: ['#ff7a2a', '#7d2214', '#ffd166', '#fff2cc'],
      params: { thickness: 0.065, droplets: 84, wobble: 0.75 },
    },
    stillPool: {
      about: 'A still pool keeps two thin lines hugging the rock with no spray in the air.',
      parts: { droplets: { off: true } },
      params: { lines: 2, reach: 1.5, wobble: 0.2, lap: 0.18, pulse: 0.15, height: 1.3 },
      speed: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
