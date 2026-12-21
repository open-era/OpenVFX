import { defineEffect, type Fx } from '../../core/index.ts';
import { seaCow, sunlitInlet } from '../../shapes/manatee-gather.ts';

const duration = 3.6;
function smooth(x: number) {
  const v = Math.max(0, Math.min(1, x));
  return v * v * (3 - 2 * v);
}

function build(fx: Fx) {
  const { radius, size, reach, arrival, sunlight, shafts, bubbles, stroke } = fx.p as
    Record<'radius' | 'size' | 'reach' | 'arrival' | 'sunlight' | 'shafts' | 'bubbles' | 'stroke', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced ? 0.25 : 1;
  const phase = fx.rand.next() * 6.28;
  const close = (u: number) => smooth((0.978 - u) / 0.202);
  const sun = (u: number) => sunlight * smooth((u - 0.06) / (arrival + 0.08));
  const pool = (u: number) => radius * k * smooth(u / 0.155) * close(u);
  fx.shape(sunlitInlet, {
    name: 'water', dur: duration, size: [pool, u => pool(u) * 0.86],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { sun, shafts, phase: u => phase + u * 5.2 * calm },
  });

  fx.sprites({
    name: 'bubbles', sprite: 'mote', at: 0.38, emit: 1.94, count: bubbles * fx.intensity,
    from: { shape: 'box', w: 1.92 * k, h: 0.94 * k, at: [0, -0.22 * k] },
    life: [0.54, 1.02], speed: [0.018, 0.11], gravity: -1.76 * calm, drag: 0.52,
    size: [0.025 * k, 0.063 * k], sizeOver: u => smooth(u / 0.17) * smooth((1 - u) / 0.37),
    color: ['primary', 'accent', 'core'], glow: 0.43,
  });

  // Each animal has its own stroke cycle. The calf turns down towards the nearer muzzle.
  for (let i = 0; i < 3; i++) {
    const calf = i === 0;
    const side = i === 1 ? -1 : 1;
    const offset = fx.rand.next() * 6.28;
    const span = size * (calf ? 0.62 : i === 1 ? 1 : 0.91) * k;
    const start = 0.045 + i * 0.027;
    const approach = (u: number) => smooth((u - start) / (arrival - start + i * 0.036));
    const wave = (u: number) => offset + u * stroke * calm * (calf ? 1.24 : 1);
    const length = (u: number) => span * smooth((u - start) / 0.12) * smooth((0.934 - u) / 0.148);
    fx.shape(seaCow, {
      name: calf ? 'calf' : 'adults', dur: duration, size: [length, u => length(u) * 0.56],
      pos: u => {
        const gap = (1 - approach(u)) * reach * calm;
        const room = Math.max(0.24, radius * 0.86 - 1.96 * span / k);
        const x = side * ((calf ? 0.16 * k : span * 1.015) + gap * k * (calf ? 1.32 : Math.min(1, room)));
        const y = (calf ? 0.45 + gap * 0.55 : -0.25 + side * (0.049 + 0.38 * gap)) * k;
        return [x * close(u), (y + 0.048 * k * calm * Math.sin(wave(u))) * close(u)];
      },
      rot: u => (calf ? 0.33 : 0.24) * (1 - 0.84 * approach(u)) + 0.058 * calm * Math.sin(wave(u)),
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { facing: -side, sun, beat: u => calm * 0.176 * Math.sin(wave(u) - 0.72),
        fin: u => calm * 0.44 * Math.cos(wave(u)) },
    });
  }
  fx.sound('pop', { at: 0.46, pitch: 0.72, volume: 0.18 });
  fx.sound('pop', { at: duration * arrival, pitch: 1.16, volume: 0.23 });
}

export default defineEffect({
  id: 'water.manatee-gather', title: 'Manatees gather in sunlit water', category: 'water',
  use: 'Play over a spring as a family of manatees swims together in a growing patch of sunlight.',
  find: {
    en: ['manatees gather as water brightens', 'sea cows swim together', 'manatee calf', 'sunlit underwater silhouettes', 'brightening spring water'],
    zh: ['水面渐亮海牛聚集', '海牛母子', '海牛群游', '水下光束', '海牛剪影'],
  },
  events: ['spawn'], timing: 'once', duration, elemental: true,
  extent: 2.65, extentMax: 3.18, kind: 'glow', objects: ['adults', 'calf'],
  params: {
    radius: { default: 2.58, min: 2.26, max: 3.12, about: 'Half width of the illuminated spring.' },
    size: { default: 0.79, min: 0.58, max: 0.9, about: 'Half length of the leading adult.' },
    reach: { default: 0.77, min: 0.38, max: 1.04, about: 'Distance each adult swims towards the meeting point.' },
    arrival: { default: 0.61, min: 0.43, max: 0.72, about: 'Fraction of the scene before the family meets.' },
    sunlight: { default: 1, min: 0.54, max: 1.28, about: 'Strength of the light filling the water.' },
    shafts: { default: 1, min: 0.25, max: 1.65, about: 'Contrast of the shafts below the ripples.' },
    bubbles: { default: 32, min: 10, max: 66, about: 'Number of air beads drifting through the light.' },
    stroke: { default: 15, min: 8, max: 22, about: 'Paddle stroke phase in radians over the swim.' },
  },
  variants: {
    pair: { about: 'Two adults drift nose to nose without the calf.', parts: { calf: { off: true } }, params: { size: 0.9, reach: 0.49, bubbles: 12 } },
    lagoon: { about: 'A turquoise lagoon fills with long shafts of afternoon sun.', colors: ['#13bcae', '#15496a', '#ffed9b'], params: { radius: 3, shafts: 1.62, sunlight: 1.22, arrival: 0.47 } },
    moonrise: { about: 'Small silhouettes gather slowly under a pale moonlit surface.', colors: ['#568ce6', '#382467', '#bdeaff'], speed: 0.8, params: { size: 0.6, sunlight: 0.65, stroke: 9, bubbles: 54 } },
  },
  build, reduced: build,
});
