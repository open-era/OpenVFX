import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { metalPin, pinRay } from '../../shapes/metal-pin-glint.ts';

type Control = 'count' | 'spacing' | 'length' | 'head' | 'gauge' | 'reach' | 'linger' | 'tilt';

function pinRow(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, spacing, length, head, gauge, reach, linger, tilt } = fx.p as Record<Control, number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const start = fx.rand.range(-0.04, 0.04);
    const close = { size: keys([0, 1], [0.14, 0.92], [0.38, 0.38], [0.49, 0], [1, 0]) };
    const vanish = { size: keys([0, 1], [0.29, 0], [1, 0]) };
    for (let i = 0; i < n; i++) {
      const slot = i - (n - 1) / 2;
      const x = slot * spacing * k;
      const y = (0.09 - 0.14 * Math.abs(slot) + fx.rand.range(-0.035, 0.035)) * k;
      const h = length * k;
      const r = head * k;
      const phase = (u: number) => (u - i / n + start + 1.5) % 1 - 0.5;
      const beat = (u: number) => Math.cos(Math.PI * Math.min(1, Math.abs(phase(u)) / linger) * 0.5) ** 2;
      const gleam = (u: number) => calm ? 0.45 + 0.07 * Math.cos(u * Math.PI * 2) : beat(u);
      const point = (along: number, across: number) => [
        x + across * Math.cos(tilt) - along * Math.sin(tilt),
        y + across * Math.sin(tilt) + along * Math.cos(tilt),
      ] as const;
      fx.shape(metalPin, {
        name: 'pins', pos: [x, y], size: [r, h], rot: tilt, close,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { gauge, gleam },
      });
      // Sweep towards the lip, then let the shaft go dark while the crown catches the light.
      const travel = (u: number) => calm ? 0.53 : Math.min(1, Math.max(0, 1 + phase(u) / (linger * 1.32)));
      const sweep = (u: number) => Math.sin(Math.PI * travel(u)) ** 2;
      fx.shape(pinRay, {
        name: 'reflections', pos: u => point(h * (-0.5 + 0.99 * travel(u)), -0.26 * gauge * r),
        size: h * 0.47, rot: tilt,
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.45, close: vanish,
        p: { breadth: 0.38, span: u => 0.78 * sweep(u), aspect: h * 0.36 / (r * gauge * 1.6) },
      });
      const radius = reach * k * 1.32;
      fx.shape(pinRay, {
        name: 'glints', pos: u => point(h * 0.72, r * (-0.36 + 0.52 * gleam(u))),
        size: [radius, 0.84 * radius], rot: u => tilt + 0.12 + 0.34 * gleam(u),
        color: 'primary', color2: 'accent', color3: fx.recoloured('glints') ? 'core' : 'light',
        glow: 0.68, close: vanish, p: { breadth: 0.21, span: u => 0.76 * gleam(u) },
      });
    }
    fx.sound('sparkle', { volume: 0.18, pitch: 1.35 });
  };
}

export default defineEffect({
  id: 'light.metal-pin-glint',
  title: 'Looping glint on metal pins',
  category: 'light',
  use: 'Centre on a row of polished pins to lead the eye from one pinhead to the next while an item is available.',
  find: {
    en: ['looping glint on metal pins', 'sparkling pinheads', 'shine along polished pins', 'metal contact pin reflections'],
    zh: ['金属针循环闪光', '一排金属针反光', '针头依次闪亮', '金属插针高光'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: 2, release: 0.4,
  extent: 1.52, extentMax: 2.48,
  kind: 'glints', objects: ['pins'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of pins catching the light in turn.' },
    spacing: { default: 0.57, min: 0.48, max: 0.75, about: 'Distance between neighbouring shafts.' },
    length: { default: 1.04, min: 0.68, max: 1.36, about: 'Half length of the frame from point to head.' },
    head: { default: 0.21, min: 0.15, max: 0.25, about: 'Radius of each rolled metal head.' },
    gauge: { default: 0.34, min: 0.23, max: 0.53, about: 'Shaft thickness relative to the head.' },
    reach: { default: 0.53, min: 0.31, max: 0.69, about: 'Length of the rays at the brightest instant.' },
    linger: { default: 0.22, min: 0.14, max: 0.35, about: 'Fraction of the cycle for each glint to bloom before it contracts.' },
    tilt: { default: -0.14, min: -0.32, max: 0.32, about: 'Angle of the pins from upright in radians.' },
  },
  variants: {
    brassContacts: { about: 'Five short, thick brass contacts gleam in quick succession.', colors: ['#db9842', '#753d24', '#ffdf86', '#fff9db'], speed: 1.26, params: { count: 5, length: 0.7, gauge: 0.51, tilt: 0, spacing: 0.49 } },
    silverPair: { about: 'Two long silver pins take turns holding a broad reflection.', colors: ['#91acc4', '#2b4662', '#dbf6ff', '#ffffff'], speed: 0.78, params: { count: 2, length: 1.25, spacing: 0.74, linger: 0.34, reach: 0.65 } },
    roseGold: { about: 'Three fine rose gold pins lean left with small sharp flashes.', colors: ['#ed957b', '#853c46', '#ffd1ab', '#fff5ed'], params: { count: 3, tilt: 0.28, gauge: 0.25, reach: 0.36, linger: 0.17 } },
    combSweep: { about: 'Five long, closely set steel comb teeth catch a slower glint that sweeps along the row.', colors: ['#8e9aa6', '#232b33', '#c4ecff', '#ffffff'], speed: 0.62, glow: 1.3, params: { count: 5, spacing: 0.48, length: 1.36, head: 0.25, gauge: 0.5, reach: 0.46, linger: 0.35, tilt: 0 } },
    radiatorFins: { about: 'Five thin pale radiator fins carry a white glint that sweeps steadily across the row.', colors: ['#d5e0ea', '#566676', '#ffffff', '#ffffff'], speed: 0.5, glow: 1.3, params: { count: 5, spacing: 0.48, length: 1.36, head: 0.15, gauge: 0.38, reach: 0.64, linger: 0.35, tilt: 0 } },
    boltRow: { about: 'Four stout gunmetal bolts flash one after another along a row.', colors: ['#5f6a75', '#12181f', '#d6ecff', '#ffffff'], speed: 0.92, glow: 1.3, params: { count: 4, spacing: 0.7, length: 0.68, head: 0.25, gauge: 0.53, reach: 0.66, linger: 0.28, tilt: 0 } },
    rivetRow: { about: 'Five closely set iron rivets carry a warm glint that travels along the row.', colors: ['#877d76', '#2e2825', '#ffd39a', '#fff8ec'], speed: 0.6, glow: 1.25, params: { count: 5, spacing: 0.48, length: 0.68, head: 0.25, gauge: 0.23, reach: 0.52, linger: 0.35, tilt: 0 } },
  },
  build: pinRow(false),
  reduced: pinRow(true),
});
