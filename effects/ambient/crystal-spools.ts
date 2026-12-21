import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cutCrystal, spoolStar, threadSpool } from '../../shapes/crystal-spools.ts';

const tau = Math.PI * 2;

function winding(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, spacing, waist, wraps, turns, count, sparkleSize, spread } = fx.p as Record<
      'radius' | 'spacing' | 'waist' | 'wraps' | 'turns' | 'count' | 'sparkleSize' | 'spread', number>;
    const k = Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.16, 1.04], [0.7, 0], [1, 0]) };
    const shift = fx.rand.range(0, tau);
    const swing = calm ? 0.018 : 0.09;
    const drift = (u: number, side: number) => side * (0.13 + swing * Math.sin(tau * u + shift));
    for (const side of [-1, 1]) {
      const phase = fx.rand.range(0, tau);
      const angle = (u: number) => phase + side * (calm ? 0.18 * Math.sin(tau * u) : tau * Math.round(turns) * u);
      fx.shape(threadSpool, {
        name: 'spools', pos: u => [side * spacing * k, drift(u, side) * k],
        size: radius * k, rot: u => -side * (0.23 + swing * Math.cos(tau * u + phase)),
        color: side < 0 ? 'primary' : 'accent', color2: 'secondary', color3: side < 0 ? 'accent' : 'primary',
        p: { angle, waist, wraps }, glow: 0.06, close,
      });
    }

    // Interleave faceted gems with separate reflections so the sparkles also work over a game's own props.
    const n = Math.max(4, Math.round(count * k));
    for (let i = 0; i < n; i++) {
      const a = (i + fx.rand.range(-0.24, 0.24)) * tau / n;
      const phase = fx.rand.range(0, tau);
      const distance = spread * fx.rand.range(0.84, 1.05) * k;
      const reach = sparkleSize * fx.rand.range(0.72, 1.24) * k;
      const beat = (u: number) => phase + tau * u * (calm ? 1 : 2 + i % 2);
      const orbit = (u: number) => a + (calm ? 0 : 0.12) * Math.sin(tau * u + phase);
      const x = (u: number) => distance * Math.cos(orbit(u));
      const y = (u: number) => distance * 0.79 * Math.sin(orbit(u));
      const shine = (u: number) => (0.5 + 0.5 * Math.cos(beat(u))) ** 3;
      if (i % 2 === 0) {
        fx.shape(cutCrystal, {
          name: 'crystals', pos: u => [x(u), y(u)], size: u => reach * (0.74 + 0.32 * shine(u)),
          rot: u => 0.32 * Math.sin(orbit(u) + swing * 3 * Math.sin(beat(u))),
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0.16, p: { turn: beat }, close,
        });
      } else {
        fx.shape(spoolStar, {
          name: 'sparkles', pos: u => [x(u), y(u)],
          size: u => reach * 1.46 * (calm ? 0.68 + 0.22 * shine(u) : 0.38 + 0.88 * shine(u)),
          rot: u => 0.15 + swing * 3 * Math.sin(beat(u)),
          color: 'core', color2: i % 3 ? 'accent' : 'primary', glow: 0.68, p: { flare: 0.48 },
          close: { size: keys([0, 1], [0.31, 1.16], [0.84, 0], [1, 0]) },
        });
      }
    }
    fx.sound('sparkle', { loop: true, volume: 0.24, pitch: 1.12 });
  };
}

export default defineEffect({
  id: 'ambient.crystal-spools',
  title: 'Spinning spools with crystal sparkles',
  category: 'ambient',
  use: 'Place between two enchanted bobbins while a loom winds magical thread or a crafting reward is ready.',
  find: {
    en: ['spinning spools crystal sparkles', 'glittering thread reels', 'enchanted bobbins', 'magic loom', 'twinkling gems around spinning thread'],
    zh: ['旋转线轴水晶闪光', '闪耀的纱线卷', '魔法织布机', '宝石闪烁', '纺线特效'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.55,
  extent: 2.22, extentMax: 2.85,
  kind: 'glints', objects: ['spools', 'crystals'],
  params: {
    radius: { default: 0.86, min: 0.61, max: 0.96, about: 'Half the height of each bobbin.' },
    spacing: { default: 0.86, min: 0.8, max: 1.06, about: 'Distance between the centre and each axle.' },
    waist: { default: 0.49, min: 0.32, max: 0.59, about: 'How full the thread is between the two rims.' },
    wraps: { default: 7, min: 3, max: 11, about: 'Number of visible winding ridges down the thread.' },
    turns: { default: 2, min: 1, max: 4, about: 'Whole turns of each reel during one cycle, rounded to the nearest turn.' },
    count: { default: 12, min: 6, max: 14, about: 'Number of alternating crystal and star reflections.' },
    sparkleSize: { default: 0.23, min: 0.14, max: 0.32, about: 'Size of the cut gems and their four-point glints.' },
    spread: { default: 1.84, min: 1.23, max: 2.1, about: 'Radius of the oval of gems around the spools.' },
  },
  variants: {
    silk: { about: 'Fine rose thread winds slowly under a few broad highlights.', colors: ['#ff91bd', '#862450', '#ffd990'], params: { turns: 1, waist: 0.34, count: 8, sparkleSize: 0.31 } },
    sapphire: { about: 'A wide blue halo of small crystals surrounds two tightly wound reels.', colors: ['#56eaff', '#29319b', '#ae82ff'], params: { count: 14, spread: 2.06, sparkleSize: 0.19, waist: 0.58 } },
    quickSpin: { about: 'Compact reels whirl quickly inside a close shower of stars without solid gems.', params: { turns: 4, radius: 0.65, spacing: 0.8, spread: 1.32, count: 14 }, parts: { crystals: { off: true } } },
    tapeReel: { about: 'Two dark steel reels spin fast with a flash of amber indicator lights and no gemstones.', colors: { primary: '#d5dce3', secondary: '#171b20', accent: '#7d8996', core: '#ffb02e' }, glow: 1.9, params: { turns: 4, radius: 0.92, spacing: 0.8, waist: 0.34, wraps: 3, count: 6, sparkleSize: 0.3, spread: 1.5 }, parts: { crystals: { off: true } } },
  },
  build: winding(false),
  reduced: winding(true),
});
