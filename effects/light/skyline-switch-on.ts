import { defineEffect, keys } from '../../core/index.ts';
import { skylineSwitch } from '../../shapes/skyline-switch.ts';

/** Same 32-bit hash as `skylineHash` in the shape shader, where the towers' solids are built to match its profiles. */
function skylineHash(a: number, b: number, c: number): number {
  const mul = (x: number, y: number): number => Math.imul(x, y) >>> 0;
  let x = (mul(Math.trunc(a) + 1009, 2654435761) + mul(Math.trunc(b) + 1009, 2246822519) +
    mul(Math.trunc(c) + 1009, 3266489917)) >>> 0;
  x = (x ^ (x >>> 15)) >>> 0;
  x = Math.imul(x, 2246822519) >>> 0;
  x = (x ^ (x >>> 13)) >>> 0;
  x = Math.imul(x, 374761393) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return (x >>> 8) / 16777216;
}

const MAST = 0.008;
/** Width of the facade shader's antialiased edge, in facade units: the solid sits this far inside it. */
const EDGE = 0.016;

/** One tower's silhouette in the shape's facade coordinates (up from the quay at 0), ready to extrude. */
function towerOutline(i: number, towers: number, height: number, key: number): [number, number][] {
  const pitch = 1.76 / towers;
  const seed = skylineHash(i, key, 0);
  const style = skylineHash(i, key, 7);
  const center = Math.abs((i + 0.5) / towers - 0.5) * 2;
  const h = Math.min(1.06, (0.32 + 0.44 * seed + 0.37 * (1 - center) + 0.12 * (i % 2)) * height);
  const w0 = pitch * (0.39 + 0.085 * style);
  const w = Math.max(MAST + 0.01, w0 - EDGE);
  const spire = style >= 0.55 ? 1 : 0;
  const cx = -0.88 + (i + 0.5) * pitch;
  const lw = Math.max(MAST + 0.004, (0.42 + 0.35 * style) * w0 - EDGE);
  const cap = h + 0.035 + 0.035 * spire;
  const top = h + 0.035 + 0.145 * spire;
  const local: [number, number][] = spire
    ? [[-w, 0], [w, 0], [w, h], [lw, h], [lw, cap], [MAST, cap], [MAST, top],
      [-MAST, top], [-MAST, cap], [-lw, cap], [-lw, h], [-w, h]]
    : [[-w, 0], [w, 0], [w, h], [lw, h], [lw, cap], [-lw, cap], [-lw, h], [-w, h]];
  return local.map(([x, y]) => [x + cx, y - 0.41] as [number, number]);
}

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
  timing: 'once', duration: 1.6, extent: 3.3, extentMax: 5.3,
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
    matchedNotches: {
      about: 'A close, low row of even tower tops and their roof lamps all flare alight in the same instant, like matched tally notches glowing together.',
      colors: ['#fff3c4', '#20325e', '#ff6b4a'],
      glow: 1.4,
      params: { count: 12, height: 0.63, floors: 6, panes: 0.84, delay: 0.22, depth: 0.18 },
      parts: { beacons: { glow: 1.35 }, windows: { glow: 1.1 } },
    },
  },
  build(fx) {
    const { radius, count, height, floors, panes, delay, depth } = fx.p as Record<
      'radius' | 'count' | 'height' | 'floors' | 'panes' | 'delay' | 'depth', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const towers = Math.round(count);
    const key = Math.floor(fx.rand.range(1, 40));
    const profile = { towers, height, decks: floors, panes, depth, key };
    const duration = 1.6;
    const close = keys([0, 1], [1.14, 1], [1.31, 0.86], [1.52, 0], [1.6, 0]);
    const lit = { at: delay, dur: duration - delay, size: (u: number) => size * close(delay + u * (duration - delay)) };
    const towerSize = (u: number) => size * close(u * duration);
    const thickness = (1.76 / towers) * 1.2;
    const plane = (sizeAt: (u: number) => number, ahead: number) =>
      (u: number): [number, number, number] => [0, 0, sizeAt(u) * (thickness / 2) + ahead];
    const surge = (u: number) => Math.max(0, 1 - u * 4.8) ** 2;
    fx.shape(skylineSwitch, {
      name: 'reflections', facing: 'floor', pos: (u: number) => [0, -0.41 * lit.size(u), 0], ...lit, color: 'secondary', color2: 'accent', glow: 0.34,
      p: { ...profile, shift: 0, pass: 3, surge },
    });
    for (let i = 0; i < towers; i++) {
      fx.mesh({
        name: 'towers', dur: duration, size: towerSize,
        geometry: { kind: 'extrude', outline: towerOutline(i, towers, height, key), depth: thickness },
        color: 'secondary', color2: 'primary', color3: 'primary', rim: 0.35, emissive: 0.2, fallback: 'none',
      });
    }
    fx.shape(skylineSwitch, {
      name: 'towers', dur: duration, size: towerSize, color: 'secondary', color2: 'primary', glow: 0,
      pos: plane(towerSize, 0.008), facing: 'upright',
      p: { ...profile, pass: 0 },
    });
    fx.shape(skylineSwitch, {
      name: 'windows', ...lit, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.58,
      pos: plane(lit.size, 0.012), facing: 'upright',
      p: { ...profile, pass: 2, surge },
    });
    fx.shape(skylineSwitch, {
      name: 'beacons', ...lit, color: 'accent', color2: 'core', glow: 0.85,
      pos: plane(lit.size, 0.016), facing: 'upright',
      p: { ...profile, pass: 1, surge },
    });
    fx.signal('power', delay);
    fx.sound('hit', { at: delay, volume: 0.32, pitch: 1.45 });
  },
});
