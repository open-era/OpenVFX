import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Control = 'radius' | 'gap' | 'tilt' | 'width' | 'exposure' | 'headSize' | 'beads' | 'offset';

function build(fx: Fx<Control>) {
  const { radius, gap, tilt, width, exposure, headSize, beads, offset } = fx.p as Record<Control, number>;
  const start = fx.rand.angle();
  const calm = fx.reduced;
  const strength = Math.sqrt(fx.intensity);
  const stroke = width * strength;
  const close = {
    size: keys([0, 1], [0.24, 0.84], [0.56, 0], [1, 0]),
    alpha: keys([0, 1], [0.3, 0.9], [0.56, 0], [1, 0]),
  };
  const lampClose = { size: keys([0, 1], [0.36, 0.86], [0.72, 0], [1, 0]) };
  // Both hands share a slow lead and lag across the three spins.
  const beat = (u: number) => start + (calm ? 0.09 * Math.sin(TAU * u)
    : TAU * 3 * u + 0.16 * Math.sin(TAU * 3 * u) + 0.24 * Math.sin(TAU * u));

  for (const side of [-1, 1]) {
    // The circles open like book covers about the two vertical hand axes.
    const hand = side * (radius * Math.cos(tilt) + gap / 2);
    const phase = side === 1 ? offset * TAU : 0;
    const point = (a: number, r: number): [number, number, number] => {
      const reach = r * Math.cos(a);
      return [hand + side * reach * Math.cos(tilt), r * Math.sin(a), reach * Math.sin(tilt)];
    };
    // Ribbon paths take xy only; the lamps and their afterimages keep the depth.
    const trace = (a: number, r: number): [number, number] => {
      const [x, y] = point(a, r);
      return [x, y];
    };
    const angle = (s: number, u: number) => beat(u) + phase - (1 - s) * TAU * exposure;
    const path = (s: number, u: number) => trace(angle(s, u), radius);
    const near = side === 1 ? 'accent' : 'primary';
    const far = side === 1 ? 'primary' : 'accent';
    fx.ribbon({ name: 'rings', path, segments: 72, width: stroke * (fx.look.solid ? 1.47 : 2),
      taper: s => 0.42 + 0.58 * s, alpha: fx.look.solid ? 1 : 0.62,
      color: ['secondary', 'secondary', near, near], glow: 0.52, close });
    fx.ribbon({ name: 'rings', path, segments: 72, width: stroke * 0.68,
      taper: s => 0.36 + 0.64 * s, color: ['secondary', far, near, 'core'], glow: 0.72, close });
    fx.ribbon({ name: 'filaments', segments: 54, width: stroke * 0.3,
      path: (s, u) => trace(angle(0.24 + 0.76 * s, u), radius - stroke * (1 - s * s) * 1.45),
      taper: s => Math.sin(Math.PI * s), color: [near, far, 'core'], glow: 0.7, close });
    fx.ribbon({ name: 'cords', segments: 6, width: stroke * 0.58,
      path: (s, u) => trace(beat(u) + phase, s * radius), taper: s => 1.3 - 0.6 * s,
      color: ['secondary', near, 'secondary'], glow: 0.16, close });
    fx.shape(disc, { name: 'grips', pos: [hand, 0], size: headSize * 0.93 * strength,
      color: 'secondary', color2: near, p: { radius: 0.56, hole: -0.3, bloom: 0 }, close });

    fx.shape(disc, { name: 'lamps', pos: u => path(1, u), size: headSize * strength * 1.6,
      color: near, color2: 'core', p: { radius: 0.57, hole: -0.3, bloom: 0.55 }, glow: 0.64, close: lampClose });
    // Time samples of the spinning lamp, not free particles: all stay on the same tilted track.
    fx.sim({ name: 'lamps', init: () => 0, step() {},
      draw(_, pen, t, io) {
        const u = (t % 3) / 3;
        const weight = io.stopped ? Math.max(0, 1 - io.sinceStop / 0.34) : 1;
        if (!weight) return;
        const n = Math.round(beads * io.density * strength);
        for (let i = n; i >= 0; i--) {
          const age = i / (n + 1);
          const a = angle(1 - age * 0.56, u);
          const inset = Math.min(radius * 0.3, stroke * 1.6) * Math.sin(age * Math.PI * 0.75);
          const [x, y, z] = point(a, radius - inset);
          const size = headSize * strength * weight * (1 + 0.23 * z / radius);
          if (!i) {
            pen.mark({ x, y, z, size: size * 1.4, sprite: 'flare', rot: beat(u), color: 'core', glow: 0.8 });
          } else {
            pen.mark({ x, y, z, size: size * (0.58 - 0.29 * age), sprite: 'diamond',
              color: i % 2 ? 'core' : far, glow: 0.6, rot: side * a });
          }
        }
      },
    });
  }
  fx.sound('whoosh', { volume: 0.22, pitch: 1.14 });
  fx.sound('whoosh', { when: 'stop', volume: 0.15, pitch: 0.83 });
}

export default defineEffect({
  id: 'light.synchronized-poi', title: 'Synchronized spinning poi light rings', category: 'light',
  use: 'Place midway between a dancer’s outstretched hands to spin tethered lights in mirrored circles while charging a move.',
  find: {
    en: ['synchronized spinning poi light rings', 'twin LED poi', 'mirrored glow ball trails', 'two handed poi dance', 'butterfly spin'],
    zh: ['双手同步舞动光球', '双流星光圈', '发光绳球表演', '镜像旋转光轨'],
  },
  kind: 'trail', objects: [], events: ['charge.gather'], elemental: true,
  timing: 'loop', duration: 3, attack: 0, release: 0.48, extent: 2.55, extentMax: 3.45,
  params: {
    radius: { default: 1, min: 0.65, max: 1.35, about: 'Cord length from each hand to its light.' },
    gap: { default: 0.32, min: 0.08, max: 0.9, about: 'Clearance between the inside edges of the two orbits.' },
    tilt: { default: 0.28, min: 0.05, max: 0.82, about: 'Angle in radians that each circular orbit turns into depth.' },
    width: { default: 0.106, min: 0.062, max: 0.16, about: 'Thickness of the luminous bands.' },
    exposure: { default: 0.98, min: 0.58, max: 1, about: 'Fraction of a full revolution retained as a trail.' },
    headSize: { default: 0.15, min: 0.1, max: 0.22, about: 'Radius of each spinning light.' },
    beads: { default: 7, min: 2, max: 12, about: 'Light echoes dotted along each leading arc.' },
    offset: { default: 0, min: 0, max: 0.5, about: 'Right-hand lead in turns, with zero for mirrored timing.' },
  },
  variants: {
    splitTime: { about: 'The lamps chase each other half a beat apart in short sweeping arcs.', params: { offset: 0.5, exposure: 0.66, beads: 4 }, speed: 1.3 },
    wings: { about: 'Two narrow tilted hoops nearly touch like butterfly wings.', params: { tilt: 0.8, gap: 0.09, radius: 1.25, width: 0.08 }, speed: 0.78 },
    festival: { about: 'Broad, widely spaced hoops carry a dense string of bright lights.', params: { width: 0.155, headSize: 0.215, gap: 0.84, beads: 12 }, parts: { cords: { off: true } } },
    dottedRings: { about: 'Two nearby orbits carry rows of bright dots that spin opposite ways.', params: { gap: 0.1, headSize: 0.21, tilt: 0.4, beads: 12, exposure: 1 }, density: 2, parts: { rings: { off: true }, filaments: { off: true }, cords: { off: true }, grips: { off: true }, lamps: { size: 1.3 } } },
  },
  build, reduced: build,
});
