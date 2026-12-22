import { defineEffect } from '../../core/index.ts';
import { letter, wash, script, taper, wickLight } from '../../shapes/candlelit-page.ts';

const period = 4;
const tau = 2 * Math.PI;

export default defineEffect({
  id: 'light.candlelit-page',
  title: 'Flickering candlelight on paper',
  category: 'light',
  use: 'Centre on a letter as it is read at night, then stop when the reader puts it down.',
  find: {
    en: ['flickering candlelight on paper', 'reading a letter by candlelight', 'wavering light on parchment', 'candle beside handwritten page'],
    zh: ['纸上摇曳的烛光', '烛光下读信', '烛光照亮信纸', '羊皮纸上的烛光'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: period, release: 0.52,
  extent: 2.2, extentMax: 2.75, center: [0, 1.68],
  kind: 'lightcast', objects: ['page', 'writing', 'candle'],
  params: {
    size: { default: 2.1, min: 1.45, max: 2.65, about: 'Half-size of the letter and candle composition.' },
    tilt: { default: 0.13, min: -0.19, max: 0.24, about: 'Angle of the letter under the candle in radians.' },
    fold: { default: 0.18, min: 0.1, max: 0.29, about: 'Depth of the turned upper corner.' },
    rows: { default: 8, min: 4, max: 11, about: 'Number of handwritten lines including the signature.' },
    girth: { default: 0.13, min: 0.085, max: 0.17, about: 'Radius of the wax pillar relative to the page.' },
    height: { default: 0.42, min: 0.25, max: 0.55, about: 'Height of the tongue above the wick.' },
    reach: { default: 1.05, min: 0.65, max: 1.48, about: 'How far the pool of light travels across the writing.' },
    flicker: { default: 0.78, min: 0.23, max: 1, about: 'Strength of the uneven gusts that bend and dim the flame.' },
    beats: { default: 5, min: 2, max: 8, about: 'Number of main flame pulses in four seconds.' },
  },
  variants: {
    lastStub: { about: 'A broad stub with a low flame barely lights the margin of a long letter.', params: { height: 0.25, girth: 0.17, reach: 0.71, rows: 11, tilt: -0.14 } },
    drafty: { about: 'A thin taper bends in a draught and throws a long pool of unsteady light.', params: { girth: 0.09, height: 0.53, beats: 8, flicker: 1, reach: 1.35 } },
    invitation: { about: 'A pale rose invitation with a few lines of script glows in steady light.', colors: ['#e08d71', '#763857', '#ffc3aa', '#fff1d8'], params: { rows: 4, reach: 1.4, beats: 2, flicker: 0.25, fold: 0.27 } },
    hearthScroll: { about: 'Strong orange firelight pulses fast and wide over a deeply curled parchment page.', colors: { primary: '#d4763b', secondary: '#6b2d1b', accent: '#ffb347', core: '#fff2c8', gold: '#ff4d1f' }, params: { size: 2.5, tilt: 0.05, fold: 0.29, rows: 11, girth: 0.12, height: 0.48, reach: 1.48, flicker: 1, beats: 6 } },
    turningPage: { about: 'A slow golden pool of candlelight swells and widens across a deeply folded page as it is turned.', colors: { primary: '#bd8448', secondary: '#4a3018', accent: '#ffe0a0', core: '#fff8e8', gold: '#ffc65e' }, params: { size: 2.45, tilt: -0.05, fold: 0.29, rows: 6, girth: 0.145, height: 0.46, reach: 1.48, flicker: 1, beats: 2 } },
  },
  build(fx) {
    const { size, tilt, fold, rows, girth, height, reach, flicker, beats } = fx.p as Record<
      'size' | 'tilt' | 'fold' | 'rows' | 'girth' | 'height' | 'reach' | 'flicker' | 'beats', number>;
    const phase = fx.rand.next() * tau;
    const offset = fx.rand.next() * tau;
    const n = fx.reduced ? 1 : Math.round(beats);
    const gust = flicker * (fx.reduced ? 0.14 : 1);
    // Whole harmonics keep the light and its source in phase through the loop seam.
    const heat = (u: number) => 0.91 + gust * (0.24 * Math.sin(n * tau * u + phase)
      + 0.14 * Math.sin((n + 3) * tau * u + offset) + 0.09 * Math.cos(2 * tau * u + phase));
    const lean = (u: number) => gust * (0.105 * Math.sin((n - 1) * tau * u + offset)
      + 0.065 * Math.sin((n + 2) * tau * u + phase));
    const scale = size * Math.sqrt(fx.intensity);
    const lift = 0.8 * scale;
    const shared = {
      size: scale, dur: period, glow: 0, facing: 'upright' as const,
      close: { size: (u: number) => Math.pow(Math.max(0, 1 - u * u * 1.55), 2) },
    };
    const page = { tilt, fold };
    for (const zf of [-0.22, -0.185]) {
      fx.shape(letter, { ...shared, pos: [0, lift, zf * scale], name: 'page', color: 'secondary', color2: 'primary', color3: 'accent', p: page });
    }
    fx.shape(wash, { ...shared, pos: [0, lift, -0.155 * scale], name: 'candlelight', color: 'gold', color2: 'accent', color3: 'core',
      p: { ...page, reach, heat, lean } });
    fx.shape(script, { ...shared, pos: [0, lift, -0.13 * scale], name: 'writing', color: 'secondary', color2: 'primary',
      p: { ...page, rows: Math.round(rows), weight: 0.024 - rows * 0.0007 } });
    for (const zf of [0.1, 0.138, 0.176, 0.214]) {
      fx.shape(taper, { ...shared, pos: [0, lift, zf * scale], name: 'candle', color: 'secondary', color2: 'primary', color3: 'core', p: { girth } });
    }
    fx.shape(wickLight, { ...shared, pos: [0, lift, 0.145 * scale], alpha: 0.65, name: 'flame', color: 'gold', color2: 'accent', color3: 'core',
      glow: 0.28, p: { height, heat, lean } });
    fx.shape(wickLight, { ...shared, pos: [0, lift, 0.175 * scale], name: 'flame', color: 'gold', color2: 'accent', color3: 'core',
      glow: 0.32, p: { height, heat, lean } });
    fx.light({
      name: 'flame', color: 'gold', pos: [-0.614 * scale, lift + 0.34 * scale],
      radius: 2.2 * scale, intensity: (u: number) => 0.45 * heat(u),
      close: { alpha: (u: number) => Math.max(0, 1 - u * 1.4) },
    });
    fx.sound('whoosh', { volume: 0.12, pitch: 1.25 });
  },
});
