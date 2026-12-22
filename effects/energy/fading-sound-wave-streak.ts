import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Param = 'length' | 'amplitude' | 'cycles' | 'width' | 'travel' | 'echo' | 'spread' | 'surface';

function trace(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(-.32, .32);
  const strength = keys([0, 0], [.09, 1], [.44, .95], [.72, .53], [.96, 0]);
  const advance = (u: number) => calm ? .94 : ease.out(clamp01(u / p.travel));
  const x = (s: number) => (s - .5) * p.length * k;
  const width = p.width * k * (fx.look.theme.pixel ? 1.39 : flat ? 1.22 : 1);

  // Pressure rings stand across the pulse or lie flat on a water surface.
  for (let i = 0; i < 3; i++) {
    const s = .25 + i * .24;
    const crossing = 1 - Math.sqrt(1 - s);
    const radius = 1.5 * k * p.spread * (1 - .1 * i);
    const open = (u: number) => radius * (calm ? .87 : .32 + .68 * ease.outCubic(u));
    fx.shape(ring, {
      name: 'ripples', at: calm ? .06 : crossing * p.travel, dur: .53,
      pos: [x(s), -.47 * k * p.surface, (i - 1) * .44 * k * p.spread * (1 - p.surface)],
      facing: p.surface > .5 ? 'floor' : [.52, 0, .86],
      size: [u => open(u) * (.32 + .85 * p.surface), u => open(u) * (1 - .66 * p.surface)],
      p: { radius: .53, width: u => .164 * fall(.25)(u), bloom: .75 },
      color: 'accent', color2: 'primary', glow: .26,
      alpha: flat ? 1 : u => .83 * fall(.16)(u),
    });
  }

  // A travelling amplitude envelope lets the old peaks settle into a fine line.
  // Each waveform winds around the travel axis in depth, so the streak is a corkscrew in space,
  // not a card; its 2D view is the x/y projection of the same winding.
  for (const echo of [true, false]) {
    const head = (u: number) => advance(u) * (echo ? .93 : 1);
    fx.ribbon({
      name: echo ? 'echo' : 'wave', at: echo ? .045 : 0, dur: .94,
      head, tail: u => calm ? .03 : ease.in(clamp01((u - .27) / .71)),
      segments: 90,
      path: (s, u) => {
        const d = head(u) - s;
        const envelope = Math.exp(-10 * (d - .29) ** 2) * clamp01(d * 7) * clamp01(s * 7);
        const angle = TAU * p.cycles * s + phase + (echo ? -1.35 : 0);
        const amplitude = p.amplitude * k * (echo ? p.echo : 1) * strength(u);
        const spin = amplitude * envelope;
        return [x(s), Math.sin(angle) * spin, Math.cos(angle) * spin * (echo ? .64 : .86)];
      },
      taper: s => .41 + .59 * Math.sin(Math.PI * .68 * s),
      width: u => width * (echo ? .65 : 1) * strength(u),
      color: echo ? ['secondary', 'accent', 'accent'] : ['secondary', 'primary', 'primary', 'core'],
      glow: echo ? .32 : .54, alpha: flat ? 1 : fall(.47),
    });
  }

  fx.shape(disc, {
    name: 'pulse', dur: .94, pos: u => [x(advance(u)), 0, 0], facing: 'upright',
    size: u => width * 2 * strength(u), p: { hole: -.1, radius: .51, bloom: .5 },
    color: 'primary', color2: 'core', glow: .7,
  });
  fx.sound('sweep', { volume: .42, pitch: 1.14 });
  fx.sound('pop', { at: .26, volume: .15, pitch: 1.4 });
}

export default defineEffect({
  id: 'energy.fading-sound-wave-streak',
  title: 'Fading sound wave streak',
  category: 'energy',
  use: 'Centre a fading waveform across the path of a sonic spell, aimed along the direction of travel.',
  find: {
    en: ['fading sound wave streak', 'sonic pulse trail', 'decaying audio waveform', 'echo trace'],
    zh: ['渐隐声波拖尾', '音频波形', '声波脉冲', '回声轨迹'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1,
  extent: 3.45,
  extentMax: 4.5,
  kind: 'trail',
  objects: [],
  params: {
    length: { default: 6.3, min: 4.8, max: 8, about: 'Distance covered by the leading pulse.' },
    amplitude: { default: 1.25, min: .6, max: 1.8, about: 'Height of the tallest peaks.' },
    cycles: { default: 4.5, min: 2.5, max: 6, about: 'Number of oscillations across the full streak.' },
    width: { default: .22, min: .14, max: .28, about: 'Thickness of the waveform and its tip.' },
    travel: { default: .59, min: .42, max: .76, about: 'Fraction of the trace spent travelling to the far end.' },
    echo: { default: .53, min: .24, max: .85, about: 'Height of the delayed echo relative to the main wave.' },
    spread: { default: .95, min: .61, max: 1.36, about: 'Size of each expanding pressure ring.' },
    surface: { default: .06, min: 0, max: 1, about: 'Turn upright rings into ripples lying across water.' },
  },
  variants: {
    water: {
      about: 'Low blue sound trails send broad ripples across a pool as they fade.',
      colors: ['#27c9ef', '#1367d1', '#85fff6'], speed: .84,
      params: { amplitude: .7, cycles: 3.5, spread: 1.34, surface: 1, echo: .38 },
    },
    bass: {
      about: 'A slow heavy bass note swells into wide crimson peaks.',
      colors: ['#ff5246', '#ab1954', '#ffbd55'], speed: .78, pitch: .62,
      params: { width: .2, amplitude: 1.7, cycles: 2.6, travel: .72 },
    },
    chirp: {
      about: 'A brief lime chirp draws a tight burst of high frequencies.',
      colors: ['#bdf745', '#3275a8', '#37f69e'], speed: 1.36, pitch: 1.5,
      params: { cycles: 5.8, length: 5.3, width: .15, amplitude: .88, travel: .46 },
    },
  },
  build(fx) { trace(fx, false); },
  reduced(fx) { trace(fx, true); },
});
