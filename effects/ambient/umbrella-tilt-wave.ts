import { defineEffect } from '../../core/index.ts';
import { tiltCanopy, tiltHandle } from '../../shapes/umbrella-tilt-wave.ts';

const duration = 2.6;

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// Take the pressure, hold for a beat, then rock back past vertical.
function bend(t: number) {
  return smooth(t / 0.29) - 1.14 * smooth((t - 0.42) / 0.4) + 0.14 * smooth((t - 0.82) / 0.23);
}

export default defineEffect({
  id: 'ambient.umbrella-tilt-wave',
  title: 'Umbrellas tilt in sequence', category: 'ambient',
  use: 'Play at the centre of a crowd when a gust tips a line of open umbrellas one after another.',
  find: {
    en: ['umbrellas tilt in sequence', 'wind tips umbrellas one by one', 'parasol wave', 'row of swaying umbrellas', 'rain shaking off umbrellas'],
    zh: ['雨伞依次倾斜', '一排伞随风摇摆', '雨伞接连歪斜', '伞沿甩出水滴'],
  },
  events: ['weather.thunder', 'spawn'], timing: 'once', duration,
  extent: 4.1, extentMax: 6.2, kind: 'wave', objects: ['handles', 'canopies'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Number of open umbrellas along the street.' },
    radius: { default: 0.76, min: 0.58, max: 0.88, about: 'Radius of each open canopy in units.' },
    spacing: { default: 2.11, min: 1.95, max: 2.32, about: 'Distance between grips in canopy radii.' },
    angle: { default: 0.75, min: 0.35, max: 1.01, about: 'Peak sideways tilt in radians.' },
    travel: { default: 0.91, min: 0.48, max: 1.08, about: 'Seconds for the gust to reach the last umbrella.' },
    rise: { default: 0.81, min: 0.62, max: 0.95, about: 'Dome height relative to canopy radius.' },
    shaft: { default: 1.06, min: 0.83, max: 1.23, about: 'Length down to the curved grip in canopy radii.' },
    drops: { default: 8, min: 3, max: 16, about: 'Beads shaken loose from each low tip.' },
  },
  variants: {
    squall: { about: 'Five close umbrellas bow deeply and scatter a shower of beads.',
      params: { count: 5, radius: 0.65, spacing: 1.98, angle: 1, drops: 16, travel: 0.62 }, speed: 1.18 },
    stroll: { about: 'Three big round parasols nod gently on a slow walk.',
      params: { count: 3, radius: 0.87, rise: 0.94, angle: 0.42, travel: 1.07 }, speed: 0.82 },
    festival: { about: 'Low striped sunshades with long stems dip in quick succession without rain.',
      colors: ['#fb5465', '#73365c', '#ffd478'], params: { rise: 0.63, shaft: 1.22, travel: 0.5 }, parts: { droplets: { off: true } } },
  },
  build(fx) {
    const { count, radius, spacing, angle, travel, rise, shaft, drops } = fx.p as
      Record<'count' | 'radius' | 'spacing' | 'angle' | 'travel' | 'rise' | 'shaft' | 'drops', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const strength = calm ? 0.31 : Math.min(1.14, Math.sqrt(fx.intensity));
    const pitch = fx.rand.range(0.12, 0.21);
    for (let i = 0; i < n; i++) {
      const index = i / (n - 1);
      const start = 0.27 + travel * index;
      const depth = (0.5 - index) * 1.7 + fx.rand.range(-0.12, 0.12);
      const r = radius * (1 - 0.052 * depth) * fx.rand.range(0.96, 1.02);
      const x = (i - (n - 1) / 2) * spacing * radius;
      const y = 0.18 + depth * 0.48 + fx.rand.range(-0.07, 0.07);
      const rest = fx.rand.range(-0.075, 0.075);
      const tip = angle * strength * fx.rand.range(0.94, 1.04);
      const lean = (u: number) => rest + tip * bend(u * duration - start);
      const scale = (u: number) => r * smooth((u * duration - index * 0.07) / 0.24)
        * (1 - smooth((u * duration - 2.04 - index * 0.2) / 0.32));
      // Rotate both pieces about the grip, rather than spinning the cloth in place.
      const pivot = shaft * 0.49;
      const pos = (u: number) => [x + pivot * scale(u) * Math.sin(lean(u)),
        y + pivot * scale(u) * (Math.cos(lean(u)) - 1)] as const;
      const rot = (u: number) => -lean(u);
      fx.shape(tiltHandle, { name: 'handles', pos, rot, size: u => 1.52 * scale(u),
        color: 'primary', color2: 'secondary', color3: 'core', p: { length: shaft } });
      fx.shape(tiltCanopy, { name: 'canopies', pos, rot, size: u => 1.16 * scale(u),
        color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'primary' : 'accent',
        p: { rise, pitch: u => pitch + 0.14 * (lean(u) - rest), fluting: 0.125 } });

      const at = start + 0.29;
      const [cx, cy] = pos(at / duration);
      const a = lean(at / duration);
      fx.field({ name: 'droplets', at, count: Math.round(drops * fx.intensity), emit: 0.065,
        from3d: { shape: 'sphere', at: [cx + r * Math.cos(a), cy - r * Math.sin(a), depth], r: 0.055 },
        sprite: 'mote', life: [0.29, 0.49], dir: -0.39, spread: 1.9, tilt: -0.28,
        speed: [0.64 * strength, 2.06 * strength], gravity: 6.8, drag: 1.2,
        size: [0.055, 0.093], sizeOver: u => 1 - u * u, aspect: [1.1, 1.55],
        color: ['accent', 'secondary', 'primary'], glow: 0.24 });
      fx.sound('hit', { at, pitch: 1.21 + 0.13 * i, volume: 0.11 });
    }
  },
});
