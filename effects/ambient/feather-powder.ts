import { defineEffect, keys, type Vec2, type Vec3 } from '../../core/index.ts';
import { powderFeather } from '../../shapes/ambient-feather-powder.ts';

export default defineEffect({
  id: 'ambient.feather-powder', title: 'Powder shaken off feathers', category: 'ambient',
  use: 'Play at a bird’s wing as it fluffs its feathers and shakes loose a cloud of fine pale dust.',
  find: {
    en: ['pale powder shake off feathers', 'bird shaking out plumage', 'powder down dust', 'cockatoo wing dander', 'dust puff from ruffled feathers'],
    zh: ['羽毛抖落浅色粉末', '鸟儿抖翅', '羽粉飞散', '鹦鹉羽屑', '蓬松羽毛扬尘'],
  },
  kind: 'vapour', objects: ['plumage'], events: ['hit.light'], timing: 'once', duration: 1.52,
  extent: 2.3, extentMax: 3.25, center: [0, 0.26],
  params: {
    length: { default: 1.95, min: 1.4, max: 2.4, about: 'Length of the tallest feather from quill to tip.' },
    fan: { default: 0.62, min: 0.4, max: 0.86, about: 'Angle between adjacent shafts at rest in radians.' },
    shake: { default: 0.24, min: 0.09, max: 0.38, about: 'Arc swept by each shaft on the first shake.' },
    count: { default: 124, min: 58, max: 200, about: 'Number of powder grains across the two shakes.' },
    grain: { default: 0.048, min: 0.033, max: 0.068, about: 'Radius of the loose grains and scale of their dust clouds.' },
    speed: { default: 3.45, min: 1.85, max: 4.7, about: 'Launch speed of dust flicked off the vanes.' },
    settle: { default: 1.9, min: 0.55, max: 3.5, about: 'Downward acceleration of the loose powder.' },
  },
  variants: {
    preen: { about: 'A small slow ruffle releases a few close flecks.', scale: 0.76, speed: 0.82, params: { count: 64, speed: 1.9, fan: 0.42, shake: 0.12 } },
    cockatoo: { about: 'A broad white crest throws a thick fan of chalky powder.', colors: ['#f2e8c5', '#947e68', '#ffce55', '#fffdfa'], params: { count: 194, grain: 0.062, fan: 0.81, shake: 0.35 } },
    nightOwl: { about: 'Long dusk-blue feathers leave fine silver dust hanging in the air.', colors: ['#8aace2', '#403561', '#ab89cb', '#e1f4ff'], params: { length: 2.32, settle: 0.6, speed: 4.4, grain: 0.035 }, speed: 0.73 },
  },
  build(fx) {
    const { length, fan, shake, count, grain, speed, settle } = fx.p as Record<
      'length' | 'fan' | 'shake' | 'count' | 'grain' | 'speed' | 'settle', number>;
    const k = Math.sqrt(fx.intensity);
    const reach = length * k;
    const soft = fx.look.edge > 0.2;
    const radius = grain * k * (1 + 0.46 * fx.look.edge) * (fx.reduced ? 1.24 : 1) / Math.sqrt(fx.look.chunk);
    const open = keys([0, 0], [0.09, 1], [0.72, 1], [0.81, 0.94], [0.94, 0]);
    const beat = keys([0, 0], [0.11, -0.45], [0.20, 1], [0.32, -0.84], [0.43, 0.44], [0.54, -0.21], [0.69, 0]);
    const tilt = 0.11 + fx.rand.next() * 0.15;
    const dur = 1.15;
    for (const side of [-1, 1, 0]) {
      const lag = (side + 1) * 0.023;
      const len = reach * (side === 0 ? 1 : 0.8 + 0.1 * fx.rand.next());
      const turn = (u: number) => tilt + side * fan + shake * (fx.reduced ? 0.15 : 1) * beat(u - lag);
      // Pitch the outer vanes in opposite directions around their quills. The middle
      // feather leans forward, with its broad surface turned slightly across the fan.
      const pitch = side === 0 ? -0.09 : side * 0.22;
      const yaw = 0.15 - side * 0.13;
      const normal: Vec3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
      const depth = (s: number, u: number) => -open(u) * len * s * (
        Math.sin(turn(u)) * Math.sin(yaw) + Math.cos(turn(u)) * Math.sin(pitch) * Math.cos(yaw));
      // The same moving shaft locates both the vane and its two lines of shedding dust.
      const shaft = (s: number, u: number): Vec2 => [
        open(u) * (side * 0.063 * reach + len * s * Math.sin(turn(u))),
        open(u) * (len * s * Math.cos(turn(u)) - 0.46 * reach),
      ];
      fx.shape(powderFeather, {
        name: 'plumage', dur, facing: normal, pos: u => [...shaft(0.5, u), depth(0.5, u)], rot: u => -turn(u),
        size: [u => len * 0.225 * open(u), u => len * 0.51 * open(u)],
        color: side === 1 ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { bow: u => 0.2 + side * 0.1 - shake * (fx.reduced ? 0.1 : 0.7) * beat(u - lag - 0.03), split: fx.rand.next() },
      });
      for (const toss of [1, -1]) {
        const u = (toss > 0 ? 0.2 : 0.32) + lag;
        const at = u * dur;
        const from = { shape: 'line' as const, from: shaft(0.46, u), to: shaft(0.95, u) };
        // Spatial counterpart: a sphere holding the same vane span, fanned per feather and per toss.
        const mid: Vec3 = [
          (from.from[0] + from.to[0]) * 0.5,
          (from.from[1] + from.to[1]) * 0.5,
          depth((0.46 + 0.95) * 0.5, u) + toss * 0.03 * reach,
        ];
        const span = Math.hypot(from.to[0] - from.from[0], from.to[1] - from.from[1]) * 0.5;
        const dir = Math.PI / 2 - 0.6 * turn(u) - toss * 0.78;
        const launch = speed * k * (fx.reduced ? 0.42 : 1) * (toss > 0 ? 1 : 0.82);
        const dose = count * fx.intensity * (toss > 0 ? 0.2 : 0.134);
        fx.sprites({
          name: 'veil', sprite: 'puff', from, at, count: dose * 0.22, emit: 0.055, dir, spread: 1.3,
          flight: { from3d: { shape: 'sphere', at: mid, r: Math.max(0.02, span) }, tilt: 0.14, dragZ: 2.85, flowZ: 0.09 },
          speed: [launch * 0.26, launch * 0.7], drag: 2.85, gravity: 0.38 * settle, life: [0.42, 0.79],
          size: [radius * 3.1, radius * (soft ? 7.5 : 5.4)], sizeOver: keys([0, 0.15], [0.36, 1], [0.64, 0.95], [1, 0]),
          alpha: soft ? 0.61 : 0.38, alphaOver: u => 1 - u * u, spin: [-1.4, 1.4], color: ['core', 'core', 'primary'], glow: 0,
        });
        fx.sprites({
          name: 'powder', sprite: 'mote', from, at, count: dose, emit: 0.08, dir, spread: 1.95,
          flight: { from3d: { shape: 'sphere', at: mid, r: Math.max(0.02, span) }, tilt: 0.11, dragZ: 2.65, flowZ: 0.16 },
          speed: [launch * 0.32, launch], drag: 2.65, gravity: settle, life: [0.46, fx.look.theme.pixel > 0 ? 0.8 : 0.96],
          size: [radius * 0.55, radius * 1.45], sizeOver: keys([0, 0.46], [0.12, 1], [0.53, 0.86], [1, 0]),
          alpha: soft ? 0.76 : 1, alphaOver: u => 1 - u * u, color: ['core', 'core', 'core', 'accent'], glow: 0,
        });
      }
    }
    fx.sound('whoosh', { at: 0.12, volume: 0.26, pitch: 1.55 });
    fx.sound('sweep', { at: 0.31, volume: 0.16, pitch: 1.38 });
  },
});
