import { defineEffect, keys, TAU } from '../../core/index.ts';
import { glassCaustic, glassKnob, glassStar, glassSweep } from '../../shapes/glass-knob-orbit.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type P = 'radius' | 'height' | 'surge' | 'span' | 'glints' | 'dust' | 'halo' | 'pool' | 'spokes';

// The knob rim fills 0.72 of its shape quad; the orbiting highlight shapes use 0.62 so their glow has room past the rim.
const KNOB_U = 0.72;
const ORBIT_U = 0.62;

function glass(fx: Builder, calm: boolean) {
  const { radius, height, surge, span, glints, dust, halo, pool, spokes } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const phase = fx.rand.next() * TAU;
  const pointer = 1.15 + fx.rand.range(-0.45, 0.45);
  const nGlints = Math.max(1, Math.round(glints * fx.intensity));
  const nDust = Math.max(1, Math.round(dust * fx.intensity));
  const nSpokes = Math.max(2, Math.round(spokes));
  const orbitR = halo * R;
  const turns = calm ? 0 : 1;

  // One full turn per loop, with an optional surge that speeds the highlight up and eases it back without breaking the seam.
  const angle = (u: number) => phase + TAU * turns * u + (calm ? 0 : surge * Math.sin(TAU * u) * turns);
  const sweepWidth = 0.1 + 0.12 * height;
  const causticSize = R * (1.25 + 0.42 * pool);
  const glassSize = R / KNOB_U;
  const orbitSize = R / ORBIT_U;
  const twinkle = keys([0, 0], [0.14, 1], [0.72, 0.9], [1, 0]);
  const shrinkOut = keys([0, 1], [0.3, 0.86], [1, 0]);

  // Refracted light pooled on the floor around the knob, turning with the highlight.
  fx.shape(glassCaustic, {
    name: 'caustic', space: 'ground', size: causticSize,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.55,
    p: { angle, spokes: nSpokes, ring: 0.72, width: 0.05, trail: 2.1 },
    close: { size: shrinkOut },
  });

  // The clear glass knob itself.
  fx.shape(glassKnob, {
    name: 'knob', size: glassSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    p: { bevel: 0.1 + 0.16 * height, dome: height, pointer },
    close: { size: keys([0, 1], [0.42, 0.9], [1, 0]) },
  });

  // Fine glass dust caught in the light, swirling in depth around the knob.
  fx.field({
    name: 'dust', sprite: 'mote', rate: nDust * 1.5,
    life: [0.4, 0.9],
    from3d: { shape: 'box', at: [0, 0.04 * R, 0], w: 2.05 * orbitR, h: 1.5 * orbitR, d: 1.7 * orbitR },
    speed: 0, orbit: (TAU / 2) * turns,
    size: [R * 0.012, R * 0.028],
    alphaOver: twinkle,
    color: ['primary', 'core', 'accent'], glow: 0.68,
  });

  // The orbiting specular crescent on the rim.
  fx.shape(glassSweep, {
    name: 'highlight', size: orbitSize,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.6,
    p: { angle, span, radius: 0.88, width: sweepWidth },
    close: { size: shrinkOut },
  });

  // Bright sparkles riding the orbit ring, tilted in depth so they pass in front of and behind the knob.
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: nGlints * 1.5,
    life: [0.35, 0.85],
    from: { shape: 'ring', r: orbitR },
    speed: 0, orbit: (TAU / 2) * turns,
    size: [R * 0.05, R * 0.095], aspect: [1.05, 1.3],
    alphaOver: twinkle,
    color: ['primary', 'core', 'accent'], glow: 0.72,
    each: (p) => { p.z = (0.34 + 0.2 * p.r[0]) * p.y; },
  });

  // The hot glint at the head of the orbiting highlight.
  fx.shape(glassStar, {
    name: 'highlight', size: orbitSize,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.75,
    p: { angle, radius: 0.88, reach: 0.34, turn: (u: number) => 0.4 + angle(u) },
    close: { size: shrinkOut },
  });

  fx.sound('sparkle', { volume: 0.26 });
}

export default defineEffect({
  id: 'light.orbiting-glass-knob',
  title: 'Orbiting highlights on a glass knob',
  category: 'light',
  use: 'Place on a clear glass rotary knob or dial in a panel to show it is lit and waiting to be turned.',
  find: {
    en: ['orbiting highlights on a glass knob', 'glass dial reflection glint', 'clear glass rotary knob shine', 'lights circling a glass control'],
    zh: ['玻璃旋钮环绕高光', '玻璃表盘反光', '玻璃旋钮光晕', '环绕玻璃旋钮的闪亮'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 2, release: 0.5,
  extent: 1.55, extentMax: 2.15,
  kind: 'orbit', objects: ['knob'],
  params: {
    radius: { default: 0.86, min: 0.66, max: 1.08, about: 'Radius of the glass knob in game units.' },
    height: { default: 0.62, min: 0.38, max: 0.88, about: 'Rise of the glass dome: thicker bevel and denser refraction bands.' },
    surge: { default: 0.38, min: 0.1, max: 0.85, about: 'How much the orbiting highlight speeds up and eases back each turn; 0.1 is a steady glide.' },
    span: { default: 1.5, min: 0.7, max: 2.6, about: 'Length of the trailing highlight crescent in radians.' },
    glints: { default: 14, min: 5, max: 28, about: 'Number of bright sparkles orbiting the knob.' },
    dust: { default: 10, min: 4, max: 22, about: 'Number of fine glass dust motes swirling in the light.' },
    halo: { default: 1.45, min: 1.2, max: 1.75, about: 'Orbit radius of the sparkles, in knob radii.' },
    pool: { default: 1, min: 0.55, max: 1.5, about: 'Spread of the refracted caustic pool on the floor, in knob radii.' },
    spokes: { default: 5, min: 2, max: 9, about: 'Number of caustic beads and rays around the floor ring.' },
  },
  variants: {
    citrine: {
      about: 'A warm amber glass knob with a broad, slow highlight and a wide pool of sunlight on the floor.',
      colors: ['#ffcf6a', '#8a4a18', '#fff3c4'], speed: 0.72,
      params: { span: 2.2, pool: 1.35, glints: 9, halo: 1.42, height: 0.78 },
    },
    aqua: {
      about: 'A cool aqua glass knob with a fast tight highlight and a swarm of small sparkles.',
      colors: ['#6ff2ff', '#166a8c', '#eaffff'], speed: 1.4,
      params: { span: 1, halo: 1.22, glints: 24, dust: 20, pool: 0.72, height: 0.44 },
    },
    mini: {
      about: 'A small compact panel knob with fewer, closer sparkles for an instrument control.',
      scale: 0.66,
      params: { radius: 0.68, halo: 1.22, glints: 8, dust: 5, pool: 0.8, span: 1.2 },
    },
  },
  build(fx) { glass(fx, false); },
  reduced(fx) { glass(fx, true); },
});
