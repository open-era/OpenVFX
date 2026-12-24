import { defineEffect, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { whirlCrystal } from '../../shapes/wind-snow-whirl-row.ts';

type Param = 'count' | 'spacing' | 'height' | 'radius' | 'turns' | 'speed' | 'ribbon' | 'snow' | 'flakeSize';

function whirls(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { count, spacing, height, radius, turns, speed, ribbon, snow, flakeSize } = fx.p as Record<Param, number>;
    const n = Math.round(count);
    const weight = Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.22, 0.9], [0.63, 0]), alpha: keys([0, 1], [0.48, 1], [0.64, 0]) };
    const dustClose = { size: keys([0, 1], [0.32, 0]) };
    const softness = fx.look.edge > 0.2 ? 1.65 : 0.9;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * spacing;
      const phase = fx.rand.angle();
      const h = height * fx.rand.range(0.86, 1.08);
      const r = radius * spacing * fx.rand.range(0.93, 1.03);
      const bend = fx.rand.range(-0.16, 0.21);
      const spin = Math.round(speed) + (i % 2);
      const twist = turns + fx.rand.range(-0.12, 0.12);
      const breeze = (u: number) => Math.sin(TAU * u - i * 0.74 + phase);
      const rotate = (u: number) => phase + (calm ? 0.17 * breeze(u) : TAU * spin * u);
      // Sample a conical helix from its pinched foot to the lip. The ice and
      // the two trails of powder share an axis even when the lip rocks sideways.
      const helix = (s: number, u: number, offset: number, spread: number): Vec2 => {
        const a = TAU * twist * s - rotate(u) + offset;
        const w = r * (0.24 + 0.76 * s ** 1.4) * spread;
        const lean = bend * s + (calm ? 0.03 : 0.16) * s * breeze(u) - 0.12 * Math.sin(TAU * s);
        return [x + r * lean + w * Math.cos(a), h * s + 0.26 * w * Math.sin(a)];
      };
      fx.ribbon({
        name: 'skirt', head: 1, tail: 0, segments: 14, width: ribbon * weight * 0.82, close,
        color: ['secondary', 'primary', 'core'], taper: s => Math.sin(Math.PI * s) ** 0.7,
        path(s, u) {
          const a = rotate(u) + s * 5.5;
          return [x + r * (0.88 - s * 0.4) * Math.cos(a), r * (0.18 * Math.sin(a) + 0.1 * s)];
        },
      });
      fx.ribbon({
        name: 'whirls', head: 1, tail: 0, segments: 42, width: ribbon * weight, close,
        color: ['secondary', 'primary', 'secondary', 'secondary', 'accent', 'core'],
        taper: s => (0.88 + 0.72 * s) * Math.sin(Math.PI * s) ** 0.36,
        path: (s, u) => helix(s, u, 0, 1),
      });
      fx.ribbon({
        name: 'crests', head: 1, tail: 0, segments: 36, width: ribbon * weight * 0.83, close,
        color: ['accent', 'core', 'accent', 'core'], taper: s => Math.sin(Math.PI * s) ** 0.48,
        path: (s, u) => helix(0.09 + 0.91 * s, u, 2.36, 1.08),
      });
      const offset = fx.rand.range(0.4, 1.7);
      fx.shape(whirlCrystal, {
        name: 'crystals', color: 'core', color2: 'secondary', size: flakeSize * 1.75 * weight,
        pos: u => helix(0.96 + (calm ? 0.014 : 0.075) * breeze(u), u, offset, 1.05),
        rot: u => rotate(u) + offset, p: { width: fx.look.theme.pixel > 0 ? 0.104 : 0.09 }, close,
      });
      fx.sprites({
        name: 'spindrift', sprite: 'mote', rate: 0.72 * snow * fx.intensity, life: [0.36, 0.5],
        from: { shape: 'line', from: [x - 0.69 * r, 0], to: [x + 0.69 * r, 0] },
        speed: [0.05, 0.38 * r], gravity: calm ? -0.65 : -2.4 * h,
        size: [0.05 * softness, 0.105 * softness], color: ['primary', 'secondary', 'accent'],
        sizeOver: keys([0, 0], [0.25, 1], [0.66, 0.84], [1, 0]), close: dustClose,
      });
      fx.sprites({
        name: 'powder', sprite: 'mote', rate: snow * fx.intensity, life: [0.58, 1],
        from: { shape: 'line', from: [x - 0.73 * r, h * 0.89], to: [x + 0.73 * r, h * 0.96] },
        speed: [0.08, (calm ? 0.23 : 0.78) * r], gravity: calm ? 0.35 : h * 1.65,
        size: [0.044 * softness, 0.092 * softness], color: ['core', 'accent', 'primary'],
        sizeOver: keys([0, 0], [0.18, 1], [0.63, 0.78], [1, 0]), close: dustClose,
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.11, pitch: 1.12 });
  };
}

