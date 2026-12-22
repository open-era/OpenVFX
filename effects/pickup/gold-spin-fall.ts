import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/types.ts';

type Control = 'count' | 'radius' | 'tilt' | 'turns' | 'width' | 'size' | 'gravity' | 'spread';
const tau = 2 * Math.PI;

// Sample the same tilted orbit for the streaks and the loose grains they shed.
function orbit(angle: number, radius: number, tilt: number): Vec2 {
  return [radius * Math.cos(angle), radius * (tilt * Math.sin(angle) + 0.1 * Math.cos(angle))];
}

function spin(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, radius, tilt, turns, width, size, gravity, spread } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const reach = radius * k * (calm ? 0.8 : 1);
    const finish = fx.rand.range(-0.36, 0.36);
    const sweep = tau * turns * (calm ? 0.09 : 1);
    const spinTime = 0.54;
    const angle = (u: number) => finish - sweep * (1 - u) * (1.35 - 0.7 * u);
    const band = (u: number) => reach * (1 - 0.68 * (1 - u) ** 3);
    const paint: Role[] = fx.recoloured('swirl') ? ['secondary', 'primary', 'accent'] : ['gold', 'gold', 'core'];
    const grains: Role[] = fx.recoloured('grains') ? ['accent', 'primary', 'secondary'] : ['core', 'gold', 'gold', 'gold'];
    const glitter: Role[] = fx.recoloured('glints') ? ['primary', 'secondary', 'accent'] : ['gold', 'core', 'gold'];
    const weight = size * (fx.look.theme.pixel > 0 ? 0.58 : fx.look.solid > 0 ? 0.7 : 1);

    for (const side of [0, Math.PI]) {
      fx.ribbon({
        name: 'swirl', dur: spinTime, color: paint, glow: 0.62, segments: 24,
        path: (s, u) => {
          const tail = (1 - s) * (calm ? 1.2 : 2.45) * Math.min(1, 0.22 + u * 4);
          return orbit(side + angle(u) - tail, band(u) * (0.78 + 0.22 * s), tilt);
        },
        width: u => width * k * Math.min(1, 0.35 + u * 5, (1 - u) * 3.6),
        taper: s => Math.sin(Math.PI * s) ** 0.65 * (0.34 + s),
      });

      // Break the last half turn into packets. Each packet inherits some sideways
      // momentum, but only the game's particle forces carry it down from here.
      for (let i = 0; i < 6; i++) {
        const u = 0.6 + 0.074 * i + fx.rand.range(-0.016, 0.016);
        const a = side + angle(u) - (calm ? 1.55 * (1 - i / 5) : 0);
        const at = orbit(a, band(u) * fx.rand.range(0.8, 1.04), tilt);
        const birth = spinTime * u;
        const drift = (calm ? 0.2 : 1) * spread;
        const dir = Math.sin(a) > 0 ? Math.PI : 0;
        const pull = gravity * (calm ? 0.42 : 1) * fx.rand.range(0.68, 1.16);
        fx.sprites({
          name: 'grains', at: birth, from: { shape: 'disc', at, r: size * 1.52 },
          sprite: 'mote', count: count * fx.intensity / 12, emit: 0.055, life: [0.65, 0.89],
          dir, spread: 1.65, speed: [0.08 * drift, 0.88 * drift], gravity: pull, drag: 0.65,
          size: [weight * 0.65, weight * 1.24], color: grains, glow: 0.52,
          sizeOver: keys([0, 0.48], [0.1, 1], [0.73, 0.95], [1, 0]),
          velocityStretch: { amount: 0.13, max: 1.6 },
        });
        if (i % 2 === 0) {
          fx.sprites({
            name: 'glints', at: birth + 0.045, from: { shape: 'disc', at, r: weight },
            sprite: 'flare', count: 2 * fx.intensity, emit: 0.08, life: [0.58, 0.87],
            dir, spread: 1.3, speed: [0.18 * drift, 0.64 * drift], gravity: pull * 0.78, drag: 0.5,
            rot: [-0.32, 0.32], spin: calm ? 0 : [-1.6, 1.6], size: [1.1 * weight, 1.85 * weight],
            sizeOver: keys([0, 0], [0.18, 1], [0.4, 0.52], [0.63, 0.87], [1, 0]),
            color: glitter, glow: 0.68,
          });
        }
      }
    }
    fx.sound('hit', { at: spinTime * 0.62, volume: 0.16, pitch: 1.85 });
  };
}

