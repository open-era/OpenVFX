import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ironPlate, scouredPaint } from '../../shapes/sand-strips-paint.ts';

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'earth.sand-strips-paint',
  title: 'Windblown sand stripping paint',
  category: 'earth',
  use: 'Play on a painted iron plate when a gust of windblown sand scours the paint away to bright bare metal.',
  find: {
    en: ['windblown sand stripping paint', 'sandblasting paint off an iron plate', 'gust scouring paint from metal', 'wind eroding paint from a plate', 'sandstorm peeling paint'],
    zh: ['风沙吹落铁板油漆', '风沙打磨剥落油漆', '沙尘剥掉铁板漆面', '风蚀金属板上漆面'],
  },
  events: ['hit.heavy'],
  elemental: true,
  kind: 'grains',
  objects: ['plate'],
  timing: 'once',
  duration: 2.5,
  extent: 2.05,
  extentMax: 2.6,
  params: {
    plateWidth: { default: 1.25, min: 1.0, max: 1.55, about: 'Half-width of the iron plate.' },
    plateHeight: { default: 0.92, min: 0.72, max: 1.12, about: 'Half-height of the iron plate.' },
    band: { default: 0.34, min: 0.14, max: 0.58, about: 'Half-height of the scoured strip as a share of the plate.' },
    strip: { default: 0.78, min: 0.45, max: 1, about: 'Share of the plate width stripped by the end; 1 strips it edge to edge.' },
    grains: { default: 1150, min: 400, max: 1800, about: 'Number of windblown sand grains.' },
    grainSize: { default: 0.055, min: 0.036, max: 0.072, about: 'Radius of the largest sand grains.' },
    wind: { default: 4.4, min: 3.0, max: 6.0, about: 'Speed of the gust across the plate in units per second.' },
    spread: { default: 0.35, min: 0.12, max: 0.8, about: 'Turbulence and fan of the gust.' },
    chips: { default: 56, min: 18, max: 96, about: 'Number of paint flakes torn off the plate.' },
    haze: { default: 1, min: 0.5, max: 1.5, about: 'Size of the drifting sand dust puffs.' },
  },
  variants: {
    gentle: { about: 'A light breeze lifts only a thin line of paint from a narrow strip.', params: { band: 0.16, strip: 0.5, grains: 450, chips: 20, wind: 3.1, spread: 0.16, grainSize: 0.038, haze: 0.7 } },
    sandblast: { about: 'A fierce ochre sandstorm scours the whole plate down to bright bare metal.', colors: ['#e8b878', '#7a4a24', '#fff0cf', '#ffd166'], params: { band: 0.42, strip: 1, grains: 1760, chips: 94, wind: 5.9, spread: 0.78, grainSize: 0.07, haze: 1.4 } },
    wide: { about: 'A broad slow gust scrubs a wide shallow swath across the plate.', params: { band: 0.56, strip: 1, grains: 1300, chips: 66, wind: 3.5, spread: 0.62, grainSize: 0.055, haze: 1.15 } },
  },
  build(fx) {
    const { plateWidth, plateHeight, band, strip, grains, grainSize, wind, spread, chips, haze } =
      fx.p as Record<'plateWidth' | 'plateHeight' | 'band' | 'strip' | 'grains' | 'grainSize' | 'wind' | 'spread' | 'chips' | 'haze', number>;
    const k = Math.sqrt(fx.intensity);
    const w = plateWidth * k, h = plateHeight * k;
    const phase = fx.rand.next();
    const D = fx.duration;
    const appear = (u: number) => smooth(u / 0.07) * (1 - smooth((u - 0.89) / 0.11));
    const erode = keys([0, 0], [0.11, 0], [0.7, 1], [1, 1]);
    const frontAt = (t: number) => {
      const e = erode(Math.max(0, Math.min(1, t / D)));
      return -1.02 + (0.84 * (2 * strip - 1) + 1.02) * e;
    };
    const grain = grainSize * k / fx.look.chunk;
    const chip = k / Math.sqrt(fx.look.chunk);

    // The iron plate and the paint coat it carries, both standing on the effect origin.
    fx.shape(ironPlate, {
      name: 'plate', dur: D, size: [u => w * appear(u), u => h * appear(u)],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { erode, strip, band, seed: phase },
    });
    fx.shape(scouredPaint, {
      name: 'paint', dur: D, size: [u => w * appear(u), u => h * appear(u)],
      color: 'accent', color2: 'primary', color3: 'core', glow: 0,
      p: { erode, strip, band, seed: phase },
    });

    // Windblown sand streaming across the plate face, hopping in depth in front of it.
    const fan = 0.08 + 0.12 * spread;
    const curl = 0.28 + 0.5 * spread;
    // Grains cross roughly the plate width plus a short downwind tail, whatever the wind speed.
    const life = [2.2 * w / (wind * 1.05), 2.2 * w / (wind * 0.95)] as const;
    fx.field({
      name: 'sand', sprite: 'mote', at: 0.1, emit: 1.55, count: Math.round(grains * 0.62 * fx.intensity),
      life, from3d: { shape: 'box', at: [-0.98 * w, 0, 0.24], w: 0.22 * w, h: 1.92 * band * h, d: 0.55 },
      dir: 0, spread: fan, tilt: 0.09, speed: [wind * 0.95, wind * 1.05], gravity: 0.65, gravityZ: -0.3, drag: 0.08, dragZ: 0.55,
      flow: { strength: curl * k, scale: 0.42 * k, scroll: 1.6, z: 0.22 },
      size: [0.72 * grain, 1.32 * grain], aspect: [1.4, 2.2], rot: 0,
      sizeOver: u => smooth(u * 7) * (1 - smooth((u - 0.76) / 0.24)),
      color: ['primary', 'core', 'accent'], glow: 0.14,
    });
    fx.field({
      name: 'sand', sprite: 'mote', at: 0.14, emit: 1.45, count: Math.round(grains * 0.38 * fx.intensity),
      life, from3d: { shape: 'box', at: [-0.98 * w, 0.22 * band * h, -0.05], w: 0.22 * w, h: 1.5 * band * h, d: 0.8 },
      dir: 0, spread: fan * 1.15, tilt: 0.16, speed: [wind * 0.98, wind * 1.08], gravity: 0.5, gravityZ: -0.25,
      drag: 0.06, dragZ: 0.5, flow: { strength: curl * 1.2 * k, scale: 0.36 * k, scroll: 1.9, z: 0.26 },
      size: [0.55 * grain, 1.02 * grain], aspect: [1.3, 2.1], rot: 0,
      sizeOver: u => smooth(u * 7) * (1 - smooth((u - 0.76) / 0.24)),
      color: ['primary', 'core', 'accent'], glow: 0.16,
    });

    // Fine sand dust kicked up along the plate, in small puffs carried by the gust.
    fx.field({
      name: 'dust', sprite: 'puff', at: 0.12, emit: 1.5, count: Math.round(16 * fx.intensity * Math.sqrt(haze)),
      life: [0.45, 0.65], from3d: { shape: 'box', at: [0, 0, 0.26], w: 1.4 * w, h: 1.75 * band * h, d: 0.6 },
      dir: 0.02, spread: 0.28, tilt: 0.12, speed: [wind * 0.22, wind * 0.38], gravity: 0.05, drag: 0.9, dragZ: 0.3,
      flow: { strength: 0.25 * k, scale: 0.5 * k, scroll: 1.3, z: 0.12 },
      size: [0.065 * haze * chip, 0.12 * haze * chip], aspect: [1, 1.5], rot: 0,
      sizeOver: u => 0.7 + 0.5 * u, alphaOver: keys([0, 0], [0.2, 0.8], [0.55, 0.62], [1, 0]),
      color: ['secondary', 'accent'], glow: 0.05,
    });

    // Paint flakes torn loose at the leading edge of the scoured strip.
    const bursts = 7;
    for (let j = 0; j < bursts; j++) {
      const at = 0.3 + 1.35 * j / (bursts - 1);
      const x = Math.max(-0.86, Math.min(0.86, frontAt(at + 0.05))) * w;
      const kick = 0.82 + 0.36 * fx.rand.next();
      fx.field({
        name: 'flakes', sprite: 'shard', at, emit: 1.35 / bursts, count: chips * fx.intensity / bursts,
        life: [0.34, 0.58], from3d: { shape: 'box', at: [x, 0, 0.1], w: 0.26 * w, h: 1.7 * band * h, d: 0.2 },
        dir: 0.34, spread: 0.85, tilt: 0.35, speed: [wind * 0.12, wind * 0.28 * kick],
        gravity: 3.4, gravityZ: -0.25, drag: 0.6, dragZ: 0.8,
        flow: { strength: 0.45 * k, scale: 0.3 * k, scroll: 2.1, z: 0.15 },
        size: [0.042 * chip, 0.072 * chip], aspect: [1.2, 2.2], rot: 0, spin: [-9, 9],
        sizeOver: u => 1 - smooth((u - 0.55) / 0.45),
        color: ['accent', 'primary', 'secondary'], glow: 0,
      });
    }

    fx.sound('whoosh', { at: 0.26, volume: 0.5, pitch: 0.92 });
    fx.sound('hiss', { at: 0.72, volume: 0.32, pitch: 1.08 });
    fx.sound('sweep', { at: 1.5, volume: 0.2, pitch: 1.15 });
    fx.feel({ at: 0.3, shake: 0.06 });
  },
});
