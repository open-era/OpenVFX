import { defineEffect, ease, fade, keys, ramp, type Fx, type Role } from '../../core/index.ts';
import { basinWave } from '../../shapes/basin-ripples.ts';

type Params = 'radius' | 'depth' | 'count' | 'spacing' | 'width' | 'wobble' | 'rim';

function ripple(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const radius = p.radius * Math.sqrt(fx.intensity);
  const size = [radius, radius * p.depth] as const;
  const count = calm ? 2 : Math.round(p.count);
  const phase = fx.rand.angle();
  const rgb = fx.look.rgb;
  const coolAccent = rgb.accent[2] - rgb.accent[0] > rgb.primary[2] - rgb.primary[0] + 0.6;
  function water(part: string): Role {
    return coolAccent && !fx.recoloured(part) ? 'accent' : 'primary';
  }

  // Lower the outside edge to show more of the near side of the bowl.
  for (const outer of [true, false]) {
    fx.shape(basinWave, {
      name: 'basin', space: 'ground', size, dur: 1.63, glow: 0,
      pos: [0, outer ? -radius * (1 - p.depth) * 0.125 : 0],
      color: outer ? 'secondary' : water('basin'), color2: outer ? 'primary' : 'secondary', color3: 'core',
      p: {
        radius: outer ? 0.89 : 0.86, band: p.rim * (outer ? 1.52 : 0.92),
        drift: 0, phase, strength: keys([0, 0.18], [0.09, 1], [0.53, 0.93], [0.96, 0]),
      },
    });
  }
  for (let i = 0; i < count; i++) {
    const name = i === 0 ? 'crest' : 'echoes';
    const start = i * p.spacing;
    const first = calm ? 0.51 - i * 0.26 : 0.065;
    const end = 0.79 - i * 0.064;
    fx.shape(basinWave, {
      name, space: 'ground', size, at: start, dur: 1.32 - 0.59 * start,
      color: water(name), color2: coolAccent && !fx.recoloured(name) ? 'core' : 'secondary',
      color3: fx.recoloured(name) ? 'accent' : 'core', glow: 0.12,
      p: {
        radius: ramp(first, calm ? first + 0.095 : end, ease.out),
        band: ramp(p.width * (1.24 - i * 0.08), p.width * 0.65),
        drift: ramp(0.002, calm ? 0.005 : p.wobble), phase: ramp(phase + i, phase + i + (calm ? 0 : 1.2)),
        strength: fade(0.065, 0.66),
      },
    });
  }
  fx.sound('pop', { volume: 0.22, pitch: 1.45 });
}

export default defineEffect({
  id: 'water.basin-ripples',
  title: 'Fading basin ripples',
  category: 'water',
  use: 'Place at the centre of a basin as a drop disturbs the water and the ripples fade against the rim.',
  find: {
    en: ['fading water ripples in basin', 'drop in a bowl', 'water rings fading away', 'ripples settling'],
    zh: ['盆中水波渐消', '水滴涟漪', '水面恢复平静'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 1.8,
  extent: 2,
  extentMax: 2.8,
  kind: 'rings',
  objects: ['basin'],
  elemental: true,
  params: {
    radius: { default: 2, min: 1.25, max: 2.8, about: 'Half the span of the basin and its waves.' },
    depth: { default: 0.64, min: 0.46, max: 1, about: 'Depth of the water ellipse, up to a top view.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of outward travelling crests.' },
    spacing: { default: 0.18, min: 0.12, max: 0.23, about: 'Seconds between successive waves.' },
    width: { default: 0.105, min: 0.06, max: 0.145, about: 'Width of each crest relative to the basin radius.' },
    wobble: { default: 0.018, min: 0.004, max: 0.036, about: 'How far the water bends the outline of each wave.' },
    rim: { default: 0.078, min: 0.04, max: 0.11, about: 'Thickness of the curved outer lip.' },
  },
  variants: {
    coolWater: {
      about: 'Pale blue ripples fade over an existing pool with no bowl around them.',
      colors: ['#4cb8ef', '#166897', '#d7ffff'], parts: { basin: { off: true } },
      params: { count: 2, depth: 0.77, width: 0.12 }, speed: 0.8,
    },
    rainBarrel: {
      about: 'A small round barrel collects a rapid succession of raindrops seen from above.',
      params: { depth: 1, count: 5, spacing: 0.13, radius: 1.4, rim: 0.11 }, speed: 1.3,
    },
    sunset: {
      about: 'Wide slow ripples catch copper light in a shallow pool at dusk.',
      colors: ['#f5ac68', '#94476b', '#ffe9b8'], params: { depth: 0.47, width: 0.14, wobble: 0.036 }, speed: 0.72,
    },
    moltenCopper: {
      about: 'Drip rings spread slowly across a glowing basin of molten copper.',
      colors: ['#ff6a14', '#7a1c08', '#ffcc55'],
      params: { depth: 0.68, count: 4, spacing: 0.21, width: 0.145, wobble: 0.008, rim: 0.105 }, speed: 0.82, glow: 1.8,
    },
  },
  build(fx) { ripple(fx, false); },
  reduced(fx) { ripple(fx, true); },
});
