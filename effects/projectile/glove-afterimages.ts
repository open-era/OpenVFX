import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { flyingGlove } from '../../shapes/flying-glove.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function build(fx: Fx) {
  const { copies, reach, size, arc, flight, linger, rim, streak } = fx.p as Record<
    'copies' | 'reach' | 'size' | 'arc' | 'flight' | 'linger' | 'rim' | 'streak', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const radius = size * Math.pow(fx.intensity, 0.23);
  const count = calm ? 2 : Math.round(copies);
  const arch = arc + 0.21 * (fx.rand.next() - 0.5);
  const tilt = 0.22 * (fx.rand.next() - 0.5);
  const duration = flight + 0.28;
  const progress = (t: number) => {
    const a = Math.min(1, t / flight);
    return a + 0.12 * a * (1 - a);
  };
  const hookSign = arch >= 0 ? 1 : -1;
  const point = (s: number): [number, number, number] => [
    reach * (s - 1),
    4 * arch * s * (1 - s),
    hookSign * (0.48 + 0.55 * Math.abs(arch)) * Math.sin(s * Math.PI),
  ];
  const angle = (s: number) => tilt + Math.atan(4 * arch * (1 - 2 * s) / reach);

  // Two pen strokes skim the outside of the padded knuckles in 3D space, never the centre of the prints.
  for (const side of [-1, 1]) {
    const lane = radius * side * (0.68 + 0.13 * fx.rand.next());
    const span = 0.38 + 0.29 * fx.rand.next();
    fx.ribbon({
      name: 'slipstream', at: 0.035, dur: flight + 0.13, segments: 24,
      path: (s, u) => {
        const head = calm ? 0.82 : progress(u * (flight + 0.13) + 0.035);
        const start = Math.max(0, head - span * (1 - smooth((u - 0.68) / 0.32)));
        const [x, y, z] = point(start + (head - start) * s);
        return [x, y + lane * (0.74 + 0.26 * s), z + side * 0.12 * radius];
      },
      width: u => streak * radius * smooth(u / 0.21) * (1 - smooth((u - 0.67) / 0.33)),
      taper: s => Math.sin(s * Math.PI) * (0.45 + 0.94 * s),
      color: ['secondary', 'accent', 'core'], glow: 0.72,
    });
  }

  // Stamp the actual pose at each crossing. The old poses stay put as the fist flies on.
  for (let i = 0; i < count; i++) {
    const t = (i + 0.11) / count;
    const s = calm ? 0.23 + i * 0.27 : progress(t * flight);
    const at = calm ? 0.06 : t * flight;
    const life = Math.min(calm ? duration : linger, duration - at - 0.075);
    fx.shape(flyingGlove, {
      name: 'afterimages', at, dur: life,
      pos: (() => { const [x, y, z] = point(s); return [x, y, z - 0.04] as [number, number, number]; })(),
      facing: 'upright', rot: angle(s),
      size: u => 1.18 * radius * (0.94 - 0.38 * u) * (1 - smooth((u - 0.68) / 0.32)),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.9,
      alpha: u => (flat ? 1 : 0.96 - 0.58 * u) * smooth(u / 0.14),
      p: { echo: 1, rim },
    });
  }

  const pose = (u: number) => calm ? 0.78 + 0.06 * smooth(u) : progress(duration * u);
  fx.shape(flyingGlove, {
    name: 'glove', dur: duration,
    pos: u => { const [x, y, z] = point(pose(u)); return [x, y, z + 0.03] as [number, number, number]; },
    facing: 'upright', rot: u => angle(pose(u)),
    size: u => {
      const t = u * duration;
      const impact = Math.max(0, 1 - Math.abs(t - flight) / 0.088);
      return 1.18 * radius * (0.68 + 0.32 * smooth(t / 0.09) + (calm ? 0 : 0.12 * impact))
        * (1 - smooth((t - flight - 0.045) / 0.225));
    },
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.16,
    p: { rim, shine: u => 0.75 + 0.25 * Math.sin(Math.PI * u) },
  });
  fx.sound('hit', { at: flight, volume: 0.65 });
}

export default defineEffect({
  id: 'projectile.glove-afterimages', category: 'projectile', title: 'Flying glove afterimages',
  use: 'Place at the target of a flying punch to leave glowing glove prints along the approach from the left.',
  find: {
    en: ['flying glove leaves glowing afterimages', 'boxing glove echo trail', 'rocket punch', 'ghost fist silhouettes'],
    zh: ['飞行拳套发光残影', '拳击手套拖影', '火箭拳', '幻影拳'],
  },
  events: ['charge.release', 'hit.heavy'], timing: 'once', duration: 1, elemental: true,
  kind: 'echo', objects: ['glove'], center: [-1.85, 0], extent: 2.76, extentMax: 3.8,
  params: {
    copies: { default: 4, min: 2, max: 6, about: 'Number of glove impressions stamped along the flight.' },
    reach: { default: 3.7, min: 2.8, max: 4.6, about: 'Distance from the launch to the target.' },
    size: { default: 0.73, min: 0.55, max: 0.92, about: 'Half-size of the glove and its prints.' },
    arc: { default: 0.48, min: -0.85, max: 1.05, about: 'Signed height of the hook above the straight path.' },
    flight: { default: 0.57, min: 0.38, max: 0.66, about: 'Seconds until the glove lands.' },
    linger: { default: 0.53, min: 0.31, max: 0.72, about: 'Lifetime of a print in seconds before the punch clears.' },
    rim: { default: 0.105, min: 0.065, max: 0.19, about: 'Thickness of the illuminated glove outline.' },
    streak: { default: 0.098, min: 0.045, max: 0.165, about: 'Width of the speed lines relative to the glove.' },
  },
  variants: {
    jab: { about: 'A short straight jab with two crisp impressions.', params: { copies: 2, flight: 0.38, reach: 2.8, arc: 0, size: 0.6 } },
    uppercut: { about: 'A heavy glove sweeps up from a low hook in a thick fiery trail.', colors: ['#ff6023', '#b3264a', '#ffcc48'], params: { arc: -0.85, size: 0.89, rim: 0.16, streak: 0.12 } },
    phantom: { about: 'Six slender blue echoes linger high on a long looping punch.', colors: ['#56f4ff', '#4550dc', '#ea8aff'], params: { copies: 6, reach: 4.6, size: 0.57, arc: 1, linger: 0.72 } },
  },
  build, reduced: build,
});
