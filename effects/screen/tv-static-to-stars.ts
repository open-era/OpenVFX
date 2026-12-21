import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { channelSnow, starChannel } from '../../shapes/tv-static-to-stars.ts';

type Control = 'rows' | 'stretch' | 'refresh' | 'hold' | 'density' | 'size' | 'drift';

function tune(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { rows, stretch, refresh, hold, density, size, drift } = fx.p as Record<Control, number>;
    const seed = fx.rand.next();
    const strength = Math.min(1, Math.sqrt(fx.intensity)) * (calm ? 0.74 : 1);
    const clear = (u: number) => ease.smooth(clamp01((u - hold) / 0.34));
    const night = (u: number) => (calm ? 1 : ease.smooth(clamp01(u / 0.1))) * (1 - ease.smooth(clamp01((u - 0.77) / 0.2)));
    const reveal = (u: number) => strength * night(u) * (calm ? clear(u) : ease.smooth(clamp01((u - hold + 0.05) / 0.19)));
    const travel = (u: number) => calm ? 0 : drift * ease.smooth(clamp01((u - hold) / 0.68));
    const pulse = (u: number) => calm ? 0 : u * 8;
    fx.post(starChannel, {
      name: 'nightSky', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => strength * night(u), p: { depth: 0, seed, tint: Number(fx.recoloured('nightSky')) },
    });
    fx.post(starChannel, {
      name: 'stardust', color: 'primary', color2: 'accent', color3: 'core',
      alpha: u => 0.8 * reveal(u), p: { seed, depth: 2.8, density, size, travel, pulse },
    });
    fx.post(starChannel, {
      name: 'stars', color: 'accent', color2: 'primary', color3: 'core',
      alpha: reveal, p: { seed, depth: 1.1, density, size, travel, pulse },
    });
    const raster = {
      seed, rows: rows / Math.sqrt(fx.look.chunk), stretch, rate: calm ? 0 : refresh,
      opening: (u: number) => calm ? -0.25 : 1.6 * clear(u) - 0.25,
    };
    const noise = (u: number) => strength * night(u) * (calm ? 0.28 * (1 - clear(u)) : 1 - Math.pow(clear(u), 5));
    fx.post(channelSnow, {
      name: 'snow', color: 'primary', color2: 'secondary', color3: 'accent', flash: !calm,
      alpha: noise, p: { ...raster, tint: Number(fx.recoloured('snow')) },
    });
    fx.post(channelSnow, {
      name: 'tracking', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: noise, p: { ...raster, bars: 1 },
    });
    fx.sound('sweep', { volume: 0.26 });
    fx.sound('pop', { at: (hold + 0.16) * fx.duration, volume: 0.13 });
  };
}

export default defineEffect({
  id: 'screen.tv-static-to-stars',
  title: 'TV static clearing to stars',
  category: 'screen',
  use: 'Play across the screen when a lost television signal tunes into a starry sky instead of the broadcast.',
  find: {
    en: ['tv static clearing to stars', 'television snow reveals starfield', 'CRT noise to night sky', 'tuning into space', 'starry signal'],
    zh: ['电视雪花散开露出星空', '电视杂讯变星星', '噪点消退显出星海', '调频到太空'],
  },
  events: ['level.start'],
  timing: 'once', duration: 2.8, extent: 1, kind: 'wash', objects: [],
  params: {
    rows: { default: 120, min: 54, max: 190, about: 'Number of television scan lines across the height of the screen.' },
    stretch: { default: 1.55, min: 0.85, max: 3, about: 'Width of each fleck of static relative to its height.' },
    refresh: { default: 13, min: 5, max: 21, about: 'Fresh noise patterns per second before reception locks.' },
    hold: { default: 0.19, min: 0.1, max: 0.34, about: 'Fraction of the play before the first clear line opens.' },
    density: { default: 4.1, min: 2.7, max: 5.8, about: 'Star cells per unit of sky at each depth.' },
    size: { default: 1, min: 0.7, max: 1.45, about: 'Width of star points and the reach of their rays.' },
    drift: { default: 0.14, min: 0.04, max: 0.32, about: 'Distance the viewpoint advances into the sky after the signal clears.' },
  },
  variants: {
    deepSpace: { about: 'Fine static breaks early into a dense blue field for a flight into space.', colors: ['#479aff', '#3c247c', '#81eeff', '#fffaff'], params: { density: 5.7, rows: 180, hold: 0.12, drift: 0.3 } },
    oldSet: { about: 'Long amber streaks linger on an old receiver before a few large stars appear.', colors: ['#ffa745', '#7c3533', '#ffe397', '#fff8d9'], params: { density: 2.8, size: 1.35, rows: 60, stretch: 2.8, hold: 0.32 } },
    quietNight: { about: 'A slow reveal leaves a still sky of small stars without the rolling tracking lines.', speed: 0.72, parts: { tracking: { off: true } }, params: { refresh: 6, size: 0.74, drift: 0.04, stretch: 0.9 } },
  },
  build: tune(false),
  reduced: tune(true),
});
