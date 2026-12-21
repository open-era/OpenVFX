import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { floodBanks, floodBasin, floodBeacon, floodGauge } from '../../shapes/water-rising-flood-mark.ts';

type Controls = 'span' | 'ridge' | 'target' | 'riseTime' | 'swell' | 'crests' | 'foam' | 'markSize';

function flood(fx: Fx<Controls>, calm: boolean) {
  const { span, ridge, target, riseTime, swell, crests, foam, markSize } = fx.p;
  const offset = fx.rand.next() * TAU;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const scale = (u: number) => k * ease.smooth(Math.max(0, Math.min(1, u / 0.10, (0.985 - u) / 0.17)));
  const size = (u: number) => 0.72 * span * scale(u);
  const bed = 0.68;
  const centre = (u: number): [number, number] => [0, bed * size(u)];
  const rise = (u: number) => ease.smooth(Math.min(1, u / riseTime));
  const level = (u: number) => target + 0.045 - (1 - rise(u)) * (calm ? 0.34 : target + 0.59);
  const pulse = (u: number) => 0.52 + 0.48 * Math.cos((u - riseTime) * TAU * (calm ? 1 : 3));
  const power = (u: number) => 0.35 + 0.35 * rise(u) + 0.3 * pulse(u);

  const phase = (u: number) => offset + u * (calm ? 2 : 10);
  const amplitude = swell * (calm ? 0.3 : 1);
  const waves = crests * Math.PI;
  const surface = (u: number, x: number, z: number) => {
    const a = x * waves + phase(u) + 3 * z;
    return level(u) + amplitude * (Math.sin(a) + 0.48 * Math.sin(1.83 * a - 2.5 * phase(u) + 0.7));
  };

  fx.shape(disc, {
    name: 'flood', space: 'ground', dur, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    size: [size, u => size(u) * (0.30 + 0.13 * rise(u))], p: { radius: 0.94, bloom: 0 },
  });
  // Crags along the two shores, with the tallest outcrops toward the back.
  for (const side of [-1, 1]) {
    for (const [x, away, height] of [[0.63, 0.23, 0.75], [0.68, -0.04, 0.5], [0.73, -0.25, 0.21]] as const) {
      fx.mesh({
        name: 'valley', geometry: 'spikes', dur, fallback: 'none',
        color: 'secondary', color2: 'accent', color3: 'primary', emissive: 0, rim: 0.16,
        radius: u => size(u) * Math.hypot(x, away), rot: Math.atan2(away, side * x),
        size: u => size(u) * (bed + height * ridge * (side > 0 ? 0.88 : 1)),
      });
    }
  }
  fx.shape(floodBanks, {
    name: 'valley', dur, size, pos: centre, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
    p: { ridge },
  });
  fx.mesh({
    name: 'gauge', geometry: 'column', dur, fallback: 'none',
    size: u => size(u) * (bed + target) * 0.51,
    color: 'secondary', color2: 'accent', color3: 'core', emissive: 0, rim: 0.12,
  });
  fx.shape(floodGauge, {
    name: 'gauge', dur, size, pos: centre, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
    p: { target },
  });
  fx.shape(floodBasin, {
    name: 'flood', dur, size, pos: centre, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.03,
    p: { level, phase, swell: amplitude, waves, foam },
  });
  // Foam breaking around the post follows the same wave profile as the cutaway.
  fx.sprites({
    name: 'flood', sprite: 'disc', count: 42, life: dur, size: foam, alphaOver: 1,
    from: { shape: 'point' }, drag: 12,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: span * foam * 0.5 } },
    color: ['primary', 'accent'], glow: 0.12,
    each(p) {
      const s = size(p.u);
      const x = (p.r[0] - 0.5) * 1.04;
      const z = (0.05 + 0.20 * p.r[1]) * (1 - x * x);
      p.x += s * x;
      p.y += s * (bed + surface(p.u, x, z) - foam * p.r[2]);
      p.z += s * z;
      p.size = s * foam * (0.24 + 0.36 * p.r[3]);
      p.aspect = 2.7;
    },
  });
  fx.shape(floodBeacon, {
    name: 'mark', dur, size: u => size(u) * markSize * 1.55 * (0.84 + 0.16 * power(u)),
    pos: u => [0, size(u) * (bed + target)], color: 'accent', color2: 'core', color3: 'secondary', glow: 0.24,
    p: { power },
  });
  fx.sound('rain', { at: 0.04, volume: 0.33, pitch: 0.76 });
  fx.sound('rise', { at: dur * riseTime * 0.32, volume: 0.27, pitch: 0.69 });
  fx.sound('sparkle', { at: dur * riseTime, volume: 0.27, pitch: 1.16 });
}

export default defineEffect({
  id: 'water.rising-flood-mark',
  title: 'Rising flood with glowing mark',
  category: 'water',
  use: 'Place at the centre of a valley to warn as floodwater climbs a graduated post and reaches its glowing high-water mark.',
  find: {
    en: ['rising flood water glowing mark', 'high water warning', 'river level gauge', 'valley fills with water', 'flood stage beacon'],
    zh: ['洪水上涨发光标记', '水位警戒线', '河谷涨水', '发光水位尺'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.8, extent: 2.6, extentMax: 4.5,
  kind: 'liquid', objects: ['valley', 'gauge'], elemental: true,
  params: {
    span: { default: 2.6, min: 1.8, max: 3.2, about: 'Half-width of the flood basin in game units.' },
    ridge: { default: 1, min: 0.68, max: 1.18, about: 'Height of the rocky banks above the river.' },
    target: { default: 0.23, min: 0.04, max: 0.43, about: 'Height of the warning line above the valley centre as a fraction of span.' },
    riseTime: { default: 0.7, min: 0.44, max: 0.81, about: 'Fraction of the play before the water crests at the mark.' },
    swell: { default: 0.045, min: 0.012, max: 0.10, about: 'Height of the crossing waves relative to the basin.' },
    crests: { default: 3.6, min: 1.6, max: 6.5, about: 'Number of rolling crests across the valley.' },
    foam: { default: 0.034, min: 0.017, max: 0.069, about: 'Thickness of the froth on the waterline.' },
    markSize: { default: 0.37, min: 0.24, max: 0.54, about: 'Reach of the glowing diamond and its level bars.' },
  },
  variants: {
    darkValley: {
      about: 'Dark water floods a moonlit mountain valley without the warning post or beacon.',
      colors: { primary: '#195179', secondary: '#0b193d', accent: '#7e91b9', core: '#8abacf' },
      parts: { gauge: { off: true }, mark: { off: true }, valley: { colors: ['#687999', '#ac90b8', '#d5daed'] } },
      params: { ridge: 1.16, target: 0.32, swell: 0.065, foam: 0.022, riseTime: 0.78 },
    },
    flashFlood: {
      about: 'A fast muddy torrent boils past a broad amber hazard light.',
      speed: 1.45, colors: ['#de8953', '#683037', '#ffb000', '#fff2be'],
      params: { riseTime: 0.46, swell: 0.094, crests: 5.4, foam: 0.06, markSize: 0.51 },
    },
    reservoir: {
      about: 'A still turquoise reservoir rises slowly against a solitary gauge without the banks.',
      speed: 0.82, colors: ['#42ddc0', '#145384', '#ff4270', '#e0ffff'],
      parts: { valley: { off: true } }, params: { target: 0.1, swell: 0.014, crests: 2, markSize: 0.27 },
    },
  },
  build(fx) { flood(fx, false); },
  reduced(fx) { flood(fx, true); },
});
