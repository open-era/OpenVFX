import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';

const turn = 2 * Math.PI;

function build(fx: Fx) {
  const { radius, swing, tilt, spread, depth, facets, width, bend } = fx.p as Record<
    'radius' | 'swing' | 'tilt' | 'spread' | 'depth' | 'facets' | 'width' | 'bend', number>;
  const phase = fx.rand.range(-0.34, 0.34);
  const cut = fx.rand.angle();
  const calm = fx.reduced ? 0.16 : 1;
  const weight = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.55, 0.28], [0.8, 0]), alpha: keys([0, 1], [0.35, 0.95], [0.76, 0]) };
  const lean = (u: number) => Math.sin(u * turn + phase) * calm;
  const throwAt = (u: number) => swing * lean(u);
  const yaw = (u: number) => -0.18 + 0.32 * lean(u);
  const pitch = (u: number) => tilt + 0.18 * lean(u);
  const x = (u: number) => throwAt(u) * Math.cos(yaw(u));
  const away = (u: number) => throwAt(u) * Math.sin(yaw(u));
  const n = Math.round(facets);
  const reach = radius * spread;
  const height = 1.06 + radius * 0.56 + reach * depth;

  // Project both rims of the glass onto the floor. Opposite deflections make
  // pairs of folds that meet in sharp knots as the face of the hoop tilts.
  const footprint = (a: number, u: number, side: number): [number, number] => {
    const l = lean(u);
    const wave = n * a + cut + l * 1.8 + 0.82 * Math.sin(3 * a + l) + 0.53 * Math.cos(2 * a - cut);
    const fold = bend * (Math.sin(wave) * (0.92 + 0.38 * Math.cos(a * 3 + cut)) + 0.45 * Math.sin(3 * a - cut + l));
    const r = reach * (1 + side * fold + 0.045 * Math.cos(2 * a + l));
    const dx = r * Math.cos(a) * (1 - 0.19 * Math.sin(pitch(u)));
    const dy = r * Math.sin(a) * depth;
    return [x(u) * 1.12 + dx + dy * l * 0.33, away(u) + dy + dx * l * 0.1];
  };
  const soft = fx.look.edge > 0.2;
  if (soft) {
    fx.shape(glow, {
      name: 'pool', space: 'ground', pos: u => [x(u) * 1.12, away(u)],
      size: [reach * 1.46, reach * depth * 1.72], color: 'secondary', color2: 'primary',
      alpha: 0.48, glow: 0.75, p: { power: 1.1 }, close,
    });
  }
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'pool', space: 'ground', path: (s, u) => footprint(turn * s, u, side),
      segments: 96, width: width * weight * (side < 0 ? 1.35 : 1), taper: s => 0.77 + 0.22 * Math.cos(turn * n * s + cut),
      color: side < 0 ? ['secondary', 'primary', 'secondary'] : ['primary', 'accent', 'primary'],
      glow: 0.56, close,
    });
  }
  for (let i = 0; i < n; i++) {
    const offset = (turn * i - cut) / n;
    const focus = fx.rand.range(0.7, 1.15);
    fx.ribbon({
      name: 'caustics', space: 'ground', segments: 10,
      path: (s, u) => footprint(offset + ((s - 0.5) * 4.8 - lean(u) * 1.8) / n, u, -0.58),
      width: u => width * weight * focus * (1.24 + 0.52 * Math.sin(offset * 2 - lean(u) * 3)),
      taper: s => Math.sin(Math.PI * s) ** 2, color: ['accent', 'core', 'accent'], glow: 0.92, close,
    });
  }

  // Light through the inner bevel gathers in a second, broken arc. Each
  // segment begins and ends on the outer image, leaving the centre clear.
  for (let i = 0; i < 3; i++) {
    const start = cut + i * turn / 3;
    const length = fx.rand.range(1.25, 2.05);
    fx.ribbon({
      name: 'reflections', space: 'ground', segments: 18,
      path: (s, u) => {
        const a = start + s * length + 0.36 * lean(u);
        const [px, py] = footprint(a, u, 0.42);
        const bow = Math.sin(Math.PI * s) * (0.37 + 0.15 * Math.cos(start + 2 * lean(u)));
        return [px + bow * (x(u) * 1.12 - px), py + bow * (away(u) - py)];
      },
      width: width * weight * 0.87, taper: s => 0.95 - 0.76 * Math.sin(s * Math.PI),
      color: ['core', 'accent', 'primary', 'core'], glow: 0.75, close,
    });
  }

  // Signed radial travel keeps the torus and its refracted image on one arc.
  fx.mesh({
    name: 'hoop', geometry: 'ring3', variation: 0, pos: [0, 0, height],
    radius: throwAt, rot: yaw, tilt: pitch, size: radius, close,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.85, emissive: 0.38,
    fallback: { shape: ring, spec: {
      pos: u => [x(u), height * 0.866 + away(u) * 0.5], size: [radius * 1.22, u => radius * (0.64 + 0.25 * lean(u))],
      rot: u => pitch(u) * 0.84, color: 'primary', color2: 'secondary', p: { radius: 0.77, width: 0.17 }, close,
    } },
  });
  fx.sound('sparkle', { volume: 0.1, pitch: 0.8, loop: true });
}

