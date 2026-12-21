import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { lunarMirror, lunarPath, lunarVeil } from '../../shapes/moon-fog-reflection.ts';

const duration = 5.4;

function build(fx: Fx) {
  const { radius, travel, chop, bands, reach, fog, drift } = fx.p as Record<
    'radius' | 'travel' | 'chop' | 'bands' | 'reach' | 'fog' | 'drift', number>;
  const k = Math.sqrt(fx.intensity);
  const motion = fx.reduced ? 0.22 : 1;
  const phase = fx.rand.range(0, 6.28);
  const tide = (u: number) => phase + 9 * u * motion;
  const slide = (u: number) => -travel * motion * Math.cos(Math.PI * u) * k;
  const y = (u: number) => (0.35 + motion * 0.07 * Math.sin(tide(u))) * k;
  const reveal = keys([0, 0], [0.13, 1], [0.76, 1], [0.96, 0]);
  const veil = keys([0, 0], [0.1, 1], [0.81, 1], [0.95, 0]);
  const glints = keys([0, 0], [0.18, 1], [0.73, 1], [0.92, 0]);
  const soft = fx.look.edge > 0.2;

  // A crosswind moves the far bank against the reflection. Near mist passes in front of it.
  for (const side of [1, -1]) {
    const far = side > 0;
    if (!far) {
      // Both glints and moon travel on the water, sharing the same wave phase and anchor.
      fx.shape(lunarPath, {
        name: 'glints', space: 'ground', dur: duration,
        pos: u => [slide(u), y(u) - (reach + radius * 0.57) * k * (soft ? 1 : Math.sqrt(glints(u)))],
        size: [radius * 1.98 * k, reach * k], color: 'primary', color2: 'core', color3: 'secondary',
        p: { phase: tide, bands: Math.round(bands), chop }, glow: 0.36, alpha: glints,
      });
      fx.shape(lunarMirror, {
        name: 'reflection', space: 'ground', dur: duration, pos: u => [slide(u), y(u)],
        size: radius * 1.48 * k, color: 'core', color2: 'primary', color3: 'accent',
        p: { phase: tide, chop }, glow: 0.21, alpha: reveal,
      });
    }
    fx.volume({
      name: far ? 'farMist' : 'nearMist', material: 'steam', fallback: lunarVeil, dur: duration,
      pos: u => [(side * 0.32 + (0.5 - u) * drift * motion) * k, (far ? 0.83 : 0.09) * k],
      size: [(far ? 1.83 : 1.65) * k, (far ? 0.7 : 0.46) * k * fog],
      thickness: 0.56 * k, density: fog * (far ? 1.3 : 0.76), turbulence: 0.5, flow: 0.26 * drift * motion,
      color: far ? 'secondary' : 'primary', color2: far ? 'primary' : 'accent', color3: 'core',
      p: { phase: u => phase + side * 2 + drift * u * motion * 2.8, weight: fog },
      alpha: u => veil(u) * (soft && !far ? 0.74 : 1),
    });
  }
  fx.sound('shimmer', { at: 0.62, pitch: 0.68, volume: 0.2 });
}

export default defineEffect({
  id: 'light.moon-fog-reflection', title: 'Moon reflection sliding through fog', category: 'light',
  use: 'Place on quiet water as moonlight slides between banks of fog and breaks into a path of silver ripples.',
  find: {
    en: ['moon reflection sliding through fog', 'full moon mirrored in a misty lake', 'rippling path of moonlight', 'lunar reflection drifting on water'],
    zh: ['月影滑过雾气', '薄雾中的水中月', '湖面月光倒影', '波光粼粼的月色'],
  },
  events: ['checkpoint'], timing: 'once', duration, extent: 2.45, extentMax: 3.1,
  kind: 'reflect', objects: [],
  params: {
    radius: { default: 0.65, min: 0.44, max: 0.84, about: 'Radius of the reflected moon.' },
    travel: { default: 1.04, min: 0.42, max: 1.42, about: 'Half the distance the moon slides across the water.' },
    chop: { default: 0.78, min: 0.18, max: 1.32, about: 'How strongly the waves split and displace the lower rim.' },
    bands: { default: 13, min: 7, max: 19, about: 'Number of wave crests catching the moonlight.' },
    reach: { default: 0.87, min: 0.55, max: 1.25, about: 'Half the length of the sparkling path on the water.' },
    fog: { default: 1, min: 0.58, max: 1.4, about: 'Thickness and density of the two banks of fog.' },
    drift: { default: 0.94, min: 0.32, max: 1.58, about: 'Speed of mist passing across the moon.' },
  },
  variants: {
    glassLake: { about: 'A broad, almost still moon over a few clean ripples.', params: { radius: 0.82, chop: 0.21, bands: 7, drift: 0.4, fog: 0.6 }, speed: 0.72 },
    bloodMoon: { about: 'A copper moon cuts a short rough trail through dense red mist.', colors: ['#ff874c', '#72254b', '#dc4756', '#ffdfaf'], params: { reach: 0.59, fog: 1.32, chop: 1.24 } },
    longCrossing: { about: 'A small moon sweeps far across the lake with a long glittering wake.', params: { travel: 1.4, radius: 0.48, reach: 1.22, bands: 18, drift: 1.5 }, speed: 1.24 },
    lunarEclipse: {
      about: 'A dark eclipsed moon rings a blazing copper rim while its shadow ripples down a trail of embers through red mist.',
      colors: { primary: '#ffb872', secondary: '#d06222', accent: '#3a1016', core: '#140810' },
      params: { radius: 0.76, chop: 0.98, bands: 13, reach: 1.04, travel: 0.9, fog: 0.78 },
      speed: 0.88,
      parts: {
        farMist: { opacity: 0.7 },
        nearMist: { opacity: 0.66 },
      },
    },
  },
  build, reduced: build,
});
