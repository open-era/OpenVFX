import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { eddyStone, siltEddy } from '../../shapes/rock-eddy.ts';

type Param = 'radius' | 'depth' | 'thickness' | 'curl' | 'turns' | 'rockSize' | 'bubbles' | 'lift';

function current(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const start = fx.rand.range(0, TAU);
  const phase = (u: number) => start + (calm ? 0.09 * Math.sin(TAU*u) : TAU * Math.round(p.turns) * u);
  const vanish = keys([0, 1], [0.18, 0.94], [0.81, 0]);
  const reach = p.radius * k;
  function bank(front: number): void {
    fx.shape(siltEddy, {
      name: 'haze', size: [reach, reach*p.depth], pos: [0, 0.16*k],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.16,
      p: { phase, front, width: p.thickness, curl: p.curl },
      close: { size: vanish, p: { width: keys([0, 1], [0.64, 0]) } },
    });
  }
  bank(-1);
  const stone = p.rockSize*k;
  const retreat = keys([0, 1], [0.2, 1], [0.78, 0]);
  const slab = (x: number, y: number, w: number, h: number, skew: number) => {
    fx.shape(eddyStone, {
      name: 'rock', pos: [x*stone, y*stone], size: [w*stone, h*stone],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { phase, skew }, close: { size: w > 1 ? retreat : keys([0, 1], [0.3, 0]) },
    });
  };
  slab(-0.12, -0.13, 1.09, 0.94, 0.09);
  slab(0.73, -0.53, 0.59, 0.48, -0.06);
  slab(-0.89, -0.71, 0.39, 0.29, 0.1);
  bank(1);

  // Little beads break away from the current and rise freely in the water.
  fx.sprites({
    name: 'bubbles', sprite: 'ring', rate: p.bubbles*fx.intensity, life: [0.94, 1.5],
    from: { shape: 'box', w: 1.13*reach, h: 0.44*k, at: [0, 0.39*k] },
    gravity: -p.lift*(calm ? 0.29 : 1)*k, drag: 1.25,
    wobble: calm ? undefined : { amp: 0.12*k, freq: 0.82 },
    size: [0.075*k, 0.16*k], sizeOver: keys([0, 0], [0.23, 0.7], [0.68, 1], [1, 0]), color: ['primary', 'core', 'accent'],
    glow: 0.23, close: { size: keys([0, 1], [0.36, 0]) },
  });
  fx.sound('rain', { volume: 0.16, pitch: 0.58, loop: true });
}

export default defineEffect({
  id: 'ambient.rock-eddy',
  title: 'Underwater rock eddy',
  category: 'ambient',
  use: 'Place at a submerged boulder to show a slow current carrying suspended silt around its crown.',
  find: {
    en: ['circling underwater haze over rock', 'silt swirling around a boulder', 'reef current', 'underwater sediment vortex', 'bubbles over a submerged stone'],
    zh: ['水下岩石上方环绕的薄雾', '礁石周围的泥沙漩涡', '水下暗流', '岩石气泡'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 6, release: 0.84, attack: 0.36,
  kind: 'vortex', objects: ['rock'], elemental: true,
  extent: 2.35, extentMax: 3.12, center: [0, 0.27],
  params: {
    radius: { default: 2.36, min: 1.85, max: 3.08, about: 'Half-width of the water carrying the silt.' },
    depth: { default: 0.41, min: 0.29, max: 0.57, about: 'Depth of the orbit seen from above.' },
    thickness: { default: 0.2, min: 0.13, max: 0.26, about: 'Width of the thickest part of the silt bank.' },
    curl: { default: 0.063, min: 0.015, max: 0.096, about: 'How far the current folds away from its oval path.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole revolutions of the haze per six seconds.' },
    rockSize: { default: 1, min: 0.68, max: 1.29, about: 'Size of the boulder and its broken foothills.' },
    bubbles: { default: 7, min: 3, max: 15, about: 'Air bubbles released from the current each second.' },
    lift: { default: 1.45, min: 0.8, max: 2.02, about: 'Buoyancy of the escaping air bubbles.' },
  },
  variants: {
    lagoon: {
      about: 'A wide, shallow turquoise drift over a sunlit reef.',
      colors: ['#49d6bc', '#285c70', '#9bedcb', '#effffe'], params: { radius: 2.91, depth: 0.3, bubbles: 4 },
    },
    blackSmoker: {
      about: 'Dense mineral clouds and fizz race over a deep vent.',
      colors: ['#8c96bb', '#322e54', '#b47656', '#ffe4ad'], params: { turns: 2, thickness: 0.26, bubbles: 15, rockSize: 1.23 },
    },
    sandyShoal: {
      about: 'A small amber eddy curls tightly around a low stone in sandy shallows.',
      colors: ['#cd9960', '#7d4b3f', '#f9cf80', '#fff4cc'], params: { radius: 1.9, rockSize: 0.74, curl: 0.094, depth: 0.54 },
    },
    muddyPier: {
      about: 'Thick brown silt coils tightly around a large dark boulder like a bridge pier.',
      colors: ['#b89f78', '#5a4c3a', '#ecdfc4', '#faf4e8'],
      parts: {
        rock: { colors: ['#6f695e', '#2e2c29', '#ada38f', '#e0d8c6'] },
        bubbles: { off: true },
      },
      params: { rockSize: 1.29, thickness: 0.26, turns: 2, curl: 0.082, radius: 2.18 },
    },
  },
  build(fx) { current(fx, false); },
  reduced(fx) { current(fx, true); },
});
