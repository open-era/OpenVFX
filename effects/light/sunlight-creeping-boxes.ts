import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { castShadow, creepingBox, sunCreepGround, sunShaft } from '../../shapes/sunlight-creeping-boxes.ts';

const params = {
  boxes: { default: 3, min: 2, max: 5, about: 'Number of wooden boxes stacked together.' },
  boxSize: { default: 0.55, min: 0.45, max: 0.68, about: 'Half-height of each box in units; the stack, its shadows and the light on it grow with it.' },
  spread: { default: 1.3, min: 0.9, max: 2.2, about: 'Half-width of the sunlit patch of floor in units.' },
  creep: { default: 0.82, min: 0.25, max: 1, about: 'How far the warm light front creeps across the stack in one loop.' },
  width: { default: 1.55, min: 0.8, max: 2.4, about: 'Width of the creeping band of sunlight in units.' },
  slant: { default: 0.34, min: 0.08, max: 0.62, about: 'Slant of the light front, the shafts in the air and the cast shadows.' },
  haze: { default: 0.5, min: 0.15, max: 1, about: 'Strength of the sunbeams in the air and the warm haze; 0.15 leaves a faint glow.' },
  motes: { default: 22, min: 8, max: 44, about: 'Dust motes drifting through the sunlit air each second.' },
};

function build(calm: boolean) {
  return (fx: Fx<keyof typeof params>) => {
    const { boxes, boxSize, spread, creep, width, slant, haze, motes } = fx.p;
    const dur = fx.duration;
    const n = Math.round(boxes);
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const s = boxSize * k;
    const lower = n === 2 ? 2 : Math.ceil(n / 2);
    const upper = n - lower;
    const pitch = 1.44 * s;
    const halfStack = ((lower - 1) / 2) * pitch + 0.80 * s;
    const bandW = width * k;
    const fullTravel = 2 * halfStack + bandW + 0.14 * k;
    const startX = -halfStack - 0.08 * k;
    const advance = creep * fullTravel;
    // The sun creeps in from the left, reaches its furthest at the middle of the loop and eases back.
    const progress = calm
      ? (u: number) => 0.60 + 0.028 * Math.sin(TAU * u)
      : (u: number) => 0.5 - 0.5 * Math.cos(TAU * u);
    const front = (u: number) => startX + advance * progress(u);
    const baseWave = fx.rand.range(0, TAU);
    const phase = (u: number) => baseWave + (calm ? 0.4 : 1) * TAU * u;
    const close = { size: keys([0, 1], [0.35, 0.55], [0.7, 0], [1, 0]) };

    // Warm patch of sun on the floor, creeping with the same front (a ground layer).
    const groundW = spread * k * 1.0;
    const groundH = spread * k * 0.54;
    fx.shape(sunCreepGround, {
      name: 'floor', space: 'ground', pos: [0, 0], size: [groundW, groundH],
      color: 'gold', color2: 'secondary', color3: 'accent',
      glow: flat ? 0 : 0.36, close,
      p: {
        edge: (u: number) => front(u) / groundW,
        slope: slant * groundH / groundW,
        band: bandW / groundW,
        phase,
      },
    });

    // Boxes stacked on the floor; each carries its own grain and its own part of the creeping front.
    const stack: { x: number; y: number; grain: number }[] = [];
    for (let i = 0; i < lower; i++) stack.push({ x: (i - (lower - 1) / 2) * pitch, y: s, grain: fx.rand.range(0, 9) });
    for (let j = 0; j < upper; j++) stack.push({ x: (j - (upper - 1) / 2) * pitch, y: 2.6 * s, grain: fx.rand.range(0, 9) });

    // Long skewed shadows thrown across the floor to the right of each box.
    const shadowLen = (0.85 + 0.50 * slant) * s;
    const shadowDep = 0.24 * s + 0.05 * k;
    for (const box of stack) {
      fx.shape(castShadow, {
        name: 'shadows', space: 'ground',
        pos: [box.x + shadowLen * 0.52 + 0.30 * s, -0.07 * s],
        size: [shadowLen, shadowDep],
        color: 'accent', color2: 'secondary', color3: 'gold', glow: 0, close,
        p: { skew: slant * 0.9 },
      });
    }

    // Slanted beams of sun in the dusty air behind the boxes, wide band following the creeping front.
    const shaftY = 1.58 * s + 0.18 * k;
    const shaftHH = 1.72 * s + 0.18 * k;
    const shaftHW = halfStack + 0.45 * s + 0.22 * k;
    fx.shape(sunShaft, {
      name: 'shaft', pos: [0, shaftY], size: [shaftHW, shaftHH],
      color: 'gold', color2: 'secondary', color3: 'core',
      glow: flat ? 0 : 0.42, close,
      p: {
        edge: (u: number) => (front(u) - slant * shaftY) / shaftHW,
        slope: slant * shaftHH / shaftHW,
        band: bandW / shaftHW,
        phase: (u: number) => phase(u) + 0.7,
        haze,
      },
    });

    for (const box of stack) {
      fx.shape(creepingBox, {
        name: 'boxes', pos: [box.x, box.y], size: s,
        color: 'gold', color2: 'secondary', color3: 'accent', glow: 0, close,
        p: {
          edge: (u: number) => (front(u) - box.x - slant * box.y) / s,
          slope: slant,
          band: bandW / s,
          phase: (u: number) => phase(u) + box.grain * 0.5,
          grain: box.grain,
        },
      });
    }

    // Dust motes drifting through the sunlit volume in front of the stack.
    const airLow = 0.26 * s;
    const airHigh = 3.15 * s + 0.30 * k;
    const airHalf = halfStack + 0.35 * s + 0.12 * k;
    const drift = calm ? 0.2 : 1;
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: motes * fx.intensity * (calm ? 0.6 : 1),
      life: [2, 4],
      from3d: { shape: 'box', at: [0, (airLow + airHigh) / 2, 0.30 * k], w: 2 * airHalf, h: airHigh - airLow, d: 0.8 * k },
      speed: [0.02 * drift, 0.09 * drift],
      gravity: -0.035 * drift,
      drag: 0.35,
      size: [0.012 * k, 0.025 * k],
      sizeOver: (u: number) => Math.sin(Math.PI * u) ** 0.55,
      alphaOver: fade(0.22, 0.34),
      color: ['gold', 'core', 'secondary'],
      glow: 0.85,
      flow: { strength: 0.07 * drift, scale: 0.55, scroll: 0.5 * drift, z: 0.04 * drift },
      close,
    });

    fx.sound('sweep', { volume: 0.12, pitch: 0.6 });
  };
}

