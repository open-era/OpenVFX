import { defineEffect, ease } from '../../core/index.ts';
import { riggingDeck } from '../../shapes/rigging-deck.ts';

const smooth = (v: number) => ease.smooth(Math.min(1, Math.max(0, v)));

export default defineEffect({
  id: 'shadow.rigging-tension',
  title: 'Rigging shadows pulling taut',
  category: 'shadow',
  use: 'Place on deck as a gust fills the sails and the shadows of slack stays snap straight across the planks.',
  find: {
    en: ['rigging shadows tightening across deck', 'rope shadows pulling taut', 'ship stays snapping tight', 'sailboat lines on planks'],
    zh: ['甲板上绷紧的索具投影', '船帆缆绳拉紧', '木板上的绳影'],
  },
  events: ['weather.thunder'],
  timing: 'once', duration: 1.8, extent: 2.6, extentMax: 3.25,
  kind: 'shadow', objects: ['deck'],
  params: {
    span: { default: 2.55, min: 1.7, max: 3.2, about: 'Half span of the illuminated deck patch in units.' },
    boards: { default: 8, min: 5, max: 12, about: 'Number of planks under the shadows.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of stays casting shadows.' },
    slack: { default: 0.4, min: 0.16, max: 0.52, about: 'Initial belly of the ropes as a fraction of the span.' },
    width: { default: 0.062, min: 0.045, max: 0.078, about: 'Shadow width as a fraction of the span.' },
    haul: { default: 0.32, min: 0.16, max: 0.45, about: 'Fraction of the shot spent drawing in each line.' },
    rake: { default: 0.29, min: 0.09, max: 0.37, about: 'Sideways lean of the taut lines across the planking.' },
  },
  variants: {
    squall: { about: 'A full spread of stays snaps taut in a hard gust.', speed: 1.24, params: { count: 6, haul: 0.18, slack: 0.49 } },
    schooner: { about: 'Two heavy lines draw slowly across broad sunlit boards.', colors: ['#eab569', '#9c522c', '#ffe2a2'], params: { boards: 5, count: 2, width: 0.075, haul: 0.44 } },
    moonwatch: { about: 'A steep, fine fan of lines tightens under blue moonlight.', colors: ['#6e90bf', '#293a68', '#c8eaff'], params: { rake: 0.1, boards: 11, count: 5, width: 0.045 } },
  },
  build(fx) {
    const { span, boards, count, slack, width, haul, rake } = fx.p as Record<'span' | 'boards' | 'count' | 'slack' | 'width' | 'haul' | 'rake', number>;
    const size = span * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const n = Math.round(count);
    const cut = (u: number) => smooth(u / 0.12) * smooth((0.96 - u) / 0.18);
    const common = { space: 'ground' as const, dur: fx.duration, glow: 0 };
    fx.shape(riggingDeck, {
      ...common, name: 'deck', size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { boards: Math.round(boards), cut, seed: fx.rand.next() },
      alpha: u => smooth(u / 0.075) * smooth((0.96 - u) / 0.12),
    });

    // Each stay runs between two fixed tie points. A wave in the slack travels up
    // the line, then reflects as a small damped transverse kick when it catches.
    const phase = fx.rand.next() * 6.28;
    for (let i = 0; i < n; i++) {
      const rank = i / (n - 1);
      const side = 2 * rank - 1;
      const start = 0.145 + 0.13 * rank;
      const belly = slack * (0.83 + 0.28 * fx.rand.next()) * (calm ? 0.38 : 1);
      const offset = (fx.rand.next() - 0.5) * 0.05;
      const gauge = size * width * (i === 0 ? 1.32 : 0.76 + 0.32 * fx.rand.next());
      const block = 0.28 + 0.43 * fx.rand.next();
      const path = (s: number, u: number): [number, number] => {
        const t = (u - start) / haul;
        const pull = smooth(t + (0.5 - s) * 0.27);
        const after = Math.max(0, u - start - haul * 0.89);
        const sway = calm ? 0 : 0.045 * Math.sin(phase + 10 * u + i + 3 * s) * (1 - pull);
        const kick = calm ? 0 : 0.074 * Math.sin(58 * after) * Math.exp(-15 * after);
        const bow = 4 * s * (1 - s) * (belly * (1 - pull) + sway - kick);
        const x = side * (0.385 - 0.125 * s) + (1.75 * s - 0.75) * rake + offset - bow * (0.78 + 0.22 * side);
        const y = (2 * s - 1) * 0.748;
        return [size * x, size * (y - 0.085 * x)];
      };
      const taper = (s: number) => 0.78 + 0.23 * (1 - s) + (i % 2 === 0 ? 1.12 * smooth((0.047 - Math.abs(s - block)) / 0.024) : 0);
      const reveal = (u: number) => smooth((u - 0.105) / 0.055) * smooth((0.8 - u) / 0.075);
      const name = i === 0 ? 'forestay' : 'shrouds';
      fx.ribbon({
        ...common, name: 'penumbra', path, segments: 40, taper,
        width: u => gauge * 1.8 * reveal(u), color: 'accent',
        alpha: u => (fx.look.solid > 0 ? 0.65 : 0.35) * reveal(u),
      });
      fx.ribbon({
        ...common, name, path, segments: 40, taper,
        width: u => gauge * reveal(u), color: fx.recoloured(name) ? 'secondary' : 'dark', alpha: u => 0.91 * reveal(u),
      });
    }
    fx.sound('hit', { at: fx.duration * (0.145 + haul * 0.89), pitch: 0.66, volume: 0.25 });
  },
});
