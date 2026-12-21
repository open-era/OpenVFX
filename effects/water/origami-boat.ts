import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { lanternGleam, paperSkiff, skiffWake } from '../../shapes/origami-boat.ts';

function build(fx: Fx) {
  const { size, peak, drift, rock, cycles, rings, reach, rippleWidth, reflection, radiance } = fx.p as
    Record<'size' | 'peak' | 'drift' | 'rock' | 'cycles' | 'rings' | 'reach' | 'rippleWidth' | 'reflection' | 'radiance', number>;
  const r = size * Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const glint = fx.rand.angle();
  const calm = fx.reduced ? 0.18 : 1;
  const n = fx.reduced ? 1 : Math.round(cycles);
  const tau = Math.PI * 2;
  const tide = (u: number) => tau * n * u + phase;
  const x = (u: number) => r * drift * calm * Math.sin(tau * u + phase);
  const y = (u: number) => r * rock * 0.44 * calm * Math.cos(tide(u));
  const roll = (u: number) => rock * calm * Math.sin(tide(u) + 0.34);
  const light = (u: number) => 0.86 + 0.14 * calm * Math.cos(tau * 3 * u + glint);
  const close = { size: keys([0, 1], [0.15, 0.96], [0.68, 0], [1, 0]) };
  const soft = fx.look.edge > 0.2;

  fx.shape(lanternGleam, {
    name: 'aura', pos: u => [x(u) - (soft ? 0 : r * (0.095 + peak * roll(u))), y(u) + r * (soft ? 0.28 : peak)],
    size: u => r * radiance * light(u) * (soft ? 1 : 0.34),
    color: 'accent', color2: 'secondary', glow: 0.85,
    close: soft ? close : { size: keys([0, 1], [0.19, 0], [1, 0]) },
    p: { power: soft ? 0.66 : 1 },
  });
  fx.shape(paperSkiff, {
    name: 'reflection', size: r, pos: u => [x(u), y(u)], close,
    color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.26,
    p: { peak, turn: roll, heat: light, mirror: reflection, wave: tide },
  });
  fx.shape(skiffWake, {
    name: 'ripples', size: r * reach, pos: u => [x(u) * 0.78, y(u) * 0.65],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.42,
    p: { phase: u => u * n + phase / tau, rings: Math.round(rings), width: rippleWidth, depth: 0.24 },
    close: { size: keys([0, 1], [0.28, 0.94], [0.83, 0], [1, 0]) },
  });
  fx.shape(paperSkiff, {
    name: 'boat', size: r, pos: u => [x(u), y(u)], close,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.13,
    p: { peak, turn: roll, heat: light },
  });
  fx.shape(lanternGleam, {
    name: 'lantern', size: u => r * radiance * (soft ? 0.43 : 0.21) * light(u),
    pos: u => [x(u) - r * (0.024 + roll(u) * 0.28), y(u) + r * 0.28],
    color: 'core', color2: 'accent', glow: 0.84,
    close: { size: keys([0, 1], [0.36, 0], [1, 0]) },
  });
  fx.sound('water', { loop: true, volume: 0.14, pitch: 0.85 });
}

export default defineEffect({
  id: 'water.origami-boat', category: 'water', title: 'Glowing paper boat on a pond',
  use: 'Place at the waterline to float a glowing origami boat on a quiet pond until stopped.',
  find: {
    en: ['glowing origami floats on pond', 'floating paper boat', 'origami boat', 'paper lantern on water', 'rippling lantern reflection'],
    zh: ['发光的折纸漂在池塘上', '漂浮的纸船', '折纸小船', '水上河灯', '波光倒影'],
  },
  events: ['ambient.fireflies'], kind: 'glow', objects: ['boat'], elemental: true,
  timing: 'loop', duration: 6, attack: 0, release: 0.8, extent: 2.45, extentMax: 3.8,
  params: {
    size: { default: 1.42, min: 0.96, max: 1.8, about: 'Half-width of the sheet folded into the boat.' },
    peak: { default: 0.76, min: 0.54, max: 0.91, about: 'Height of the central paper fold above the waterline.' },
    drift: { default: 0.19, min: 0.035, max: 0.34, about: 'Distance the current carries the boat to either side.' },
    rock: { default: 0.085, min: 0.02, max: 0.16, about: 'Angle of the rocking hull and its reflected image.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Number of swells passing under the boat each loop.' },
    rings: { default: 3, min: 2, max: 5, about: 'Number of spreading ripple crests.' },
    reach: { default: 1.5, min: 1.15, max: 1.82, about: 'Spread of the wake relative to the paper boat.' },
    rippleWidth: { default: 0.028, min: 0.015, max: 0.046, about: 'Thickness of the reflected lines on the water.' },
    reflection: { default: 0.77, min: 0.4, max: 0.98, about: 'Length of the broken mirror image below the hull.' },
    radiance: { default: 1.05, min: 0.58, max: 1.32, about: 'Reach of the light shining through the paper.' },
  },
  variants: {
    festival: { about: 'A tall red and gold wishing boat shines across the pond.', colors: ['#ff963e', '#c33053', '#ffd445', '#fff8be'], params: { peak: 0.89, radiance: 1.3, reflection: 0.96 } },
    stillWater: { about: 'A small moonlit boat rests in a sheltered cove.', colors: ['#79dbed', '#4461be', '#ab95ff'], params: { size: 1.08, drift: 0.045, rock: 0.022, rings: 2, cycles: 1, reach: 1.29 } },
    briskCurrent: { about: 'A low folded hull rides a brisk current through close ripples.', params: { peak: 0.56, drift: 0.32, cycles: 4, rock: 0.15, rings: 5, reach: 1.72, reflection: 0.48 } },
  },
  build, reduced: build,
});
