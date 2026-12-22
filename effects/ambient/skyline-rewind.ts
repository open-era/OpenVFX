import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { rewindDial, rewindStreet } from '../../shapes/skyline-rewind.ts';

const duration = 3.2;
const unit = (n: number) => Math.max(0, Math.min(1, n));

function build(fx: Fx) {
  const { plots, towers, pitch, windows, stagger, clock, span } = fx.p as Record<
    'plots' | 'towers' | 'pitch' | 'windows' | 'stagger' | 'clock' | 'span', number>;
  const size = 3 * Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const salt = fx.rand.range(0.5, 13);
  const start = fx.rand.range(0.52, 1.03);
  const phase = (u: number) => unit((u - 0.19) / span);
  const show = (u: number) => ease.smooth(unit(u / 0.13)) * ease.smooth(unit((0.97 - u) / 0.17));
  const block = (u: number) => size * show(u);
  const face = (u: number) => size * clock * show(u);
  fx.shape(rewindDial, {
    name: 'clock', dur: duration,
    pos: u => [0, block(u) * (0.52 - 0.8 * (clock - 0.46)), -1.25 * show(u)],
    facing: 'upright',
    size: face,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: { turn: u => start + ease.smooth(phase(u)) * (calm ? 0.72 : 6.65), weight: 1.1 },
  });
  for (const far of [1, 0]) {
    const count = Math.round(plots) + 2 * far;
    const zPos = far ? -0.25 : 0.85;
    fx.shape(rewindStreet, {
      name: far ? 'skyline' : 'street', dur: duration,
      pos: u => [0, 0, zPos * show(u)],
      facing: 'upright',
      size: [u => block(u) * (1 - 0.13 * (1 - far)), block],
      color: far ? 'primary' : 'secondary', color2: far ? 'secondary' : 'primary', color3: 'accent',
      p: { plots: count, far, salt: salt + 3.4 * far, height: towers, pitch, panes: windows,
        delay: calm ? 0.05 : stagger, phase: u => phase(u - 0.038 * (1 - far)) },
    });
  }
  // Diorama base rails linking the foreground street back to the distant skyline in 3D space.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'street', dur: duration, segments: 6,
      path: (s, u) => {
        const b = block(u);
        const w = b * (0.87 + 0.13 * s) * 0.9;
        const y = b * (-0.63 + 0.115 * s);
        const z = (0.85 - 1.1 * s) * show(u);
        return [side * w, y, z];
      },
      width: u => 0.065 * show(u),
      taper: () => 1,
      color: ['secondary', 'primary', 'accent'],
      alpha: u => show(u) > 0.04 ? 0.72 : 0,
      glow: 0.25,
    });
  }
  fx.sound('rise', { at: 0.43, pitch: 0.74, volume: 0.25 });
  fx.sound('sparkle', { at: duration * (0.21 + span), volume: 0.21, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.skyline-rewind', title: 'City rewinds to old rooftops', category: 'ambient',
  use: 'Center on the horizon during a trip into the past as office towers fold into gabled houses.',
  find: {
    en: ['city morphs into older rooftops', 'modern skyline turns into old town', 'skyscrapers become gabled houses', 'city time rewind', 'historic roofline transformation'],
    zh: ['城市变成旧时屋顶', '现代天际线变回老城', '高楼变成尖顶老屋', '城市时光倒流'],
  },
  events: ['level.start', 'level.complete'], timing: 'once', duration, extent: 3, extentMax: 3,
  kind: 'deform', objects: ['skyline', 'street'], elemental: true,
  params: {
    plots: { default: 7, min: 5, max: 10, about: 'Number of houses along the front street.' },
    towers: { default: 0.96, min: 0.77, max: 1.02, about: 'Height of the original office towers.' },
    pitch: { default: 1, min: 0.62, max: 1.32, about: 'Steepness of the old gables and spires.' },
    windows: { default: 1, min: 0.63, max: 1.37, about: 'Width of each pair of window bays.' },
    stagger: { default: 0.47, min: 0.1, max: 0.68, about: 'Share of the change spent travelling across the street.' },
    clock: { default: 0.54, min: 0.36, max: 0.64, about: 'Radius of the clock behind the skyline.' },
    span: { default: 0.46, min: 0.28, max: 0.55, about: 'Fraction of the scene spent changing centuries.' },
  },
  variants: {
    harbour: { about: 'A narrow waterfront of crowded, steeply pitched roofs.', colors: ['#48b2bb', '#223354', '#ffbd66'], params: { plots: 10, pitch: 1.29, stagger: 0.65 } },
    village: { about: 'A few broad houses return slowly under a small clock.', speed: 0.8, params: { plots: 5, pitch: 0.72, towers: 0.79, windows: 1.32, clock: 0.38 } },
    midnight: { about: 'A large moonlit dial rewinds the whole block together.', colors: ['#8a87db', '#332955', '#f1dfae'], params: { clock: 0.64, stagger: 0.12, span: 0.33 } },
  },
  build, reduced: build,
});
