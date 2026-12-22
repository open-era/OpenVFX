import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paintFilm, wipeLip, wetBeads, wipeFold } from '../../shapes/wet-paint-wipe.ts';

type Param = 'hold' | 'laydown' | 'curl' | 'tracks' | 'wetness' | 'beads' | 'circle';

function wipe(fx: Fx<Param>, calm: boolean): void {
  const { hold, laydown, curl, tracks, wetness, beads, circle } = fx.p;
  const shut = 0.04 + (0.92 - hold) * laydown;
  const clean = shut + hold;
  const glide = (x: number) => {
    const t = Math.min(1, Math.max(0, x));
    return t * 0.65 + ease.inOut(t) * 0.35;
  };
  const spread = (u: number) => glide((u - 0.04) / (shut - 0.04));
  const clear = (u: number) => glide((u - clean) / (0.96 - clean));
  const pass = (u: number) => u <= clean ? spread(u) : clear(u);
  const phase = (u: number) => u <= clean ? 0 : 1;
  const pressure = Math.sqrt(fx.intensity);
  const common = { pass, phase, curl, tracks, circle, wet: wetness * pressure };
  const pigment = { name: 'paint', color: 'primary', color2: 'secondary', color3: 'accent' } as const;
  if (calm) {
    fx.post(paintFilm, { ...pigment, alpha: u => spread(u) - clear(u), p: { ...common, pass: 1, phase: 0, exposure: 0.42 } });
  } else {
    fx.post(paintFilm, { ...pigment, p: common });
    fx.post(wipeLip, { name: 'ridge', color: 'secondary', color2: 'accent', color3: 'core', p: common });
    fx.post(wetBeads, { name: 'droplets', color: 'primary', color2: 'secondary', color3: 'core', p: { ...common, beads } });
    fx.post(wipeFold, { name: 'cloth', color: 'core', color2: 'primary', color3: 'secondary', p: common });
  }
  fx.signal('covered', fx.duration * (shut + hold / 2));
  fx.sound('sweep', { at: fx.duration * 0.04, pitch: 0.78 });
  fx.sound('sweep', { at: fx.duration * clean, pitch: 1.25 });
}

export default defineEffect({
  id: 'transition.wet-paint-wipe',
  title: 'Wet paint wipe',
  category: 'transition',
  use: 'Cover the screen in streaks of paint, swap scenes on covered, then wipe the paint away with a wet cloth.',
  find: {
    en: ['wet wipe clearing painted screen', 'wipe paint off glass', 'wet cloth reveal', 'wash away paint', 'paint screen transition'],
    zh: ['湿巾擦掉屏幕颜料', '擦玻璃转场', '抹布擦屏', '清洗油漆', '颜料转场'],
  },
  events: ['scene.change', 'level.complete', 'level.start'],
  kind: 'transition',
  objects: ['cloth'],
  timing: 'transition',
  duration: 1.8,
  extent: 4,
  params: {
    hold: { default: 0.14, min: 0.09, max: 0.28, about: 'Fraction of the play held under opaque paint for the scene swap.' },
    laydown: { default: 0.36, min: 0.29, max: 0.62, about: 'Share of moving time spent painting rather than cleaning.' },
    curl: { default: 0.16, min: 0.03, max: 0.32, about: 'Bowing of the cloth under pressure and unevenness of the paint edge.' },
    tracks: { default: 6, min: 3, max: 12, about: 'Number of broad brush tracks across the painted surface.' },
    wetness: { default: 1, min: 0.45, max: 1.6, about: 'Width of the collected paint ridge and size of water beads in the wake.' },
    beads: { default: 10, min: 5, max: 18, about: 'Density of the drops left on the clean glass.' },
    circle: { default: 0, min: 0, max: 1, about: 'Bend the pass into an expanding circle; 0 gives a sideways wipe and 1 a narrow circular hem.' },
  },
  variants: {
    rainbowCircle: {
      about: 'A rainbow circle spreads from the centre and opens again in concentric bands for a cheerful scene change.',
      colors: ['#ff3455', '#ffdf29', '#32db89'],
      parts: { ridge: { colors: { secondary: '#20e3fc', accent: '#4352ff', core: '#b738ff' } }, cloth: { off: true }, droplets: { off: true } },
      params: { circle: 1, tracks: 3, wetness: 1.6, curl: 0.03, laydown: 0.49 },
    },
    inkWash: {
      about: 'A slow wash of dark indigo ink with fine brush lines and a thin, almost dry lip.',
      colors: ['#1e305d', '#100f30', '#56539a', '#c3eaff'], speed: 0.82,
      params: { tracks: 11, wetness: 0.48, curl: 0.07, hold: 0.25, beads: 6 },
    },
    bubblegum: {
      about: 'A quick scrub through thick pink paint leaves a shower of bright beads.',
      colors: ['#ff548e', '#ad245d', '#ffab64', '#ffefde'], speed: 1.25,
      params: { tracks: 4, wetness: 1.45, curl: 0.28, beads: 16 },
    },
    goldenStrokes: {
      about: 'Broad golden brushstrokes build across a glowing sky until the paint hides it, then lift away.',
      colors: ['#ffd700', '#b37400', '#fff3b0', '#ffea6a'], glow: 1.5,
      parts: { cloth: { off: true }, droplets: { off: true } },
      params: { tracks: 9, curl: 0.26, wetness: 1.5, laydown: 0.62, hold: 0.28, circle: 0 },
    },
  },
  build(fx) { wipe(fx, false); },
  reduced(fx) { wipe(fx, true); },
});
