import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lanternCap, lanternSpots, lanternStem } from '../../shapes/cycling-mushroom-spots.ts';
import { mushroomPool, mushroomStemShadow } from '../../shapes/ambient-cycling-mushroom-spots-depth.ts';

type Controls = 'radius' | 'height' | 'girth' | 'dome' | 'count' | 'spotSize' | 'cycles' | 'wave';

const paint = (calm: boolean) => (fx: Fx<Controls>): void => {
  const { radius, height, girth, dome, count, spotSize, cycles, wave } = fx.p as Record<Controls, number>;
  const start = fx.rand.next();
  const turns = calm ? 1 : Math.round(cycles);
  const close = { size: keys([0, 1], [0.14, 0.98], [0.48, 0.36], [0.72, 0]) };
  const groundClose = { size: keys([0, 1], [0.12, 0.98], [0.46, 0.4], [0.7, 0]) };
  const moteClose = { size: keys([0, 1], [0.3, 0.72], [0.85, 0]), alpha: keys([0, 1], [0.45, 0.95], [0.9, 0]) };
  const power = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const n = fx.intensity;
  const spots = Math.round(count);
  const spotScale = spotSize * Math.min(1.12, 0.7 + 0.3 * power);
  // A half-grown cap in front of the taller one, with its own place in the colour wave.
  const pair = ([[-0.45, 1, 0.05, 0], [0.93, 0.58, -0.06, 0.36]] as const).map(([side, scale, foot, lag]) => {
    const x = radius * side;
    const r = radius * scale;
    const stalk = height * scale;
    const y = foot + stalk;
    const lean = (side < 0 ? 0.085 : -0.12) + fx.rand.range(-0.04, 0.04);
    const bow = (side < 0 ? 1 : -1) * fx.rand.range(0.15, 0.37);
    const phase = (u: number) => start + u * turns - lag;
    const z = -foot;
    return { x, r, stalk, y, z, foot, lean, bow, phase, big: side < 0 };
  });

  // 1. Floor marks: the cycling pool of light spilled by each spotted cap, and a contact shadow at each stalk's foot.
  for (const m of pair) {
    fx.shape(mushroomPool, {
      name: 'spots', space: 'ground', pos: [m.x, -m.z], close: groundClose,
      size: [(flat ? 0.82 : 1.22) * m.r, (flat ? 0.4 : 0.58) * m.r], glow: soft ? 0.72 : 0,
      color: 'primary', color2: 'accent', color3: 'secondary',
      p: {
        phase: m.phase, wave, radius: spotScale, count: spots,
        light: (calm ? 0.82 : 1) * (0.68 + 0.32 * power), power: 2,
      },
    });
    fx.shape(mushroomStemShadow, {
      name: 'stalks', space: 'ground', pos: [m.x, -m.z], close: groundClose,
      size: [((flat ? 0.46 : 0.52) + (flat ? 0.5 : 0.55) * girth) * m.r, (flat ? 0.3 : 0.34) * m.r],
      glow: soft ? 0.15 : 0,
      color: 'primary', color2: 'secondary',
      p: { dense: 0.62 + 0.1 * power, soft: 0.58 },
    });
  }

  // 2. Upright artwork standing above those marks, with real light thrown by the glowing spots.
  for (const m of pair) {
    fx.shape(lanternStem, {
      name: 'stalks', pos: [m.x, m.y, m.z], facing: 'upright', size: [0.45 * m.r, 1.06 * m.stalk], close,
      color: 'primary', color2: 'secondary', color3: 'core', p: { bow: m.bow, girth },
    });
    // Fold the two wings around a shared lip; their spots follow the very same planes.
    for (const side of [-1, 1]) {
      const cap = {
        pos: [m.x, m.y, m.z + 0.12 * m.r] as const, facing: [side * 0.28, 0, 1] as const,
        size: [1.12 * m.r, 1.1 * m.r * dome] as const, close,
      };
      fx.shape(lanternCap, {
        ...cap, name: 'caps', color: 'primary', color2: 'secondary', color3: 'accent', p: { side, lean: m.lean, phase: m.phase },
      });
      fx.shape(lanternSpots, {
        ...cap, name: 'spots', color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.12,
        p: { side, lean: m.lean, phase: m.phase, wave, radius: spotScale, count: spots, light: power },
      });
    }
    fx.light({
      name: 'spots', pos: [m.x, m.y + 0.18 * m.r * dome], color: m.big ? 'accent' : 'primary',
      radius: 2.1 * m.r + 0.7,
      intensity: (u: number) => {
        const c = m.phase(u) - Math.floor(m.phase(u));
        const beat = 0.5 + 0.5 * Math.cos(6.283185307 * 3 * c);
        return (calm ? 0.7 : 0.88) * (0.55 + 0.45 * beat) * (0.7 + 0.3 * power);
      },
      close: { alpha: keys([0, 1], [0.3, 1], [0.92, 0]) },
    });
  }

  // 3. Luminous spores shed by each spotted cap: a 3D cloud around the cap that drifts in depth and lifts buoyantly.
  for (const m of pair) {
    const rate = Math.max(2, Math.round((4.0 + 0.65 * spots) * n * (m.big ? 1 : 0.72)));
    const drift = (calm ? 0.45 : 1) * power;
    fx.field({
      name: 'spots', sprite: 'mote', rate, life: [0.9, 1.4],
      from3d: { shape: 'sphere', at: [m.x, m.y + 0.14 * m.r * dome, m.z], r: m.r * 0.48 },
      dir: Math.PI / 2, spread: 1.2, tilt: 0.78,
      speed: [0.05 * drift, 0.18 * drift],
      gravity: -0.14, drag: 1.9,
      flow: { strength: 0.14 * (calm ? 0.35 : 1), scale: 0.5, scroll: 0.8, z: 0.12 },
      size: [0.042 * power, 0.088 * power],
      sizeOver: keys([0, 0.2], [0.4, 1], [0.7, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.18, 1], [0.66, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0,
      close: moteClose,
    });
  }
  fx.sound('sparkle', { volume: 0.17, pitch: 0.84 });
};

export default defineEffect({
  id: 'ambient.cycling-mushroom-spots', title: 'Colour cycling mushroom spots', category: 'ambient',
  use: 'Place at ground level in a cavern or enchanted forest to run a continuous wave of colour across two spotted mushroom caps.',
  find: {
    en: ['colour cycling mushroom spots', 'color changing mushroom dots', 'rainbow toadstool caps', 'bioluminescent fungi loop'],
    zh: ['蘑菇斑点循环变色', '彩色发光菌盖', '幻彩蘑菇', '变色蘑菇光斑'],
  },
  events: ['ambient.fireflies'], kind: 'wave', objects: ['stalks', 'caps'], elemental: true,
  timing: 'loop', duration: 6, release: 0.6, extent: 1.95, extentMax: 2.65, center: [0, 1.3],
  params: {
    radius: { default: 1.12, min: 0.84, max: 1.36, about: 'Half-width of the large cap and spacing of the pair.' },
    height: { default: 1.56, min: 1.22, max: 1.94, about: 'Height of the taller stalk to the lip of its cap.' },
    girth: { default: 0.46, min: 0.32, max: 0.58, about: 'Thickness of the curved stalks and their collars.' },
    dome: { default: 1, min: 0.76, max: 1.24, about: 'Vertical stretch of each bell and its spots.' },
    count: { default: 7, min: 3, max: 7, about: 'Number of luminous spots on each mushroom.' },
    spotSize: { default: 1, min: 0.68, max: 1.16, about: 'Diameter of the spots relative to their usual size.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Whole colour cycles in six seconds.' },
    wave: { default: 0.42, min: 0, max: 0.86, about: 'Colour lag across each cap, with 0 for synchronized spots.' },
  },
  variants: {
    lanterns: { about: 'Tall amber bells cycle slowly together along a woodland trail.', colors: ['#ff9251', '#b42e59', '#ffe98d'],
      params: { height: 1.9, dome: 1.21, radius: 0.92, wave: 0, cycles: 1 } },
    tidepool: { about: 'Broad low caps ripple with fast waves of blue and sea green.', colors: ['#3cdeff', '#694cdf', '#72ffae'],
      params: { radius: 1.31, height: 1.26, dome: 0.78, wave: 0.74, cycles: 3, spotSize: 0.82 } },
    candy: { about: 'Three oversized pink and mint spots chase each other on squat, thick stalks.', colors: ['#ff64ba', '#9151ee', '#56ffd8'],
      params: { count: 3, spotSize: 1.16, girth: 0.58, height: 1.34, cycles: 4 } },
  },
  build: paint(false), reduced: paint(true),
});
