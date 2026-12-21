import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Param = 'radius' | 'turns' | 'width' | 'stripes' | 'band' | 'windTime' | 'spin' | 'glint';

function build(fx: Fx<Param>) {
  const { radius, turns, width, stripes, band, windTime, spin, glint } = fx.p as Record<Param, number>;
  const soft = fx.look.edge > 0.2;
  const calm = fx.reduced;
  const angle = TAU * fx.rand.next();
  const shift = fx.rand.next();
  const count = Math.round(stripes);
  const weight = width * Math.sqrt(fx.intensity) * (soft ? 1 : 1.12);
  // Sample the curve by angle, but advance the tip and lay out stripes by squared radius.
  const progress = (distance: number) => (Math.sqrt(0.016 + 0.984 * distance) - Math.sqrt(0.016)) / (1 - Math.sqrt(0.016));
  const head = (u: number) => calm ? 1 : progress(1 - Math.pow(1 - clamp01(u / windTime), 1.4));
  const tail = (u: number) => calm ? 0 : progress(Math.pow(clamp01((u - 0.67) / 0.265), 1.35));
  const envelope = (u: number) => clamp01(u / (calm ? 0.19 : 0.055)) * clamp01((0.935 - u) / (calm ? 0.27 : 0.115));

  function point(s: number, u: number, offset = 0): Vec2 {
    const r = Math.sqrt(0.016) + (1 - Math.sqrt(0.016)) * s;
    const a = angle + TAU * (turns * s + (calm ? 0 : spin * u));
    const d = radius * r + offset;
    return [d * Math.cos(a), d * Math.sin(a)];
  }
  const taper = (s: number) => 0.12 + 0.88 * Math.sqrt(clamp01(s / 0.045));
  const thread = {
    path: (s: number, u: number) => point(s, u), head, tail,
    segments: Math.ceil(30 * turns), taper,
  };
  const thickness = (factor: number) => (u: number) => weight * factor * envelope(u);
  fx.ribbon({ ...thread, name: 'aura', width: thickness(soft ? 3.1 : 1.38),
    color: 'secondary', alpha: soft ? 0.24 : 1, glow: 0.72 });
  fx.ribbon({ ...thread, name: 'thread', width: thickness(1.22), color: 'secondary', glow: 0.18 });
  fx.ribbon({ ...thread, name: 'thread', width: thickness(0.94), color: 'primary', glow: 0.42 });

  fx.ribbon({ ...thread, name: 'sheen', width: thickness(0.24),
    path: (s, u) => point(s, u, weight * 0.18 * envelope(u) * taper(s)), color: 'core', glow: 0.72 });

  // Clip each band to the same advancing point and retreating tail as the base strand.
  for (let i = 0; i <= count; i++) {
    const start = progress(clamp01((i - shift) / count));
    const end = progress(clamp01((i - shift + band) / count));
    if (end > start) {
      const local = (s: number) => clamp01((s - start) / (end - start));
      const along = (s: number) => start + (end - start) * s;
      const segments = Math.max(2, Math.ceil((end - start) * thread.segments));
      fx.ribbon({ name: 'stripes', segments, width: thickness(0.98), taper: s => taper(along(s)),
        path: (s, u) => point(along(s), u),
        head: u => local(head(u)), tail: u => local(tail(u)), color: 'accent', glow: 0.25 });
    }
  }

  const tip = (u: number) => point(head(u), u);
  const gleam = (u: number) => glint * weight * envelope(u) * (1 - 0.55 * clamp01((u - windTime) / 0.15));
  if (soft) fx.shape(glow, { name: 'tip', pos: tip, size: u => 2.3 * gleam(u), color: 'primary', alpha: 0.56, glow: 1 });
  fx.shape(burst, { name: 'tip', pos: tip, size: gleam, rot: u => angle + (calm ? 0 : TAU * u),
    color: 'core', color2: 'accent', glow: 0.82, p: { spikes: 4, inner: 0.27, sharp: 2, jitter: 0 } });
  fx.sound('sparkle', { volume: 0.23, pitch: 1.16 });
}

export default defineEffect({
  id: 'light.striped-thread-spiral', title: 'Glowing striped thread spiral', category: 'light',
  use: 'Play at the centre of a spell as a striped filament winds out from a spark and slips away behind it.',
  find: {
    en: ['glowing striped thread spiraling', 'spiralling luminous thread', 'striped spiral filament', 'coiling banded light', 'winding neon string'],
    zh: ['发光条纹丝线盘旋', '螺旋光丝', '条纹光线缠绕', '发光线圈'],
  },
  events: ['spell.cast'], kind: 'cord', objects: [], elemental: true,
  timing: 'once', duration: 1.8, extent: 2.22, extentMax: 3.22,
  params: {
    radius: { default: 1.8, min: 1.25, max: 2.35, about: 'Radius of the outer end of the coil.' },
    turns: { default: 2.35, min: 1.3, max: 3.1, about: 'Number of revolutions from the centre to the tip.' },
    width: { default: 0.135, min: 0.075, max: 0.16, about: 'Thickness of the luminous thread.' },
    stripes: { default: 23, min: 9, max: 34, about: 'Number of bands along the full length of thread.' },
    band: { default: 0.42, min: 0.22, max: 0.68, about: 'Fraction of each repeat painted in the stripe colour.' },
    windTime: { default: 0.54, min: 0.32, max: 0.65, about: 'Share of the play spent winding the spiral.' },
    spin: { default: 0.26, min: -0.45, max: 0.6, about: 'Extra turns of the whole coil, with negative values turning clockwise.' },
    glint: { default: 2.45, min: 1.45, max: 3.3, about: 'Size of the leading spark in thread widths.' },
  },
  variants: {
    peppermint: { about: 'Broad red and white bands curl into a loose candy swirl.', colors: ['#ec2546', '#a51045', '#fff4df'], params: { turns: 1.65, stripes: 12, width: 0.16, band: 0.53 } },
    spool: { about: 'Fine, closely packed windings gather into a compact spool of light.', params: { turns: 3.1, radius: 1.36, width: 0.08, stripes: 32, spin: -0.28 } },
    slowWick: { about: 'A large amber spark draws out a long, slowly turning fuse.', colors: ['#ffa237', '#bc4122', '#fff286'], speed: 0.72, params: { glint: 3.3, windTime: 0.65, spin: 0.06, stripes: 10, radius: 2.1 } },
  },
  build, reduced: build,
});
