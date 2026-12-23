import { bump, clamp01, defineEffect, ease, fade, keys, pulse } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { seamBloom, seamNetwork, seamNodes } from '../../shapes/seam-bloom.ts';

type Params = 'radius' | 'density' | 'thickness' | 'bloom' | 'speed' | 'nodes' | 'sparks' | 'petals';

const DURATION = 1.6;
const FIELD_RADIUS = 0.88;

/** Shared by normal and reduced-motion builds so every part, parameter and sound stays aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const radius = fx.p.radius;
  const quad = radius / FIELD_RADIUS;
  const density = fx.p.density;
  const thickness = fx.p.thickness;
  const bloomAmt = fx.p.bloom;
  const waveSpeed = fx.p.speed;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const onLight = fx.look.backdrop === 'light';
  const pixelScale = fx.look.theme.pixel > 0 ? 1.08 : 1 + 0.1 * (fx.look.chunk - 1);

  // Keep glows vivid on dark and saturated/crisp without washing out on light backdrops.
  const bloomGlow = flat ? 0.22 : onLight ? 0.26 : 0.88;
  const seamGlow = flat ? 0.35 : onLight ? 0.36 : 0.96;
  const nodeGlow = flat ? 0.35 : onLight ? 0.38 : 1.0;

  // When a single part is recoloured by itself, route its core role so the recolour shows clearly.
  const seamCore: Role = fx.recoloured('seams', true) ? 'primary' : 'core';
  const nodeCore: Role = fx.recoloured('nodes', true) ? 'accent' : 'core';

  // Act 1: glowing seams trace outward from the central junction over openSpan; in flat mode retract cleanly at end.
  const openSpan = clamp01(0.38 / Math.max(0.4, waveSpeed));
  const reachAt = (u: number): number => {
    const t = clamp01(u / Math.max(0.12, openSpan));
    const open = calm ? 0.62 + 0.42 * ease.out(t) : 0.14 + 0.92 * ease.outCubic(t);
    if (!flat) return open;
    const close = keys([0, 1], [0.7, 1], [0.83, 0], [1, 0])(u);
    return open * close;
  };

  // Act 2 -> Act 3: tight seams first, then lush bright colour swells wide outward before retracting cleanly.
  const bloomSpreadUv = ((flat ? 0.195 : 0.275) * bloomAmt) / Math.pow(density / 1.85, 0.52);
  const bloomEnv = flat
    ? keys([0, 0.04], [0.14, 0.16], [0.34, 0.88], [0.54, 1.14], [0.7, 0.62], [0.78, 0], [1, 0])
    : keys([0, 0.04], [0.16, 0.22], [0.38, 0.98], [0.56, 1.18], [0.78, 0.54], [0.94, 0], [1, 0]);

  const seamWidthUv = 0.023 * thickness * pixelScale;
  const seamEnv = flat
    ? keys([0, 0.45], [0.12, 1.0], [0.54, 1.05], [0.74, 0.72], [0.82, 0], [1, 0])
    : keys([0, 0.35], [0.12, 1.0], [0.52, 1.08], [0.78, 0.55], [0.94, 0], [1, 0]);

  const nodeSizeUv = 0.098 * fx.p.nodes * (0.82 + 0.18 * bloomAmt) * pixelScale;
  const nodeEnv = flat
    ? keys([0, 0], [0.14, 0.62], [0.36, 1.15], [0.62, 0.85], [0.76, 0], [1, 0])
    : keys([0, 0], [0.16, 0.65], [0.38, 1.18], [0.65, 0.78], [0.91, 0], [1, 0]);

  // ---- 1. Vivid multi-colour bloom swelling wide outward from every seam (+ synced light).
  fx.shape(seamBloom, {
    name: 'bloom',
    at: 0.04,
    dur: DURATION - 0.06,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: bloomGlow,
    alpha: soft ? keys([0, 0], [0.16, 0.78], [0.46, 0.98], [0.76, 0.56], [0.96, 0], [1, 0]) : 1,
    p: {
      radius: FIELD_RADIUS,
      density,
      spread: (u) => bloomSpreadUv * bloomEnv(u) * (calm ? 0.85 : 1),
      reach: reachAt,
      intensity: (u) => {
        const wave = calm ? 0.92 : 0.9 + 0.16 * pulse(2)(u);
        return clamp01(0.75 + 0.32 * bloomAmt) * wave;
      },
      phase,
      solid: flat ? 1 : 0,
    },
  });

  fx.light({
    name: 'bloom',
    at: 0.04,
    dur: DURATION - 0.1,
    color: 'primary',
    intensity: (u) => (0.9 + 0.65 * bloomAmt) * keys([0, 0], [0.24, 0.8], [0.48, 1.15], [0.78, 0.45], [0.96, 0], [1, 0])(u),
    radius: radius * 2.2,
  });

  // ---- 2. Glowing interconnected seam filaments tracing out and pulsing brightly before cooling shut.
  fx.shape(seamNetwork, {
    name: 'seams',
    at: 0,
    dur: DURATION - 0.04,
    size: quad,
    color: 'primary',
    color2: seamCore,
    color3: 'accent',
    glow: seamGlow,
    alpha: soft ? keys([0, 0.5], [0.08, 1], [0.66, 0.9], [0.94, 0], [1, 0]) : 1,
    p: {
      radius: FIELD_RADIUS,
      density,
      width: (u) => seamWidthUv * seamEnv(u),
      reach: reachAt,
      pulse: (u) => (calm ? 0.25 : 0.45 + 0.55 * pulse(2)(u)),
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Radiant junction flares blooming where three seams intersect.
  if (fx.p.nodes > 0) {
    fx.shape(seamNodes, {
      name: 'nodes',
      at: 0.06,
      dur: DURATION - 0.14,
      size: quad,
      color: 'accent',
      color2: nodeCore,
      color3: 'primary',
      glow: nodeGlow,
      alpha: soft ? keys([0, 0], [0.16, 0.95], [0.46, 1], [0.76, 0.55], [0.92, 0], [1, 0]) : 1,
      p: {
        radius: FIELD_RADIUS,
        density,
        nodeSize: (u) => nodeSizeUv * nodeEnv(u),
        reach: reachAt,
        phase,
        solid: flat ? 1 : 0,
      },
    });
  }

  // ---- 4. Luminous colour wisps / plumes lifting outward off the blooming seams.
  if (fx.p.petals > 0) {
    fx.sprites({
      name: 'petals',
      at: 0.18,
      sprite: 'puff',
      count: Math.max(1, Math.round(fx.p.petals * fx.intensity)),
      emit: 0.4,
      life: [0.36, 0.66],
      from: { shape: 'disc', r: radius * 0.58 },
      speed: calm ? [0.18, 0.42] : [0.45, 1.05],
      gravity: -1.1,
      drag: 1.7,
      wobble: calm ? undefined : { amp: 0.14, freq: 2.2 },
      size: [0.11, 0.21],
      sizeOver: keys([0, 0.15], [0.24, 1], [0.68, 0.78], [0.92, 0], [1, 0]),
      alpha: soft ? 0.68 : 1,
      alphaOver: fade(0.1, 0.34),
      rot: [-3.14, 3.14],
      spin: calm ? [-0.25, 0.25] : [-1.1, 1.1],
      color: ['secondary', 'accent', 'primary'],
      glow: flat ? 0.18 : onLight ? 0.24 : 0.76,
    });
  }

  // ---- 5. Bright sparks and motes bursting and rising from the glowing seams.
  if (fx.p.sparks > 0) {
    fx.sprites({
      name: 'sparks',
      at: 0.14,
      sprite: 'mote',
      count: Math.max(1, Math.round(fx.p.sparks * fx.intensity)),
      emit: 0.44,
      life: [0.34, 0.64],
      from: { shape: 'disc', r: radius * 0.64 },
      speed: calm ? [0.22, 0.55] : [0.58, 1.4],
      gravity: -1.8,
      drag: 1.5,
      wobble: calm ? undefined : { amp: 0.12, freq: 3.1 },
      size: [0.06, 0.115],
      sizeOver: bump(0.24),
      alphaOver: fade(0.08, 0.34),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0.3 : onLight ? 0.38 : 0.96,
    });
  }

  // ---- 6. Sound and gentle bloom feel.
  fx.sound('rise', { at: 0, volume: 0.52, pitch: 1.08 });
  fx.sound('sparkle', { at: 0.2, volume: 0.64, pitch: 1.18 });
  fx.sound('sweep', { at: 0.4, volume: 0.44, pitch: 1.32 });
  if (!calm) {
    fx.feel({ at: 0.14, shake: 0.07, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'light.seam-bloom',
  title: 'Seam color bloom',
  category: 'light',
  kind: 'rim',
  objects: [],
  use: 'Vivid bright colour ignites and blooms wide outward from interconnected seams, swelling with luminous plumes, junction flares and rising sparks; place it over stone, doors, armour or artefacts awakening with light.',
  find: {
    en: [
      'bright color blooming from seams',
      'color blooming from seams',
      'seam bloom',
      'glowing seams',
      'light from cracks',
      'radiant seams',
      'kintsugi glow',
      'luminous cracks',
      'blooming cracks',
    ],
    zh: ['缝隙绽放亮光', '裂缝溢彩', '接缝光芒绽放', '金缮光晕', '裂纹光华'],
  },
  events: ['chest.open', 'spell.cast', 'levelup', 'spawn'],
  timing: 'once',
  duration: DURATION,
  attack: 0.06,
  extent: 2.4,
  // At max radius 3.4, quad half-size is 3.4 / 0.88 = 3.86 and buoyant sparks/petals stay inside 4.1.
  extentMax: 4.1,
  elemental: true,
  params: {
    radius: { default: 2.0, min: 1.0, max: 3.4, about: 'Outer reach of the organic seam network and blooming colour field, in units.' },
    density: { default: 1.85, min: 1.1, max: 3.2, about: 'How tightly packed the seam network is: 1.1 broad stone slabs, 3.2 dense mosaic seams.' },
    thickness: { default: 1.0, min: 0.45, max: 2.0, about: 'Width of the luminous seam filaments racing along each joint.' },
    bloom: { default: 1.0, min: 0.35, max: 1.85, about: 'How far and vividly bright colour swells outward from each seam.' },
    speed: { default: 1.0, min: 0.45, max: 1.8, about: 'How fast the glowing bloom wave spreads outward from the central seam junction.' },
    nodes: { default: 1.0, min: 0, max: 2.0, about: 'Size of the star-like light flares erupting at seam junctions; 0 for none.' },
    sparks: { default: 22, min: 0, max: 48, about: 'How many bright glowing sparks and motes drift upward from the seams; 0 for none.' },
    petals: { default: 14, min: 0, max: 36, about: 'How many soft luminous colour wisps lift off the blooming seams; 0 for none.' },
  },
  variants: {
    kintsugi: {
      about: 'Molten gold and warm amber blooming cleanly through bold sparse ceramic seams with crisp star junctions.',
      colors: ['#ffd447', '#ff7b1c', '#fff0a8', '#ffffff'],
      params: { density: 1.3, thickness: 1.35, bloom: 0.72, nodes: 1.55, petals: 8 },
    },
    prism: {
      about: 'Electric magenta, cyan and gold surging wide across dense mosaic seams with lush colour plumes and sparks.',
      colors: ['#ff2e97', '#00d9ff', '#ffe64d'],
      params: { density: 2.8, bloom: 1.65, sparks: 40, petals: 30, speed: 1.35 },
    },
    aurora: {
      about: 'Cool emerald, violet and aquamarine light blooming slowly from broad seams with no sharp junction flares.',
      colors: ['#3dffb4', '#6b4dff', '#7ef9ff'],
      params: { radius: 2.5, density: 1.45, bloom: 1.5, speed: 0.6, nodes: 0, petals: 28 },
      speed: 0.85,
    },
    ember: {
      about: 'Fiery crimson and bright amber pouring from tight fractured seams with intense rising sparks and no wisps.',
      colors: ['#ff4d1a', '#b8142c', '#ffc83d'],
      params: { density: 2.75, thickness: 1.45, bloom: 0.9, sparks: 44, nodes: 1.3 },
      parts: { petals: { off: true } },
    },
    seamDust: {
      about: 'Fine grains of pale gold dust glow faintly in hairline seams and drift slowly upward.',
      colors: ['#cead79', '#977353', '#efcf96', '#ffebc5'],
      blend: 'normal',
      speed: 0.52,
      intensity: 0.68,
      glow: 0.52,
      volume: 0.12,
      params: { density: 2.25, thickness: 0.8, bloom: 0.35, speed: 0.8, nodes: 0.24, sparks: 48, petals: 0 },
      parts: {
        bloom: { colors: ['#584026', '#352d28', '#735632'] },
        seams: { colors: ['#463923', '#433326', '#665237', '#756039'] },
        sparks: { size: 0.72 },
      },
    },
    crackedGlass: {
      about: 'Blue-white streaks race along cracks in glass and glint where the fractures meet.',
      colors: ['#288ddb', '#285cae', '#9de7ff', '#ffffff'],
      blend: 'normal',
      speed: 1.55,
      params: { radius: 2.35, density: 1.24, thickness: 0.67, bloom: 0.37, speed: 1.8, nodes: 0.8, sparks: 0, petals: 0 },
      parts: { bloom: { colors: ['#21549c', '#2875ac', '#418dcc'] } },
    },
    abyssal: {
      about: 'Deep indigo and ultraviolet light seeping slowly from bold seams using normal blend for bright scenes.',
      colors: ['#5a2dff', '#1f0b5e', '#d957ff'],
      blend: 'normal',
      params: { radius: 2.3, density: 1.4, thickness: 1.5, bloom: 1.25, speed: 0.75 },
      volume: 0.75,
    },
    paintBloom: {
      about: 'Thick teal wet paint seeps along broad seams and blooms outward in glossy soft pools on glass.',
      colors: ['#00b3b3', '#007a80', '#5ff2e6', '#e6fffb'],
      blend: 'normal',
      glow: 0.52,
      speed: 0.8,
      params: { radius: 2.1, density: 1.3, thickness: 1.85, bloom: 1.85, speed: 0.65, nodes: 0.55, sparks: 0, petals: 0 },
      parts: {
        bloom: { colors: ['#00a3a3', '#00cfc4', '#66fff2'] },
        seams: { colors: ['#00b3b3', '#00a3a3', '#58efe4', '#74f6ec'], size: 1.06 },
        nodes: { colors: ['#b9fff7', '#e6fffb', '#4ae6da'] },
      },
    },
    sunCracks: {
      about: 'Pale warm sunlight threads thin cracks in stone with narrow bright lines and no wide glow or plumes.',
      colors: ['#ffe9a8', '#ffd166', '#fffbe0', '#ffffff'],
      glow: 1.05,
      params: { radius: 2.1, density: 1.35, thickness: 0.55, bloom: 0.35, speed: 1.15, nodes: 0.35, sparks: 6, petals: 0 },
      parts: {
        bloom: { colors: ['#ffeec0', '#ffdc8c', '#fffbe8'], size: 0.7 },
        sparks: { size: 0.75 },
      },
    },
    caveGlow: {
      about: 'Soft pale light seeps slowly through one broad stone crevice without flashing seam lines, flares, sparks or rising mist.',
      colors: ['#e2f1ff', '#c4dcec', '#fff4dc', '#ffffff'],
      edge: 0.92,
      intensity: 0.68,
      glow: 0.7,
      speed: 0.6,
      params: { radius: 2.0, density: 1.1, thickness: 1.5, bloom: 1.8, speed: 0.55, nodes: 0, sparks: 0, petals: 0 },
      parts: { seams: { off: true }, bloom: { speed: 1.15 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
