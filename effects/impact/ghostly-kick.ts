import { defineEffect, ease, fall } from '../../core/index.ts';
import { ghostFoot } from '../../shapes/ghost-foot.ts';

export default defineEffect({
  id: 'impact.ghostly-kick',
  title: 'Ghostly kick',
  category: 'impact',
  use: 'Place at the middle of an outstretched foot to throw a spectral kick that dissolves from heel to toes.',
  find: {
    en: ['ghostly kick fading heel first', 'spectral kicking foot', 'phantom kick afterimage', 'spirit foot dissolving from heel to toe', 'vanishing martial arts kick'],
    zh: ['幽灵踢', '从脚跟到脚尖消散', '幻影飞踢', '灵体踢击残影'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once', duration: 0.92, elemental: true,
  extent: 2.05, extentMax: 2.85, center: [-0.33, 0],
  kind: 'figure', objects: ['foot'],
  params: {
    length: { default: 1.38, min: 1.05, max: 1.7, about: 'Half-size of the foot and ankle in units.' },
    reach: { default: 0.96, min: 0.4, max: 1.42, about: 'Distance travelled as the kick snaps forward.' },
    tilt: { default: 0.26, min: -0.1, max: 0.58, about: 'Upward angle of the extended foot in radians.' },
    hold: { default: 0.31, min: 0.22, max: 0.47, about: 'Fraction of the strike before the heel starts to unravel.' },
    rim: { default: 0.043, min: 0.023, max: 0.073, about: 'Thickness of the luminous contour relative to foot size.' },
    fray: { default: 0.087, min: 0.025, max: 0.16, about: 'Depth of the torn wisps in the dissolving edge.' },
    count: { default: 24, min: 9, max: 48, about: 'Number of fragments shed along the sole.' },
    drift: { default: 1.85, min: 0.7, max: 3.2, about: 'Speed of the fragments peeling back from the foot.' },
  },
  variants: {
    frost: { about: 'A pale blue high kick hangs in the air before breaking into ice flecks.', colors: ['#62ddff', '#4945be', '#adfff9'], params: { tilt: 0.56, hold: 0.46, count: 44, rim: 0.06 }, speed: 0.8 },
    jab: { about: 'A quick low kick leaves a thin contour and just a few stray motes.', scale: 0.79, speed: 1.4, params: { reach: 0.55, tilt: -0.08, count: 10, rim: 0.025, hold: 0.23 } },
    revenant: { about: 'A large violet foot unravels in long green tongues of spirit fire.', colors: ['#af79ff', '#5921aa', '#72ffbc', '#e1fff5'], params: { length: 1.66, reach: 1.35, fray: 0.16, drift: 3.1, count: 38 } },
  },
  build(fx) {
    const { length, reach, tilt, hold, rim, fray, count, drift } = fx.p as Record<
      'length' | 'reach' | 'tilt' | 'hold' | 'rim' | 'fray' | 'count' | 'drift', number>;
    const k = Math.sqrt(fx.intensity);
    const radius = length * k;
    const phase = fx.rand.angle();
    const motion = fx.reduced ? 0.14 : 1;
    const angle = tilt + 0.045 * Math.sin(phase);
    const windup = (u: number) => 1 - ease.smooth(Math.min(1, u / 0.22));
    const rot = (u: number) => angle - motion * 0.69 * windup(u);
    const pos = (u: number) => [
      -motion * reach * k * windup(u),
      radius * (0.15 - motion * 0.42 * windup(u)),
    ] as const;
    // The kick is thrown through space: the foot winds up behind the play plane and snaps
    // forward toward the viewer. The luminous rim rides ahead of the translucent body.
    const depth = (u: number) => motion * 0.5 * reach * k * (1 - 2 * windup(u));
    const placedAt = (u: number, shift: number): readonly [number, number, number] => {
      const [x, y] = pos(u);
      return [x, y, depth(u) + shift];
    };
    // The cut crosses the heel at hold and the tip just before the last wisps die.
    const front = (u: number) => u < hold
      ? -1.5 + 0.69 * (u / hold) ** 3
      : -0.81 + 2.16 * (u - hold) / (1 - hold);
    const body = {
      rot, dur: 0.86, facing: 'upright' as const,
      size: (u: number) => radius * (1 - 0.37 * windup(u)),
      alpha: (u: number) => Math.min(1, u * 14, (1 - u) * 12),
    };
    const profile = { front, phase, edge: rim, fray };
    fx.shape(ghostFoot, {
      ...body, pos: (u: number) => placedAt(u, -0.07),
      name: 'foot', color: 'primary', color2: 'secondary', color3: 'accent',
      p: profile, glow: 0.23,
    });
    fx.shape(ghostFoot, {
      ...body, pos: (u: number) => placedAt(u, 0.04 + 0.17 * u),
      name: 'spiritRim', color: 'accent', color2: 'core',
      p: { ...profile, outline: 1 }, glow: 0.83,
    });
    // Sample the eroding profile in foot space, then release each tuft to the wind.
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const x = -0.67 + 1.38 * t;
      const y = -0.23 + (i < 2 ? 0.27 : 0.075) * Math.sin(phase + i * 2.4);
      const u = hold + (1 - hold) * (x + 0.81) / 2.16;
      const [px, py] = pos(u);
      const c = radius * Math.cos(rot(u));
      const s = radius * Math.sin(rot(u));
      // Emit from the depth the foot has reached at that point of the wipe, then let each
      // tuft peel back through space on its own lane.
      const zEmit = depth(u);
      fx.sprites({
        name: 'wisps', sprite: 'spark', at: 0.86 * u, emit: 0.034,
        from: { shape: 'disc', at: [px + x * c - y * s, py + x * s + y * c], r: radius * (0.12 - 0.075 * t) },
        depthOffset: p => zEmit - 0.48 * p.u + (p.r[3] - 0.5) * 0.34,
        count: count * fx.intensity / 8, life: [0.085, 0.16], dir: Math.PI + angle, spread: 1.35,
        speed: [0.5 * drift * motion, 1.4 * drift * motion], gravity: -3.7, drag: 3,
        size: [0.033 * radius, 0.064 * radius], aspect: [1.2, 2.6], sizeOver: fall(0.18),
        color: ['core', 'accent', 'secondary'], glow: 0.7,
      });
    }
    fx.sound('hit', { at: 0.18, volume: 0.58 });
    fx.feel({ at: 0.18, shake: 0.08 });
  },
});
