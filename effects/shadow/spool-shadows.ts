import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { reelCast, threadReel, workLight } from '../../shapes/spool-shadows.ts';

function lampPass(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, gap, fullness, turns, reach, sweep, strength, tempo } = fx.p as Record<
      'radius' | 'gap' | 'fullness' | 'turns' | 'reach' | 'sweep' | 'strength' | 'tempo', number>;
    const hLeft = fx.rand.range(1.14, 1.24);
    const hMiddle = fx.rand.range(0.75, 0.82);
    const hRight = fx.rand.range(0.88, 0.96);
    const offset = fx.rand.range(-0.035, 0.035);
    const unit = Math.sqrt(fx.intensity);
    const arrival = (u: number) => ease.outCubic(clamp01(u / 0.18));
    const close = (u: number) => 1 - ease.smooth(clamp01((u - 0.72) / 0.23));
    const size = (u: number) => unit * arrival(u) * close(u);
    const pass = (u: number) => {
      const t = clamp01((u - 0.08) / 0.68);
      return ease.smooth(1 - (1 - t) ** tempo);
    };
    const angle = (u: number) => 0.88 + offset + sweep * (calm ? 0.07 : 1) * (pass(u) - 0.44);
    const length = (u: number) => reach * (0.88 + 0.12 * Math.sin(Math.PI * pass(u)));
    const lit = (u: number) => unit * ease.outCubic(clamp01(u / 0.14)) *
      (1 - ease.smooth(clamp01((u - 0.76) / 0.21)));

    fx.shape(workLight, { name: 'lamplight', space: 'ground', pos: u => [0.38*lit(u), -0.5*lit(u)],
      size: [u => 2.58*lit(u), u => 1.64*lit(u)], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { lamp: u => Math.sin(angle(u)) }, glow: 0.025 });
    // A light at infinity projects each horizontal section of a reel along one ground vector.
    fx.shape(reelCast, { name: 'shadows', space: 'ground', pos: u => [0.56*size(u), -0.79*size(u)],
      size: [u => 2.54*size(u), u => 1.64*size(u)], glow: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { radius, gap, fullness, hLeft, hMiddle, hRight, angle, length, strength, soft: fx.look.solid ? 0.012 : 0.073 } });

    for (const side of [-1, 0, 1]) {
      const height = side < 0 ? hLeft : side === 0 ? hMiddle : hRight;
      const r = side === 0 ? radius*0.88 : radius;
      const phase = fx.rand.range(0, 1);
      fx.shape(threadReel, { name: 'spools', glow: 0, pos: u => [side*gap*size(u), height*0.5*size(u)],
        size: [u => 1.14*r*size(u), u => (0.5*height+0.53*r)*size(u)],
        color: side === 0 ? 'accent' : side < 0 ? 'primary' : 'secondary',
        color2: side > 0 ? 'primary' : 'secondary', color3: 'core',
        p: { radius: r, height, fullness, turns: Math.round(turns*height), phase, lamp: u => Math.sin(angle(u))*0.76 } });
    }
    fx.sound('sweep', { at: 0.09, pitch: 0.74, volume: 0.15 });
  };
}

export default defineEffect({
  id: 'shadow.spool-shadows', title: 'Overlapping thread spool shadows', category: 'shadow',
  use: 'Place at the centre spindle of a sewing puzzle to sweep lamplight across the overlapping shadows when it is solved.',
  find: {
    en: ['thread spools cast overlapping shadows', 'bobbin silhouettes', 'sewing reels in lamplight', 'moving workbench shadows'],
    zh: ['线轴投下交叠的影子', '缝纫线卷投影', '灯光扫过线轴', '工作台上的重叠阴影'],
  },
  events: ['victory'], timing: 'once', duration: 3, extent: 2.62, extentMax: 2.72, center: [0.38, -0.27],
  kind: 'shadow', objects: ['spools'],
  params: {
    radius: { default: 0.39, min: 0.31, max: 0.43, about: 'Radius of the flared ends and their projected silhouettes.' },
    gap: { default: 0.86, min: 0.81, max: 0.98, about: 'Spacing between spindle centres along the bench.' },
    fullness: { default: 0.72, min: 0.52, max: 0.86, about: 'Thread radius as a share of the flange radius.' },
    turns: { default: 9, min: 4, max: 14, about: 'Number of visible windings per unit of height.' },
    reach: { default: 1.42, min: 1.02, max: 1.62, about: 'Ground distance cast per unit of spool height.' },
    sweep: { default: 0.66, min: 0.28, max: 0.84, about: 'Arc of the lamp in radians.' },
    strength: { default: 0.91, min: 0.48, max: 1, about: 'Depth of shade beneath the overlapping reels.' },
    tempo: { default: 1, min: 0.82, max: 1.6, about: 'Speed of the lamp as it passes the spindles.' },
  },
  variants: {
    dusk: { about: 'Long dense shadows under a low amber lamp.', colors: ['#e79749', '#543157', '#ffd89a'], params: { reach: 1.62, strength: 1, sweep: 0.38 } },
    moonlit: { about: 'A cool slow pass across tightly packed fine silk.', colors: ['#6397d1', '#293360', '#b4ebfc'], params: { turns: 14, gap: 0.81, tempo: 0.83 } },
    remnants: { about: 'Widely spaced, nearly bare reels cast short, narrow shadows.', params: { fullness: 0.52, reach: 1.06, gap: 0.97, turns: 5, tempo: 1.45 } },
  },
  build: lampPass(false), reduced: lampPass(true),
});
