import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Role, Sprite } from '../../core/types.ts';

export default defineEffect({
  id: 'smoke.rising-soldiers', title: 'Rising smoke soldiers', category: 'smoke',
  use: 'Play at ground level on a battlefield as the silhouettes of a fallen squad rise out of the smoke.',
  find: {
    en: ['smoky soldier silhouettes drifting upward', 'ghost soldiers rising', 'phantom infantry', 'fallen squad dissolving into smoke', 'spectral soldiers with rifles'],
    zh: ['烟雾士兵剪影向上飘散', '战场英魂升起', '幽灵步兵', '阵亡士兵化烟', '持枪士兵幻影'],
  },
  events: ['enemy.lost'], timing: 'once', duration: 4.2, kind: 'figure',
  objects: ['soldiers'], center: [0, 1.96], extent: 2.5, extentMax: 3.26,
  params: {
    stature: { default: 1, min: 0.78, max: 1.15, about: 'Scale of each helmeted silhouette and its smoke train.' },
    spacing: { default: 1.25, min: 1.04, max: 1.62, about: 'Distance of each flank from the lead soldier.' },
    rise: { default: 2.35, min: 1.45, max: 2.94, about: 'Distance the figures float before dispersing.' },
    sway: { default: 0.14, min: 0.04, max: 0.27, about: 'Sideways sweep of the climbing smoke.' },
    stagger: { default: 0.32, min: 0.08, max: 0.55, about: 'Seconds between the appearances of the flank soldiers.' },
    count: { default: 24, min: 12, max: 38, about: 'Number of curls in the trailing column of each soldier.' },
    billow: { default: 0.18, min: 0.11, max: 0.26, about: 'Radius of the smoke rolling away from the uniforms.' },
    unravel: { default: 0.59, min: 0.42, max: 0.71, about: 'Fraction of the ascent before the figures start coming apart.' },
  },
  variants: {
    honourGuard: { about: 'A close formation of tall pale sentries rises slowly in unison.', speed: 0.76, colors: ['#a3c6cb', '#47576d', '#f6e4b6'], params: { spacing: 1.1, stature: 1.1, stagger: 0.08, sway: 0.05, unravel: 0.71 } },
    cinders: { about: 'A scattered red squad breaks into thick smoke soon after appearing.', colors: ['#cb582f', '#63283e', '#ffbd55'], params: { count: 36, billow: 0.24, unravel: 0.43, spacing: 1.5, sway: 0.24 } },
    distantPatrol: { about: 'Small blue apparitions emerge one by one and climb high with thin wakes.', colors: ['#5497c4', '#263669', '#92edda'], params: { stature: 0.8, stagger: 0.54, count: 13, billow: 0.12, rise: 2.84 } },
  },
  build(fx) {
    const { stature, spacing, rise, sway, stagger, count, billow, unravel } = fx.p as Record<
      'stature' | 'spacing' | 'rise' | 'sway' | 'stagger' | 'count' | 'billow' | 'unravel', number>;
    const calm = fx.reduced ? 0.32 : 1;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const life = 3.84 - 2 * stagger;
    const gravity = -6.24 * rise * calm / (life * life);
    const drag = 5 / life;
    const enter = (u: number) => ease.outCubic(clamp01(u / 0.22));
    // A close pair rises together in the calm view, with no third entrance across their path.
    for (const side of fx.reduced ? [-1, 1] : [-1, 1, 0]) {
      const at = fx.reduced ? stagger : (side < 0 ? 0 : side ? 1 : 2) * stagger;
      const size = stature * (fx.reduced ? 1 : side ? 0.83 : 1.09) * k;
      const x = spacing * side * k * (fx.reduced ? 0.58 : 1);
      const z = k * (side ? -0.32 - side * 0.17 : 0.36);
      const base = size * 0.86 + (side ? 0.31 : 0.04) + fx.rand.range(0, 0.13);
      const face = side < 0 ? -1 : 1;
      const drift = sway * fx.rand.range(0.6, 1.2) * calm * face;
      fx.field({ name: 'haze', sprite: 'puff', at, count: Math.round(count * fx.intensity),
        from3d: { shape: 'box', at: [x, 0.38 * size, z], w: size * 0.66, h: 0.36 * size, d: 0.62 * size },
        life: [0.32 * life, 0.56 * life], emit: 0.39 * life, gravity, drag,
        speed: [0.03, 0.22], flow: { strength: sway * calm, scale: 0.48, scroll: 1.2, z: 0.17 },
        size: [billow * size * 0.52, billow * size * 1.36], sizeOver: u => Math.sin(Math.PI * u),
        color: ['secondary', 'primary', 'accent'], alpha: flat ? 0.45 : 0.34, alphaOver: u => 1 - u * u, glow: 0,
      });
      fx.field({ name: 'wake', sprite: 'puff', at, count: Math.round(count * 1.6 * fx.intensity),
        from3d: { shape: 'box', at: [x, base - size * 0.44, z], w: size * 0.44, h: size * 0.99, d: size * 0.47 },
        gravity: [drift, -gravity * 0.86], drag, speed: [0, 0.1], life: [life * 0.79, life],
        flow: { strength: sway * calm, z: 0.12, scale: 0.34, scroll: 2 },
        size: [size * billow * 0.8, size * billow * (flat ? 1.38 : 2.1)], sizeOver: u => enter(u) * (1 - u ** 5),
        aspect: [1, 1.6], spin: [-1, 1], color: ['secondary', 'primary', 'accent'],
        alpha: flat ? 0.62 : 0.83, alphaOver: u => enter(u) * (1 - u ** 4), glow: 0,
      });

      // All the puffs in a pose share one buoyancy and drag. Keep the pack behind the shoulders,
      // with the hands and the carried rifle in front, even as they peel apart from the bottom up.
      const stamp = (sprite: Sprite, color: Role, dx: number, dy: number, depth: number,
        width: number, length: number, rot: number) => {
        const px = x + face * dx * size;
        const py = base + dy * size;
        const melt = (u: number) => ease.smooth(clamp01(((u - unravel) / (1 - unravel) - (dy + 0.6) * 0.24) / 0.56));
        fx.sprites({ name: 'soldiers', sprite, color, at, count: 1, life, gravity: [drift, -gravity], drag,
          from: { shape: 'point', at: [px, py] }, flight: { from3d: { shape: 'sphere', at: [px, py, z + size * depth], r: 0 } },
          size: width * size * (flat ? 1 / fx.look.chunk : 1.55), aspect: length / width * (flat ? 1 : 0.85),
          rot: face * rot, sizeOver: u => enter(u) * (1 - melt(u)), alphaOver: u => enter(u) * (1 - melt(u)), glow: 0,
        });
      };
      stamp('square', 'secondary', -0.23, 0.18, -0.15, 0.125, 0.26, 1.48);
      stamp('disc', 'secondary', -0.13, -0.31, -0.05, 0.124, 0.32, 1.4);
      stamp('disc', 'primary', 0.1, -0.23, 0, 0.12, 0.31, 1.81);
      stamp('disc', 'secondary', 0, 0.16, 0, 0.27, 0.41, 1.56);
      stamp('disc', 'secondary', 0, 0.393, 0, 0.15, 0.355, -0.03);
      stamp('disc', 'primary', 0.28, 0.24, 0.02, 0.1, 0.232, 1.87);
      stamp('disc', 'secondary', 0.025, 0.572, 0, 0.106, 0.166, 1.52);
      stamp('disc', 'secondary', 0.043, 0.682, 0.045, 0.141, 0.174, 1.52);
      stamp('disc', 'primary', 0.005, 0.78, 0, 0.153, 0.205, 0.02);
      stamp('disc', 'accent', 0.017, 0.722, 0.065, 0.043, 0.245, 0.035);
      stamp('square', 'primary', -0.072, 0.215, 0.12, 0.029, 0.315, -0.94);
      stamp('square', 'secondary', 0.014, 0.19, 0.186, 0.066, 0.43, 0.72);
      stamp('square', 'primary', 0.433, 0.558, 0.205, 0.041, 0.262, 0.72);
      stamp('square', 'secondary', 0.591, 0.697, 0.22, 0.046, 0.073, 0.72);
      stamp('square', 'secondary', 0.145, 0.147, 0.206, 0.052, 0.12, -1.01);
      stamp('disc', 'primary', -0.293, 0.208, 0.09, 0.116, 0.27, 1.42);
      stamp('disc', 'primary', -0.157, 0.082, 0.235, 0.089, 0.207, 0.53);
      stamp('disc', 'accent', 0.298, 0.284, 0.235, 0.076, 0.14, 1.06);
    }
    fx.sound('whoosh', { volume: 0.26, pitch: 0.55 });
  },
});
