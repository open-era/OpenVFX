import { defineEffect, ease, keys } from '../../core/index.ts';
import { lapBanner, lapNumeral } from '../../shapes/lap-digit-sequence.ts';

export default defineEffect({
  id: 'ui.lap-digit-sequence',
  title: 'Lap digits lighting in sequence',
  category: 'ui',
  use: 'Center on the race HUD to light successive lap numbers from left to right, keeping each completed lap lit.',
  find: {
    en: ['blue lap digits lighting sequentially', 'lap numbers light up one by one', 'race lap progress lights', 'sequential lap indicator', 'checkered lap display'],
    zh: ['蓝色圈数数字依次点亮', '赛车圈数指示灯', '逐圈亮起', '赛道圈数进度'],
  },
  events: ['checkpoint'],
  kind: 'hud', objects: [],
  timing: 'once', duration: 2.4, extent: 2.78, extentMax: 4.4,
  params: {
    laps: { default: 4, min: 3, max: 5, about: 'Number of lap positions to light, rounded to a whole lap.' },
    height: { default: 0.92, min: 0.72, max: 1.08, about: 'Scale of the numeral bank and its race markings.' },
    spacing: { default: 1.28, min: 1.16, max: 1.5, about: 'Distance between lap centers in digit units.' },
    weight: { default: 0.123, min: 0.09, max: 0.158, about: 'Half thickness of each segmented stroke.' },
    lean: { default: 0.14, min: 0, max: 0.24, about: 'Forward rake of the digits, with 0 for upright figures.' },
    sequence: { default: 1.24, min: 0.72, max: 1.52, about: 'Seconds from the first lap lighting to the last.' },
    afterglow: { default: 0.36, min: 0.2, max: 0.52, about: 'Seconds for a newly lit digit to settle to cruising brightness.' },
    label: { default: 0.24, min: 0.18, max: 0.29, about: 'Half height of the LAP lettering and checkered stripes in digit units.' },
  },
  variants: {
    raceBlue: { about: 'Electric blue numerals with ice-blue highlights on a five-lap race display.', colors: ['#0884ff', '#203fbe', '#92e5ff', '#e2fcff'], params: { laps: 5, spacing: 1.18, lean: 0.2 } },
    sprint: { about: 'Three chunky amber lap lights for a short sprint.', colors: ['#ff9b16', '#ba3909', '#ffe479'], params: { laps: 3, weight: 0.155, sequence: 0.76, height: 1.06 } },
    pitLane: { about: 'A compact upright readout without the checkered header for a crowded dash.', parts: { header: { off: true } }, params: { height: 0.74, lean: 0, spacing: 1.17, afterglow: 0.22 } },
    stamped: { about: 'Upright heavy stamped numerals that snap lit one at a time in warm brass ink.', colors: ['#f0e6d0', '#806a4e', '#ffd27a', '#fff7e2'], params: { weight: 0.158, lean: 0, spacing: 1.24, sequence: 1.34, afterglow: 0.22, height: 1.0 } },
    cableTags: { about: 'Upright white printed tag numerals with yellow marker underlines and no checkered header, for cable numbers.', colors: ['#f2f5f8', '#5d6a78', '#bdf1ff', '#ffd23f'], parts: { header: { off: true } }, params: { lean: 0, weight: 0.155, spacing: 1.18, height: 0.88, sequence: 0.98, afterglow: 0.28 } },
  },
  build(fx) {
    const { laps, height, spacing, weight, lean, sequence, afterglow, label } = fx.p as Record<
      'laps' | 'height' | 'spacing' | 'weight' | 'lean' | 'sequence' | 'afterglow' | 'label', number>;
    const n = Math.round(laps);
    const unit = height * Math.sqrt(fx.intensity);
    const span = (n - 1) * spacing / 2 + 0.53;
    const seconds = fx.duration;
    const settle = keys([0, 0], [0.035, 0.82], [0.08, 1], [0.8, 1], [0.89, 0.58], [0.96, 0], [1, 0]);
    const size = (u: number) => unit * settle(u);
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    fx.shape(lapBanner, {
      name: 'header', pos: [0, (0.8 + label) * unit], size: [u => span * size(u) * 1.1, u => label * size(u) * 1.4],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.08,
      alpha: u => clamp(settle(u) * 3), p: { span, height: label },
    });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * spacing * unit;
      const at = 0.16 + sequence * i / (n - 1);
      const phase = fx.rand.range(0.88, 1.12);
      const idle = fx.rand.range(0.43, 0.54);
      const charge = (u: number) => ease.outCubic(clamp((u * seconds - at) / (fx.reduced ? 0.29 : 0.145)));
      const age = (u: number) => clamp((u * seconds - at) / (afterglow * phase));
      const flare = (u: number) => fx.reduced ? 0 : Math.sin(Math.PI * Math.sqrt(age(u)));
      fx.shape(lapNumeral, {
        name: 'digits', pos: [x, -0.14 * unit], size: u => 1.22 * size(u) * (1 + 0.055 * flare(u)),
        alpha: u => clamp(settle(u) * 2.5),
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.18,
        p: { digit: i + 1, weight, lean, idle, charge, flare, glint: u => 2.4 * age(u) - 1.2 },
      });
      // The underline fills only after the matching numeral starts to conduct.
      fx.ribbon({
        name: 'splits', dur: seconds * 0.96, taper: () => 1,
        width: u => size(0.96 * u) * (0.18 + 0.07 * flare(0.96 * u)),
        alpha: u => clamp((1 - u) * 10),
        path: (s, u) => [x + (s - 0.5) * size(0.96 * u) * 0.88, (-1.13 + (s - 0.5) * 0.025) * unit],
        head: u => fx.reduced ? charge(0.96 * u) : ease.outCubic(clamp((u * seconds * 0.96 - at) / afterglow)),
        color: ['secondary', 'accent', 'accent'], glow: 0.35,
      });
      fx.sound('hit', { at, pitch: 1.3 + 0.13 * i, volume: 0.14 });
    }
  },
});
