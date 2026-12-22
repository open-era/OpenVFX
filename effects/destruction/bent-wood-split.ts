import { defineEffect } from '../../core/index.ts';
import { bentTimber } from '../../shapes/bent-timber.ts';

function easeIn(a: number, b: number, u: number) {
  const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'destruction.bent-wood-split', category: 'destruction',
  title: 'Hairline split in bent wood',
  use: 'Center on the loaded span of a plank when the grain starts to part but the board still holds.',
  find: {
    en: ['hairline split in bent wood', 'wood fibers parting under strain', 'plank bending and cracking', 'timber stress fracture', 'splintering along the grain'],
    zh: ['木板弯曲产生细裂纹', '木纹开裂', '木纤维受力撕裂', '木板弯折起刺'],
  },
  events: ['break.wood'], kind: 'branch', objects: ['board'],
  timing: 'once', duration: 1.6, extent: 2.1, extentMax: 2.7,
  params: {
    span: { default: 2, min: 1.5, max: 2.6, about: 'Half length of the board before bending.' },
    depth: { default: 0.26, min: 0.19, max: 0.34, about: 'Thickness of the timber relative to its length.' },
    bend: { default: 0.44, min: 0.22, max: 0.66, about: 'Arch height at peak strain.' },
    strain: { default: 0.34, min: 0.19, max: 0.5, about: 'Fraction of the play under load before the first split.' },
    reach: { default: 0.66, min: 0.37, max: 0.81, about: 'Fraction of the grain the split travels across.' },
    gap: { default: 0.054, min: 0.023, max: 0.075, about: 'Opening of the split as a fraction of half length.' },
    fibers: { default: 5, min: 2, max: 8, about: 'Number of strands peeling away from the crack.' },
    lift: { default: 0.31, min: 0.13, max: 0.42, about: 'Height the loose fiber tips spring above the split.' },
    grain: { default: 4.1, min: 2.2, max: 6, about: 'Density of growth lines on the planed face.' },
  },
  variants: {
    veneer: { about: 'Thin veneer flexes deeply and raises just two fine strands.', params: { depth: 0.19, bend: 0.63, fibers: 2, gap: 0.023, grain: 2.6 } },
    dryOak: { about: 'A thick dry oak beam checks early and sheds a bristle of long fibers.', colors: ['#c68043', '#63331b', '#ffc976', '#fff0c7'], params: { depth: 0.33, bend: 0.26, strain: 0.21, fibers: 8, lift: 0.29, reach: 0.8 } },
    slowCreak: { about: 'A slow sustained bend ends with a short split in a dense grain.', speed: 0.72, params: { strain: 0.49, reach: 0.4, grain: 5.7, gap: 0.05 } },
  },
  build(fx) {
    const { span, depth, bend, strain, reach, gap, fibers, lift, grain } = fx.p as Record<
      'span' | 'depth' | 'bend' | 'strain' | 'reach' | 'gap' | 'fibers' | 'lift' | 'grain', number>;
    const phase = fx.rand.range(0, 6.28);
    const knot = fx.rand.range(-0.68, -0.42);
    const calm = fx.reduced;
    const remaining = (u: number) => 1 - easeIn(0.76, 0.97, u);
    const size = (u: number) => span * remaining(u);
    const bow = (u: number) => bend * ((calm ? 0.72 : 0.1) + (calm ? 0.24 : 0.9) * easeIn(0, strain + 0.05, u)
      - (calm ? 0 : 0.14) * easeIn(strain + 0.05, strain + 0.15, u));
    const plankHalf = 0.14 * depth;
    fx.shape(bentTimber, {
      name: 'board', facing: 'upright', pos: (u) => [0, 0, -size(u) * plankHalf],
      size, color: 'secondary', color2: 'dark', color3: 'primary', glow: 0,
      p: { bow, depth, knot, lines: grain, phase },
    });
    fx.shape(bentTimber, {
      name: 'board', facing: 'upright', pos: (u) => [0, 0, size(u) * plankHalf],
      size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { bow, depth, knot, lines: grain, phase },
    });

    // A check runs both ways from the crown, sticking at a fiber before it jumps ahead.
    const origin = fx.rand.range(-0.055, 0.055);
    const open = (u: number) => easeIn(strain, strain + 0.085, u);
    const travel = (u: number) => 0.58 * open(u) + 0.42 * easeIn(strain + 0.105, strain + 0.235, u);
    const surface = (x: number, u: number) => bow(u) * (0.43 - x*x);
    const cut = (x: number) => depth * (0.37 + 0.13*Math.sin(5*x + phase) + 0.055*Math.sin(14*x + phase));
    const thickness = gap * Math.pow(fx.intensity, 0.25);
    const checks: { length: number; seam: (s: number) => number }[] = [];
    for (const side of [-1, 1]) {
      const length = side * reach * fx.rand.range(0.88, 1.06);
      const offsets = Array.from({ length: 13 }, (_, i) => i === 0 ? 0 : fx.rand.range(-0.047, 0.047) * depth);
      const seam = (s: number) => {
        const i = Math.min(11, Math.floor(s * 12));
        return cut(origin + length*s) + offsets[i]! + (offsets[i+1]! - offsets[i]!) * (s*12 - i);
      };
      checks.push({ length, seam });
      const line = (zOff: number) => ({
        head: (u: number) => travel(u) * remaining(u), tail: 0, segments: 36, glow: 0,
        taper: (s: number) => (1 - s*s) * (0.9 + 0.1 * Math.cos(s*29)),
        path: (s: number, u: number): [number, number, number] => {
          const x = origin + length * s;
          return [size(u)*0.9*x, size(u)*(surface(x, u) + seam(s)), size(u) * (plankHalf + zOff)];
        },
      });
      const width = (u: number) => size(u) * thickness * open(u);
      fx.ribbon({ ...line(0.02), name: 'lip', width: u => width(u)*1.85, color: 'core' });
      fx.ribbon({ ...line(0.035), name: 'split', width, color: 'dark' });
    }

    // Each loose splint stays pinned at its root. Only the free end springs up and curls out in depth.
    const count = Math.round(fibers);
    for (let i = 0; i < count; i++) {
      const { length, seam } = checks[i % 2]!;
      const along = 0.09 + 0.61 * i / count;
      const root = origin + length * along;
      const run = Math.sign(length) * Math.min(0.9 - Math.abs(root), fx.rand.range(0.21, 0.39));
      const rise = lift * fx.rand.range(0.52, 1.05) * (calm ? 0.78 : 1);
      const start = strain + 0.04 + 0.14 * i / count;
      const peel = (u: number) => easeIn(start, start + 0.115, u);
      const weight = fx.rand.range(0.024, 0.039);
      const zSign = i % 2 === 0 ? 1 : -1;
      const zStart = plankHalf * (0.5 + 0.6 * zSign);
      const strand = {
        name: 'fibers', segments: 10, glow: 0, head: (u: number) => peel(u) * remaining(u), tail: 0,
        taper: (s: number) => 1 - s*s,
        path: (s: number, u: number): [number, number, number] => {
          const x = root + run*s;
          const h = surface(x, u) + seam(along) + rise*peel(u)*s*(0.42 + 0.58*s);
          const z = zStart + zSign * lift * 0.58 * peel(u) * s * (0.4 + 0.6 * s);
          return [0.9*x*size(u), h*size(u), z*size(u)];
        },
      };
      fx.ribbon({ ...strand, color: 'secondary', width: u => size(u)*weight*1.75*peel(u) });
      fx.ribbon({ ...strand, color: i % 3 ? 'accent' : 'core', width: u => size(u)*weight*peel(u) });
    }
    const snap = fx.duration * strain;
    fx.sound('hit', { at: snap, volume: 0.3, pitch: 1.3 });
    fx.sound('pop', { at: snap + 0.17, volume: 0.18, pitch: 1.7 });
    fx.feel({ at: snap, shake: 0.055 });
  },
});
