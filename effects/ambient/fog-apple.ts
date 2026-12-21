import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { glow, burst } from '../../shapes/basic.ts';
import { orchardApple, orchardFog } from '../../shapes/fog-apple.ts';

type Control = 'radius' | 'leaf' | 'spread' | 'height' | 'curl' | 'speed' | 'radiance' | 'count';

function orchard(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { radius, leaf, spread, height, curl, speed, radiance, count } = fx.p as Record<Control, number>;
    const offset = 9 * fx.rand.next();
    const tilt = 0.18 * (fx.rand.next() - 0.5);
    const flat = fx.look.solid > 0;
    const strength = Math.sqrt(fx.intensity);
    const apple = radius * (0.86 + 0.14 * strength);
    const open = keys([0, 0], [0.13, calm ? 1 : 1.07], [0.21, 1], [0.76, 1], [0.87, 0.76], [0.95, 0]);
    const light = keys([0, 0], [0.16, 1], [0.37, 0.68], [0.58, 0.94], [0.77, 0.6], [0.94, 0]);
    const hover = (u: number) => apple * (0.24 + (calm ? 0 : 0.064 * Math.sin(8 * u)));
    function bank(front: boolean) {
      const at = front ? 0.46 : 0.14;
      const span = spread * (front ? 0.83 : 1);
      const arrive = (u: number) => ease.out(Math.min(1, u * speed));
      const vanish = keys([0, 0], [0.59, 0], [0.77, 0.18], [0.96, 1]);
      const loft = keys([0, 0], [0.23, 0.81], [0.52, 1], [0.78, 0.92], [0.96, 0]);
      fx.shape(orchardFog, {
        name: front ? 'wisps' : 'fog', at, dur: fx.duration - at,
        pos: [0, apple * (front ? -0.43 : -0.17)],
        size: [u => span * (calm ? 0.65 + 0.35 * arrive(u) : 0.11 + 0.89 * arrive(u)),
          u => height * loft(u) * (front ? 0.46 : 1)],
        color: 'accent', color2: front ? 'primary' : 'secondary', color3: 'core',
        p: { curl, offset: offset + (front ? 4.6 : 0), flow: u => u * speed * (calm ? 0.4 : 2.6), thin: vanish },
        glow: flat ? 0 : 0.24,
      });
    }
    bank(false);
    fx.shape(glow, {
      name: 'aura', dur: fx.duration, pos: u => [0, hover(u)],
      size: u => apple * (flat ? 1.05 : 1.83) * (0.85 + radiance * 0.27) * open(u),
      color: 'accent', color2: 'primary', p: { radius: 0.98, power: flat ? 1.1 : 2.1 },
      alpha: u => light(u) * radiance * (flat ? 0.74 : 0.92), glow: flat ? 0 : 1,
    });
    fx.light({ name: 'aura', color: 'primary', dur: fx.duration, radius: 1.55 * apple,
      intensity: u => light(u) * radiance * strength });
    fx.shape(orchardApple, {
      name: 'fruit', dur: fx.duration, pos: u => [0, hover(u)], rot: tilt,
      size: u => apple * open(u), color: 'primary', color2: 'secondary', color3: 'core',
      p: { leaf, flare: u => light(u) * radiance * 0.74 }, glow: flat ? 0 : 0.18,
    });
    bank(true);
    fx.sprites({
      name: 'pollen', at: 0.37, sprite: 'mote', count: count * fx.intensity, emit: 1.42,
      from: { shape: 'line', from: [-0.6 * apple, -0.3 * apple], to: [0.6 * apple, -0.3 * apple] },
      speed: [0.18, calm ? 0.36 : 0.94], spread: 0.84, gravity: calm ? -0.48 : -1.22,
      life: [0.56, 1.03], size: [0.04, 0.083], sizeOver: keys([0, 0], [0.32, 1], [0.68, 0.74], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.84,
    });
    fx.shape(burst, {
      name: 'gleam', at: 0.34, dur: 1.32, pos: u => [-0.51 * apple, hover((0.34 + 1.32*u)/fx.duration) + 0.23 * apple],
      size: u => apple * radiance * keys([0, 0], [0.23, 0.37], [0.47, 0.15], [0.74, 0.24], [1, 0])(u),
      color: 'core', color2: 'accent', glow: 0.84, p: { spikes: 4, sharp: 3, jitter: 0.08 },
    });
    fx.sound('whoosh', { at: 0.18, pitch: 0.76, volume: 0.23 });
  };
}

export default defineEffect({
  id: 'ambient.fog-apple', title: 'Glowing fruit spreading fog', category: 'ambient',
  use: 'Place at a magical harvest or trap to reveal a luminous apple spilling fog across the ground.',
  find: {
    en: ['glowing fruit spreading fog', 'luminous apple releasing mist', 'enchanted orchard fruit', 'poison apple vapour'],
    zh: ['发光的水果散发浓雾', '发光苹果释放薄雾', '魔法果实', '毒苹果雾气'],
  },
  events: ['item.drop', 'pickup.item'], timing: 'once', duration: 3.2,
  extent: 2.52, extentMax: 3.3, elemental: true, kind: 'vapour', objects: ['fruit'],
  params: {
    radius: { default: 1, min: 0.74, max: 1.24, about: 'Size of the fruit with its stem and surrounding light.' },
    leaf: { default: 1, min: 0.65, max: 1.24, about: 'Length and breadth of the folded leaf.' },
    spread: { default: 2.5, min: 1.74, max: 3.25, about: 'How far the two banks of fog reach on either side.' },
    height: { default: 1.04, min: 0.66, max: 1.35, about: 'Thickness of the ground fog and its leading wisps.' },
    curl: { default: 1, min: 0.42, max: 1.48, about: 'Depth of the rolling eddies along the fog edge.' },
    speed: { default: 1.36, min: 0.89, max: 2.1, about: 'How quickly the mist rolls out from the fruit.' },
    radiance: { default: 0.94, min: 0.52, max: 1.24, about: 'Strength of the light shining through the peel.' },
    count: { default: 22, min: 9, max: 44, about: 'Number of pollen lights shed into the fog.' },
  },
  variants: {
    poison: { about: 'A small sour apple spreads a broad, turbulent bank of green poison.',
      colors: ['#aeff47', '#233654', '#34d796'], params: { radius: 0.81, spread: 3.2, curl: 1.45, height: 1.26 } },
    frost: { about: 'A cold blue apple sends a thin layer of frost racing along the ground.',
      colors: ['#56c6ff', '#364598', '#bbffff'], params: { speed: 2, height: 0.68, count: 41, leaf: 0.72 } },
    harvest: { about: 'A ripe golden apple glows slowly in a tight pool of amber mist.',
      colors: ['#ff9745', '#b02756', '#ffdb58'], speed: 0.82, params: { radius: 1.2, spread: 1.83, radiance: 1.16, count: 12 } },
  },
  build: orchard(false), reduced: orchard(true),
});
