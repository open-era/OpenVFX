import { defineEffect, keys } from '../../core/index.ts';

const duration = 3.2;
const cuts = ['curls', 'slivers', 'parings'] as const;

export default defineEffect({
  id: 'nature.fruit-peel-fall', title: 'Papery fruit skin fluttering down', category: 'nature',
  use: 'Play at the cut fruit as thin pieces of rind come loose and flutter to the ground.',
  find: {
    en: ['papery fruit skin fluttering down', 'fruit peel falling', 'curling citrus rind', 'fluttering apple parings', 'thin shavings of zest'],
    zh: ['薄薄的果皮飘落', '果皮卷打旋落下', '柑橘皮碎片', '苹果皮飘落', '削下的果皮'],
  },
  kind: 'strips', objects: [], events: ['item.drop'], elemental: true,
  timing: 'once', duration, center: [0, -1.56], extent: 2.45, extentMax: 3.55,
  params: {
    count: { default: 9, min: 5, max: 14, about: 'Number of separate peelings falling away.' },
    size: { default: 0.81, min: 0.48, max: 0.94, about: 'Radius of the largest curled shaving.' },
    breadth: { default: 0.245, min: 0.13, max: 0.29, about: 'Width of a cut relative to its curl.' },
    curl: { default: 1.68, min: 1.08, max: 2.14, about: 'Half angle of the bend in a long shaving, in radians.' },
    spread: { default: 1.42, min: 0.72, max: 1.95, about: 'Sideways reach of the fan as the pieces separate.' },
    drop: { default: 3.45, min: 2.5, max: 4.48, about: 'Distance the first parings fall under normal gravity.' },
    sway: { default: 0.36, min: 0.12, max: 0.61, about: 'Sideways glide from the centre of each rocking motion.' },
    flutter: { default: 2.05, min: 0.95, max: 3.1, about: 'Number of side to side swings in a descent.' },
  },
  variants: {
    orangeZest: { about: 'A quick flurry of orange zest scatters over a dish.', colors: ['#f47b13', '#9b370b', '#ffcf61'],
      speed: 1.25, params: { count: 14, size: 0.73, breadth: 0.22, spread: 1.82, flutter: 2.9 } },
    appleRibbons: { about: 'Wide red apple skins curl tightly and reveal their pale insides.', colors: ['#e73332', '#8a1632', '#fff1b4'],
      params: { count: 5, size: 0.93, breadth: 0.28, curl: 2.1, spread: 1.18 } },
    limeShavings: { about: 'Loose green slivers tilt lazily from side to side in a breeze.', colors: ['#97ce32', '#318345', '#eaf79a'],
      speed: 0.8, params: { curl: 1.14, sway: 0.58, flutter: 1.17, drop: 2.75, breadth: 0.24 } },
  },
  build(fx) {
    const { count, size, breadth, curl, spread, drop, sway, flutter } = fx.p as Record<
      'count' | 'size' | 'breadth' | 'curl' | 'spread' | 'drop' | 'sway' | 'flutter', number>;
    const calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity);
    const n = Math.max(3, Math.min(18, Math.round(count * scale * (calm ? 0.6 : 1))));
    const open = keys([0, 0], [0.055, 0.85], [0.12, 1], [0.76, 1], [0.86, 0.83], [0.97, 0]);
    const side = fx.rand.sign();
    for (let i = 0; i < n; i++) {
      const cut = i % 3;
      const lane = side * (i % 2 ? -1 : 1) * (0.16 + ((Math.floor(i / 2) * 0.51 + 0.27) % 0.84));
      const at = 1.03 * (i / n) + fx.rand.range(0, 0.07);
      const dur = fx.rand.range(1.85, 2.1);
      const radius = size * scale * fx.rand.range(0.88, 1.06) * (cut === 0 ? 1 : cut === 1 ? 0.67 : 0.87);
      const bend = curl * (cut === 0 ? 1 : cut === 1 ? 0.69 : 0.86) * fx.rand.range(0.83, 1.05);
      const start = fx.rand.angle();
      const hand = fx.rand.sign();
      const phase = fx.rand.angle();
      const rate = 2 * Math.PI * flutter * fx.rand.range(0.79, 1.15) * (calm ? 0.28 : 1);
      const beat = (u: number) => phase + rate * u;
      const swing = sway * (calm ? 0.28 : 1) * fx.rand.range(0.7, 1);
      const distance = drop * fx.rand.range(0.88, 1.04) * (calm ? 0.53 : 1);
      const y0 = scale * (fx.rand.range(-0.18, 0.12) - (calm ? 0.65 : 0));
      // Eight drag times per fall give a short acceleration followed by a terminal glide.
      const drag = 8 / dur;
      const gravity = scale * distance * drag / (dur - (1 - Math.exp(-8)) / drag);
      const grain = fx.rand.range(0, 16);
      const width = breadth * (cut === 1 ? 0.74 : 1);
      const reach = scale * spread * (i % 4 < 2 ? -1 : 1) * (0.76 - 0.36 * Math.abs(lane) + 0.14 * Math.sin(grain));
      // Sample the same curling spine for the dark cut, the skin and the exposed pith.
      for (const color of ['secondary', 'primary', 'accent'] as const) fx.sprites({
        // Reduced motion halves sprite density; keep the fewer remaining curls intact.
        name: cuts[cut]!, at, dur, life: dur, count: Math.ceil((calm ? 30 : 15) * bend),
        sprite: 'disc', color, glow: 0, size: radius, sizeOver: open, alphaOver: 1, gravity, drag,
        from: { shape: 'point', at: [0, y0] },
        flight: { from3d: { shape: 'sphere', at: [0, y0, reach * 0.18], r: 0 } },
        each(p) {
          const { u } = p;
          // Pack samples more tightly at the tapered ends so the edge stays continuous.
          const f = 2 * (p.i + 0.5) / p.n - 1;
          const s = f + (0.21 * f + 0.08) * (1 - f * f);
          const wave = beat(u);
          const fan = 1 - (calm ? 0.26 : 0.62) * Math.exp(-7 * u);
          const drift = swing * Math.sin(wave) * fan;
          const stall = 0.37 * (Math.sin(wave) - Math.sin(phase)) / rate * (calm ? 0.15 : 1);
          const lift = scale * distance * u * stall;
          const a = s * bend * (0.94 + (calm ? 0.02 : 0.1) * Math.sin(wave + 0.4));
          const roll = start + hand * rate * u * 0.81 + s * 1.87;
          const rot = start + (calm ? 0.17 : 1) * (0.74 * Math.cos(wave) + hand * 2.6 * u);
          const tilt = (calm ? 0.4 : 1) * Math.cos(wave - 0.28);
          const face = Math.cos(roll);
          const tip = 1 - (0.44 + 0.11 * Math.sin(grain)) * Math.max(0, (s - 0.56) / 0.44);
          const band = width * tip * (0.81 + 0.19 * Math.cos(2.5 * s + 0.54)) * (0.43 + 0.57 * Math.abs(face));
          const lip = color === 'accent';
          const flesh = Math.min(1, Math.max(0, 0.5 - 2.5 * face));
          const offset = lip ? 0.69 - 0.89 * flesh : color === 'primary' ? 0.16 : 0;
          const spine = 0.60 + 0.065 * s + 0.036 * Math.sin(roll * 1.7 + grain) + offset * band;
          const dx = hand * spine * Math.sin(a);
          const dy = spine * Math.cos(a) - 0.21;
          const r = p.size;
          p.x += scale * (lane * spread * fan + drift) + r * (dx * Math.cos(rot) - dy * Math.cos(tilt) * Math.sin(rot));
          p.y += lift + r * (dx * Math.sin(rot) + dy * Math.cos(tilt) * Math.cos(rot));
          // A planar birth has zero depth; only the spatial launch carries the initial offset.
          if (p.z !== 0) {
            // The rind also rolls about its own spine, so each curl twists through depth like a real paring.
            p.z += reach * 0.82 * (1 - Math.exp(-5 * u)) + scale * swing * Math.cos(wave) * fan + r * dy * Math.sin(tilt)
              + r * dx * 0.55 * Math.sin(roll);
          }
          p.size = r * band * (lip ? 0.26 + 0.36 * flesh : color === 'primary' ? 0.72 : 1.12);
        },
      });
    }
    fx.sound('whoosh', { at: 0.1, volume: 0.12, pitch: 1.7 });
    fx.sound('sweep', { at: 0.81, volume: 0.08, pitch: 1.55 });
  },
});
