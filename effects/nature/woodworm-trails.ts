import { defineEffect, keys } from '../../core/index.ts';
import { borer, gallery, timber } from '../../shapes/woodworm-trails.ts';

const duration = 3.2;

/** Low-poly bevelled wooden board slab (12 vertices, 20 triangles = 60 vertices) lying flat on the floor. */
const PLANK_SLAB = {
  kind: 'custom' as const,
  positions: [
    -0.84, -0.60, 0,
     0.84, -0.60, 0,
     0.84,  0.60, 0,
    -0.84,  0.60, 0,
    -0.84, -0.60, 0.042,
     0.84, -0.60, 0.042,
     0.84,  0.60, 0.042,
    -0.84,  0.60, 0.042,
    -0.81, -0.57, 0.056,
     0.81, -0.57, 0.056,
     0.81,  0.57, 0.056,
    -0.81,  0.57, 0.056,
  ],
  indices: [
    0, 2, 1,  0, 3, 2,
    0, 1, 5,  0, 5, 4,
    1, 2, 6,  1, 6, 5,
    2, 3, 7,  2, 7, 6,
    3, 0, 4,  3, 4, 7,
    4, 5, 9,  4, 9, 8,
    5, 6, 10, 5, 10, 9,
    6, 7, 11, 6, 11, 10,
    7, 4, 8,  7, 8, 11,
    8, 9, 10, 8, 10, 11,
  ],
};

function burrow(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { count, radius, bend, grain, reach, pace, width } = fx.p as Record<'count' | 'radius' | 'bend' | 'grain' | 'reach' | 'pace' | 'width', number>;
  const rows = Math.round(count);
  const scale = Math.sqrt(fx.intensity) * 2.35;
  const envelope = keys([0, 0], [0.07, 1], [0.79, 1], [0.89, 0.81], [0.96, 0]);
  const size = (u: number) => scale * envelope(u);
  fx.mesh({
    name: 'wood',
    dur: duration,
    geometry: PLANK_SLAB,
    size,
    variation: 0,
    speed: 0,
    lift: 0,
    gravity: 0,
    spin: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    emissive: 0.06,
    rim: 0.35,
    fallback: 'none',
  });
  fx.shape(timber, {
    name: 'wood', dur: duration, space: 'ground', pos: (u) => [0, 0, 0.058 * size(u)],
    size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { grain },
  });
  for (let i = 0; i < rows; ++i) {
    const lane = (i + 0.5 - rows / 2) * (1.08 / rows);
    const direction = i % 2 ? -1 : 1;
    const phase = i * 2.4;
    const lead = i * 0.034;
    const head = (u: number) => {
      const t = Math.min(1, Math.max(0, (u - lead) / pace));
      const progress = t * t * (3 - 2 * t);
      const bite = calm ? 0 : 0.009 * Math.sin(78 * u + phase);
      return -0.72 + reach * (calm ? 0.54 + 0.27 * progress : 0.12 + 0.88 * progress) + bite;
    };
    const thickness = radius * Math.sqrt(3 / rows);
    const clearance = 0.51 / rows - 1.18 * thickness * width;
    const path = { lane, direction, phase, head, radius: thickness, bend: bend * Math.min(3 / rows, Math.max(0.36, clearance / 0.115)) };
    fx.shape(gallery, {
      name: 'tunnels', dur: duration, space: 'ground', pos: (u) => [0, 0, 0.066 * size(u)],
      size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...path, width: width * Math.min(1, 0.36 / (rows * thickness * 1.55)) },
    });
    fx.shape(borer, {
      name: 'larvae', dur: duration, space: 'ground', pos: (u) => [0, 0, 0.08 * size(u)],
      size, color: fx.recoloured('larvae', true) ? 'primary' : 'core',
      color2: 'accent', color3: 'secondary', glow: 0,
      p: { ...path, pallor: fx.recoloured('larvae') ? 0 : 1, chew: (u) => phase + (calm ? 5 : 78) * u },
    });
  }
  fx.sound('hit', { volume: 0.18, pitch: 1.5 });
}

export default defineEffect({
  id: 'nature.woodworm-trails',
  title: 'Woodworm trails',
  category: 'nature',
  use: 'Center on an infested board to show pale segmented grubs chewing winding tunnels through the wood.',
  find: {
    en: ['pale larvae chew wood lines', 'woodworm trails', 'grubs boring into timber', 'beetle larva tunnels', 'insects eating wood grain'],
    zh: ['蛀虫啃木头', '白色幼虫蛀木纹', '木板虫蛀隧道', '甲虫幼虫钻木'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 2.4, extentMax: 2.4,
  kind: 'trace', objects: ['wood', 'larvae'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of grubs cutting separate channels.' },
    radius: { default: 0.068, min: 0.05, max: 0.08, about: 'Thickness of each grub relative to the timber.' },
    bend: { default: 0.093, min: 0.025, max: 0.115, about: 'How far each channel wanders across the grain.' },
    grain: { default: 9, min: 4, max: 16, about: 'Density of the growth lines in the board.' },
    reach: { default: 1.37, min: 0.87, max: 1.46, about: 'Distance each grub eats along the board.' },
    pace: { default: 0.69, min: 0.44, max: 0.82, about: 'Fraction of the play spent cutting each tunnel.' },
    width: { default: 1.27, min: 1, max: 1.55, about: 'Width of the ragged cut relative to its occupant.' },
  },
  variants: {
    oak: {
      about: 'Two fat ivory larvae cut deep, crooked tracks through warm oak.',
      colors: { primary: '#e89a48', secondary: '#803c1a', accent: '#ffd577', core: '#fff6d2' },
      params: { count: 2, radius: 0.079, bend: 0.112, width: 1.48 },
    },
    pinholes: {
      about: 'A brood of small borers cuts four short, nearly straight channels in quick succession.',
      params: { count: 4, radius: 0.051, bend: 0.035, pace: 0.52, reach: 1.05, grain: 14 }, speed: 1.3,
    },
    underBark: {
      about: 'Play the slow winding cuts over existing bark without drawing the board.',
      parts: { wood: { off: true } }, params: { bend: 0.114, pace: 0.8, radius: 0.078 }, speed: 0.8,
    },
    lullaby: {
      about: 'Pale ivory grubs glide slowly and softly through pale timber to a low hum.',
      colors: { primary: '#c9b99b', secondary: '#7c6d56', accent: '#efe3ca', core: '#fffbe9' },
      params: { bend: 0.064, pace: 0.78, radius: 0.074, width: 1.18, reach: 1.34 },
      speed: 0.55, saturation: 0.86, brightness: 1.04,
      sounds: { hit: 'hum' }, volume: 0.45, pitch: 0.7,
    },
  },
  build(fx) { burrow(fx, false); },
  reduced(fx) { burrow(fx, true); },
});
