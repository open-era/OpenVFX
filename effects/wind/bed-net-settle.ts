import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Paint, Vec2 } from '../../core/types.ts';

type Param = 'span' | 'drop' | 'hoop' | 'opening' | 'weave' | 'flutter' | 'cycles' | 'settle' | 'trim';
const duration = 3.2;
const tau = 2 * Math.PI;

function build(fx: Fx<Param>) {
  const { span, drop, hoop, opening, weave, flutter, cycles, settle, trim } = fx.p as Record<Param, number>;
  const phase = fx.rand.angle();
  const fold = fx.rand.range(0.8, 1.2);
  const k = Math.sqrt(fx.intensity);
  const top = 0.5 * drop - 0.22;
  const floor = top - drop;
  const count = Math.round(weave);
  const waves = cycles * (fx.reduced ? 0.22 : 1);
  const swing = flutter * (fx.reduced ? 0.16 : 1);
  const close = keys([0, 1], [0.955, 1], [0.97, 0], [1, 0]);
  const size = keys([0, 0.81], [0.045, 1], [0.82, 1], [0.89, 0.78], [0.97, 0], [1, 0]);

  // The hoop grips both panels. Each row below it lags the one above, while
  // the free lip can lift and twist independently of the heavier outside seam.
  function panel(side: number, across: number, down: number, u: number): Vec2 {
    const left = Math.max(0, 1 - u / settle);
    const clock = phase + tau * waves * (1 - left * left);
    const billow = swing * left ** 1.25 * down;
    const wave = clock - down * 5.4 + side * (0.9 * down + across * fold);
    const outer = hoop + (span - hoop) * (1 - (1 - down) ** 1.7);
    const inner = opening * span * down ** 1.65;
    const x = side * (inner + (outer - inner) * across)
      + billow * (Math.sin(wave) + 0.33 * Math.sin(2 * wave + across));
    const y = top - down * drop - 0.09 * Math.sin(Math.PI * across) * down
      + 0.055 * down * Math.cos(4 * Math.PI * across)
      + billow * (0.34 + 0.32 * Math.cos(wave + 4 * across));
    return [x, y];
  }

  function band(name: string, color: Paint, width: number, segments: number,
    point: (s: number, u: number) => Vec2, taper: (s: number) => number = () => 1) {
    fx.ribbon({ name, color, segments, dur: duration, head: close, tail: 0, taper,
      width: u => k * width * size(u),
      path: (s, u) => {
        const [x, y] = point(s, u);
        const scale = k * size(u);
        return [scale * x, scale * y];
      },
    });
  }

  const thread = trim * (fx.look.theme.pixel > 0 ? 1.36 : 1.08);
  const bed = span * 0.79;
  const mattress = floor + 0.47;
  for (const side of [-1, 1]) {
    band('bed', 'secondary', 0.11, 3, s => [side * bed, floor - 0.12 + s * (side < 0 ? 1.03 : 0.68)]);
    band('hoop', ['secondary', 'accent'], trim * 1.36, 8, s => [side * hoop * s, top + 0.51 * (1 - s)]);
  }
  band('bed', 'secondary', 0.18, 4, s => [(2 * s - 1) * bed, mattress - 0.19]);
  band('bed', ['primary', 'secondary'], 0.24, 12, s => [(2 * s - 1) * bed, mattress + 0.04 * Math.sin(Math.PI * s)]);
  band('bed', 'core', 0.19, 10, s => [bed * (-0.97 + 0.63 * s), mattress + 0.16 + 0.08 * Math.sin(Math.PI * s)],
    s => 0.32 + 0.68 * Math.sin(Math.PI * s));
  band('hoop', 'secondary', trim * 1.45, 24, s => [hoop * Math.cos(tau * s), top + 0.085 * Math.sin(tau * s)]);

  for (const side of [-1, 1]) {
    for (let i = 1; i < count; i++) {
      const a = i / count;
      band('threads', i % 3 ? 'primary' : 'secondary', thread, 10, (s, u) => panel(side, a, s, u));
    }
    for (let i = 1; i <= count; i++) {
      const d = i / (count + 1);
      band('mesh', ['secondary', 'primary', 'secondary'], thread * 0.78, 5, (s, u) => panel(side, s, d, u));
    }
    band('seams', ['secondary', 'primary', 'accent'], trim * 1.95, 12, (s, u) => panel(side, 1, s, u));
    band('seams', ['accent', 'core', 'accent'], trim * 1.72, 12, (s, u) => panel(side, 0, s, u));
    band('hem', ['accent', 'primary', 'accent'], trim * 2, 12, (s, u) => panel(side, s, 1, u));
  }
  band('hoop', ['accent', 'core', 'accent'], trim * 1.35, 16, s => [hoop * (2 * s - 1), top - 0.085 * Math.sin(Math.PI * s)]);
  fx.sound('whoosh', { volume: 0.22, pitch: 0.78 });
  fx.signal('settled', settle * duration);
}

