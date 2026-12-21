import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { brocade, runningStitch, satinStar, spindle } from '../../shapes/drumbeat-embroidery.ts';

const period = 2;

// A quick attack catches the mallet stroke; the next row catches the light a fraction later.
function strike(time: number, decay: number): number {
  const phase = time - Math.floor(time);
  return phase < 0.09 ? ease.outCubic(phase / 0.09) : (1 - clamp01((phase - 0.09) / decay)) ** 2;
}

export default defineEffect({
  id: 'ambient.drumbeat-embroidery',
  title: 'Drumbeat banner embroidery',
  category: 'ambient',
  use: 'Center on a hanging festival banner to pulse its stitched flower to drums, setting the live beat input from 0 to 1 to replace the marching rhythm.',
  find: {
    en: ['banner embroidery pulsing to drums', 'drumbeat banner', 'music reactive pennant', 'glowing embroidered crest', 'rhythmic tapestry', 'stitched flower pulse', 'festival standard'],
    zh: ['随鼓点脉动的旗帜刺绣', '鼓点旗帜', '刺绣花纹发光', '节奏挂旗', '音乐律动挂毯', '战旗纹章'],
  },
  events: ['world.quake', 'ui.target'],
  timing: 'reactive', duration: period, release: 0.55,
  extent: 2.2, extentMax: 3.1,
  kind: 'glyph', objects: ['rod', 'cloth'],
  params: {
    size: { default: 2.1, min: 1.3, max: 3, about: 'Half-height of the hanging standard in world units including the rod.' },
    point: { default: 0.32, min: 0.12, max: 0.44, about: 'Depth of the pointed hem as a fraction of the banner half-height.' },
    petals: { default: 8, min: 4, max: 12, about: 'Number of satin-stitched petals, rounded to a pair for alternating lengths.' },
    radius: { default: 0.37, min: 0.23, max: 0.405, about: 'Radius of the flower as a share of the banner half-height.' },
    stitches: { default: 12, min: 6, max: 18, about: 'Number of running stitches across a row of edging.' },
    beats: { default: 4, min: 2, max: 5, about: 'Drum strokes in two seconds, rounded to whole beats when no live beat is given.' },
    decay: { default: 0.73, min: 0.35, max: 0.9, about: 'Fraction of each beat for the light to drain from the thread.' },
    sway: { default: 0.068, min: 0, max: 0.17, about: 'Side travel of the loose tip, with 0 for still cloth.' },
  },
  variants: {
    procession: { about: 'A tall crimson and gold standard with a broad four-point crest and a slow ceremonial beat.',
      colors: ['#f5a634', '#871332', '#ffe484'], params: { petals: 4, point: 0.44, beats: 2, decay: 0.88, size: 2.6 } },
    tattoo: { about: 'Short, sharp strokes race across a densely stitched indigo parade banner.',
      colors: ['#55dcd4', '#342472', '#ff80aa'], params: { petals: 12, beats: 5, decay: 0.43, stitches: 17, sway: 0.14 } },
    badge: { about: 'A small six-petal drum badge without a staff for a rhythm prompt.',
      params: { size: 1.4, petals: 6, point: 0.14, stitches: 7, sway: 0.015 }, parts: { rod: { off: true } } },
    beadFlash: {
      about: 'A bare strand of jewel-toned bead-like stitches and a small beaded rosette flashing to a fast drum beat.',
      colors: ['#0048ff', '#c40062', '#b45300'],
      glow: 1.8,
      params: { size: 2.6, point: 0.44, petals: 12, radius: 0.25, stitches: 18, beats: 5, decay: 0.35, sway: 0.09 },
      parts: {
        rod: { off: true },
        cloth: { off: true },
        edging: { colors: ['#0048ff', '#c40062', '#ff8c00'], brightness: 1.2, glow: 2.0 },
        flower: { brightness: 1.3, glow: 1.8 },
      },
    },
  },
  build(fx) {
    const { size, point, petals, radius, stitches, beats, decay, sway } = fx.p as Record<
      'size' | 'point' | 'petals' | 'radius' | 'stitches' | 'beats' | 'decay' | 'sway', number>;
    const phase = fx.rand.range(0, 2 * Math.PI);
    const thread = fx.rand.range(0, 1);
    const count = Math.round(beats);
    const calm = fx.reduced;
    const pulse = (delay: number) => (u: number) => {
      const hit = clamp01(fx.input('beat', strike(u * count - delay, decay)));
      return calm ? 0.32 + hit * 0.19 : hit;
    };
    const beat = pulse(0), echo = pulse(0.11);
    const base = {
      dur: period, size: size * Math.sqrt(fx.intensity), glow: 0,
      close: { size: (u: number) => 1 - ease.smooth(clamp01(u / 0.81)) },
    };
    const cloth = {
      point, fold: phase,
      sway: (u: number) => calm ? 0 : sway * Math.sin(2 * Math.PI * u + phase),
    };
    fx.shape(spindle, { ...base, name: 'rod', color: 'accent', color2: 'secondary', color3: 'core', p: { cap: 0.079 + 0.015 * thread } });
    fx.shape(brocade, { ...base, name: 'cloth', color: 'secondary', color2: 'primary', color3: 'accent', p: cloth });
    fx.shape(runningStitch, { ...base, name: 'edging', color: 'accent', color2: 'core',
      p: { ...cloth, count: Math.round(stitches), beat: pulse(0.23) } });
    fx.shape(satinStar, { ...base, name: 'flower', color: 'primary', color2: 'accent', color3: 'core',
      p: { ...cloth, radius, petals: 2 * Math.round(petals / 2), beat, echo, twist: thread } });
    for (let i = 0; i < count; i++) {
      fx.sound('hit', { at: i * period / count, volume: i % 2 === 0 ? 0.44 : 0.28, pitch: i % 2 === 0 ? 0.58 : 0.72 });
    }
  },
});