export default defineEffect({
  id: 'light.sunlight-creeping-boxes',
  title: 'Warm sunlight creeping across boxes',
  category: 'light',
  use: 'Place at the centre of a stack of boxes in a storeroom or attic while a slow band of warm low sunlight creeps across the boxes and dust drifts in the shafts.',
  find: {
    en: ['warm sunlight creeping across boxes', 'sunlight moving over stacked boxes', 'golden light creeping over crates', 'late sun sliding across cardboard boxes', 'sunbeam sweeping over boxes'],
    zh: ['暖阳爬上纸箱', '阳光慢慢移过箱子', '暖光掠过堆叠的箱子', '午后阳光洒在箱子上', '箱堆上的暖色光带'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 8,
  release: 0.8,
  attack: 0.25,
  extent: 1.75,
  extentMax: 3.0,
  center: [0, 0.86],
  kind: 'sweep',
  objects: ['boxes'],
  params,
  variants: {
    lateAfternoon: {
      about: 'Deep amber light sweeps nearly all the way over four tall boxes with long slanted shafts.',
      colors: ['#ffb04a', '#8a3f1e', '#ffde8a', '#fff9e6'], speed: 0.8,
      params: { boxes: 4, boxSize: 0.62, slant: 0.56, width: 2.0, haze: 0.85, creep: 0.95 },
    },
    firstTrickle: {
      about: 'A pale gold trickle of morning light barely reaches two small boxes with only a few motes.',
      colors: ['#ffd88c', '#9a7a52', '#fff0b8', '#fffdf4'], speed: 0.7,
      params: { boxes: 2, boxSize: 0.47, creep: 0.48, width: 0.95, motes: 10, haze: 0.3, spread: 1.4 },
    },
    dustyAttic: {
      about: 'A broad bright sunbeam lights five big boxes through thick golden dust.',
      colors: ['#ff9f38', '#7c3a24', '#ffcb63', '#fff3cc'],
      params: { boxes: 5, boxSize: 0.6, width: 2.3, motes: 42, spread: 2.1, haze: 1 },
      parts: { motes: { size: 1.35 } },
    },
    craneCounterweights: {
      about: 'Cool grey iron-heavy blocks catch a clear pale sweep of sunlight with few motes in the air.',
      colors: ['#ecdcbc', '#343c44', '#84909a', '#faf7ee'], speed: 1.2,
      params: { boxes: 5, boxSize: 0.68, spread: 1.4, creep: 1, width: 1.7, slant: 0.22, haze: 0.3, motes: 8 },
    },
  },
  build: build(false),
  reduced: build(true),
});
