import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { flagPanel } from '../../shapes/flag-fold.ts';

type Param = 'span' | 'height' | 'band' | 'crest' | 'lift' | 'flutter' | 'pace' | 'thickness';
const duration = 2.5;

function smooth(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function build(fx: Fx<Param>) {
  const { span, height, band, crest, lift, flutter, pace, thickness } = fx.p as Record<Param, number>;
  const phase = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const panel = span / 6;
  const rise = fx.reduced ? 0.25 : 1;
  const scale = (u: number) => k * smooth((0.97 - u) / 0.15);
  const wave = (u: number) => rise * flutter * (1 - smooth((u - 0.06) / 0.55));
  const breeze = (u: number) => phase - rise * u * 9;

  // Right third goes down first. The hoist turns over it last, leaving the crest face up.
  for (const wing of [0, 1, -1]) {
    const start = wing === 1 ? 0.09 : 0.09 + pace;
    const angle = (u: number) => wing === 0 ? 0 : Math.PI * smooth((u - start) / pace);
    const turn = (u: number) => Math.cos(angle(u));
    const arch = (u: number) => Math.sin(angle(u)) * lift * rise;
    const stack = (u: number) => thickness * (wing === 1 ? 1 : 2) * (1 - turn(u)) * 0.5;
    const zBase = (u: number) => (0.02 + (wing === 0 ? 0 : stack(u) * 1.1 + Math.sin(angle(u)) * panel * 0.12 * rise)) * scale(u);
    const placement = (zOff: number) => ({
      dur: duration,
      space: 'ground' as const,
      pos: (u: number): [number, number, number] => [wing * panel * (1 + turn(u)) * scale(u), 0, zBase(u) + zOff * scale(u)],
      size: [(u: number) => panel * Math.abs(turn(u)) * scale(u) / 0.91,
        (u: number) => height * scale(u) / 0.96] as const,
      glow: 0,
    });
    const underlap = (u: number) => 1 - smooth((u - 0.09 - pace) / (0.5 * pace));
    const cloth = { wing, turn, arch, stack, phase: breeze, wave, band, rose: crest, underlap };
    fx.shape(flagPanel, { ...placement(0), name: 'cloth', color: 'primary', color2: 'secondary', color3: 'core',
      p: { ...cloth, pass: 0 } });
    fx.shape(flagPanel, { ...placement(0.01), name: 'stripe', color: 'accent', color2: 'secondary', color3: 'core',
      p: { ...cloth, pass: 1 } });
    if (wing === -1) {
      fx.shape(flagPanel, { ...placement(0.02), name: 'hoist', color: 'core', color2: 'secondary', color3: 'accent',
        p: { ...cloth, pass: 2 } });
    }
    if (wing !== 0) {
      fx.sound('whoosh', { at: duration * (start + pace * 0.32), pitch: wing === 1 ? 1.14 : 0.92, volume: 0.24 });
      fx.sound('pop', { at: duration * (start + pace * 0.92), pitch: 0.72, volume: 0.13 });
    }
  }
  fx.signal('folded', duration * (0.09 + 2 * pace));
}

export default defineEffect({
  id: 'celebration.flag-fold', title: 'Long flag folding neatly', category: 'celebration',
  use: 'Play at the centre of a victory banner to put the flag away in two neat folds after a round.',
  find: {
    en: ['long flag folding neatly', 'fold up a banner', 'folding a flag in thirds', 'pack away the team flag'],
    zh: ['长旗整齐折叠', '收起旗帜', '三折横幅', '折叠队旗'],
  },
  events: ['level.complete', 'victory'], timing: 'once', duration, extent: 3.1, extentMax: 3.85,
  kind: 'deform', objects: [],
  params: {
    span: { default: 5.6, min: 4.3, max: 6.9, about: 'Full length of the open flag.' },
    height: { default: 1.65, min: 1.2, max: 2.05, about: 'Height of the flag between its long hems.' },
    band: { default: 0.16, min: 0.07, max: 0.29, about: 'Half width of the centre stripe relative to the cloth height.' },
    crest: { default: 0.32, min: 0.2, max: 0.39, about: 'Radius of the compass rose beside the hoist.' },
    lift: { default: 0.34, min: 0.15, max: 0.39, about: 'Height each loose edge reaches as it turns over.' },
    flutter: { default: 0.067, min: 0.014, max: 0.105, about: 'Initial ripple along the two hems before the cloth lies flat.' },
    pace: { default: 0.3, min: 0.22, max: 0.35, about: 'Fraction of the play spent on each fold.' },
    thickness: { default: 0.044, min: 0.02, max: 0.077, about: 'Spacing between the pressed layers of fabric.' },
  },
  variants: {
    parade: { about: 'A broad ceremonial standard folds slowly with a tall crest.', params: { height: 2, crest: 0.39, pace: 0.35 }, colors: ['#a52544', '#331a49', '#f1b946'] },
    streamer: { about: 'A narrow festival streamer flutters before folding briskly.', params: { span: 6.8, height: 1.2, flutter: 0.1, pace: 0.23, band: 0.09 } },
    plain: { about: 'A compact unmarked field flag folds into a thick stack.', parts: { hoist: { off: true } }, params: { span: 4.4, thickness: 0.075, band: 0.26 } },
  },
  build, reduced: build,
});
