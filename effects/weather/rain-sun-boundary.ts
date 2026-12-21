import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { dryShafts, rainShelf, sunSpokes } from '../../shapes/rain-sun-boundary.ts';

type Controls = 'split' | 'density' | 'slant' | 'length' | 'speed' | 'depth' | 'radius' | 'rays' | 'spread' | 'sunlight';

function build(fx: Fx<Controls>): void {
  const { split, density, slant, length, speed, depth, radius, rays, spread, sunlight } = fx.p as Record<Controls, number>;
  const wet = 5 + split;
  const dry = 5 - split;
  const height = 4.6;
  // Leave transparent margins around both halves, including the interior cut.
  const pad = 1.12;
  const phase = fx.rand.next() * TAU;
  const drift = (u: number) => phase + TAU * (fx.reduced ? 0 : u);
  const close = { size: keys([0, 1], [0.16, 0.91], [0.8, 0]) };
  const sunAt = [split + dry * 0.58, height * 0.52] as const;
  const sun = radius * Math.min(1, dry / 4.5);
  const flat = fx.look.solid > 0;
  const coarse = fx.look.theme.pixel > 0;
  fx.shape(dryShafts, {
    name: 'sunbeams', pos: [split + dry / 2, 0], size: [dry * pad / 2, height * pad],
    color: fx.recoloured('sunbeams') ? 'accent' : 'gold', color2: 'core', glow: 0.42,
    p: { drift, spread, strength: sunlight }, close,
  });
  fx.shape(rainShelf, {
    name: 'cloud', pos: [split - wet / 2, 0], size: [wet * pad / 2, height * pad],
    color: flat && !fx.recoloured('cloud') ? 'accent' : 'secondary',
    color2: flat && !fx.recoloured('cloud') ? 'core' : 'primary', color3: 'core', p: { drift, depth }, close,
  });

  // The two planes start at terminal speed. Overscan on the upwind side keeps
  // the boundary full; trim by the projected tips, not just the drop centre.
  const top = 0.6 * height;
  const bottom = Math.max(-0.8 * height, fx.look.floor?.y ?? -height);
  const gravity = fx.look.gravity;
  const slope = slant * (fx.reduced ? 0.3 : 1);
  const travel = Math.max(0, top - bottom);
  const margin = travel * Math.abs(slope);
  const span = wet + margin;
  const windward = split - wet / 2 - slope * travel / 2;
  const still = Math.abs(gravity) < 0.65 || fx.reduced;
  const ending = { size: keys([0, 1], [0.32, 0]) };
  for (const near of [false, true]) {
    const v = (near ? 15.5 : 10.8) * speed * (fx.reduced ? 0.26 : 1);
    const life = near && !still && speed >= 1 ? 0.5 : 1;
    const thickness = (near ? 0.088 : 0.062) * (coarse ? 0.73 : flat ? 0.9 : 1);
    const tail = length * (coarse ? 4.2 : flat ? 3.6 : 7.8);
    const nativeRain = flat && !fx.recoloured(near ? 'rain' : 'mist');
    const source = gravity < 0 ? bottom : top;
    const band = still ? travel : 0.32;
    const centre = still ? (top + bottom) / 2 : source;
    const rate = density * span * fx.intensity * (flat ? 0.72 : 1) * (near ? 9 : 11);
    fx.sprites({
      name: near ? 'rain' : 'mist', sprite: flat ? 'disc' : 'streak',
      from: { shape: 'box', at: [windward, centre], w: span, h: band },
      rate, life, dir: Math.atan2(-gravity, slope * gravity), spread: 0.018,
      speed: v * Math.abs(gravity) * Math.hypot(1, slope), drag: 4, gravity: [4 * v * slope, -4 * v],
      rot: 'velocity', size: [thickness * 0.78, thickness * 1.23], aspect: [tail * 0.74, tail * 1.18],
      color: nativeRain ? 'accent' : near ? ['primary', 'core', 'primary'] : ['secondary', 'primary'],
      glow: near ? 0.38 : 0.12, alpha: flat ? 1 : near ? 0.9 : 0.67,
      alphaOver: still ? fade(0.18, 0.28) : fade(0.04, 0.1), close: ending,
      each(p) {
        const dx = Math.min(split - p.x, p.x + 5);
        const dy = Math.min(top - p.y, p.y - bottom);
        const room = Math.min((dx - p.size) / Math.max(0.01, Math.abs(Math.cos(p.rot))),
          dy / Math.max(0.01, Math.abs(Math.sin(p.rot))));
        p.alpha *= clamp01(room / 0.16) * clamp01((p.x + 5) / 0.54);
        p.aspect = Math.max(0.01, Math.min(p.aspect, room / Math.max(0.001, p.size)));
      },
    });
  }
  fx.shape(sunSpokes, {
    name: 'rays', pos: sunAt, size: sun * 1.32,
    color: fx.recoloured('rays') ? 'accent' : 'gold', color2: 'core', glow: 0.54,
    p: { rays: 2 * Math.round(rays / 2), phase: u => 0.11 * Math.sin(drift(u)) }, close,
  });
  fx.shape(disc, {
    name: 'sun', pos: sunAt, size: sun * 0.93, color: fx.recoloured('sun') ? 'accent' : 'gold',
    color2: 'core', p: { radius: 0.5, hole: -0.25, bloom: sunlight }, glow: 0.48, close,
  });
  fx.sound('rain', { loop: true, volume: Math.min(0.9, 0.095 * wet * density) });
}

