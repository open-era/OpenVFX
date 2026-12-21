import { defineEffect } from '../../core/index.ts';
import { foldingFly } from '../../shapes/folding-fly.ts';

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ambient.tent-pole-retraction',
  title: 'Tent poles retract in sequence',
  category: 'ambient',
  use: 'Place at ground level in the middle of a campsite as the two eaves and then the ridge pole telescope shut.',
  find: {
    en: ['tent poles retract in sequence', 'pack up camp', 'tent supports shorten one after another', 'collapsing canopy', 'telescoping tent frame', 'strike a tent'],
    zh: ['帐篷支杆依次缩回', '收起帐篷', '拆营', '伸缩帐篷杆', '折叠天幕'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.4,
  center: [0, 1.28], extent: 2.08, extentMax: 2.64,
  kind: 'deform', objects: ['fly', 'guys', 'sockets'],
  params: {
    height: { default: 2.74, min: 2, max: 3.4, about: 'Height of the ridge above the ground before packing.' },
    span: { default: 1.38, min: 1, max: 1.78, about: 'Distance from the ridge pole to either eave pole.' },
    gauge: { default: 0.14, min: 0.1, max: 0.2, about: 'Diameter of the outer telescoping tube.' },
    packed: { default: 0.46, min: 0.32, max: 0.75, about: 'Length of each closed support before the tent is put away.' },
    interval: { default: 0.51, min: 0.32, max: 0.59, about: 'Seconds between the three releases, from overlapping strokes to separate beats.' },
    skirt: { default: 0.43, min: 0.25, max: 0.62, about: 'Depth of the scalloped fabric hanging below the ridge.' },
    pleats: { default: 4, min: 2, max: 6, about: 'Number of striped cloth panels on each side of the peak.' },
  },
  variants: {
    bivouac: { about: 'A snug low shelter with a shallow fly packs up quickly.', speed: 1.3, params: { span: 1, height: 2, skirt: 0.26, pleats: 2, interval: 0.34 } },
    marquee: { about: 'Broad festival stripes hang from a tall and wide pavilion with stout poles.', colors: ['#ef6546', '#843254', '#ffd275', '#fff4d9'], params: { span: 1.76, height: 3.34, gauge: 0.19, pleats: 6, skirt: 0.6 } },
    bareFrame: { about: 'Exposed nested poles click home slowly after the canvas and guy ropes have been removed.', parts: { fly: { off: true }, guys: { off: true } }, params: { packed: 0.65, interval: 0.59, gauge: 0.17 }, speed: 0.85 },
  },
  build(fx) {
    const { height, span, gauge, packed, interval, skirt, pleats } = fx.p as Record<'height' | 'span' | 'gauge' | 'packed' | 'interval' | 'skirt' | 'pleats', number>;
    const calm = !!fx.reduced;
    const w = gauge * (0.8 + 0.2 * Math.sqrt(fx.intensity));
    const fold = (u: number) => 1 - smooth((u - 0.82) / 0.16);
    const stroke = calm ? 0.61 : 0.48;
    const poles = [-1, 0, 1].map((side, i) => {
      const start = 0.17 + (i === 1 ? 2 : i === 2 ? 1 : 0) * interval;
      const raised = height * (side === 0 ? 1 : fx.rand.range(0.62, 0.71)) * (calm ? 0.82 : 1);
      const travel = raised - packed;
      const phase = (u: number) => (u * fx.duration - start) / stroke;
      const upper = (u: number) => travel * 0.5 * (1 - smooth(phase(u) / 0.59));
      const lower = (u: number) => travel * 0.5 * (1 - smooth((phase(u) - 0.41) / 0.59));
      const joint = (u: number) => packed + lower(u);
      const tip = (u: number) => joint(u) + upper(u);
      return { side, x: side * span, start, joint, tip };
    });
    const [left, ridge, right] = [poles[0]!, poles[1]!, poles[2]!] as const;
    const box = height * 1.09;
    const slack = fx.rand.range(0.035, 0.075);
    fx.shape(foldingFly, {
      name: 'fly', pos: u => [0, box * fold(u) / 2],
      size: [u => span / 0.94 * (1 - smooth((u - 0.84) / 0.14)), u => box * fold(u) / 2],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        left: u => left.tip(u) / box, peak: u => ridge.tip(u) / box, right: u => right.tip(u) / box,
        skirt: skirt / box,
        slack: u => slack * ridge.tip(u) / box, pleats: Math.round(pleats),
      },
    });
    for (const { side, x, start, joint, tip } of poles) {
      if (side !== 0) {
        const stake = x + side * span * 0.37;
        fx.ribbon({ name: 'guys', segments: 10, head: 1, tail: 0, taper: () => 1, alpha: fold,
          path: (s, u) => [x + (stake - x) * s, (1 - s) * (tip(u) - 0.22 * s) * fold(u)],
          width: u => 0.3 * w * fold(u), color: ['secondary', 'accent', 'secondary'], glow: 0 });
        fx.mesh({ name: 'sockets', geometry: 'spikes', pos: [stake, 0, 0], size: u => w * 1.24 * fold(u),
          color: 'accent', color2: 'secondary', color3: 'core', fallback: 'none' });
      }
      // The shoulders meet in two stages. The upper ferrule disappears behind the outer sleeve last.
      fx.ribbon({ name: 'tubes', head: 1, tail: 0, segments: 3, taper: () => 1, alpha: fold,
        path: (s, u) => [x, s * tip(u) * fold(u)], width: u => 0.62 * w * fold(u), color: ['primary', 'core'], glow: 0 });
      fx.ribbon({ name: 'tubes', head: 1, tail: 0, segments: 3, taper: () => 1, alpha: fold,
        path: (s, u) => [x, s * joint(u) * fold(u)], width: u => 0.83 * w * fold(u), color: ['secondary', 'primary'], glow: 0 });
      fx.ribbon({ name: 'sleeves', head: 1, tail: 0, segments: 3, taper: () => 1, alpha: fold,
        path: (s, u) => [x, s * packed * fold(u)], width: u => w * fold(u), color: 'secondary', glow: 0 });
      for (const y of [joint, tip, () => packed]) {
        fx.ribbon({ name: 'locks', head: 1, tail: 0, segments: 3, taper: () => 1, alpha: fold,
          path: (s, u) => [x + (s - 0.5) * 1.38 * w * fold(u), y(u) * fold(u)],
          width: u => w * 0.72 * fold(u), color: ['accent', 'core', 'accent'], glow: 0 });
      }
      fx.mesh({ name: 'sockets', geometry: 'dome', pos: [x, 0, 0], size: u => w * 1.16 * fold(u),
        color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none' });
      const latch = start + stroke;
      fx.field({ name: 'flecks', at: latch - 0.045, sprite: 'spark', count: Math.round(7 * fx.intensity),
        from3d: { shape: 'sphere', at: [x, packed, 0], r: w * 0.5 },
        speed: calm ? 0.42 : [0.8, 2.2], life: [0.12, 0.25], gravity: 2.4, drag: 3,
        size: [0.04, 0.075], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.45 });
      fx.sound('hit', { at: latch, pitch: 1.6 - 0.34 * (start - 0.17), volume: 0.22 });
    }
  },
});
