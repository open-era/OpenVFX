import { defineEffect, ease, keys } from '../../core/index.ts';
import { bentHandrail, frostSeam, rimeFern } from '../../shapes/handrail-frost.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));

export default defineEffect({
  id: 'ice.handrail-frost',
  title: 'Branching frost on a steel handrail',
  category: 'ice',
  use: 'Place at the midpoint of a steel grip when a cold front sends frost branching along the rail from left to right.',
  find: {
    en: ['frost branches along steel handrail', 'ice ferns on a metal railing', 'freeze a tubular banister', 'hoarfrost on a grab bar'],
    zh: ['钢制扶手上蔓延的树枝状冰霜', '金属栏杆结霜', '扶手冰花', '钢管覆霜'],
  },
  events: ['spell.cast'],
  elemental: true,
  timing: 'once',
  duration: 2.6,
  extent: 1.95,
  extentMax: 2.8,
  center: [0, 0.52],
  kind: 'creep',
  objects: ['handrail'],
  params: {
    span: { default: 1.85, min: 1.35, max: 2.38, about: 'Half span of the rail including its flared mounting feet.' },
    bore: { default: 0.078, min: 0.054, max: 0.09, about: 'Radius of the round steel tube relative to span.' },
    drop: { default: 0.49, min: 0.34, max: 0.68, about: 'Depth of the supports below the grip relative to span.' },
    travel: { default: 0.5, min: 0.28, max: 0.61, about: 'Fraction of the play the leading vein takes to cross the grip.' },
    count: { default: 7, min: 5, max: 12, about: 'Number of branching crystal clusters along the grip.' },
    reach: { default: 0.51, min: 0.26, max: 0.59, about: 'Tallest branch length as a fraction of the span.' },
    fan: { default: 0.95, min: 0.58, max: 1.18, about: 'Spread of the side shoots on each ice fern.' },
    coat: { default: 1, min: 0.55, max: 1.45, about: 'Thickness of the icy crust and the ribs it feeds.' },
  },
  variants: {
    flashFreeze: {
      about: 'A quick freeze throws a dense comb of narrow blue spines along the handrail.',
      params: { count: 12, fan: 0.62, travel: 0.28, reach: 0.5 },
      colors: ['#55c3fc', '#204985', '#93e3ff', '#eeffff'],
    },
    lightRime: {
      about: 'A thin frost line creeps slowly along a short grip with only a few small sprouts.',
      params: { count: 5, reach: 0.26, span: 1.4, travel: 0.61, bore: 0.059, coat: 0.58 },
    },
    iceLace: {
      about: 'Wide branching lace sits directly on a railing already drawn by the game.',
      parts: { handrail: { off: true } },
      params: { reach: 0.55, count: 6, fan: 1.17, coat: 1.32 },
    },
  },
  build(fx) {
    const { span, bore, drop, travel, count, reach, fan, coat } = fx.p as Record<
      'span' | 'bore' | 'drop' | 'travel' | 'count' | 'reach' | 'fan' | 'coat', number>;
    const n = Math.round(count);
    const spread = fan * Math.min(1, 8 / n);
    const phase = fx.rand.next();
    const strength = Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.08, span], [0.85, span], [0.98, 0]);
    const lift = (drop + 0.034) * span;
    const progress = (u: number) => unit((u - 0.055) / travel);
    const front = (u: number) => 1.13 * (0.65 * progress(u) + 0.35 * ease.smooth(progress(u)));
    const thaw = (u: number) => ease.smooth(unit((u - 0.75) / 0.15));
    const railNeutral = fx.recoloured('handrail') ? 0 : 1;
    const railZOff = [-0.36, 0.36];
    for (const zf of railZOff) {
      fx.shape(bentHandrail, {
        name: 'handrail',
        facing: 'upright',
        pos: u => [0, lift, zf * bore * size(u)],
        size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { bore, drop, neutral: railNeutral },
      });
    }
    fx.shape(frostSeam, {
      name: 'crust',
      facing: 'upright',
      pos: u => [0, lift, 0.42 * bore * size(u)],
      size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.24,
      p: { bore, phase, coat: coat * (0.7 + 0.3 * strength), front: u => front(u) * (1 - thaw(u)) },
    });
    const ribDur = 0.90;
    fx.ribbon({
      name: 'crust',
      dur: fx.duration * ribDur,
      segments: 18,
      color: 'accent',
      glow: 0.38,
      taper: (s: number) => 0.45 + 0.55 * Math.sin(Math.min(1, s) * Math.PI * 0.9),
      width: (u: number) => {
        const eu = u * ribDur;
        const reach = Math.min(1, front(eu)) * (1 - thaw(eu));
        return reach > 0.02 ? 0.042 * coat * (0.7 + 0.3 * strength) * size(eu) : 0;
      },
      alpha: (u: number) => {
        const eu = u * ribDur;
        const reach = Math.min(1, front(eu));
        return reach > 0.02 ? (1 - thaw(eu)) * 0.9 : 0;
      },
      path: (s: number, u: number) => {
        const eu = u * ribDur;
        const sc = size(eu);
        const reach = Math.min(1, front(eu)) * (1 - thaw(eu));
        const xNorm = -0.735 + 1.47 * reach * s;
        const swirl = xNorm * 5.2 + phase * 6.28;
        const ry = bore * (0.52 + 0.48 * Math.sin(swirl));
        const rz = bore * (0.72 + 0.44 * Math.cos(swirl));
        return [xNorm * sc, lift + ry * sc, rz * sc];
      },
    });

    // Each pair shares one point on the moving seam. The short fan curls down across the steel face.
    for (let i = 0; i < n; i++) {
      const s = (i + 0.3 + 0.4 * fx.rand.next()) / n;
      const x = 1.39 * (s - 0.5);
      const height = reach * ((i % 2 ? 0.54 : 0.81) + 0.19 * fx.rand.next()) * (0.75 + 0.25 * strength);
      const lean = (i % 3 === 0 ? -1 : 1) * (0.09 + 0.29 * fx.rand.next());
      const yaw = (i % 2 === 0 ? 1 : -1) * (0.34 + 0.32 * fx.rand.next());
      const zShift = (i % 2 === 0 ? 0.48 : -0.32) * bore;
      const root = (x + 0.735) / 1.47;
      const radius = height * 0.61;
      const growth = (u: number, delay: number) => ease.out(unit((front(u - delay) - root) / 0.21))
        * (1 - ease.smooth(unit((u - 0.735 - 0.046 * (1 - s)) / 0.116)));
      const width = (u: number) => growth(u, 0) > 0 ? radius * size(u) : 0;
      fx.shape(rimeFern, {
        name: 'branches',
        facing: [Math.sin(yaw), 0.12 * (i % 2 === 0 ? 1 : -1), Math.cos(yaw)],
        pos: u => [x * size(u), lift + (bore * 0.57 + 0.32 * radius) * size(u), zShift * size(u)],
        size: [width, u => 1.45 * width(u)],
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.28,
        p: { lean, growth: u => growth(u, 0), lower: u => growth(u, 0.047), fan: spread,
          weight: Math.sqrt(coat) * (0.7 + 0.3 * strength), shine: fx.reduced ? 0 : 1 },
      });
    }
    fx.sound('charge', { at: 0.12, volume: 0.24, pitch: 1.36 });
    fx.sound('sparkle', { at: 0.16 + travel * fx.duration * 0.74, volume: 0.34, pitch: 1.53 });
  },
});
