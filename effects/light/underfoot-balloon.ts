import { defineEffect, keys, TAU } from '../../core/index.ts';
import { balloonGlint, balloonLight, balloonThread, underfootBalloon } from '../../shapes/underfoot-balloon.ts';

export default defineEffect({
  id: 'light.underfoot-balloon',
  title: 'Glowing balloon below the feet',
  category: 'light',
  use: 'Anchor at a character’s feet while a luck buff is active to keep a single luminous balloon bobbing just below the soles.',
  find: {
    en: ['glowing balloon floating below feet', 'hovering balloon under shoes', 'luminous balloon mount', 'underfoot balloon aura'],
    zh: ['脚下漂浮的发光气球', '脚底悬浮气球', '气球坐骑', '发光气球'],
  },
  events: ['buff.luck'],
  kind: 'glow',
  objects: ['balloon', 'string'],
  timing: 'sustained', duration: 3, release: 0.48,
  center: [0, -1.08], extent: 1.6, extentMax: 2.28,
  elemental: true,
  params: {
    radius: { default: 0.54, min: 0.36, max: 0.68, about: 'Half the height of the inflated balloon in character widths.' },
    gap: { default: 0.21, min: 0.09, max: 0.43, about: 'Clearance between the soles and the top of the balloon at its highest point.' },
    bob: { default: 0.085, min: 0.015, max: 0.16, about: 'Vertical amplitude of the buoyant hover.' },
    sway: { default: 0.095, min: 0.02, max: 0.24, about: 'Sideways drift on either side of the anchor.' },
    roundness: { default: 0.83, min: 0.68, max: 0.98, about: 'Width relative to height, from a long pear to a round balloon.' },
    stringLength: { default: 1.06, min: 0.56, max: 1.48, about: 'Length of the loose curling string in balloon radii.' },
    bloom: { default: 0.98, min: 0.55, max: 1.27, about: 'Reach of the light beyond the rubber skin.' },
    count: { default: 5, min: 2, max: 9, about: 'Number of small lights twinkling around the balloon.' },
  },
  variants: {
    nightLight: { about: 'A small, slow blue balloon with only two points of light for a quiet idle pose.',
      colors: ['#4382fa', '#43378f', '#92faff'], speed: 0.7, params: { radius: 0.38, count: 2, bob: 0.035, sway: 0.035 } },
    carnival: { about: 'A big round candy balloon with a lively fringe of golden lights for a win.',
      colors: ['#ff487e', '#b22789', '#ffdc63'], params: { radius: 0.65, roundness: 0.96, count: 8, bloom: 1.22 } },
    streamer: { about: 'A slender floating balloon with a long trailing string and a wide pendulum swing.',
      params: { gap: 0.32, roundness: 0.69, sway: 0.22, stringLength: 1.46, bob: 0.13 }, speed: 1.18 },
  },
  build(fx) {
    const { radius, gap, bob, sway, roundness, stringLength, bloom, count } = fx.p as
      Record<'radius' | 'gap' | 'bob' | 'sway' | 'roundness' | 'stringLength' | 'bloom' | 'count', number>;
    const phase = fx.rand.next() * TAU;
    const movement = fx.reduced ? 0.15 : 1;
    const beat = (u: number) => TAU * u + phase;
    const pulse = (u: number) => 0.5 + 0.5 * movement * Math.cos(2 * beat(u) - 0.6);
    const pos = (u: number): [number, number] => [
      sway * movement * Math.sin(beat(u)),
      -gap - radius - bob * (1 - movement * Math.cos(2 * beat(u))),
    ];
    // All three shapes contract about the same point, keeping the knot tied through release.
    const close = { size: keys([0, 1], [0.13, 1.035], [0.48, 0.48], [0.74, 0]) };
    const k = Math.sqrt(fx.intensity);
    fx.shape(balloonLight, {
      name: 'halo', pos, size: 2 * radius, color: 'accent', color2: 'primary', glow: 0.85,
      p: { roundness, bloom: u => bloom * (0.83 + 0.22 * pulse(u)) * Math.min(1.22, k) }, close,
    });
    fx.shape(balloonThread, {
      name: 'string', pos, size: [0.68 * radius, (1.17 + stringLength) * radius], color: 'primary', color2: 'accent', close,
      p: { length: stringLength, width: 0.046 * Math.sqrt(fx.look.chunk),
        bend: u => -0.23 * movement * Math.cos(beat(u) - 0.5), wave: u => 0.06 * movement * Math.sin(beat(u)) },
    });
    const gleam = (u: number) => 0.075 * movement * Math.sin(beat(u) + 0.6);
    fx.shape(underfootBalloon, {
      name: 'balloon', pos, size: 1.28 * radius, color: 'primary', color2: 'secondary', color3: 'accent', close,
      p: { roundness, pulse, gleam },
    });
    fx.shape(underfootBalloon, {
      name: 'balloon', pos, size: 1.28 * radius, color: 'core', glow: 0.42, close,
      p: { roundness, gleam, shine: 1 },
    });
    const pins = Math.max(1, Math.round(count * k));
    for (let i = 0; i < pins; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const t = (Math.floor(i / 2) + 0.28 + 0.44 * fx.rand.next()) / Math.ceil((pins - i % 2) / 2);
      const a = (t - 0.5) * 2.3;
      const delay = fx.rand.next() * TAU;
      const reach = radius * (1.25 + 0.24 * fx.rand.next());
      const width = radius * (0.155 + 0.09 * fx.rand.next());
      fx.shape(balloonGlint, {
        name: 'glints', color: i % 2 === 0 ? 'core' : 'accent', color2: 'primary', glow: 0.8,
        pos: u => {
          const [x, y] = pos(u);
          return [x + side * roundness * reach * Math.cos(a), y + reach * (Math.sin(a) + 0.06 * movement * Math.sin(beat(u) + delay))];
        },
        size: u => width * (0.68 + 0.46 * movement * Math.cos(beat(u) * 2 + delay)),
        close: { size: keys([0, 1], [0.35, 0]) },
      });
    }
    fx.sound('sparkle', { volume: 0.28, pitch: 1.16 });
  },
});
