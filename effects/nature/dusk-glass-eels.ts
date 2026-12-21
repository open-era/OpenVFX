import { defineEffect } from '../../core/index.ts';

const tau = 2 * Math.PI;
const retreat = (u: number) => Math.max(0, 1 - u * 1.65) ** 2;

export default defineEffect({
  id: 'nature.dusk-glass-eels',
  title: 'Glass eel school at dusk',
  category: 'nature',
  use: 'Place below the waterline at twilight to show a shoal of transparent eels swimming into the current.',
  find: {
    en: ['translucent eels swarm at dusk', 'glass eel school', 'bioluminescent eel shoal', 'transparent eels swimming at sunset'],
    zh: ['黄昏时半透明的鳗鱼群', '玻璃鳗群游', '暮色中的发光鳗鱼', '夕阳下的鳗鱼群'],
  },
  events: ['ambient.fireflies'],
  timing: 'sustained', duration: 6, release: 0.72, extent: 2.85, extentMax: 3.65,
  kind: 'flock', objects: ['sunset'], elemental: true,
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of glass eels in the school.' },
    length: { default: 2.05, min: 1.45, max: 2.55, about: 'Length of a near swimmer from snout to tail.' },
    girth: { default: 0.115, min: 0.085, max: 0.155, about: 'Radius at the broadest part of an eel.' },
    spread: { default: 1.48, min: 1.05, max: 1.72, about: 'Vertical reach of the swimming lanes.' },
    bend: { default: 0.24, min: 0.12, max: 0.37, about: 'Sideways sweep of each flexible tail.' },
    tempo: { default: 0.85, min: 0.42, max: 1.4, about: 'Tail beats per second against the current.' },
    sun: { default: 0.46, min: 0.26, max: 0.6, about: 'Radius of the setting sun above the ripple line.' },
    plankton: { default: 12, min: 4, max: 24, about: 'Suspended flecks of light per second.' },
  },
  variants: {
    shallows: { about: 'A few long, pale eels cruise slowly in clear shallows.', params: { count: 4, length: 2.5, girth: 0.15, tempo: 0.5 }, colors: ['#68ebdc', '#2a7ca8', '#ffb976'] },
    migration: { about: 'A thick run of small silver elvers wriggles upstream.', params: { count: 10, length: 1.5, girth: 0.09, tempo: 1.3, spread: 1.7 }, colors: ['#a5e1ff', '#5562c0', '#ffeaba'] },
    midnight: { about: 'Violet spines glimmer in deep water after the sun has set.', parts: { sunset: { off: true } }, params: { bend: 0.34, plankton: 22 }, colors: ['#899fff', '#6343bc', '#ed8aff'] },
  },
  build(fx) {
    const { count, length, girth, spread, bend, tempo, sun, plankton } = fx.p as Record<'count' | 'length' | 'girth' | 'spread' | 'bend' | 'tempo' | 'sun' | 'plankton', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    const sunX = fx.rand.range(-0.85, -0.35);
    const waterline = spread + 0.13;
    // A cut-off solar disc, then broken lines of reflected light on the surface.
    fx.ribbon({ name: 'sunset', segments: 14, width: u => sun * (2 + 0.12 * Math.sin(tau * u + phase)), color: ['accent', 'core'],
      path: (s, u) => [sunX, waterline + sun * (0.07 + (1.18 + 0.12 * Math.cos(tau * u + phase)) * s)],
      taper: s => Math.sqrt(Math.max(0, 1 - (1.18 * s - 0.18) ** 2)),
      head: 1, tail: 0, glow: 0.28, close: { size: retreat, alpha: retreat } });
    for (let j = 0; j < 9; j++) {
      const x = j === 0 ? sunX : fx.rand.range(-1.9, 1.9);
      const y = waterline - (j % 4) * 0.08;
      const half = j === 0 ? sun * 1.9 : fx.rand.range(0.14, 0.51);
      fx.ribbon({ name: 'ripples', segments: 4, head: 1, tail: 0, width: j === 0 ? 0.062 : 0.038,
        color: j % 3 === 0 ? 'accent' : 'secondary', taper: s => Math.sin(Math.PI * s) ** 0.45,
        path: (s, u) => [x + (2 * s - 1) * half + (calm ? 0 : 0.1) * Math.sin(tau * u + j),
          y + 0.014 * Math.sin(5 * s + phase + tau * u)], close: { size: retreat, alpha: retreat } });
    }
    fx.field({ name: 'plankton', sprite: 'mote', rate: plankton * fx.intensity, life: [0.55, 1],
      from: { shape: 'box', w: 3.9, h: 1.65 * spread, at: [0, -0.26] },
      from3d: { shape: 'box', w: 3.9, h: 1.65 * spread, d: 1.7, at: [0, -0.26, 0] },
      color: ['secondary', 'primary', 'core'], size: [0.03, 0.065], sizeOver: u => Math.sin(Math.PI * u),
      speed: [0.025, 0.09], dir: Math.PI, gravity: -0.12, drag: 1, flow: { strength: 0.05, z: 0.1 },
      glow: 0.5, close: { size: retreat, alpha: retreat } });

    // Stagger neighbours at opposite depths so they can cross without sharing a body.
    const n = Math.max(4, Math.min(12, Math.round(count * Math.sqrt(fx.intensity))));
    const school = Array.from({ length: n }, (_, i) => ({
      near: i % 2 === 1, lane: (2 * i / (n - 1) - 1) * spread * 0.86 - 0.36,
      lead: (i % 2 ? 0.51 : -0.54) + fx.rand.range(-0.48, 0.48),
      depth: (i % 2 ? 0.55 : -0.55) + fx.rand.range(-0.23, 0.23),
      angle: fx.rand.angle(), scale: (i % 2 ? 1 : 0.76) * fx.rand.range(0.89, 1.08),
    }));
    // Ribbons accept XY only. Project the rotating cross section of each lane
    // and draw the distant lanes first so the glass bodies overlap in depth order.
    for (const eel of school.sort((a, b) => a.depth - b.depth)) {
      const { near, lane, lead, depth, angle, scale } = eel;
      const beats = calm ? 1 : Math.round(6 * tempo);
      const radius = girth * scale;
      const point = (s: number, u: number, offset = 0): [number, number] => {
        const drift = u * tau + phase;
        const swim = drift + angle * 0.38;
        const move = calm ? 0.18 : 1;
        const wave = angle + tau * beats * u - (6.7 + tempo) * (1 - s);
        const amp = bend * (1.23 - s) * scale * (calm ? 0.42 : 1);
        const z = depth + 0.33 * Math.cos(swim) * move + amp * 0.78 * Math.cos(wave);
        const x = lead + (0.32 * Math.sin(drift) + 0.17 * Math.cos(swim * 2)) * move
          + length * scale * (s - 0.5);
        const y = lane + (0.15 * Math.sin(swim) + 0.09 * Math.sin(drift * 2 + angle)) * move
          + amp * Math.sin(wave) + (s - 0.5) * 0.28 * Math.cos(swim) * move;
        return [x * (1 + z * 0.09), y + 0.14 * z + radius * offset];
      };
      const name = near ? 'leaders' : 'followers';
      const taper = (s: number) => Math.sqrt(s) * (1.1 - 0.1 * s) * Math.min(1, Math.sqrt(18 * (1 - s)));
      const body = { name, head: 1, tail: 0, segments: 16, close: { size: retreat, alpha: retreat } };
      fx.ribbon({ ...body, path: (s, u) => point(s, u), taper, width: 2.2 * radius,
        color: near ? ['secondary', 'primary', 'primary'] : ['primary', 'secondary', 'secondary'],
        alpha: flat ? 0.95 : 0.53, glow: 0.08 });
      fx.ribbon({ ...body, path: (s, u) => point(s * 0.91, u, 0.22 * s), taper: s => Math.sqrt(s) * (1 - s ** 14),
        width: 0.45 * radius, color: near ? ['primary', 'accent', 'core'] : ['accent', 'primary', 'accent'], glow: 0.54 });
      fx.ribbon({ ...body, segments: 4, path: (s, u) => point(0.64 + 0.19 * s, u, -0.3 - 1.29 * (1 - s)),
        taper: s => Math.sin(Math.PI * s), width: radius * 0.88, color: ['secondary', 'accent'], glow: 0.15 });
      fx.ribbon({ ...body, segments: 4, path: (s, u) => point(0.902 + 0.063 * s, u, 0.15),
        taper: s => Math.sqrt(4 * s * (1 - s)), width: radius * 1.15, color: 'core', glow: 0.22 });
      fx.ribbon({ ...body, segments: 3, path: (s, u) => point(0.922 + 0.034 * s, u, 0.15),
        taper: s => Math.sqrt(4 * s * (1 - s)), width: radius * 0.61, color: 'secondary' });
    }
    fx.sound('water', { loop: true, volume: 0.22, pitch: 0.86 });
  },
});
