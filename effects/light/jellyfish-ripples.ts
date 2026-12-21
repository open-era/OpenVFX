import { clamp01, defineEffect, TAU, type Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { jellyBell } from '../../shapes/jelly-bell.ts';

type Knob = 'count' | 'radius' | 'length' | 'curl' | 'width' | 'travel' | 'wake' | 'spread';

function build(fx: Fx<Knob>) {
  const { count, radius, length, curl, width, travel, wake, spread } = fx.p as Record<Knob, number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity) * (flat ? 1.2 : 1);
  const n = Math.round(count);
  const tide = TAU * fx.rand.next();
  const smooth = (t: number) => clamp01(t) ** 2 * (3 - 2 * clamp01(t));
  const open = (u: number) => smooth(u / 0.11) * smooth((0.94 - u) / 0.15);
  const charge = (u: number) => 0.5 + 0.5 * Math.cos(TAU * (u - 0.11) / travel);
  const span = (u: number) => radius * open(u) * (calm ? 1 : 1.02 - 0.095 * charge(u));
  const lift = (u: number) => calm ? 0 : 0.09 * charge(u);

  const halos: Array<() => void> = [];
  for (let i = 0; i < n; i++) {
    const side = 2 * i / (n - 1) - 1;
    const depthSide = (i % 2 ? -1 : 1) * Math.sqrt(Math.max(0, 1 - side * side));
    const reach = length * (0.93 - 0.23 * side ** 2 + 0.11 * fx.rand.next());
    const phase = tide + 2.1 * side + 0.72 * fx.rand.next();
    const turns = 1.1 + 0.62 * fx.rand.next();
    const lag = 0.055 * side ** 2 + fx.rand.next() * 0.018;
    const thick = width * weight * (i % 2 ? 0.76 : 1);
    // Place the fringe round the bell's circular rim in 3D; all channels share the same spatial curve.
    const strand = (s: number, u: number): [number, number, number] => {
      const drift = calm ? 0 : TAU * u;
      const wave = Math.sin(phase + TAU * turns * s - drift);
      const swayZ = Math.cos(phase + TAU * turns * s - drift);
      const sweep = Math.sin(tide + 4 * s - drift);
      const rimR = span(u) * 0.84;
      const root = side * rimR;
      const rootZ = depthSide * rimR;
      return [root * (1 + spread * s) + open(u) * curl * s * (wave + 0.78 * sweep),
        lift(u) + open(u) * (0.08 + side * side * 0.07 - reach * s),
        rootZ * (1 + spread * s) + open(u) * curl * s * 0.72 * swayZ];
    };
    fx.ribbon({ name: 'tentacles', path: strand, segments: 24, alpha: open,
      width: u => thick * 1.22 * open(u), taper: s => (1 - s ** 9) * (1 - 0.24 * s),
      color: i % 2 ? ['secondary', 'primary', 'secondary'] : ['primary', 'secondary', 'accent'], glow: 0.25 });

    // The centre channels fire first; the outer ones carry a shorter, delayed wave.
    const front = (u: number) => calm ? 0.52 + lag : (Math.max(0, u - 0.07 - lag) % travel) / travel;
    const power = (u: number) => open(u) * (calm ? 0.78 + 0.14 * Math.sin(TAU * u)
      : smooth(front(u) / 0.13) * smooth((1 - front(u)) / 0.18));
    fx.ribbon({ name: 'ripples', segments: 12, alpha: open,
      path: (s, u) => strand(clamp01(front(u) + (s - 0.82) * wake), u),
      width: u => thick * 2.15 * power(u), taper: s => Math.sin(Math.PI * s) * (0.43 + s),
      color: ['secondary', 'accent', 'accent', 'core'], glow: 0.68 });
    fx.ribbon({ name: 'crests', segments: 5, alpha: open,
      path: (s, u) => strand(clamp01(front(u) + (s - 0.5) * thick * 3.6 / reach), u),
      taper: s => Math.sqrt(4 * s * (1 - s)), width: u => thick * 1.52 * power(u),
      color: ['accent', 'core', 'core', 'accent'], glow: 0.84 });
    if (!flat) halos.push(() => fx.shape(glow, { name: 'crests', pos: u => strand(front(u), u),
      size: thick * 7, p: { radius: 0.63 }, color: 'accent', color2: 'primary', glow: 0.9,
      alpha: u => 0.66 * power(u) ** 2 }));
  }
  // Keep the translucent halos above the whole fringe and the ribbons in one batch.
  for (const paint of halos) paint();
  fx.shape(jellyBell, { name: 'bell', pos: u => [0, lift(u) + 0.34 * radius * open(u)],
    size: [u => span(u) / 0.89, u => radius * open(u) * (calm ? 0.86 : 0.82 + 0.1 * charge(u))],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.19,
    p: { flutes: n - 1, charge } });
  fx.sound('sweep', { at: 0.12, volume: 0.17 });
  fx.sound('sparkle', { at: fx.duration * (0.07 + travel * 0.72), volume: 0.22 });
}

export default defineEffect({
  id: 'light.jellyfish-ripples', title: 'Light ripples down jellyfish tentacles', category: 'light',
  use: 'Place at the lower rim of a jellyfish bell when it sends pulses of light down its trailing tentacles.',
  find: {
    en: ['light ripples down jellyfish tentacles', 'bioluminescent jellyfish', 'glowing tendrils underwater', 'waves of light along a fringe of tentacles'],
    zh: ['水母触须上的光波', '发光水母', '光沿水母触手向下流动', '海底生物发光'],
  },
  timing: 'once', duration: 2.4, events: ['charge.release'], elemental: true,
  center: [0, -1], extent: 2.65, extentMax: 3.65, kind: 'pathpulse', objects: ['bell', 'tentacles'],
  params: {
    count: { default: 9, min: 5, max: 12, about: 'Number of tentacles around the bell.' },
    radius: { default: 1.34, min: 1, max: 1.7, about: 'Radius of the expanded bell at the rim.' },
    length: { default: 3.4, min: 2.3, max: 4.35, about: 'Reach of the longest central tentacles.' },
    curl: { default: 0.28, min: 0.08, max: 0.44, about: 'Sideways bend at the free ends.' },
    width: { default: 0.086, min: 0.06, max: 0.12, about: 'Thickness of a strand and its travelling light.' },
    travel: { default: 0.42, min: 0.31, max: 0.7, about: 'Fraction of the play for one wave to reach the tips.' },
    wake: { default: 0.34, min: 0.18, max: 0.54, about: 'Length of the illuminated wake as a fraction of each strand.' },
    spread: { default: 0.25, min: -0.28, max: 0.65, about: 'Fan of the hanging fringe, negative to draw the tips inward.' },
  },
  variants: {
    moonJelly: { about: 'A broad icy moon jelly trails a short, dense skirt of light.',
      colors: ['#65ddff', '#3954ba', '#b9fffe'], params: { count: 12, radius: 1.66, length: 2.35, spread: 0.42 } },
    seaNettle: { about: 'Scarlet streamers curl into long golden pulses on a narrow sea nettle.',
      colors: ['#ff7950', '#ad255b', '#ffdf6c'], params: { count: 6, length: 4.1, curl: 0.43, width: 0.11, wake: 0.49 } },
    deepSignal: { about: 'Slow violet signals slide down a tightly gathered fringe in deep water.',
      colors: ['#9050ff', '#382c99', '#58ffcf'], params: { spread: -0.26, travel: 0.67, wake: 0.22, curl: 0.14 }, speed: 0.8 },
  },
  build, reduced: build,
});
