import { defineEffect, fade } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { braidedCords, cordCatch, cordLamp, cordShaft } from '../../shapes/light-cord-spotlight.ts';

export default defineEffect({
  id: 'light.cord-spotlight',
  title: 'Warm spotlight across cords',
  category: 'light',
  use: 'Centre on a row of hanging cords to sweep a warm stage light across their braided fibres during a reveal.',
  find: {
    en: ['warm spotlight sliding across cords', 'stage light sweeping across ropes', 'moving amber pool on hanging strings', 'braided cord reveal'],
    zh: ['暖色聚光灯扫过绳索', '舞台灯光滑过垂绳', '编织绳上的金色光斑'],
  },
  events: ['chest.open'],
  timing: 'once',
  duration: 2.4,
  extent: 2.4,
  extentMax: 3.4,
  kind: 'sweep',
  objects: ['cords', 'reflections'],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.4, about: 'Half-size of the hanging display in world units.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of suspended cords under the lamp.' },
    width: { default: 0.037, min: 0.024, max: 0.054, about: 'Thickness of each braided cord relative to the display.' },
    bow: { default: 0.047, min: 0.008, max: 0.105, about: 'Sideways bow in the hanging cords.' },
    twist: { default: 13, min: 6, max: 19, about: 'Number of turns of yarn per display radius.' },
    focus: { default: 0.315, min: 0.22, max: 0.41, about: 'Radius of the illuminated patch relative to the display.' },
    opening: { default: 0.77, min: 0.34, max: 0.96, about: 'Spread of the beam above the pool of light.' },
    travel: { default: 0.75, min: 0.44, max: 0.92, about: 'Fraction of the play spent panning between the outer cords.' },
    height: { default: -0.09, min: -0.31, max: 0.22, about: 'Height at which the spot crosses the middle cord.' },
  },
  variants: {
    footlights: { about: 'A low, broad amber light picks out the bindings of three thick ropes.', params: { count: 3, width: 0.053, height: -0.31, focus: 0.41, twist: 7 }, colors: ['#ffae38', '#6e3126', '#fb7721', '#fff3bc'] },
    moonlit: { about: 'A narrow blue shaft slips slowly across a dense curtain of fine strings.', speed: 0.77, colors: ['#91dbff', '#3e4586', '#96aaff', '#f4ffff'], params: { focus: 0.23, width: 0.026, count: 8, height: 0.17, opening: 0.42 } },
    backstage: { about: 'A quick rose follow spot grazes four loosely bowed cords without a visible shaft.', speed: 1.34, parts: { shaft: { off: true } }, colors: ['#ff8093', '#6c2444', '#f45c38', '#ffedce'], params: { count: 4, bow: 0.1, travel: 0.56 } },
  },
  build: sweep(1),
  reduced: sweep(0.22),
});

type Controls = 'radius' | 'count' | 'width' | 'bow' | 'twist' | 'focus' | 'opening' | 'travel' | 'height';

function sweep(range: number) {
  return (fx: Fx<Controls>) => {
    const { radius, count, width, bow, twist, focus, opening, travel, height } = fx.p as Record<Controls, number>;
    const phase = fx.rand.range(0, Math.PI * 2);
    const flat = fx.look.solid > 0;
    const envelope = fade(0.115, 0.19);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * (flat ? envelope(u) : 1);
    const pan = (u: number) => {
      const progress = Math.min(1, Math.max(0, (u - 0.5) / travel + 0.5));
      return (0.755 - focus * 0.39) * Math.sin(Math.PI * (progress - 0.5)) * range;
    };
    const level = (u: number) => height + 0.21 * pan(u) ** 2;
    const lamp = { pan, level, focus };
    const cord = { ...lamp, count: Math.round(count), width, bow, phase, twist };
    const open = (u: number) => flat ? 1 : envelope(u);
    const on = (u: number) => open(Math.min(1, u * 1.06));
    const warm = fx.recoloured('pool') ? 'primary' : 'gold';
    const scale = radius * Math.sqrt(fx.intensity);
    // Separate the backdrop pool, angled overhead shaft, hanging cords and front highlights in space.
    fx.shape(cordShaft, { name: 'shaft', pos: [0, 0, -0.06 * scale], facing: [0, -0.22, 1], size,
      color: fx.recoloured('shaft') ? 'accent' : 'gold', color2: 'core',
      alpha: u => (flat ? 1 : 0.49) * on(u), p: { ...lamp, opening }, glow: 0.42 });
    fx.shape(cordLamp, { name: 'pool', pos: [0, 0, -0.30 * scale], facing: 'upright', size,
      color: warm, color2: 'accent', color3: 'core',
      alpha: u => (flat ? 1 : 0.79) * on(u), p: lamp, glow: 0.58 });
    fx.shape(braidedCords, { name: 'cords', pos: [0, 0, 0.14 * scale], facing: 'upright', size,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: open, p: cord, glow: 0 });
    fx.shape(cordCatch, { name: 'reflections', pos: [0, 0, 0.175 * scale], facing: 'upright', size,
      color: fx.recoloured('reflections') ? 'primary' : 'gold', color2: 'accent', color3: 'core',
      alpha: on, p: cord, glow: 0.74 });
    fx.sound('rise', { volume: 0.24 });
    fx.sound('sparkle', { at: 1.16, volume: 0.17 });
  };
}
