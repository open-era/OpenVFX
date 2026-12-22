import { defineEffect } from '../../core/index.ts';
import { labelPeel } from '../../shapes/label-peel.ts';

function smooth(x: number) {
  const a = Math.max(0, Math.min(1, x));
  return a * a * (3 - 2 * a);
}

export default defineEffect({
  id: 'ambient.label-peel',
  title: 'Curling label and adhesive patch',
  category: 'ambient',
  use: 'Play at the centre of a package seal when its printed label curls off and leaves a dull patch of glue.',
  find: {
    en: ['curling label leaving dull patch', 'peel sticker off', 'barcode label rolls up', 'sticky residue', 'paper seal removal'],
    zh: ['撕下标签留下暗斑', '贴纸卷边', '残留胶印', '揭开条码贴纸', '撕开封条'],
  },
  events: ['chest.open', 'pickup.item'],
  timing: 'once', duration: 1.8, extent: 1.55, extentMax: 1.96,
  kind: 'peel', objects: [],
  params: {
    width: { default: 2.1, min: 1.45, max: 2.6, about: 'Full width of the adhesive footprint in units.' },
    height: { default: 0.37, min: 0.24, max: 0.54, about: 'Label height relative to the paper cutting area.' },
    angle: { default: 0.1, min: -0.34, max: 0.34, about: 'Angle of the seal in radians.' },
    curlRadius: { default: 0.145, min: 0.08, max: 0.19, about: 'Radius of the rolled paper relative to the cutting area.' },
    speed: { default: 1, min: 0.85, max: 1.42, about: 'Pull speed before the last corner lets go.' },
    bars: { default: 14, min: 6, max: 22, about: 'Number of bars printed on the front.' },
    wear: { default: 0.65, min: 0.1, max: 1, about: 'Coarseness of the torn adhesive left behind.' },
  },
  variants: {
    parcel: { about: 'A broad kraft parcel seal rolls into a thick tube.', params: { width: 2.5, height: 0.51, curlRadius: 0.18, speed: 0.88 }, colors: ['#f6bf68','#733b36','#f57542','#fff2cb'] },
    priceTag: { about: 'A short pink price sticker comes away in a quick tug.', params: { width: 1.52, height: 0.31, speed: 1.38, angle: -0.26, bars: 8 }, colors: ['#ffb5c8','#702353','#f53b68','#fff1cd'] },
    tamperStrip: { about: 'A narrow security strip leaves a ragged glue trail.', params: { width: 2.55, height: 0.24, curlRadius: 0.085, wear: 1, bars: 21, angle: 0 }, colors: ['#85eace','#18455a','#27a984','#f8ffa3'] },
    corkCurl: { about: 'A thick pressed cork slab slowly curls up from one corner into a tight roll.', colors: ['#d6a05c','#7a4a29','#b87a41','#d9a866'], parts: { residue: { off: true } }, params: { width: 2.4, height: 0.5, angle: 0, curlRadius: 0.19, speed: 0.85, bars: 6, wear: 0.3 }, speed: 0.55 },
  },
  build(fx) {
    const { width, height, angle, curlRadius, speed, bars, wear } = fx.p as Record<
      'width' | 'height' | 'angle' | 'curlRadius' | 'speed' | 'bars' | 'wear', number>;
    const span = width / 1.4 * Math.sqrt(fx.intensity);
    const rot = angle + fx.rand.range(-0.055, 0.055);
    const slant = fx.rand.range(0.26, 0.39) * (fx.reduced ? 0.45 : 1);
    const pull = 0.56 / speed;
    const travel = (u: number) => smooth((u - 0.045) / pull);
    const slope = (u: number) => slant * (1 - smooth((travel(u) - 0.68) / 0.32));
    const front = (u: number) => 0.7 + slant * height - (1.46 + slant * height) * travel(u);
    const curl = (u: number) => curlRadius * (0.24 + 0.76 * smooth(travel(u) * 2.6)) * (fx.reduced ? 0.66 : 1);
    const lift = (u: number) => smooth((travel(u) - 0.82) / 0.18) * (fx.reduced ? 0.15 : 1);
    const size = (u: number) => span * (1 - smooth((u - 0.84) / 0.14));
    const scale = (u: number) => size(u) / span;
    const sheet = { size, rot, dur: 1.8, glow: 0, facing: 'upright' as const };
    const release = (u: number) => smooth((u - pull - 0.016) / 0.12);
    const common = { halfHeight: height, slope, front, curl, release };
    fx.shape(labelPeel, { ...sheet, name: 'residue', pos: (u) => [0, 0, -0.04 * scale(u)],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...common, pass: 0, wear, dry: (u) => 1.42 * smooth((u - 0.67) / 0.30) } });
    for (const zf of [0, 0.025, 0.05] as const) {
      fx.shape(labelPeel, { ...sheet, name: 'label', pos: (u) => [0, 0, zf * scale(u)],
        color: 'primary', color2: 'secondary', color3: 'core',
        p: { ...common, pass: 1, bars: Math.round(bars) } });
    }
    const rollDepth = (u: number) => 0.35 + 0.65 * (curl(u) / curlRadius);
    for (const zf of [0.08, 0.125, 0.17, 0.215, 0.26, 0.305] as const) {
      fx.shape(labelPeel, { ...sheet, name: 'curl',
        pos: (u) => [0, 0, (zf * rollDepth(u) + 0.16 * lift(u)) * scale(u)],
        color: 'accent', color2: 'core', color3: 'secondary',
        alpha: (u) => release(u) === 1 ? 0 : 1,
        p: { ...common, pass: 2, lift } });
    }
    fx.sound('hit', { at: 1.8 * (pull + 0.016), volume: 0.24, pitch: 1.65 });
  },
});