export default defineEffect({
  id: 'pickup.gold-spin-fall',
  title: 'Golden particles falling after a spin',
  category: 'pickup',
  use: 'Play at the centre of a spinning reward to let its last turn scatter yellow flecks that fall away underneath.',
  find: {
    en: ['yellow particles falling after spin', 'gold flecks dropping after a twirl', 'spinning pickup sparkle shower', 'golden swirl into falling glitter'],
    zh: ['旋转后落下的黄色粒子', '金色光点旋转飘落', '拾取奖励金粉洒落', '旋转后掉落的星光'],
  },
  events: ['pickup.coin', 'pickup.item'],
  timing: 'once', duration: 1.5,
  kind: 'spray', objects: [],
  extent: 1.55, extentMax: 2.4, center: [0, -0.58],
  params: {
    count: { default: 60, min: 24, max: 108, about: 'Number of small grains released over the final turn.' },
    radius: { default: 1.02, min: 0.62, max: 1.38, about: 'Radius of the spin before the particles break loose.' },
    tilt: { default: 0.39, min: 0.21, max: 0.68, about: 'Height of the orbit as a fraction of its width.' },
    turns: { default: 1.14, min: 0.7, max: 1.55, about: 'Turns completed before the two arcs disappear.' },
    width: { default: 0.115, min: 0.055, max: 0.19, about: 'Thickness of the spinning strokes.' },
    size: { default: 0.092, min: 0.062, max: 0.13, about: 'Size of the grains and four-point glints.' },
    gravity: { default: 5.2, min: 3, max: 6.5, about: 'How strongly the shower accelerates downwards after release.' },
    spread: { default: 0.85, min: 0.28, max: 1.35, about: 'Sideways speed retained from the spin.' },
  },
  variants: {
    jackpot: { about: 'A wide double sweep spills a thick shower for a large reward.', params: { count: 108, radius: 1.32, turns: 1.48, width: 0.17, spread: 1.16 } },
    stardust: { about: 'A slow blue and lilac turn leaves fine dust hanging in the air.', colors: ['#78ccff', '#a97cff', '#fff5ff'], speed: 0.8, params: { size: 0.068, tilt: 0.61, gravity: 3.1, count: 84 } },
    quickSpin: { about: 'A small fast turn drops a few heavy flecks for a minor pickup.', speed: 1.3, params: { radius: 0.68, turns: 0.78, count: 24, size: 0.115, gravity: 6.3, spread: 0.38 } },
    dustDull: { about: 'Fine muted dust falls over a coin and smothers its bright glints for a tarnished reward.', colors: ['#a89872', '#5f5848', '#cfc3a8'], saturation: 0.45, brightness: 0.82, glow: 0.25, speed: 0.9, parts: { glints: { off: true } }, params: { count: 108, size: 0.07, spread: 0.44, gravity: 4.8, radius: 0.88, tilt: 0.32, turns: 1, width: 0.065 } },
    corkGlitter: { about: 'A tight burst of pink, gold and teal glitter sheds from one small central point and falls away with no spinning arcs around it.', colors: ['#ff5fb0', '#45e6ff', '#ffd94a'], glow: 0.95, parts: { swirl: { off: true }, grains: { colors: ['#ff5fb0', '#ff5fb0', '#ffd94a'] }, glints: { colors: ['#45e6ff', '#7dffd0', '#45e6ff'], size: 1.5, density: 1.5 } }, params: { count: 108, radius: 0.62, spread: 0.3, gravity: 6.2, size: 0.073, tilt: 0.42 } },
  },
  build: spin(false),
  reduced: spin(true),
});