export default defineEffect({
  id: 'wind.bed-net-settle', category: 'wind', title: 'Fluttering bed net slowing down',
  use: 'Center over a bed as the breeze dies and a hanging mosquito net gradually stops fluttering.',
  find: {
    en: ['fluttering bed net slowing down', 'mosquito net settling', 'bed canopy swaying to a stop', 'net curtains after a breeze'],
    zh: ['蚊帐飘动逐渐减缓', '床幔慢慢静止', '微风停后落下的纱帐', '蚊帐轻摆'],
  },
  timing: 'once', duration, extent: 2.25, extentMax: 2.95, events: ['charge.release'],
  kind: 'strips', objects: ['bed', 'hoop'],
  params: {
    span: { default: 1.56, min: 1.18, max: 1.96, about: 'Distance from the center to either resting hem.' },
    drop: { default: 2.95, min: 2.3, max: 3.6, about: 'Length of net below the supporting hoop.' },
    hoop: { default: 0.57, min: 0.36, max: 0.86, about: 'Radius of the gathered crown.' },
    opening: { default: 0.38, min: 0.1, max: 0.61, about: 'Fraction of the bed net left open at the foot.' },
    weave: { default: 8, min: 5, max: 11, about: 'Number of mesh rows on each panel.' },
    flutter: { default: 0.46, min: 0.17, max: 0.69, about: 'Initial sideways travel of the free hem.' },
    cycles: { default: 3.35, min: 1.5, max: 4.6, about: 'Number of slowing waves before the net stops.' },
    settle: { default: 0.76, min: 0.49, max: 0.82, about: 'Fraction of the play before the net hangs still.' },
    trim: { default: 0.057, min: 0.038, max: 0.079, about: 'Thickness of the bound edge and its threads.' },
  },
  variants: {
    crib: { about: 'A short, fine net hangs nearly closed over a small cot.', scale: 0.8, params: { span: 1.19, drop: 2.4, opening: 0.12, weave: 10, flutter: 0.2 } },
    veranda: { about: 'A strong gust lifts two wide, coarse curtains on an open veranda.', params: { span: 1.93, hoop: 0.84, flutter: 0.68, cycles: 4.3, weave: 5, trim: 0.074 } },
    silk: { about: 'Tall lavender panels drift apart in one last slow, gentle sway.', colors: ['#c9b6ff', '#786bb9', '#ffdfad'], params: { drop: 3.55, opening: 0.59, cycles: 1.55, hoop: 0.38, trim: 0.045 }, speed: 0.78 },
    awning: { about: 'Broad, shallow striped canvas panels billow in light gusts and gradually come to rest.', colors: ['#e8c68a', '#b4532a', '#fff2cf'], params: { span: 1.95, drop: 2.34, hoop: 0.84, opening: 0.56, weave: 6, flutter: 0.42, cycles: 4.2, settle: 0.82, trim: 0.078 }, speed: 0.86 },
    skirtGust: { about: 'A sharp gust balloons the skirt wide before it drops back and hangs still.', params: { span: 1.94, drop: 3.05, hoop: 0.62, opening: 0.56, weave: 7, flutter: 0.69, cycles: 2, settle: 0.54, trim: 0.065 } },
    fishingNets: { about: 'Two loose, coarse sea-green fishing nets hang over a bed and ripple together in the same gust before settling.', colors: ['#7fc4aa', '#2b5a52', '#e0c9a0'], params: { span: 1.94, drop: 3.4, hoop: 0.72, opening: 0.58, weave: 5, flutter: 0.64, cycles: 4.6, settle: 0.8, trim: 0.076 }, speed: 0.95 },
  },
  build, reduced: build,
});
