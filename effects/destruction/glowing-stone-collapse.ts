import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import { faultStone } from '../../shapes/glowing-stone-collapse.ts';

export default defineEffect({
  id: 'destruction.glowing-stone-collapse',
  title: 'Crumbling stone with glowing cracks',
  category: 'destruction',
  use: 'Play at the centre of a boulder as light spreads along its seams and it falls apart.',
  find: {
    en: ['crumbling stone with glowing cracks', 'molten rock split', 'glowing boulder fracture', 'luminous rubble'],
    zh: ['发光裂缝岩石崩塌', '碎石发光', '熔岩开裂'],
  },
  events: ['break.stone'],
  timing: 'once',
  duration: 1.36,
  extent: 2,
  extentMax: 2.7,
  center: [0, -0.22],
  elemental: true,
  kind: 'debris',
  objects: ['stone'],
  params: {
    radius: { default: 1.38, min: 0.96, max: 1.8, about: 'Half width of the stone before the first split.' },
    seam: { default: 0.036, min: 0.018, max: 0.062, about: 'Width of the incandescent fissures relative to the rock.' },
    delay: { default: 0.46, min: 0.29, max: 0.61, about: 'Seconds of rising heat before the rock gives way.' },
    chunks: { default: 17, min: 8, max: 34, about: 'Number of falling pieces of stone.' },
    heft: { default: 0.16, min: 0.1, max: 0.24, about: 'Typical half width of a broken piece.' },
    kick: { default: 1.55, min: 0.65, max: 2.35, about: 'Outward speed of the rubble as pressure escapes.' },
    sparks: { default: 24, min: 8, max: 48, about: 'Number of incandescent chips scattered by the split.' },
    gauge: { default: 0, min: 0, max: 1, about: 'Flatten the rock into a segmented gauge that cracks from the left.' },
  },
  variants: {
    gauge: {
      about: 'A stone meter fills with glowing cracks from the left and shatters at full charge.',
      params: { gauge: 1, delay: 0.61, radius: 1.7, heft: 0.1, sparks: 12, kick: 0.7 },
    },
    magma: {
      about: 'Wide molten seams release a shower of cinders and heavy volcanic rubble.',
      colors: ['#ff651c', '#72253a', '#ffd45b'], params: { seam: 0.058, heft: 0.22, sparks: 48, kick: 2.2 },
    },
    frost: {
      about: 'A small frozen stone fractures quickly into a spray of fine splinters.',
      colors: ['#59dbff', '#394da0', '#bbfff8'], params: { radius: 1.04, chunks: 32, delay: 0.3, heft: 0.11, seam: 0.023 },
    },
    heavySnow: {
      about: 'A slab of packed snow breaks into heavy falling chunks and a spray of powder.',
      colors: ['#e1f2ff', '#adc9df', '#ffffff', '#f4fbff'],
      glow: 0, gravity: 1.75,
      params: { radius: 1.55, gauge: 0.24, delay: 0.3, seam: 0.018, chunks: 24, heft: 0.1, kick: 1.6, sparks: 26 },
      parts: {
        stone: { stretch: [1.05, 0.86], brightness: 1.32, colors: ['#e6f7ff', '#d7edff', '#ffffff'] },
        cracks: { off: true },
        rubble: { size: 0.65, density: 1.6 },
        sparks: { size: 3, delay: 0.11, stretch: [1, 0.72], colors: ['#e0f0ff', '#b3d5ee', '#ffffff'] },
        grit: { size: 1.7, density: 1.5 },
      },
    },
    rainbowBloom: {
      about: 'Rainbow light spreads through a dark rock and spills outward in glowing motes.',
      colors: ['#6723ff', '#36334c', '#19aaff', '#49ffed'],
      speed: 0.78, gravity: 0, glow: 1.1,
      params: { radius: 1.23, seam: 0.048, delay: 0.55, chunks: 28, heft: 0.17, kick: 2.35, sparks: 38 },
      parts: {
        stone: { colors: ['#8279a1', '#342f49', '#cbc0dd'] },
        rubble: { size: 1.16, glow: 1, blend: 'add', colors: ['#ff3615', '#ff168b', '#ffbf00'] },
        sparks: { size: 2.05, glow: 1, colors: ['#13faff', '#12ff37', '#e0ff16'] },
        grit: { size: 3, glow: 1, blend: 'add', colors: ['#583aff', '#00bfff'] },
      },
    },
    stoneBridge: {
      about: 'Glowing seams split a flat stone bridge deck and its blocks tumble down.',
      colors: ['#ff822b', '#4d4954', '#ffce64', '#fff6cc'],
      gravity: 1.65, speed: 0.85, glow: 0.72,
      params: { gauge: 1, radius: 1.8, seam: 0.027, delay: 0.56, chunks: 18, heft: 0.15, kick: 0.92, sparks: 12 },
      parts: {
        stone: { stretch: [1.08, 0.74], colors: ['#a79a88', '#494556', '#eed8aa'] },
        cracks: { stretch: [1.08, 0.74] },
        rubble: { colors: ['#b4a694', '#827563', '#494556'] },
        grit: { colors: ['#a69b8d', '#695f56'] },
      },
    },
    stripedGel: {
      about: 'Glowing pink fractures ripple through a translucent blue gel slab and split it into wavy stripes.',
      colors: ['#ff2684', '#187bc1', '#ffb064', '#fff4dd'],
      speed: 0.82, gravity: 0.28, glow: 0.72, stretch: [0.95, 2.15],
      params: { gauge: 1, radius: 1.72, seam: 0.023, delay: 0.61, chunks: 12, kick: 0.85 },
      parts: {
        stone: { opacity: 0.76, colors: ['#49fff1', '#3523b5', '#a4ffff'] },
        rubble: { off: true },
        sparks: { off: true },
        grit: { size: 2.65, colors: ['#36e9ff', '#fd66be'] },
      },
    },
    emberWall: {
      about: 'A scorched stone wall crumbles into falling rubble, pale dust and glowing orange embers.',
      colors: ['#f04413', '#574c46', '#ff9626', '#ffe8a5'],
      gravity: 0.95, speed: 0.84, glow: 0.78, stretch: [0.94, 1.6],
      params: { gauge: 1, radius: 1.62, seam: 0.021, delay: 0.42, chunks: 32, heft: 0.15, kick: 1.3, sparks: 42 },
      parts: {
        stone: { stretch: [1, 1.7], colors: ['#a58c73', '#514947', '#d0b998'] },
        cracks: { stretch: [1, 1.7], opacity: 0.45, glow: 0.3 },
        rubble: { colors: ['#937964', '#504644', '#c2a485'] },
        sparks: { size: 1.28, delay: 0.24, density: 1.45, colors: ['#f93908', '#ff6812', '#ffab2f', '#ff9221'] },
        grit: { size: 3.6, density: 2, opacity: 0.35, glow: 0, colors: ['#ac9480', '#a48b75', '#dbc5a6'] },
      },
    },
    metalSwarm: {
      about: 'A steel bar cracks with glowing seams and breaks into a rising luminous swarm.',
      colors: ['#ffbf2e', '#556373', '#ffe373', '#fffbe6'],
      gravity: -0.22,
      params: { gauge: 1, radius: 1.52, seam: 0.028, delay: 0.42, chunks: 34, heft: 0.1, kick: 2.35, sparks: 48 },
      parts: {
        stone: { colors: ['#8e9eb0', '#4d5a69', '#d8e2ec'], stretch: [0.82, 1.36] },
        cracks: { stretch: [0.82, 1.36] },
        rubble: { glow: 1, blend: 'add', size: 0.48, density: 1.25, colors: ['#ffbe2e', '#ffe478', '#fff9d6'] },
        sparks: { density: 1.75, size: 0.95 },
        grit: { glow: 1, blend: 'add', size: 1.35, density: 1.6, colors: ['#ffd24d', '#fff4bd'] },
      },
    },
    glowingMask: {
      about: 'A pale porcelain mask splits along glowing violet seams and breaks into bright shards.',
      colors: ['#6f22ff', '#f4f3f0', '#ff20a8', '#ffd9ff'],
      speed: 0.94, glow: 1, stretch: [0.79, 1.28],
      params: { radius: 1.26, seam: 0.04, delay: 0.5, chunks: 20, heft: 0.13, kick: 1.85, sparks: 30 },
      parts: {
        stone: { colors: ['#f7f6f4', '#d8d7de', '#ffffff'], brightness: 1.28 },
        cracks: { colors: ['#6f22ff', '#ff20a8', '#ffd9ff'], glow: 0.9 },
        rubble: { colors: ['#f8f7f5', '#d9d8df', '#c9c8d2'], size: 0.72 },
        sparks: { colors: ['#6f22ff', '#ff4fc0', '#ffd9ff'], size: 0.92 },
        grit: { colors: ['#ecebf0', '#b47bff'], size: 1.35 },
      },
    },
  },
  build(fx) {
    const { radius, seam, delay, chunks, heft, kick, sparks, gauge } = fx.p;
    const power = Math.sqrt(fx.intensity);
    const size = radius * (0.72 + 0.28 * power);
    const dur = delay + 0.36;
    const split = delay / dur;
    const p = {
      gauge,
      gap: keys([0, seam * 0.5], [split, seam * 1.25], [1, seam]),
      heat: keys([0, 0.12], [split * 0.88, 1.2], [1, 1.2]),
      erosion: keys([0, 0], [split, 0.04], [1, 1]),
    };
    fx.shape(faultStone, {
      name: 'stone', size, dur, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p,
    });
    fx.shape(faultStone, {
      name: 'cracks', size, dur, color: 'primary', color2: 'accent', color3: 'core', glow: 0.85,
      p: { ...p, seams: 1 },
    });
    const source = { shape: 'box', w: size * 1.28, h: size * (0.83 - gauge * 0.6) } as const;
    const chunkSize = heft * (1 + fx.look.edge * 0.58);
    fx.sprites({
      name: 'rubble', sprite: fx.look.edge > 0.2 ? 'square' : 'shard',
      at: delay + 0.025, count: chunks * fx.intensity,
      from: source, emit: 0.16, life: [0.36, 0.54], speed: [kick * 0.32, kick], drag: 1.8,
      dir: Math.PI / 2, spread: 3.7, gravity: 12, spin: [-7, 7], rot: [0, TAU],
      size: [chunkSize * 0.65, chunkSize * 1.4], aspect: [1, 1.38],
      sizeOver: keys([0, 0.54], [0.18, 1], [0.6, 0.86], [1, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: delay * 0.75, from: source, count: sparks * fx.intensity,
      emit: 0.21, life: [0.2, 0.49], speed: [1.1, 3.3], drag: 3, gravity: 4,
      size: [0.04, 0.078], aspect: [1.2, 3.4], sizeOver: fall(0.24),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
    fx.sprites({
      name: 'grit', sprite: 'mote', at: delay + 0.12, from: source, count: chunks * fx.intensity * 1.5,
      emit: 0.14, life: [0.27, 0.48], speed: [0.5, kick + 0.5], drag: 2.8, gravity: 9,
      size: [0.044, 0.094], sizeOver: ramp(1, 0, ease.in),
      color: ['secondary', 'accent'], glow: 0.18,
    });
    fx.feel({ at: delay, shake: 0.15, hitstop: 28 });
    fx.sound('hit', { pitch: 0.82, volume: 0.58 });
    fx.sound('heavy', { at: delay, pitch: 0.76, volume: 0.8 });
    fx.sound('hit', { at: delay + 0.21, pitch: 1.23, volume: 0.32 });
  },
});
