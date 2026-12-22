import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'height' | 'width' | 'stroke' | 'sag' | 'hold' | 'bounce' | 'rays' | 'reach';

function build(fx: Fx<Params>): void {
  const { height, width, stroke, sag, hold, bounce, rays, reach } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const lean = (fx.rand.next() < 0.5 ? -1 : 1) * (0.39 + fx.rand.next() * 0.14);
  const weight = stroke * Math.sqrt(fx.intensity);
  const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));
  const release = hold / fx.duration;
  const snap = calm ? 0.34 : 0.185;
  const crest = release + snap;
  const strain = (u: number): number => {
    if (calm) return 0.38 * sag * (1 - smooth((u - release) / snap));
    if (u < release) return sag * (0.84 + 0.16 * smooth(u / release));
    if (u < crest) return sag - (sag + bounce) * smooth((u - release) / snap);
    const t = u - crest;
    return -bounce * Math.cos(t * 25) * Math.exp(-t * 8) * (1 - smooth(t / 0.42));
  };

  // The seam is at the foot. The crown folds into a dip while the sides bulge out.
  const zSpread = 0.38 * width;
  const outline = (s: number, u: number, zSide = 1): [number, number, number] => {
    const a = TAU * s;
    const x = Math.sin(a) * (1 + 0.33 * Math.cos(a) ** 2);
    const h = 0.5 - 0.5 * Math.cos(a) * (1 + 0.32 * Math.sin(a) ** 2);
    const bend = strain(u);
    const dip = Math.max(0, bend) * h ** 3;
    const zBow = width * (0.28 * bend * h * h + 0.18 * Math.sin(a) * lean * h);
    return [
      x * width * (1 + 0.33 * bend) + width * 1.24 * lean * bend * smooth(h),
      height * (h * (1 - 0.43 * bend) - dip * (0.29 * (1 - x * x) ** 2 + 0.15 * x * lean)),
      zSide * zSpread + zBow,
    ];
  };
  const lift = (u: number) => 0.65 + 0.35 * smooth(u / 0.075);
  const line = (u: number) => weight * lift(u) * (1 - smooth((u - 0.68) / 0.26));
  const close = (u: number) => 0.5 * smooth((u - 0.73) / 0.2);
  const rim = {
    segments: 88, dur: fx.duration, head: (u: number) => 1 - close(u), tail: close,
    taper: (s: number) => 0.88 + 0.12 * Math.cos(2 * TAU * s),
  };
  fx.ribbon({ ...rim, path: (s, u) => outline(s, u, -1), name: 'border', width: u => 1.65 * line(u), color: 'secondary', glow: 0.12 });
  fx.ribbon({ ...rim, path: (s, u) => outline(s, u, -0.92), name: 'contour', width: u => 0.9 * line(u), color: ['accent', 'primary', 'primary', 'primary', 'accent'], glow: 0.32 });
  fx.ribbon({ ...rim, path: (s, u) => outline(s, u, 0.92), name: 'border', width: u => 1.65 * line(u), color: 'secondary', glow: 0.12 });
  fx.ribbon({ ...rim, path: (s, u) => outline(s, u, 1), name: 'contour', width: line, color: ['accent', 'primary', 'primary', 'primary', 'accent'], glow: 0.55 });

  // Two strips of light climb the same contour and meet at the crown.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'highlights', dur: fx.duration, segments: 32, head: 1, tail: u => smooth((u - 0.53) / 0.26),
      path: (s, u) => {
        const travel = smooth((u - 0.06) / (crest + 0.16));
        return outline(0.5 + side * (0.47 - 0.24 * travel - 0.22 * s), u, side * 1.08);
      },
      width: u => 0.54 * line(u) * (1 - smooth((u - 0.53) / 0.26)),
      taper: s => Math.sin(Math.PI * s) ** 0.65, color: ['accent', 'core', 'core'], glow: 0.8,
    });
  }

  const n = Math.round(rays);
  const start = crest - 0.085;
  const life = 0.25;
  for (let i = 0; i < n; i++) {
    const angle = ((i + 0.5) / n - 0.5) * 2.45 + (fx.rand.next() - 0.5) * 0.12;
    const length = reach * (0.66 + 0.34 * fx.rand.next()) * (calm ? 0.35 : 1);
    const x = Math.sin(angle), y = Math.cos(angle);
    const zSign = i % 2 === 0 ? 1 : -1;
    fx.ribbon({
      name: 'snapLines', at: start * fx.duration, dur: life * fx.duration, segments: 8, head: 1, tail: 0,
      path: (s, u) => {
        const [px, py, pz] = outline(0.5 - angle * 0.122, start + u * life, zSign);
        const distance = 1.25 * weight + length * (0.5 * ease.out(u) + s * (1 - u * u));
        return [px + x * distance, py + y * distance, pz + zSign * 0.28 * distance];
      },
      width: u => 1.16 * weight * Math.sin(Math.PI * ease.out(u)), taper: s => Math.sin(Math.PI * s) ** 0.56,
      color: ['core', 'accent', 'accent'], glow: 0.65,
    });
  }
  fx.sound('hit', { at: crest * fx.duration, pitch: 1.6, volume: 0.32 });
}

export default defineEffect({
  id: 'status.outline-springback', title: 'Outline springback', category: 'status',
  use: 'Play at the feet of a recovering character as a sagging outline snaps upright and settles around them.',
  find: {
    en: ['sagging outline springing upright', 'drooping contour snaps back', 'elastic outline rebound', 'slumped silhouette straightens', 'recover from stun'],
    zh: ['下垂轮廓弹起', '轮廓回弹', '弹性描边复原', '瘫软身形挺直', '眩晕恢复'],
  },
  events: ['respawn'], timing: 'once', duration: 1.05, center: [0, 1.23], extent: 1.54, extentMax: 2.36,
  kind: 'deform', objects: [], elemental: true,
  params: {
    height: { default: 1.85, min: 1.35, max: 2.25, about: 'Height of the outline when it stands straight.' },
    width: { default: 0.58, min: 0.4, max: 0.82, about: 'Half width of the upright contour.' },
    stroke: { default: 0.105, min: 0.065, max: 0.155, about: 'Thickness of the bright line inside the border.' },
    sag: { default: 0.86, min: 0.45, max: 1, about: 'Depth of the initial slump and bend at the crown.' },
    hold: { default: 0.2, min: 0.09, max: 0.31, about: 'Seconds spent sinking before the outline springs up.' },
    bounce: { default: 0.42, min: 0.13, max: 0.62, about: 'Stretch past upright on the first rebound.' },
    rays: { default: 5, min: 3, max: 9, about: 'Number of short emphasis lines above the crown.' },
    reach: { default: 0.32, min: 0.16, max: 0.48, about: 'Length of the longest emphasis lines in units.' },
  },
  variants: {
    rubber: { about: 'A deep flop and exaggerated stretch for a comic recovery.', params: { sag: 1, bounce: 0.62, rays: 9, width: 0.72, stroke: 0.14 }, colors: ['#ffb526', '#c02f59', '#fff168'] },
    brisk: { about: 'A quick, slender rebound for a brief interruption.', speed: 1.4, params: { hold: 0.1, width: 0.44, stroke: 0.08, rays: 3, bounce: 0.23 } },
    weary: { about: 'A broad outline slowly regains its shape with barely a bounce.', speed: 0.76, params: { height: 1.48, width: 0.8, hold: 0.3, bounce: 0.14 }, parts: { snapLines: { off: true } } },
  },
  build, reduced: build,
});
