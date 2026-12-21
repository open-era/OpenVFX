import { defineEffect } from '../../core/index.ts';

const tau = 2 * Math.PI;
const duration = 4.8;

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.uncoiling-thread',
  title: 'Thread slowly curling back',
  category: 'ambient',
  use: 'Play over a work surface when a loose sewing thread unwinds and rolls back into a curl.',
  find: {
    en: ['uncoiling thread curling back slowly', 'sewing thread unwinding', 'loose yarn curling up', 'slow recoil of a strand', 'twisted string unrolling'],
    zh: ['线头慢慢展开又卷回', '缝纫线松开', '纱线缓慢回卷', '卷曲的细线'],
  },
  timing: 'once', duration, events: ['ui.confirm'], kind: 'cord', objects: [],
  extent: 2.26, extentMax: 3.05,
  params: {
    radius: { default: 0.79, min: 0.63, max: 0.92, about: 'Outer radius of the resting curl.' },
    turns: { default: 1.46, min: 1.16, max: 1.68, about: 'Number of windings before the thread starts to roll.' },
    release: { default: 0.59, min: 0.37, max: 0.7, about: 'Fraction of the wound length paid out across the surface.' },
    returnAt: { default: 0.38, min: 0.27, max: 0.51, about: 'Fraction of the play before recoil begins.' },
    gauge: { default: 0.14, min: 0.096, max: 0.18, about: 'Thickness across the twisted plies.' },
    slack: { default: 0.25, min: 0.08, max: 0.44, about: 'Height of the soft bend in the loose length.' },
    twist: { default: 15, min: 8, max: 21, about: 'Number of twists in the spun thread.' },
  },
  variants: {
    embroidery: { about: 'Scarlet embroidery floss pulls taut and leaves a shallow curl.', colors: ['#eb3952', '#8a1532', '#ffb078'], params: { gauge: 0.145, turns: 1.31, slack: 0.09, release: 0.7, twist: 19 } },
    wool: { about: 'Plump yarn with a loose twist rolls back in a wider bend.', colors: ['#e4a14d', '#9e4f31', '#ffe8a1'], params: { gauge: 0.16, radius: 0.89, twist: 9, slack: 0.41 }, speed: 0.82 },
    tightCurl: { about: 'A small springy coil barely lets go before winding up again.', params: { radius: 0.65, turns: 1.68, release: 0.39, returnAt: 0.29 }, scale: 0.82, speed: 1.22 },
  },
  build(fx) {
    const { radius, turns, release, returnAt, gauge, slack, twist } = fx.p as Record<
      'radius' | 'turns' | 'release' | 'returnAt' | 'gauge' | 'slack' | 'twist', number>;
    const quiet = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const tilt = fx.rand.range(0.04, 0.19);
    const lean = fx.rand.range(0.91, 1.08);
    const width = gauge * k * (fx.look.theme.pixel > 0 ? 1.18 : 1);
    const inner = radius * 0.2;
    const pitch = (radius - inner) / (tau * turns);
    const wound = Math.PI * turns * (radius + inner);
    const leader = 1.06;
    const length = wound + leader;
    const start = -(leader + wound * release + radius * 0.65) / 2;
    const envelope = (u: number) => smooth(u / 0.08) * smooth((0.985 - u) / 0.15);
    const weight = (s: number) => 0.45 + 0.55 * smooth(s * 22) * smooth((1 - s) * 24);

    // Keep a fixed amount of yarn. Each bit paid out of the spiral becomes
    // straight run at its tangent, so the roll travels without sliding.
    function strand(s: number, u: number, offset: number): [number, number] {
      const unwind = smooth((u - 0.045) / (returnAt - 0.045));
      const rewind = smooth((u - returnAt) / (0.81 - returnAt));
      const open = quiet ? 0.32 + 0.16 * (unwind - rewind) : unwind - 0.96 * rewind;
      const run = leader + wound * release * open;
      const d = length * s;
      const outer = Math.sqrt(inner * inner + 2 * pitch * (length - run));
      const base = -0.72 * radius;
      let x: number, y: number, a: number;
      if (d < run) {
        const f = d / run;
        const bend = slack * lean * (1 - 0.3 * open);
        const wave = tau * f + 0.28;
        x = start + d;
        y = base + bend * (1 - f) ** 2 * (1.5 + Math.sin(wave));
        a = Math.atan(bend * (1 - f) * (tau * (1 - f) * Math.cos(wave) - 2 * (1.5 + Math.sin(wave))) / run);
      } else {
        const r = Math.sqrt(inner * inner + 2 * pitch * (length - d));
        const angle = (outer - r) / pitch;
        const join = Math.atan2(pitch, outer);
        x = start + run + r * Math.sin(angle - join) + outer * Math.sin(join);
        y = base + outer * Math.cos(join) - r * Math.cos(angle - join);
        a = angle - join + Math.atan2(pitch, r);
      }
      // The two plies turn about the same tangent, projected onto the work surface.
      const across = offset * width * weight(s) * envelope(u);
      x = x * k - across * Math.sin(a);
      y = y * k + across * Math.cos(a);
      return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)];
    }

    const band = { space: 'ground' as const, dur: duration, segments: 152, head: 1,
      tail: (u: number) => smooth((u - 0.845) / 0.13), alpha: (u: number) => smooth((0.98 - u) / 0.075), glow: 0 };
    const spin = (s: number) => s * tau * twist + phase;
    fx.ribbon({ ...band, name: 'thread', path: (s, u) => strand(s, u, 0),
      width: u => width * envelope(u), taper: weight, color: ['secondary', 'secondary', 'accent', 'accent', 'secondary'] });
    fx.ribbon({ ...band, name: 'ply', path: (s, u) => strand(s, u, 0.15 * Math.sin(spin(s))),
      width: u => width * 0.68 * envelope(u), taper: weight, color: ['accent', 'primary', 'primary', 'secondary', 'accent'] });
    fx.ribbon({ ...band, name: 'silk', path: (s, u) => strand(s, u, 0.27 * Math.cos(spin(s))),
      width: u => width * 0.32 * envelope(u), taper: s => weight(s) * (0.74 + 0.26 * Math.sin(spin(s))),
      color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: 0.13 });
    for (const side of [-1, 1]) {
      const split = fx.rand.range(0.76, 1.2) * side;
      const reach = fx.rand.range(0.26, 0.38) / length;
      fx.ribbon({ ...band, name: 'fray', segments: 12, tail: u => Math.min(1, band.tail(u) / reach),
        path: (s, u) => strand(s * reach, u, split * (1 - s) ** 1.3 * (1.9 + 0.22 * Math.sin(tau * s))),
        width: u => width * 0.31 * envelope(u), taper: s => 0.19 + 0.81 * smooth(s * 2),
        color: side > 0 ? 'primary' : 'accent' });
    }
    fx.sound('sweep', { at: 0.26, volume: 0.1, pitch: 1.34 });
    fx.sound('sweep', { at: duration * returnAt, volume: 0.075, pitch: 0.84 });
  },
});