export default defineEffect({
  id: 'light.swinging-hoop-caustics', title: 'Swinging hoop casts floor caustics', category: 'light',
  use: 'Place at the floor below a swinging glass hoop to cast a moving ring of tangled light.',
  find: {
    en: ['swinging hoop casts floor caustics', 'pendulum glass ring', 'refracted light on floor', 'swaying prism hoop'],
    zh: ['摆动的玻璃环', '地面焦散光环', '圆环折射光', '随吊环摇摆的光斑'],
  },
  kind: 'lightcast', objects: ['hoop'], events: ['ambient.fireflies'], elemental: true,
  timing: 'loop', duration: 3, release: 0.48, center: [0, 0.94], extent: 2.1, extentMax: 2.95,
  params: {
    radius: { default: 0.83, min: 0.6, max: 0.95, about: 'Outside radius of the suspended glass hoop.' },
    swing: { default: 0.72, min: 0.24, max: 0.98, about: 'Distance the hoop swings to either side.' },
    tilt: { default: 0.65, min: 0.34, max: 0.94, about: 'Inclination of the glass above the floor in radians.' },
    spread: { default: 1.22, min: 0.94, max: 1.45, about: 'Magnification of the projected ring.' },
    depth: { default: 0.4, min: 0.27, max: 0.54, about: 'Front to back spread of the floor light.' },
    facets: { default: 7, min: 4, max: 10, about: 'Number of lenses cut around the hoop.' },
    width: { default: 0.084, min: 0.054, max: 0.12, about: 'Width of the focused bands on the floor.' },
    bend: { default: 0.17, min: 0.07, max: 0.27, about: 'How far the glass splits each band of light.' },
  },
  variants: {
    sunCatcher: { about: 'A broad amber hoop casts four deep folds of light.', hue: 155, params: { facets: 4, bend: 0.26, radius: 0.94, width: 0.11 } },
    pendulum: { about: 'A small hoop sweeps quickly through a wide arc.', speed: 1.45, params: { swing: 0.98, tilt: 0.91, radius: 0.61 } },
    moonPool: { about: 'A slow silver blue shimmer spreads nearly still across the floor.', speed: 0.65, saturation: 0.46, params: { swing: 0.24, spread: 1.44, depth: 0.53, facets: 10 } },
    kelpCaustics: { about: 'Green and gold fronds of light sway like kelp and throw banded ocean colour across the floor.', speed: 0.62, glow: 1.2, colors: ['#1b8a4d', '#16658f', '#ffb42e', '#c4ffe4'], params: { facets: 10, bend: 0.25, width: 0.072, swing: 0.9, spread: 1.36, depth: 0.5, radius: 0.74, tilt: 0.72 } },
  },
  build, reduced: build,
});
