import { defineEffect, ease } from '../../core/index.ts';
import { fusedHeart } from '../../shapes/fused-heart.ts';

export default defineEffect({
  id: 'ambient.fused-bead-snap', title: 'Melted bead art snaps flat', category: 'ambient',
  use: 'Place at the centre of a freshly ironed bead heart when the bowed mosaic snaps flat as it cools.',
  find: {
    en: ['melted bead art snaps flat', 'fused bead heart', 'iron on bead mosaic flex', 'plastic pegboard beads flatten', 'warped bead craft springs straight'],
    zh: ['拼豆作品弹平', '烫好的拼豆爱心', '熔珠画冷却回弹', '塑料拼珠变平'],
  },
  events: ['hit.light'], kind: 'deform', objects: ['beads', 'sidewalls'],
  timing: 'once', duration: 1.25, extent: 2.2, extentMax: 3.1,
  params: {
    radius: { default: 1.55, min: 1.05, max: 2.05, about: 'Half width of the flat bead heart in units.' },
    bow: { default: 0.77, min: 0.35, max: 0.96, about: 'How high the two edges curl before the snap.' },
    snap: { default: 0.37, min: 0.26, max: 0.51, about: 'Fraction of the play when the edges strike flat.' },
    bore: { default: 0.18, min: 0.115, max: 0.27, about: 'Radius of the central hole as a fraction of one bead pitch.' },
    weld: { default: 0.56, min: 0.08, max: 1, about: 'How far the rounded beads melt into square shoulders.' },
    thickness: { default: 0.24, min: 0.1, max: 0.42, about: 'Sidewall depth in bead widths.' },
    rays: { default: 3, min: 2, max: 5, about: 'Number of short snap strokes at each edge.' },
    reach: { default: 0.31, min: 0.18, max: 0.44, about: 'Length of the snap strokes relative to the heart radius.' },
  },
  variants: {
    candy: { about: 'A small pink candy heart springs open with wide holes and round beads.', colors: ['#ff638a', '#9d245e', '#ffde74'], params: { radius: 1.14, bore: 0.25, weld: 0.14, snap: 0.28 }, speed: 1.15 },
    pressed: { about: 'A heavily pressed jade mosaic settles with hardly a curl.', colors: ['#48d9af', '#12547b', '#fbffbe'], params: { bow: 0.38, weld: 1, bore: 0.12, thickness: 0.12, rays: 2 }, speed: 0.82 },
    chunky: { about: 'A thick, oversized charm bends deeply and snaps back with a full fan of strokes.', params: { radius: 1.92, bow: 0.94, thickness: 0.41, rays: 5, reach: 0.43, snap: 0.48 } },
  },
  build(fx) {
    const { radius, bow, snap, bore, weld, thickness, rays, reach } = fx.p as Record<
      'radius' | 'bow' | 'snap' | 'bore' | 'weld' | 'thickness' | 'rays' | 'reach', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const slant = fx.rand.range(-0.12, 0.12);
    const tilt = fx.rand.range(-0.085, 0.085);
    const calm = fx.reduced;
    const bend = (u: number) => {
      const t = u - snap;
      if (calm) return 0.3 * bow * ease.smooth(Math.min(1, Math.max(0, -t / snap)));
      if (t >= 0) return -0.24 * bow * Math.sin(t * 46) * Math.exp(-19 * t);
      const load = 0.52 + 0.48 * ease.smooth(Math.min(1, u / (snap - 0.1)));
      return bow * load * ease.smooth(Math.min(1, -t / 0.1));
    };
    const exit = (u: number) => ease.smooth(Math.min(1, Math.max(0, (0.97 - u) / 0.25)));
    const soft = fx.look.solid === 0;
    const size = (u: number) => scale * (7.35 / 5.5) * (0.88 + 0.12 * ease.outCubic(Math.min(1, u / 0.15)))
      * (soft ? 0.38 + 0.62 * exit(u) : exit(u));
    const sheen = (u: number) => calm ? -0.42 : -1.35 + 2.7 * ease.smooth(Math.min(1, Math.max(0, (u - snap + 0.06) / 0.37)));
    const wallZ = 0.02 + 0.16 * thickness;
    for (const name of ['sidewalls', 'beads'] as const) {
      fx.shape(fusedHeart, {
        name, pos: [0, 0, name === 'beads' ? wallZ : -wallZ], facing: 'upright',
        size, rot: tilt, dur: fx.duration, alpha: soft ? exit : 1,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { bend, slant, bore, weld, sheen, depth: name === 'beads' ? 0 : (u: number) => thickness * (0.68 + 0.55 * bend(u)) / 6.15 },
      });
    }
    // Each stroke starts at a shoulder of the heart and fans out in depth as it snaps flat.
    const count = Math.round(rays);
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1) - 0.5;
        const a = side * tilt + f * 1.35 + fx.rand.range(-0.07, 0.07);
        const zDir = fx.rand.range(-0.48, 0.48);
        const length = reach * fx.rand.range(0.76, 0.94) * (calm ? 0.48 : 1);
        fx.ribbon({
          name: 'snapLines', at: snap * fx.duration, dur: 0.235, color: ['primary', 'accent', 'core'],
          width: u => scale * 0.076 * (1 - u * u), taper: s => 0.22 + 0.78 * Math.sin(s * Math.PI),
          path: (s, u) => {
            const travel = length * (0.72 * u + s * ease.outCubic(Math.min(1, u * 2.5)) * (1 - u * u));
            return [side * scale * (1.025 + Math.cos(a) * travel), scale * (0.13 + 0.45 * f + side * tilt + Math.sin(a) * travel), wallZ + scale * zDir * travel];
          },
        });
      }
    }
    fx.sound('hit', { at: snap * fx.duration, volume: 0.33, pitch: 1.86 });
  },
});
