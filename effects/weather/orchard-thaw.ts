import { clamp01, defineEffect } from '../../core/index.ts';
import { orchardFlower, orchardSnow } from '../../shapes/orchard-thaw.ts';

const duration = 2.8;
function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

// Each spur starts on the main limb and ends in a fruit bud. Off-axis buds
// give the limb its alternating high and low silhouette.
const spurs: readonly [number, number, number, number][] = [
  [0.24, -1.24, -0.06, 0.90], [0.47, -0.42, 0.88, 0.96],
  [0.55, 0.29, -0.46, 1.06], [0.91, 1.32, 0.66, 0.94],
];

export default defineEffect({
  id: 'weather.orchard-thaw', title: 'Orchard thaw', category: 'weather',
  use: 'Play at the centre of a fruit tree as the last snow slips off its branches and the blossoms open.',
  find: {
    en: ['snow clears revealing fruit blossoms', 'orchard thaw', 'spring blossom on snowy branch', 'apple flowers emerge from melting snow', 'winter turns to spring'],
    zh: ['积雪消融露出果树花朵', '果园融雪', '雪后桃花开', '春回枝头', '冰雪消融苹果花开'],
  },
  events: ['pickup.health'], timing: 'once', duration, extent: 2.16, extentMax: 2.65,
  kind: 'growth', objects: ['bough'],
  params: {
    span: { default: 1, min: 0.85, max: 1.2, about: 'Horizontal spread of the orchard branch and its spurs.' },
    wood: { default: 0.16, min: 0.10, max: 0.24, about: 'Thickness of the bough at its base in units.' },
    radius: { default: 0.59, min: 0.45, max: 0.69, about: 'Half size of the largest open blossoms in units.' },
    depth: { default: 0.38, min: 0.24, max: 0.55, about: 'Depth of snow heaped over the buds in units.' },
    thaw: { default: 1.04, min: 0.48, max: 1.32, about: 'Seconds for the thaw to travel from the lowest bud to the tip.' },
    flakes: { default: 6, min: 2, max: 12, about: 'Loose snow grains shed by each bud as the crust breaks.' },
    gravity: { default: 5.6, min: 2.8, max: 7.5, about: 'Downward acceleration of loose snow in units per second squared.' },
  },
  variants: {
    peach: { about: 'A quick blush of peach flowers on a slender twig.', colors: ['#ff9d8b', '#78334b', '#ed396d', '#fff3df'], params: { wood: 0.11, thaw: 0.57, radius: 0.52 } },
    pear: { about: 'Small ivory flowers on a broad pear bough after a light frost.', colors: ['#b3dc90', '#425c42', '#ffe9aa', '#ffffff'], params: { span: 1.16, radius: 0.46, depth: 0.26, flakes: 3 } },
    deepWinter: { about: 'A heavy mantle slowly crumbles into a shower of icy grains.', speed: 0.8, params: { depth: 0.55, wood: 0.22, flakes: 12, thaw: 1.32 } },
  },
  build(fx) {
    const { span, wood, radius, depth, thaw, flakes, gravity } = fx.p as Record<'span' | 'wood' | 'radius' | 'depth' | 'thaw' | 'flakes' | 'gravity', number>;
    const k = Math.sqrt(fx.intensity);
    const end = (u: number) => 1 - smooth((u - 0.8) / 0.18);
    const limb = (s: number): [number, number] => [(-1.73 + 3.11 * s) * span * k,
      (-1.14 + 1.78 * s + 0.22 * Math.sin(5.8 * s) + 0.1 * Math.sin(12.9 * s)) * k];
    fx.ribbon({ name: 'bough', dur: duration * 0.98, alpha: u => end(0.98 * u), path: limb, head: 1, tail: 0,
      width: u => wood * k * end(u), taper: s => 1.28 - s, color: ['secondary', 'secondary', 'primary'], glow: 0 });
    for (const [s, x, y] of spurs) {
      const [ax, ay] = limb(s);
      const bend = 0.115 * Math.sin(fx.rand.angle()) * k;
      fx.ribbon({ name: 'bough', dur: duration * 0.98, alpha: u => end(0.98 * u), head: 1, tail: 0,
        path: t => [ax + (x * span * k - ax) * t + bend * Math.sin(t * Math.PI), ay + (y * k - ay) * t],
        width: u => wood * k * 0.65 * end(u), taper: t => 1 - 0.69 * t, color: ['secondary', 'primary'], glow: 0 });
    }
    // A broken ridge recedes along the wood, in step with the caps on the buds.
    fx.ribbon({ name: 'snow', dur: thaw + 0.68, head: 1, tail: u => smooth((u - 0.1) / 0.88),
      path: s => {
        const [x, y] = limb(s);
        return [x, y + k * (wood * (0.6 - 0.45 * s) + depth * 0.12)];
      },
      width: u => depth * k * 0.45 * (1 - smooth((u - 0.63) / 0.35)),
      taper: s => (1.2 - 0.63 * s) * (0.93 + 0.13 * Math.sin(s * 37)), color: ['core', 'primary', 'core'], glow: 0 });

    for (const [i, [, x, y, scale]] of spurs.entries()) {
      const pos: [number, number] = [x * span * k, y * k];
      const start = 0.18 + i / (spurs.length - 1) * thaw;
      const angle = fx.rand.angle();
      const r = radius * k * scale * (1 + 0.065 * Math.cos(angle));
      const opened = (u: number) => smooth((u * duration - start) / 0.5);
      const ice = (u: number) => 1 - smooth((u * duration - start) / 0.53);
      fx.shape(orchardFlower, { name: 'blossoms', pos, dur: duration,
        size: u => r * (0.23 + 0.77 * opened(u)) * end(u), rot: angle,
        color: 'accent', color2: 'core', color3: 'primary', glow: 0,
        p: { cup: u => 0.68 + opened(u) * 0.32 } });
      fx.shape(orchardSnow, { name: 'snow', dur: duration, rot: 0.21 * Math.cos(angle),
        pos: u => [pos[0] + 0.14 * r * (1 - ice(u)), pos[1] + 0.075 * k * ice(u)],
        size: [u => (0.22 * k + r * 0.61) * ice(u), u => depth * scale * k * ice(u)],
        color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
        p: { crest: 0.12 * Math.sin(angle) } });
      fx.sprites({ name: 'powder', sprite: 'mote', at: start + 0.1, emit: 0.26, count: flakes * fx.intensity,
        from: { shape: 'box', at: pos, w: r * 1.45, h: k * depth * 0.6 }, life: [0.32, 0.57],
        speed: [0.14 * k, 0.83 * k], drag: 1.5, gravity: gravity * k,
        size: [0.045 * k, (0.079 + depth * 0.085) * k], sizeOver: u => 1 - smooth((u - 0.4) / 0.6),
        color: ['core', 'primary'], glow: 0.35 });
    }
    fx.sound('hit', { at: 0.28, volume: 0.12, pitch: 1.45 });
  },
});