export default defineEffect({
  id: 'wind.snow-whirl-row', title: 'Row of small snow whirls', category: 'wind', kind: 'vortex', objects: [],
  use: 'Place at ground level in the middle of a snowy path to mark a line of little spinning drifts.',
  find: {
    en: ['row of small snow whirls', 'line of miniature snow tornadoes', 'snow devils side by side', 'spinning powder snow funnels', 'row of icy eddies'],
    zh: ['一排小雪旋风', '并排的雪龙卷', '一列卷雪的小旋涡', '飞旋的细雪', '成排的小雪卷'],
  },
  events: ['weather.snow'], timing: 'loop', duration: 4, release: 0.68,
  center: [0, 0.9], extent: 3.4, extentMax: 5.3,
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of snow whirls standing in the row.' },
    spacing: { default: 1.58, min: 1.25, max: 1.96, about: 'Distance between the feet of neighbouring whirls.' },
    height: { default: 1.78, min: 1.23, max: 2.42, about: 'Height of the snow columns above the ground.' },
    radius: { default: 0.38, min: 0.27, max: 0.44, about: 'Radius at the lip as a fraction of the spacing.' },
    turns: { default: 2.45, min: 1.65, max: 3.15, about: 'Coils from the narrow foot to the open lip.' },
    speed: { default: 3, min: 1, max: 5, about: 'Base number of revolutions in four seconds.' },
    ribbon: { default: 0.164, min: 0.1, max: 0.205, about: 'Thickness of the curling bands of powder.' },
    snow: { default: 21, min: 8, max: 42, about: 'Loose grains of snow released per second by each whirl.' },
    flakeSize: { default: 0.22, min: 0.125, max: 0.29, about: 'Size of individual six-pointed ice crystals.' },
  },
  variants: {
    groundDrift: { about: 'Five low scudding eddies trace the edge of a snowbank.',
      params: { count: 5, height: 1.23, spacing: 1.32, speed: 2, turns: 1.75, ribbon: 0.12 } },
    squall: { about: 'Three tall, tightly wound funnels fling dense powder across a pass.',
      params: { count: 3, spacing: 1.94, height: 2.4, snow: 42, turns: 3, speed: 5, ribbon: 0.15 } },
    diamondDust: { about: 'Large crystals turn slowly in slender silver-blue whirls for a frosty boundary.',
      colors: ['#87dcff', '#5574bf', '#cbb9ff', '#f3fdff'],
      params: { speed: 1, flakeSize: 0.236, radius: 0.31, snow: 10, ribbon: 0.105, height: 2.14 } },
    sparklingPowder: { about: 'Dense bright powder snow lifts high in wide coils glittering with large sunlit ice crystals.',
      colors: ['#bfe9ff', '#5f9fe0', '#ffe9a8', '#ffffff'],
      params: { count: 5, spacing: 1.5, height: 2.1, radius: 0.44, turns: 1.9, speed: 4, ribbon: 0.115, snow: 42, flakeSize: 0.29 } },
  },
  build: whirls(false), reduced: whirls(true),
});
