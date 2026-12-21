import { defineEffect, ease, fade, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rainFilledRut } from '../../shapes/rain-filled-ruts.ts';

export default defineEffect({
  id: 'weather.rain-filled-ruts',
  title: 'Rain fills dark tire tracks',
  category: 'weather',
  use: 'Place between two wheel paths on a muddy road as rain collects in the existing tread marks.',
  find: {
    en: ['rain fills dark tire tracks', 'rainwater pooling in wheel ruts', 'flooded tyre tracks', 'wet tread marks', 'puddles in muddy tracks'],
    zh: ['雨水积满车辙', '泥路轮胎印积水', '雨滴落入车辙', '湿车轮印'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3, extent: 2.8, extentMax: 3.25,
  kind: 'liquid', objects: ['tracks'], elemental: true,
  params: {
    spacing: { default: 2.05, min: 1.72, max: 2.55, about: 'Distance between the two wheel centres.' },
    width: { default: 1.05, min: 0.72, max: 1.25, about: 'Width of each tire impression at the middle of the road.' },
    tread: { default: 11, min: 7, max: 16, about: 'Number of staggered pairs of tread lugs along a track.' },
    fillTime: { default: 1.83, min: 0.9, max: 2.3, about: 'Seconds for isolated pools to join and cover the tread.' },
    level: { default: 0.77, min: 0.51, max: 0.96, about: 'Final water level relative to the outer ridge.' },
    rain: { default: 115, min: 45, max: 195, about: 'Number of streaks crossing the road during the shower.' },
    ripple: { default: 0.27, min: 0.16, max: 0.36, about: 'Outer radius of a raindrop wave on the standing water.' },
  },
  variants: {
    drizzle: { about: 'A light shower leaves shallow pools in narrow bicycle ruts.', params: { rain: 49, width: 0.74, level: 0.53, fillTime: 2.22, ripple: 0.17 } },
    downpour: { about: 'A sudden cloudburst fills both channels to the brim.', params: { rain: 192, level: 0.96, fillTime: 0.94, ripple: 0.35 }, colors: ['#50bbdc', '#22374c', '#a6ebff', '#e8ffff'] },
    tractor: { about: 'A wide pair of deep, coarse farm tire prints catches muddy runoff.', params: { width: 1.25, tread: 7, spacing: 2.52 }, parts: { tracks: { colors: ['#ac8756', '#543623', '#deb280'] } } },
  },
  build(fx) {
    const { spacing, width, tread, fillTime, level, rain, ripple } = fx.p as Record<'spacing' | 'width' | 'tread' | 'fillTime' | 'level' | 'rain' | 'ripple', number>;
    const drift = fx.rand.range(0.20, 0.29);
    const half = 1.65;
    const height = 2.57;
    const calm = fx.reduced;
    const hold = (u: number) => Math.min(1, u / 0.045, Math.max(0, (0.966 - u) / 0.22) ** 1.4);
    for (const side of [-1, 1]) {
      const x = side * spacing * 0.5;
      const grain = fx.rand.range(1, 12);
      const profile = { drift, side, span: width / (2 * half), tread, grain };
      fx.shape(rainFilledRut, {
        name: 'tracks', space: 'ground', size: [half, height], pos: [x, 0], dur: 3,
        color: 'secondary', color2: 'accent', color3: 'primary', glow: 0, alpha: hold, p: profile,
      });
      fx.shape(rainFilledRut, {
        name: 'water', space: 'ground', size: [half, height], pos: [x, 0], dur: 3,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: hold,
        p: { ...profile, water: 1, time: u => u * (calm ? 0.45 : 3),
          level: u => level * ease.out(Math.min(1, Math.max(0, (3 * u - 0.12) / fillTime))) },
      });
      const count = Math.ceil((calm ? 4 : 10) * Math.sqrt(fx.intensity));
      for (let i = 0; i < count; i++) {
        const y = fx.rand.range(-0.73, 0.73);
        const center = x + half * ((drift - side * 0.125) * y + 0.065 * (y * y - 0.4));
        const at = 0.48 + (i + fx.rand.next()) * 1.68 / count;
        const radius = ripple * fx.rand.range(0.73, 1.13) * (1 - y * 0.19);
        fx.shape(ring, {
          name: 'ripples', space: 'ground', at, dur: 0.39, pos: [center + fx.rand.range(-0.09, 0.09), y * height],
          size: [radius, radius * 0.68], color: 'core', color2: 'core', glow: 0.12,
          alpha: fade(0.07, 0.36), p: { radius: ramp(0.09, 0.88, ease.out), width: ramp(0.31, 0.11), bloom: 0 },
        });
      }
    }
    fx.sprites({
      name: 'rain', sprite: 'spark', count: rain * fx.intensity, emit: 2.15, life: [0.22, 0.33],
      from: { shape: 'box', w: spacing + width + 0.64, h: 2.66, at: [0.12, 0.96] },
      dir: Math.PI, speed: [0.56, 1.15], spread: 0.06, gravity: calm ? 12 : 36,
      size: [0.044, 0.066], aspect: calm ? 2 : [4.5, 6.8], sizeOver: fade(0.19, 0.16),
      color: ['accent', 'core', 'primary'], glow: 0.23,
    });
    fx.sound('rain', { volume: Math.min(0.85, rain / 240) });
  },
});
