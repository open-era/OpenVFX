import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chamomileButton, chamomileRays, chamomileWake } from '../../shapes/chamomile-float.ts';

// Stagger the waterlines in depth; the large near flower shelters the smaller ones.
const berths = [[-0.19, -0.56, 1], [0.99, 0.16, 0.77], [-1.01, 0.48, 0.69], [0.17, 1.02, 0.57]] as const;

function build(fx: Fx) {
  const { count, radius, spread, petals, button, bob, cycles, ripple, drift } = fx.p as
    Record<'count' | 'radius' | 'spread' | 'petals' | 'button' | 'bob' | 'cycles' | 'ripple' | 'drift', number>;
  const motion = fx.reduced ? 0.22 : 1;
  const waves = fx.reduced ? 1 : Math.round(cycles);
  const scale = Math.sqrt(fx.intensity);
  const start = fx.rand.angle();
  const spacing = spread + 0.83 * Math.max(0, radius - 0.8);
  const n = Math.round(count);
  const close = { size: keys([0, 1], [0.13, 0.94], [0.61, 0], [1, 0]) };
  const heads = Array.from({ length: n }, (_, i) => {
    const [x, y, weight] = berths[i]!;
    const r = radius * weight * (0.96 + 0.08 * fx.rand.next()) * scale;
    const angle = fx.rand.angle();
    const phase = start + x * 1.93 + y + 0.42 * fx.rand.next();
    const swell = (u: number) => TAU * waves * u + phase;
    const height = (u: number) => r * motion * bob * Math.sin(swell(u));
    const cx = (u: number) => x * spacing + drift * motion *
      (0.62 * Math.sin(TAU * u + start) + 0.38 * Math.sin(TAU * u + phase) * weight);
    const level = (u: number) => y * spacing + 0.12 * height(u);
    const zLift = (u: number) => 0.06 + Math.max(0, 0.45 * (r * motion * bob + height(u)));
    const depth = (u: number) => 0.94 + 0.06 * motion * Math.cos(swell(u));
    const turn = (u: number) => angle + motion * (0.26 * Math.sin(TAU*u + angle) + 0.07 * Math.sin(swell(u)));
    return { r, cx, level, zLift, depth, turn, swell };
  });
  for (const { r, cx, level, swell } of heads) {
    fx.shape(chamomileWake, {
      name: 'ripples', space: 'ground', size: r * ripple, pos: u => [cx(u), level(u), 0.02],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
      p: { phase: u => swell(u) / TAU + 0.25, depth: 1, width: fx.look.theme.pixel > 0 ? 0.068 : 0.052 },
      close: { size: keys([0, 1], [0.18, 0.98], [0.79, 0], [1, 0]) },
    });
  }
  for (const { r, cx, level, zLift, depth, turn, swell } of heads.reverse()) {
    const tilt = (u: number) => 0.14 * motion * Math.sin(swell(u) + 0.7);
    fx.shape(chamomileRays, {
      name: 'petals', space: 'ground', size: r, pos: u => [cx(u), level(u), zLift(u)], rot: tilt,
      color: fx.recoloured('petals', true) ? 'primary' : 'core', color2: 'primary', color3: 'secondary',
      p: { turn, depth, rays: Math.round(petals) }, close, glow: 0,
    });
    fx.shape(chamomileButton, {
      name: 'pollen', space: 'ground', size: r * button, pos: u => [cx(u), level(u), zLift(u) + 0.06 * r], rot: tilt,
      color: 'gold', color2: 'secondary', color3: 'core',
      p: { depth: u => 0.9 + 0.1 * depth(u), turn }, close, glow: 0,
    });
  }
  fx.sound('rain', { loop: true, volume: 0.09, pitch: 0.72 });
}

export default defineEffect({
  id: 'water.chamomile-float', title: 'Chamomile blossoms bobbing in water', category: 'water',
  use: 'Place on calm water where whole chamomile flowers rock with the swell and shed small ripples.',
  find: {
    en: ['chamomile blossoms bobbing in water', 'floating daisy heads', 'camomile flowers on pond ripples', 'herbal tea flowers'],
    zh: ['洋甘菊花朵在水中浮沉', '漂浮的雏菊', '水面花朵涟漪', '菊花茶'],
  },
  events: ['weather.rain'], timing: 'loop', duration: 4, release: 0.72, attack: 0,
  kind: 'rings', objects: ['petals', 'pollen'], elemental: true, extent: 2.3, extentMax: 3.25,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of whole flowers afloat.' },
    radius: { default: 0.84, min: 0.61, max: 0.98, about: 'Size of the nearest flower in units.' },
    spread: { default: 1, min: 0.87, max: 1.35, about: 'Spacing between the floating heads.' },
    petals: { default: 13, min: 9, max: 17, about: 'Number of fluted rays around each centre.' },
    button: { default: 0.36, min: 0.27, max: 0.48, about: 'Pollen dome size relative to the flower.' },
    bob: { default: 0.19, min: 0.06, max: 0.34, about: 'Height of the swell in flower radii.' },
    cycles: { default: 2, min: 1, max: 4, about: 'Whole bobbing cycles per loop.' },
    ripple: { default: 1.68, min: 1.35, max: 2.05, about: 'Reach of the expanding ripples in flower radii.' },
    drift: { default: 0.15, min: 0.04, max: 0.29, about: 'Sideways travel with the current in units.' },
  },
  variants: {
    tea: { about: 'Two broad flowers steep slowly in amber tea.', params: { count: 2, radius: 0.96, cycles: 1, petals: 11, button: 0.43 }, parts: { ripples: { colors: ['#e5a23c', '#894825', '#ffe292'] } } },
    millpond: { about: 'A loose group of small white flowers drifts on wide blue rings.', params: { count: 4, spread: 1.18, radius: 0.68, ripple: 2, bob: 0.09 }, colors: { primary: '#77caca', secondary: '#245c77', accent: '#c2faff', core: '#fffaf1', gold: '#ffc238' } },
    springTide: { about: 'Pink daisies toss on a quicker rolling current.', params: { bob: 0.32, cycles: 3, drift: 0.27, petals: 9 }, parts: { petals: { colors: ['#ffb9da', '#db427c'] } } },
    moonlit: { about: 'Four small silvery blossoms bob briskly under cool moonlight with pale shimmering rings.', params: { count: 4, radius: 0.68, spread: 1.16, bob: 0.28, cycles: 3, ripple: 1.48, drift: 0.11 }, colors: { primary: '#93b8ea', secondary: '#28406c', accent: '#cfe8ff', core: '#e9f3ff', gold: '#f7ebc0' }, glow: 1.4, parts: { petals: { brightness: 1.2, saturation: 0.9 }, pollen: { colors: ['#fff3c4', '#9bb4d8', '#e6f1ff'], brightness: 1.18 }, ripples: { brightness: 1.22 } } },
  },
  build, reduced: build,
});
