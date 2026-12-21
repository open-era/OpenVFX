import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { jarGlass, jarGleam } from '../../shapes/jar-pulse.ts';

// The jars are turned solids standing on the floor at the effect origin. Their parts are authored in the old
// drawing's units (bottom to top, foot at 0), lifted by FLOOR_SHIFT so the feet rest on the ground plane while the
// `center` below keeps the 2D projection in exactly the same place. The flat 2D view looks down 30 degrees, so the
// profile heights are stretched by 2/sqrt(3) to project to the drawing's original height.
const FLOOR_SHIFT = 0.815;
const FLAT_STRETCH = 2 / Math.sqrt(3);
const strung = (profile: readonly Vec2[]): Vec2[] => profile.map(([r, z]) => [r, z * FLAT_STRETCH]);

/** Outer jar wall: rounded foot, belly, shoulder, neck and rolled rim. */
const JAR_BODY: readonly Vec2[] = [
  [0.365, 0.000],
  [0.468, 0.027],
  [0.543, 0.103],
  [0.570, 0.205],
  [0.570, 1.235],
  [0.551, 1.322],
  [0.497, 1.392],
  [0.453, 1.420],
  [0.451, 1.470],
];
/** Fluted screw cap sitting on the top of the jar. */
const JAR_LID: readonly Vec2[] = [
  [0.413, 1.469],
  [0.448, 1.490],
  [0.465, 1.521],
  [0.465, 1.639],
  [0.448, 1.670],
  [0.413, 1.691],
];

export default defineEffect({
  id: 'ambient.jar-pulse',
  title: 'Faint flashes in jars',
  category: 'ambient',
  use: 'Place at the middle of a shelf to make captured lights blink softly in a repeating rhythm inside sealed jars.',
  find: {
    en: ['rhythmic faint flash in jars', 'firefly jars', 'pulsing glass jars', 'soft blinking lights in bottles', 'bottled starlight'],
    zh: ['罐中微光有节奏地闪烁', '萤火虫玻璃罐', '瓶中闪光', '微光脉动'],
  },
  events: ['ambient.dust'],
  kind: 'lamprow', objects: ['jars'], elemental: true,
  timing: 'loop', duration: 4, release: 0.48,
  center: [0, FLOOR_SHIFT], extent: 2.4, extentMax: 2.9,
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of jars across the shelf.' },
    spacing: { default: 1.45, min: 1.23, max: 1.78, about: 'Distance between the centres of neighbouring jars.' },
    height: { default: 1, min: 0.78, max: 1.12, about: 'Size of the jars and the lights they hold.' },
    beats: { default: 3, min: 1, max: 5, about: 'Number of flashes per jar every four seconds.' },
    stagger: { default: 0.15, min: 0, max: 0.4, about: 'Fraction of a beat between neighbours, with zero for unison.' },
    radius: { default: 0.53, min: 0.33, max: 0.68, about: 'Reach of the luminous bloom inside the glass.' },
    drift: { default: 0.12, min: 0.025, max: 0.21, about: 'Wander of each light about its resting point.' },
  },
  variants: {
    nightlight: { about: 'One slow honey-coloured jar for a bedside light.', colors: ['#ffbc40', '#bc551e', '#ffe58c'], params: { count: 1, beats: 1, height: 1.12, radius: 0.65 } },
    twins: { about: 'A pair of cool lights that answer each other across the shelf.', colors: ['#48d4ff', '#5541a9', '#87fae2'], params: { count: 2, stagger: 0.4, spacing: 1.68, beats: 4 } },
    chorus: { about: 'Three small spring-green jars blink together like a signal.', colors: ['#a9ff73', '#198964', '#fff69a'], params: { height: 0.8, spacing: 1.25, beats: 5, stagger: 0, drift: 0.035 } },
    glazedRow: { about: 'Three glazed pottery jars whose bright reflections pass from one jar to the next along the shelf.', colors: ['#ffe6bf', '#c06a32', '#f7b573'], params: { count: 3, spacing: 1.5, height: 1, beats: 2, stagger: 0.4, radius: 0.34, drift: 0.035 }, parts: { pulse: { off: true }, glints: { size: 1.65, glow: 1.3, brightness: 1.2 }, jars: { brightness: 1.08, saturation: 1.15 } } },
  },
  build(fx) {
    const { count, spacing, height, beats, stagger, radius, drift } = fx.p as Record<'count' | 'spacing' | 'height' | 'beats' | 'stagger' | 'radius' | 'drift', number>;
    const n = Math.round(count);
    const flat = fx.look.solid > 0;
    const close = { size: keys([0, 1], [0.16, 0.92], [0.7, 0], [1, 0]) };
    const strength = Math.min(1.16, Math.sqrt(fx.intensity));
    const body = strung(JAR_BODY);
    const lid = strung(JAR_LID);
    for (let i = 0; i < n; i++) {
      const index = i - (n - 1) / 2;
      const h = height * (1 - Math.abs(index) * 0.16);
      const x = spacing * index;
      const y = 0.815 * (h - height) + FLOOR_SHIFT;
      const phase = fx.rand.range(0, TAU);
      const beat = (u: number) => (0.5 + 0.5 * Math.cos(TAU * (Math.round(beats) * u - i * stagger - 0.12))) ** 4;
      const centre = (u: number): Vec3 => [x + h * drift * Math.sin(TAU * u + phase), y + h * (drift * Math.cos(TAU * 2 * u + phase) - 0.1), 0.06 * h];
      // ---- The jar itself: a turned glass wall and a turned screw cap standing on the floor in space.
      fx.mesh({
        name: 'jars', geometry: { kind: 'lathe', profile: body, segments: 14 },
        size: h, pos: [x, 0, 0], variation: 0,
        color: 'secondary', color2: 'primary', color3: 'accent',
        alpha: flat ? 1 : 0.42, emissive: flat ? 0.05 : 0.22, rim: flat ? 0.5 : 1.15,
        close,
        fallback: { shape: jarGlass, spec: { pos: [x, y], size: h, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { shine: beat } } },
      });
      fx.mesh({
        name: 'jars', geometry: { kind: 'lathe', profile: lid, segments: 14 },
        size: h, pos: [x, 0, 0], variation: 0,
        color: 'accent', color2: 'secondary', color3: 'primary',
        alpha: 1, emissive: 0.12, rim: 0.8, close, fallback: 'none',
      });
      // ---- The captured light drifting inside the glass.
      fx.shape(jarGleam, {
        name: 'pulse', pos: centre, close, size: u => h * radius * (0.48 + 0.52 * beat(u)) * strength,
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.48,
        p: { beat },
      });
      // ---- A pair of glints riding on the front of the glass either side of the light.
      for (const side of [-1, 1]) {
        const a = fx.rand.range(0, TAU);
        const echo = (u: number) => beat(u - 0.035);
        fx.shape(jarGleam, {
          name: 'glints', close,
          pos: (u: number): Vec3 => [x + h * side * (0.24 + 0.08 * Math.sin(TAU * u + a)), y + h * (side * 0.29 - 0.13 + drift * 0.65 * Math.cos(TAU * u + a)), 0.3 * h],
          size: u => h * (0.09 + 0.068 * echo(u)) * strength, rot: a,
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.28, p: { beat: echo },
        });
      }
    }
    fx.sound('sparkle', { volume: 0.09 });
  },
});
