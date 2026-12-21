import { defineEffect, keys } from '../../core/index.ts';
import { skylineSwitch } from '../../shapes/skyline-switch.ts';

export default defineEffect({
  id: 'light.skyline-switch-on',
  title: 'Skyline lights up at once',
  category: 'light',
  use: 'Center on a waterfront district when power returns and all its buildings light up at once.',
  find: {
    en: ['skyline lighting up all together', 'city lights switch on at once', 'power restored across the city', 'synchronized skyscraper windows', 'waterfront skyline lights'],
    zh: ['城市天际线同时亮起', '全城来电', '楼群灯光齐亮', '万家灯火', '滨水夜景'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.6, extent: 3.1, extentMax: 3.8,
  kind: 'glow', objects: ['towers'],
  params: {
    radius: { default: 3, min: 2.2, max: 3.7, about: 'Half-width of the waterfront scene in units.' },
    count: { default: 9, min: 5, max: 12, about: 'Number of towers along the quay.' },
    height: { default: 0.88, min: 0.63, max: 0.97, about: 'Vertical scale of the tower profiles.' },
    floors: { default: 10, min: 6, max: 14, about: 'Office floors per unit of facade height.' },
    panes: { default: 0.63, min: 0.41, max: 0.84, about: 'Share of each office bay filled by glass.' },
    delay: { default: 0.33, min: 0.15, max: 0.55, about: 'Seconds in silhouette before the common power switch closes.' },
    depth: { default: 0.37, min: 0.18, max: 0.54, about: 'Length of the broken reflections below the quay.' },
  },
  variants: {
    harbour: { about: 'Low warehouses throw long gold reflections across the harbour.', colors: ['#ffbc51', '#30418e', '#fff8b5'], params: { count: 6, height: 0.65, depth: 0.54, panes: 0.82 } },
    downtown: { about: 'A packed high-rise district comes alive in electric pink and blue.', colors: ['#39eaff', '#5635ac', '#ff57c7'], params: { count: 12, height: 0.97, floors: 14, delay: 0.19 } },
    hilltop: { about: 'Five isolated towers light up without water below them.', params: { count: 5, floors: 7, panes: 0.46, delay: 0.5 }, parts: { reflections: { off: true } } },
  },
  build(fx) {
    const { radius, count, height, floors, panes, delay, depth } = fx.p as Record<
      'radius' | 'count' | 'height' | 'floors' | 'panes' | 'delay' | 'depth', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const profile = { towers: Math.round(count), height, decks: floors, panes, depth, key: fx.rand.range(1, 40) };
    const duration = 1.6;
    const close = keys([0, 1], [1.14, 1], [1.31, 0.86], [1.52, 0], [1.6, 0]);
    const lit = { at: delay, dur: duration - delay, size: (u: number) => size * close(delay + u * (duration - delay)) };
    const surge = (u: number) => Math.max(0, 1 - u * 4.8) ** 2;
    fx.shape(skylineSwitch, {
      name: 'towers', dur: duration, size: u => size * close(u * duration), color: 'secondary', color2: 'primary',
      p: { ...profile, pass: 0 },
    });
    fx.shape(skylineSwitch, {
      name: 'windows', ...lit, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.58,
      p: { ...profile, pass: 2, surge },
    });
    fx.shape(skylineSwitch, {
      name: 'beacons', ...lit, color: 'accent', color2: 'core', glow: 0.85,
      p: { ...profile, pass: 1, surge },
    });
    fx.shape(skylineSwitch, {
      name: 'reflections', ...lit, color: 'secondary', color2: 'accent', glow: 0.34,
      p: { ...profile, pass: 3, surge },
    });
    fx.signal('power', delay);
    fx.sound('hit', { at: delay, volume: 0.32, pitch: 1.45 });
  },
});
