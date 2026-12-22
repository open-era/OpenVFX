import { defineEffect, keys, TAU } from '../../core/index.ts';
import { bowLoops, bowTails, bowWrap, satinGlint } from '../../shapes/flutter-gold-bow.ts';

export default defineEffect({
  id: 'celebration.flutter-gold-bow', title: 'Fluttering gold bow', category: 'celebration',
  use: 'Place the knot on a gift or prize badge to let the satin tails flutter and catch the light until stopped.',
  find: {
    en: ['fluttering gold lit bow', 'golden gift bow', 'shimmering satin ribbon', 'waving bow tails', 'sparkling ribbon knot'],
    zh: ['飘动的金色蝴蝶结', '发光礼物丝带', '闪亮缎带', '飘扬的蝴蝶结飘带'],
  },
  events: ['reward.big', 'chest.open'], kind: 'strips', objects: ['loops', 'tails', 'knot'],
  timing: 'loop', duration: 3, attack: 0.12, release: 0.46,
  extent: 1.65, extentMax: 2.12, center: [0, -0.22],
  params: {
    span: { default: 1.43, min: 1.05, max: 1.8, about: 'Half span of the cloth supporting the two loops.' },
    fullness: { default: 1, min: 0.72, max: 1.23, about: 'Puff of each folded loop above and below its seam.' },
    length: { default: 1.54, min: 0.94, max: 1.87, about: 'Length of the two hanging ribbon panels.' },
    spread: { default: 0.42, min: 0.28, max: 0.55, about: 'How far the forked ends fan away from the knot.' },
    band: { default: 0.145, min: 0.1, max: 0.19, about: 'Half width of each tail as a share of the loop span.' },
    flutter: { default: 0.125, min: 0.035, max: 0.2, about: 'Sideways travel of the flutter at the free ends.' },
    beats: { default: 3, min: 1, max: 5, about: 'Whole waves travelling down the ribbon every three seconds.' },
    sheen: { default: 1, min: 0.35, max: 1.4, about: 'Strength of the moving satin reflection.' },
    glints: { default: 6, min: 2, max: 10, about: 'Number of light catches staggered around the two hems.' },
  },
  variants: {
    rosette: { about: 'A full crimson parcel bow with cropped tails.', colors: ['#f43a42', '#781039', '#ffca80'],
      params: { length: 0.94, fullness: 1.22, band: 0.18, span: 1.65, beats: 2 } },
    moonSilk: { about: 'Cool long silver streamers sway slowly on a narrow bow.', colors: ['#9fc9ff', '#4660af', '#faffff'],
      params: { length: 1.85, span: 1.08, band: 0.11, beats: 1, glints: 3 }, speed: 0.8 },
    windswept: { about: 'A wide flaring tie flicks briskly in a strong breeze.',
      params: { spread: 0.55, flutter: 0.2, fullness: 0.75, beats: 5, sheen: 1.35, glints: 9 } },
  },
  build(fx) {
    const { span, fullness, length, spread, band, flutter, beats, sheen, glints } = fx.p as Record<
      'span' | 'fullness' | 'length' | 'spread' | 'band' | 'flutter' | 'beats' | 'sheen' | 'glints', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, TAU);
    const strength = Math.sqrt(fx.intensity);
    const wave = (u: number) => phase + TAU * (calm ? 1 : Math.round(beats)) * u;
    const sway = (u: number) => Math.sin(wave(u)) * flutter * (calm ? 0.06 : 0.51);
    const gleam = (u: number) => Math.sin(phase + TAU * u) * (calm ? 0.075 : 0.33);
    const close = { size: keys([0, 1], [0.15, 1], [0.46, 0.72], [0.8, 0]) };
    const palette = (name: string) => fx.recoloured(name)
      ? { color: name === 'tails' ? 'secondary' : 'primary', color2: name === 'tails' ? 'primary' : 'secondary', color3: 'accent' } as const
      : { color: 'gold', color2: 'gold', color3: 'core' } as const;
    // The tails hang behind the loops, the knot ties them from the front and the glints ride on the satin surface;
    // every 2D position stays the same.
    fx.shape(bowTails, {
      name: 'tails', size: [span, length], pos: [0, 0, -0.16 * span], facing: 'upright', ...palette('tails'), glow: 0.08, close,
      p: { wave, curl: flutter * (calm ? 0.13 : 1), band, spread, sheen },
    });
    fx.shape(bowLoops, {
      name: 'loops', size: [span, 1.18], pos: [0, 0, 0], facing: 'upright', ...palette('loops'), glow: 0.11, close,
      p: { lift: u => 0.27 + 0.57 * sway(u), tilt: sway, full: fullness, light: u => 0.56 + gleam(u), sheen },
    });
    fx.shape(bowWrap, {
      name: 'knot', size: [0.195 + 0.07 * span, 0.234 + 0.054 * fullness], pos: [0, 0, 0.14 * span], facing: 'upright', ...palette('knot'),
      rot: u => -0.065 - sway(u) * 0.6, p: { light: gleam }, glow: 0.08, close,
    });
    // Pin each reflection to a place on the upper seam, including its tilt as the wind changes.
    const n = Math.max(2, Math.round(glints * strength));
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? -1 : 1;
      const s = 0.27 + 0.60 * ((i + fx.rand.range(0.2, 0.8)) / n);
      const x = side * s * 0.86;
      const f = Math.min(1, s / 0.92);
      const seam = 0.27 * s + 0.04 * Math.sin(Math.PI * s) + (0.077 + 0.30 * f * f * (3 - 2 * f)) * fullness;
      const start = phase + TAU * (i + fx.rand.range(-0.14, 0.14)) / n;
      const radius = fx.rand.range(0.165, 0.255) * strength * (1 + 0.23 * fx.look.solid);
      fx.shape(satinGlint, {
        name: 'glints', color: fx.recoloured('glints') ? 'primary' : 'gold', color2: 'core', glow: 0.85,
        pos: u => [span * x, 1.18 * (seam + (0.57 * s + x) * sway(u)), 0.07 * span + 0.1 * span * Math.abs(x)], facing: 'upright',
        size: u => radius * (calm ? 0.46 + 0.09 * Math.sin(start + TAU * u)
          : Math.pow(0.5 + 0.5 * Math.cos(start + 2 * TAU * u), 5)),
        rot: u => 0.22 + sway(u), close: { size: keys([0, 1], [0.15, 0]) },
      });
    }
    fx.sound('whoosh', { volume: 0.24, pitch: 1.38 });
  },
});
