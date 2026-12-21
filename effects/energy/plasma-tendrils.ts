import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';

const tau = 2 * Math.PI;
function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function tendrils(calm: boolean) {
  return function build(fx: Fx) {
    const { count, reach, width, curl, growth, fork, bead } = fx.p as Record<
      'count' | 'reach' | 'width' | 'curl' | 'growth' | 'fork' | 'bead', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const soft = fx.look.edge > 0.2;
    const phase = fx.rand.angle();
    const motion = calm ? 0 : 1;
    const fade = (u: number) => 1 - smooth((u - 0.71) / 0.25);
    const root = (u: number) => k * smooth(u / 0.1) * (1 - smooth((u - 0.58) / 0.27));
    const tips: Array<() => void> = [];

    for (let i = 0; i < n; i++) {
      const angle = phase + tau * (i + fx.rand.range(-0.16, 0.16)) / n;
      const side = i % 2 ? -1 : 1;
      const seed = fx.rand.angle();
      const span = reach * k * (i === 0 ? 1 : fx.rand.range(0.68, 0.98));
      const delay = i === 0 ? 0 : fx.rand.range(0.012, 0.105);
      const travel = growth * fx.rand.range(0.82, 1);
      const joint = fx.rand.range(0.31, 0.56);
      const weight = width * k * fx.rand.range(0.9, 1.12) * (soft ? 1.2 : 1.65);
      const head = (u: number) => {
        const time = Math.max(0, Math.min(1, (u - delay) / travel));
        const t = 0.55 * smooth(time) + 0.45 * time * (2 - time);
        // Little hesitations in the advancing front, never a backwards jump.
        return t - motion * 0.028 * Math.sin(t * tau * 3);
      };
      const sector = Math.min(1, 7 / n);
      const clear = (u: number) => smooth((u - 0.72 - delay * 0.24) / 0.21);
      const body = (u: number) => weight * smooth((u - delay) / 0.095) * fade(u);
      // Each finger escapes the source plane, sweeping into depth toward or away from the
      // viewer and curling through space as its wave travels, so the spread has real volume.
      const depthDir = Math.sin(seed * 1.7 + side * 0.9);
      const path = (s: number, u: number): [number, number, number] => {
        const wave = seed + 10 * s - motion * 2.4 * u;
        const a = angle + sector * curl * (0.32 * s - 0.16 + side * 0.17 * Math.sin(wave)
          + 0.035 * Math.sin(24 * s + seed + motion * 3 * u));
        const r = span * s;
        const z = span * s * (0.56 * depthDir + 0.2 * Math.sin(seed + 6 * s - motion * 2 * u));
        return [r * Math.cos(a), r * Math.sin(a), z];
      };
      const taper = (s: number) => (1 - 0.5 * s) * (0.95 + 0.12 * Math.cos(17 * s + seed));
      const band = { path, head, tail: clear, taper, segments: 18 };
      fx.ribbon({ ...band, name: 'sheath', width: u => body(u) * (soft ? 1.45 : 1),
        color: ['secondary', 'secondary', 'primary'], glow: 0.44 });
      fx.ribbon({ ...band, name: 'current', width: u => body(u) * 0.59,
        color: ['primary', 'accent', 'accent', 'core'], glow: 0.78 });

      // A finer discharge starts only when the main channel reaches its junction.
      const split = (u: number) => smooth((head(u) - joint) / (1 - joint));
      const branch = (s: number, u: number): [number, number, number] => {
        const [x, y, z0] = path(joint, u);
        const a = angle - side * (0.86 - 0.44 * s) + 0.25 * curl * Math.sin(seed + 7 * s - motion * u * 2);
        const r = fork * span * s;
        const z = z0 + fork * span * s * (0.5 * Math.sin(seed * 2.3 + 8 * s - motion * u * 2) - 0.2 * depthDir);
        return [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
      };
      fx.ribbon({ name: 'forks', path: branch, head: split, segments: 9,
        tail: u => smooth((clear(u) - joint) / (1 - joint)),
        width: u => body(u) * 0.56 * smooth(split(u) * 4), taper: s => 1 - 0.7 * s,
        color: ['primary', 'accent', 'core'], glow: 0.64 });
      const pos = (u: number) => path(head(u), u);
      const tip = (u: number) => bead * k * smooth((u - delay) / 0.12) * fade(u)
        * (0.87 + motion * 0.13 * Math.sin(19 * u + seed));
      tips.push(() => fx.shape(disc, { name: 'tips', pos, size: u => tip(u) * (soft ? 1.9 : 1.5),
        color: 'accent', color2: 'core', p: { hole: -0.1, radius: 0.48, bloom: 0 }, glow: 0.95 }));
    }
    // Draw all the beads above the channels so crossing strands cannot obscure a leading tip.
    for (const drawTip of tips) drawTip();
    fx.shape(disc, { name: 'source', size: u => root(u) * (0.1 + width) * 1.6,
      color: 'core', color2: 'primary', p: { hole: -0.1, radius: 0.48, bloom: 0 }, glow: 0.8 });
    fx.sound('zap', { volume: 0.28, pitch: 0.62 });
    fx.sound('portal', { at: 0.13, volume: 0.34, pitch: 1.2 });
  };
}

export default defineEffect({
  id: 'energy.plasma-tendrils',
  title: 'Creeping plasma tendrils',
  category: 'energy',
  use: 'Place at a leaking power source or spell contact point to send curling plasma fingers across the surrounding surface.',
  find: {
    en: ['violet plasma tendrils creeping', 'creeping plasma tendrils', 'branching energy filaments', 'crawling electric veins', 'plasma fingers spreading'],
    zh: ['紫色等离子触须蔓延', '爬行的电浆触手', '分叉能量丝', '扩散电流脉络'],
  },
  events: ['spell.lightning', 'spell.cast'],
  timing: 'once', duration: 2.6, extent: 2.65, extentMax: 3.55,
  kind: 'strips', objects: [], elemental: true,
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of individual tendrils spreading from the source.' },
    reach: { default: 2.28, min: 1.45, max: 3.05, about: 'Distance reached by the longest plasma finger.' },
    width: { default: 0.16, min: 0.09, max: 0.23, about: 'Thickness of the plasma channels at the root.' },
    curl: { default: 1, min: 0.45, max: 1.32, about: 'Bend of the channels and their side forks.' },
    growth: { default: 0.62, min: 0.38, max: 0.7, about: 'Fraction of the play spent creeping out to full reach.' },
    fork: { default: 0.34, min: 0.18, max: 0.45, about: 'Length of each offshoot relative to its parent channel.' },
    bead: { default: 0.092, min: 0.055, max: 0.135, about: 'Radius of the charged bead leading each finger.' },
  },
  variants: {
    violet: { about: 'Deep violet tendrils creep slowly with lilac tips for a spreading arcane charge.',
      colors: ['#a447ff', '#6014cc', '#ed92ff', '#fff1ff'], params: { growth: 0.69, curl: 1.18, bead: 0.11 } },
    frostWeb: { about: 'Fine icy white filaments divide into long forks across a frozen surface.',
      colors: ['#58dfff', '#2868cc', '#b2fbff'], params: { count: 10, fork: 0.44, width: 0.105, curl: 0.56 } },
    overload: { about: 'Four thick hot channels surge out quickly from an overloaded coil.',
      colors: ['#ff632e', '#b81355', '#ffd84c'], speed: 1.4, params: { count: 4, growth: 0.4, width: 0.23, bead: 0.13 } },
  },
  build: tendrils(false),
  reduced: tendrils(true),
});
