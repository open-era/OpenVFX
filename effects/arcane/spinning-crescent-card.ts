import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { moonFoil, moonInlay } from '../../shapes/spinning-crescent-card.ts';

const life = 1.8;
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

function build(fx: Fx) {
  const { radius, breadth, spinTime, phase, moonSize, rim, count, radiance } = fx.p as
    Record<'radius' | 'breadth' | 'spinTime' | 'phase' | 'moonSize' | 'rim' | 'count' | 'radiance', number>;
  const r = radius * Math.sqrt(fx.intensity);
  const bank = 0.09 + 0.14 * fx.rand.next();
  const turn = (u: number) => clamp01(u * life / spinTime);
  const yaw = (u: number) => fx.reduced ? 0.22 * (1 - smooth(turn(u))) :
    -2 * Math.PI * (1 - turn(u)) ** 1.45 + 0.16 * Math.sin(2 * Math.PI * turn(u));
  const rot = (u: number) => bank * (fx.reduced ? 0.45 : 1 - 2.45 * Math.sin(Math.PI * turn(u)));
  const flare = (u: number) => Math.exp(-((u * life - spinTime) ** 2) / 0.026);
  const size = (u: number) => r * ease.outCubic(clamp01(u * life / 0.23)) *
    (1 - smooth((u * life - 1.29) / 0.44)) * (1 + (fx.reduced ? 0.015 : 0.085) * flare(u));

  fx.shape(moonFoil, {
    name: 'card', dur: life, size, rot, color: 'secondary', color2: 'primary', color3: 'accent',
    p: { yaw, breadth, rim },
  });
  fx.shape(moonInlay, {
    name: 'crescent', dur: life, size, rot, color: 'primary', color2: 'accent', color3: 'core', glow: 0.68,
    p: { yaw, phase, radius: u => moonSize * breadth * (0.93 + 0.07 * flare(u)),
      radiance: u => radiance * (0.78 + 0.58 * flare(u)) },
  });

  // Dust sheds from either edge at the half turn and again when the face locks.
  for (const side of [-1, 1]) for (const tip of [-1, 1]) {
    fx.field({
      name: 'stardust', at: spinTime * (side < 0 ? 0.34 : 0.8) + 0.065 * tip, emit: 0.22,
      sprite: 'flare', count: count * fx.intensity * 0.25, life: [0.26, 0.49],
      from3d: { shape: 'sphere', at: [side * r * breadth, tip * 0.49 * r, 0], r: 0.22 * r },
      speed: [0.55 * r, 1.23 * r], drag: 2.5, gravity: 0.45 * r,
      size: [0.042 * r, 0.086 * r], sizeOver: u => Math.sin(Math.PI * u), spin: [-3, 3],
      color: ['core', 'accent', 'primary'], glow: 0.75,
    });
  }
  fx.sound('sweep', { at: 0.05, volume: 0.33 });
  fx.sound('pop', { at: spinTime, pitch: 1.35, volume: 0.29 });
}

export default defineEffect({
  id: 'arcane.spinning-crescent-card', category: 'arcane', title: 'Spinning card with a glowing crescent',
  use: 'Play at the centre of a lunar spell draw to spin a foil card into view and light its crescent moon.',
  find: {
    en: ['spinning card glowing crescent', 'moon tarot card flip', 'rotating lunar spell card', 'glowing crescent card reveal'],
    zh: ['旋转的新月卡牌', '发光月牙牌', '月亮塔罗牌翻转', '月光魔法抽卡'],
  },
  events: ['ui.select', 'ui.ready'], elemental: true, kind: 'glow', objects: ['card'],
  timing: 'once', duration: life, extent: 1.95, extentMax: 2.55,
  params: {
    radius: { default: 1.75, min: 1.15, max: 2.25, about: 'Scales the card, its moon and the flight of the dust.' },
    breadth: { default: 0.48, min: 0.39, max: 0.59, about: 'Half-width of the face relative to the card scale.' },
    spinTime: { default: 0.94, min: 0.66, max: 1.14, about: 'Seconds until the card finishes a full turn and lights up.' },
    phase: { default: 0.46, min: 0.24, max: 0.73, about: 'Moves the shadow across the moon from a sliver to a thick crescent.' },
    moonSize: { default: 0.68, min: 0.42, max: 0.76, about: 'Moon diameter as a fraction of the card width.' },
    rim: { default: 0.043, min: 0.023, max: 0.078, about: 'Width of the reflective foil around the card.' },
    count: { default: 24, min: 8, max: 46, about: 'Number of stars cast off during the spin.' },
    radiance: { default: 0.115, min: 0.045, max: 0.19, about: 'Reach of the soft light around the moon and its star.' },
  },
  variants: {
    harvest: { about: 'A broad copper card reveals a fat amber crescent in a slow turn.', colors: ['#ffae39', '#782440', '#fff093'], params: { phase: 0.71, spinTime: 1.13, breadth: 0.55, rim: 0.07 } },
    frost: { about: 'A slender ice-blue sliver scatters a shower of frost stars.', colors: ['#7eefff', '#173c87', '#d6ffff'], params: { count: 44, phase: 0.26, breadth: 0.41, radiance: 0.17 } },
    pocket: { about: 'A small quick draw shows the moon without loose stardust.', scale: 0.72, params: { spinTime: 0.68, moonSize: 0.75, rim: 0.027 }, parts: { stardust: { off: true } } },
  },
  build, reduced: build,
});
