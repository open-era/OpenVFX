import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { axleStar, struckWheel } from '../../shapes/wheel-flash.ts';

function strike(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, spokes, band, spoke, spin, size, sweep, count, reach, duration } = fx.p as Record<'radius' | 'spokes' | 'band' | 'spoke' | 'spin' | 'size' | 'sweep' | 'count' | 'reach' | 'duration', number>;
  const k = Math.sqrt(fx.intensity);
  const r = radius * k;
  const start = fx.rand.range(0, 1) * Math.PI * 2;
  const turn = calm ? 0 : spin;
  const angle = (u: number) => sweep * (calm ? 0.1 : 1) * ease.outCubic(u);
  const envelope = keys([0, 0.93], [0.08, 1.04], [0.22, 1], [0.62, 1], [0.89, 0.38], [1, 0]);
  // Stack tight upright wheel slices in Z so the spoked wheel reads as a solid 3D rim and hub.
  for (const z of [-0.09, -0.06, -0.03, 0, 0.03, 0.06, 0.09]) {
    fx.shape(struckWheel, {
      name: 'wheel', facing: 'upright', pos: u => [0, 0, z * r * envelope(u)],
      dur: 0.64, size: u => 1.08 * r * envelope(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        spokes: Math.round(spokes), spoke, band, turn: u => start + turn * ease.outCubic(u),
        glint: fall(0.07), bearing: u => angle(Math.min(1, u * 0.64 / duration)),
      },
    });
  }

  // Reflected light forks along the two shoulders of the rim after contact.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'rimLight', dur: 0.39, color: ['accent', 'primary', 'core'], glow: 0.85,
      width: u => band * r * 0.73 * (1 - u * u), taper: s => Math.sin(s * Math.PI) ** 0.6,
      path(s, u) {
        const a = angle(u) + side * (0.16 + (calm ? 0.7 : 2.35) * ease.outCubic(u)) * (s + u * (1 - s));
        const scale = envelope(u * 0.39 / 0.64);
        const dist = r * (1 - 0.38 * band) * scale;
        return [Math.cos(a) * dist, Math.sin(a) * dist, 0.1 * r * scale];
      },
    });
  }

  // Cut wedges of light fan out in a 3D cone from the contact face.
  const n = Math.max(2, Math.round(count * fx.intensity));
  for (let i = 0; i < n; i++) {
    const a = ((i + fx.rand.range(0, 1) * 0.65) / n - 0.5) * 3.45;
    const dx = Math.cos(a), dy = Math.sin(a);
    const dz = (i % 2 ? 1 : -1) * (0.35 + 0.45 * fx.rand.range(0, 1));
    const length = k * reach * (0.52 + 0.48 * fx.rand.range(0, 1)) * (calm ? 0.36 : 1);
    const width = k * (0.11 + 0.095 * fx.rand.range(0, 1));
    fx.ribbon({
      name: 'rays', dur: 0.23 + 0.18 * fx.rand.range(0, 1),
      color: i % 2 ? ['core', 'primary', 'secondary'] : ['core', 'accent', 'secondary'],
      glow: 0.9, width: u => width * (1 - u * u), taper: s => 1 - Math.abs(2 * s - 1),
      path(s, u) {
        const d = length * ((1 - s) * u * u + s * ease.outCubic(u));
        return [r * (1 - 0.4 * band) + dx * d, dy * d, dz * d];
      },
    });
  }

  const half = r + size * k * 1.06;
  const peak = keys([0, 0.43], [0.14, 1], [0.36, 0.74], [0.65, 0.34], [1, 0]);
  const offset = (u: number) => r * (1 - 0.4 * band) * envelope(u * duration / 0.64) / half;
  fx.shape(axleStar, {
    name: 'flash', facing: 'upright', pos: u => [0, 0, 0.108 * r * envelope(u * duration / 0.64)],
    dur: duration, size: half, color: 'core', color2: 'accent', color3: 'primary', glow: 0.72,
    p: {
      x: u => offset(u) * Math.cos(angle(u)), y: u => offset(u) * Math.sin(angle(u)),
      tilt: u => 0.19 + angle(u) * 0.45 + (calm ? 0 : 0.5 * u), soft: fx.look.edge,
      reach: u => size * k * peak(u) * (calm ? 0.68 : 1) / half,
    },
  });
  fx.feel({ shake: 0.11 });
  fx.sound('hit');
}

export default defineEffect({
  id: 'impact.wheel-flash',
  title: 'Wheel impact flash',
  category: 'impact',
  use: 'Place at the axle when a wheel strikes an obstacle, with the right rim pointing toward the contact.',
  find: {
    en: ['wheel impact light flash', 'wheel rim hit', 'spoked wheel collision', 'wagon wheel spark', 'axle jolt'],
    zh: ['车轮撞击闪光', '轮缘碰撞', '车轮火花', '轮辐反光'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 0.68, extent: 2.24, extentMax: 2.94,
  kind: 'glints', objects: ['wheel'], elemental: true,
  params: {
    radius: { default: 1.12, min: 0.8, max: 1.38, about: 'Radius from axle to tread.' },
    spokes: { default: 8, min: 5, max: 12, about: 'Number of spokes supporting the rim.' },
    band: { default: 0.18, min: 0.12, max: 0.27, about: 'Rim depth as a fraction of wheel radius.' },
    spoke: { default: 0.068, min: 0.04, max: 0.1, about: 'Half width of a spoke relative to the wheel.' },
    spin: { default: -0.82, min: -1.6, max: 1.6, about: 'Signed rotation of the wheel in radians as it settles.' },
    size: { default: 1.02, min: 0.65, max: 1.38, about: 'Length of the star’s longest point.' },
    duration: { default: 0.3, min: 0.2, max: 0.42, about: 'Seconds for the reflection to die away.' },
    sweep: { default: 0.09, min: -1.25, max: 1.25, about: 'Signed arc in radians travelled by the reflection.' },
    count: { default: 9, min: 4, max: 14, about: 'Number of streaks fanning out from the strike.' },
    reach: { default: 1.18, min: 0.7, max: 1.58, about: 'Reach of the longest impact streaks.' },
  },
  variants: {
    sunlitWood: {
      about: 'A golden reflection runs up the rim of a wooden wagon wheel in sunlight.',
      colors: { primary: '#ce823c', secondary: '#6d361e', accent: '#ffd367', core: '#fffbd7' },
      params: { spokes: 10, spoke: 0.055, spin: 1.15, sweep: 1.2, duration: 0.42, band: 0.2 },
      parts: { rays: { off: true } }, speed: 0.75, shake: 0,
    },
    steelCrash: {
      about: 'A broad steel rim kicks back behind a long shower of cold white rays.',
      colors: ['#8dabc7', '#344679', '#5ce3ff', '#edffff'],
      params: { spokes: 5, spoke: 0.1, band: 0.27, count: 14, reach: 1.54, size: 1.28, spin: 1.5 },
    },
    emberTap: {
      about: 'A small, fast wheel spits a few red streaks on a glancing hit.',
      colors: ['#ff692e', '#98293c', '#ffd540'], scale: 0.8, speed: 1.3,
      params: { count: 5, reach: 0.75, size: 0.72, spin: -1.5, sweep: -0.67, band: 0.13 },
    },
  },
  build(fx) { strike(fx, false); },
  reduced(fx) { strike(fx, true); },
});
