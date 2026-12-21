import { defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/types.ts';
import { ring } from '../../shapes/basic.ts';

function smooth(t: number) {
  return ease.smooth(Math.min(1, Math.max(0, t)));
}

function eruption(calm: boolean) {
  return function build(fx: Fx) {
    const { count, size, height, spread, tumble, chips, radius } = fx.p as Record<
      'count' | 'size' | 'height' | 'spread' | 'tumble' | 'chips' | 'radius', number>;
    const k = Math.sqrt(fx.intensity);
    const lift = height * (calm ? 0.48 : 1) * k;
    const fan = spread * (calm ? 0.66 : 1) * k;
    const g = 17.8 * k;
    const n = Math.max(3, Math.round(count * k));
    const painted = fx.recoloured('blocks');
    const timber: Role = painted ? 'primary' : 'gold';
    const dust: Role = fx.recoloured('splinters') ? 'primary' : 'gold';
    const bias = fx.rand.range(-0.08, 0.08);

    fx.shape(ring, {
      name: 'kick', space: 'ground', dur: 0.34, size: [radius * k, radius * k * 0.36],
      color: 'secondary', color2: 'accent', glow: 0, alpha: fall(0.28),
      p: { radius: ramp(0.15, 0.9, ease.outCubic), width: ramp(0.16, 0.012, ease.out), bloom: 0 },
    });
    fx.sprites({
      name: 'splinters', sprite: 'shard', count: chips * fx.intensity, emit: 0.115,
      from: { shape: 'disc', r: 0.13 * k }, flight: { from3d: { shape: 'sphere', at: [0, 0.1, 0], r: 0.13 * k }, tilt: bias, flowZ: 0.32 },
      dir: Math.PI / 2, spread: 0.68 * spread,
      speed: [2.6 * Math.sqrt(lift), 4.7 * Math.sqrt(lift)], gravity: g * 0.73, drag: 1.35,
      life: [0.27, 0.64], size: [size * 0.14, size * 0.29], aspect: [1.5, 3.7],
      spin: [-tumble * 2, tumble * 2], color: ['accent', dust, 'secondary'], sizeOver: fall(0.32), glow: 0,
    });

    // Keep the two broad faces parallel. The exposed bevel changes with the spin of the cut.
    for (let i = 0; i < n; i++) {
      const lane = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) / Math.floor(n / 2);
      const side = lane + bias + fx.rand.range(-0.065, 0.065);
      const back = fx.rand.range(-0.9, 0.9);
      const apex = lift * (1 - 0.51 * Math.abs(lane)) * (i === 0 ? 1 : fx.rand.range(0.7, 1));
      const r = size * k * (i === 0 ? 1.14 : fx.rand.range(0.72, 1));
      const vx = side * fan, vy = Math.sqrt(2 * g * apex);
      const rot = fx.rand.range(-0.35, 0.35);
      const spin = fx.rand.sign() * fx.rand.range(0.52, 1) * tumble * (calm ? 0.12 : 1);
      const at = fx.rand.range(0, 0.055) + (i % 3) * 0.052;
      const life = 2 * vy / g + 0.035;
      const aspect = fx.rand.range(1, 1.34);
      const face = i % 3 === 1 ? 'accent' : 'primary';
      const stamp = (dx: number, dy: number, width: number, length: number, color: Role, round = false) => {
        const x = side * 0.34 * k + r * dx, y = r * (1 + dy);
        const shade = color === 'secondary' ? 0.38 : color === 'accent' ? 0.97 : 0.78;
        fx.sprites({
          name: 'blocks', sprite: round ? 'disc' : 'square', at, count: 1, life,
          from: { shape: 'point', at: [x, y] },
          flight: { from3d: { shape: 'sphere', at: [x, y, back * k * 0.25], r: 0 }, tilt: back * 0.19 },
          dir: Math.atan2(vy, vx), speed: Math.hypot(vx, vy), spread: 0, gravity: g,
          size: r * width / fx.look.chunk, aspect: length / width, rot, spin, color: painted ? color : timber, glow: 0,
          each(p) {
            if (!painted) {
              p.rgb[0] *= shade;
              p.rgb[1] *= shade;
              p.rgb[2] *= shade;
            }
          },
          sizeOver: u => smooth(u / 0.1) * smooth((1 - u) / 0.27),
        });
      };
      stamp(0.43, -0.38, 1, aspect, 'secondary');
      stamp(0.21, -0.19, 1, aspect, 'secondary');
      stamp(0, 0, 1, aspect, face);
      stamp(0, 0, 0.35, 0.72, 'secondary', true);
      stamp(0, 0, 0.16, 0.46, face, true);
    }
    fx.feel({ shake: 0.14 });
    fx.sound('hit');
  };
}

export default defineEffect({
  id: 'impact.wood-block-eruption', category: 'impact', title: 'Wooden block eruption',
  use: 'Place at the break point when a wooden structure bursts upward in tumbling blocks and splinters.',
  find: {
    en: ['wooden blocks erupt upward', 'wood block eruption', 'timber cubes flying up', 'wooden debris burst', 'burst of wood blocks'],
    zh: ['木块向上喷发', '木方炸飞', '木块弹起', '木头碎片迸出'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.45, center: [0, 1.25], extent: 2.6, extentMax: 3.75,
  kind: 'debris', objects: [],
  params: {
    count: { default: 9, min: 5, max: 14, about: 'Number of solid wood blocks flung into the air.' },
    size: { default: 0.22, min: 0.15, max: 0.3, about: 'Half thickness of the blocks and scale of the splinters.' },
    height: { default: 2.68, min: 1.55, max: 3.6, about: 'Height of the tallest throw above the launch point.' },
    spread: { default: 2.25, min: 1.3, max: 2.95, about: 'Outward speed of the two sides of the fan.' },
    tumble: { default: 6.4, min: 1.5, max: 10, about: 'Fastest block spin in radians per second.' },
    chips: { default: 32, min: 10, max: 64, about: 'Number of thin splinters kicked up among the blocks.' },
    radius: { default: 1.22, min: 0.65, max: 1.8, about: 'Radius of the brief impact ring on the ground.' },
  },
  variants: {
    oak: { about: 'A few heavy oak blocks kick out low and wide from a broken beam.',
      colors: ['#ca7b3e', '#71391f', '#ffe5a0'], params: { count: 5, size: 0.3, height: 1.85, spread: 2.9, tumble: 3 } },
    kindling: { about: 'Thin sticks whirl in a tall shower of pale pine chips.',
      colors: ['#e7ae60', '#ab5b25', '#fff6bd'], params: { count: 14, size: 0.16, chips: 60, height: 3.4, tumble: 9 } },
    toyBox: { about: 'Painted toy blocks spring up in a tight playful column without splinters.',
      colors: ['#fa5448', '#395fbc', '#ffda36'], params: { count: 7, spread: 1.4, height: 3.55 }, parts: { splinters: { off: true } } },
    blackShards: { about: 'A wide burst of many thin black-charcoal splinters with a dim ash ring, without the heavy timber blocks.',
      colors: ['#2f2f2f', '#4a4a4a', '#7c7c7c'], params: { count: 5, size: 0.3, height: 3.4, spread: 2.95, tumble: 8, chips: 64, radius: 1.6 },
      density: 1.75, scale: 1.25, gravity: 0.75, speed: 0.72,
      parts: { blocks: { off: true }, splinters: { size: 1.85 } } },
  },
  build: eruption(false), reduced: eruption(true),
});