export default defineEffect({
  id: 'weather.rain-sun-boundary',
  title: 'Edge of a rain shower',
  category: 'weather',
  use: 'Centre on the edge of a passing shower to keep falling rain on the left and shafts of sunshine on the right.',
  find: {
    en: ['sharp boundary between rain sunshine', 'rain on one side sunshine on the other', 'edge of a rain shower', 'sunny rain divide', 'wall of rain', 'split weather'],
    zh: ['晴雨分界线', '一边下雨一边晴', '雨幕边缘', '阴晴交界', '阳光与阵雨'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop', duration: 2, release: 0.58, extent: 5.2,
  kind: 'drops', objects: ['sun', 'cloud'],
  params: {
    split: { default: 0, min: -1.65, max: 1.65, about: 'Horizontal position of the rain edge in units, positive for more rain.' },
    density: { default: 1, min: 0.48, max: 1.9, about: 'Number of drops in both planes of rain relative to a steady shower.' },
    slant: { default: -0.14, min: -0.44, max: 0.38, about: 'Sideways drift per unit of fall, positive to the right.' },
    length: { default: 1, min: 0.52, max: 1.65, about: 'Length of the trails behind the falling drops.' },
    speed: { default: 1, min: 0.77, max: 1.4, about: 'Fall speed relative to a summer shower.' },
    depth: { default: 1, min: 0.76, max: 1.24, about: 'Thickness of the cloud bank over the wet side.' },
    radius: { default: 1.48, min: 0.95, max: 1.84, about: 'Radius of the sun including its rays, fitted to the clear sky.' },
    rays: { default: 12, min: 8, max: 18, about: 'Number of sun rays rounded to pairs of short and long rays.' },
    spread: { default: 1, min: 0.63, max: 1.65, about: 'Angular spacing between shafts of sunshine.' },
    sunlight: { default: 1, min: 0.6, max: 1.32, about: 'Strength of the sun and breadth of the shafts of light.' },
  },
  variants: {
    clearing: { about: 'A retreating strip of drizzle beside a large radiant sun.', params: { split: -1.52, density: 0.58, length: 0.67, radius: 1.8, rays: 16 } },
    squall: { about: 'A dark bank of windblown rain leaves only a narrow sunny opening.', params: { split: 1.56, slant: -0.39, length: 1.5, density: 1.65, depth: 1.21, radius: 1.1 } },
    evening: { about: 'Violet rain beside long amber shafts for the last light of day.', colors: ['#839fee', '#523d89', '#ffab46', '#fff1bd'], params: { rays: 8, spread: 1.55, speed: 0.79, slant: 0.21 } },
  },
  build, reduced: build,
});
