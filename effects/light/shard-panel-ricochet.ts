import { defineEffect, ease, fall, type Fx } from '../../core/index.ts';
import { panelGlint, prismSplinter, reboundPanel } from '../../shapes/shard-panel-ricochet.ts';

const params = {
  spacing: { default: 1.05, min: 0.76, max: 1.3, about: 'Horizontal step between reflecting panels.' },
  height: { default: 0.87, min: 0.55, max: 1.18, about: 'Distance from the centre to each contact plane.' },
  panelSize: { default: 0.58, min: 0.38, max: 0.72, about: 'Half length of each bevelled panel.' },
  shardSize: { default: 0.32, min: 0.19, max: 0.43, about: 'Length from the shard centre to its point.' },
  beat: { default: 0.38, min: 0.34, max: 0.44, about: 'Seconds between consecutive panel strikes.' },
  tail: { default: 0.31, min: 0.14, max: 0.51, about: 'Seconds of the reflected path left glowing behind the shard.' },
  flare: { default: 0.77, min: 0.45, max: 1, about: 'Reach of the cross-shaped flash along the panel.' },
  sparks: { default: 7, min: 3, max: 13, about: 'Splinters shed by each reflection.' },
};

function ricochet(fx: Fx<keyof typeof params>, calm: boolean) {
  const { spacing, height, panelSize, shardSize, beat, tail, flare, sparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const first = 0.22;
  const last = first + 2 * beat;
  const end = last + 0.22;
  const finish = end + 0.22;
  const skew = Math.cos(fx.rand.angle()) * 0.09;
  const zSpan = spacing * 0.52;
  const points: [number, number, number][] = [
    [-1.58 * spacing, 0.16 * height, 0.72 * zSpan], [-spacing, -height, -zSpan], [skew, height, zSpan],
    [spacing, -height, -0.78 * zSpan], [1.58 * spacing, 0.16 * height, 0.72 * zSpan],
  ];
  const times = [0, first, first + beat, last, end];
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const envelope = (t: number) => ease.outCubic(clamp(t / 0.15)) * clamp((finish - t) / 0.32);

  for (let i = 1; i <= 3; i++) {
    const [x, y, z] = points[i]!;
    const sign = i === 2 ? -1 : 1;
    const at = times[i]!;
    const depth = panelSize * 0.27;
    const press = (t: number) => calm ? 0 : Math.sin(Math.PI * clamp((t - at) / 0.19)) * 0.07 * k;
    const pad = (u: number) => envelope(u * finish) * (1 + press(u * finish) * 1.6);
    const panelFacing: [number, number, number] = i === 1 ? [0.22, 0, 0.975] : i === 3 ? [-0.22, 0, 0.975] : [0, 0, 1];
    fx.shape(reboundPanel, {
      name: 'panels', dur: finish, pos: u => [x, y - sign * (depth * 0.8 + press(u * finish)), z], facing: panelFacing,
      size: [u => panelSize * pad(u), u => depth * pad(u)], rot: sign < 0 ? Math.PI : 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { hit: u => {
        const age = u * finish - at;
        return calm ? 0.65 * Math.sin(Math.PI * clamp(age / 0.34)) : age < 0 ? 0 : 1 - clamp(age / 0.25);
      } },
    });
    fx.sound('sparkle', { at, pitch: 0.82 + i * 0.18, volume: 0.38 });
  }

  // Clip each leg separately so the tail folds exactly at the striking rail, even after a second bounce.
  for (let i = 0; i < 4; i++) {
    const [x, y, z] = points[i]!;
    const dx = points[i + 1]![0] - x;
    const dy = points[i + 1]![1] - y;
    const dz = points[i + 1]![2] - z;
    const start = times[i]!;
    const leg = times[i + 1]! - start;
    const linger = Math.min(tail, i === 3 ? 0.1 : finish - times[i + 1]!);
    const dur = calm ? finish : leg + linger;
    fx.ribbon({
      name: 'wake', at: calm ? 0 : start, dur, segments: 12,
      path: s => [x + dx * s, y + dy * s, z + dz * s],
      head: u => calm ? 1 : clamp(u * dur / leg),
      tail: u => calm ? 0 : clamp((u * dur - linger) / leg),
      width: u => shardSize * k * (calm ? 0.31 * envelope(u * finish) : 0.54 * (1 - clamp((u * dur - leg) / linger))),
      taper: s => 0.28 + 0.72 * s, color: ['secondary', 'primary', 'accent'], glow: 0.45,
    });
  }

  for (let i = 1; i <= 3; i++) {
    const at = times[i];
    const sign = i === 2 ? -1 : 1;
    const [x, y, z] = points[i]!;
    const panelFacing: [number, number, number] = i === 1 ? [0.22, 0, 0.975] : i === 3 ? [-0.22, 0, 0.975] : [0, 0, 1];
    const flash = (u: number) => flare * k * (calm ? 0.58 * Math.sin(Math.PI * u) : (1 - u * u) * (1 - 0.55 * u));
    fx.shape(panelGlint, {
      name: 'flash', at, dur: calm ? 0.34 : 0.26, pos: [x, y, z], facing: panelFacing, size: [u => 1.22 * flash(u), u => 0.78 * flash(u)],
      color: 'primary', color2: 'core', glow: calm ? 0.1 : 0.65,
    });
    if (!calm) {
      fx.sprites({
        name: 'chips', sprite: 'shard', at, from: { shape: 'point', at: [x, y] }, count: sparks * fx.intensity,
        dir: sign * Math.PI / 2, spread: 2.7, speed: [1.4, 4.2], drag: 4, gravity: 3.5,
        life: [0.17, 0.34], size: [0.05, 0.085], aspect: [1.3, 2.4], sizeOver: fall(0.17),
        depthOffset: p => z + (p.r[3] - 0.5) * 1.1 * p.u,
        color: ['core', 'accent', 'primary'], glow: 0.48,
      });
    }
  }

  const segment = (t: number) => t < first ? 0 : t < first + beat ? 1 : t < last ? 2 : 3;
  const radius = (u: number) => shardSize * k * (calm ? envelope(u * finish) :
    ease.outCubic(clamp(u * end / 0.1)) * ease.outCubic(clamp((1 - u) * end / 0.15)));
  fx.shape(prismSplinter, {
    name: 'shard', dur: calm ? finish : end,
    pos: u => {
      if (calm) return [skew, height - shardSize * 0.6, zSpan];
      const t = u * end;
      const j = segment(t);
      const f = (t - times[j]!) / (times[j + 1]! - times[j]!);
      const [x, y, z] = points[j]!;
      return [x + (points[j + 1]![0] - x) * f, y + (points[j + 1]![1] - y) * f, z + (points[j + 1]![2] - z) * f];
    },
    facing: 'upright',
    size: [radius, u => radius(u) * 0.62],
    rot: u => {
      if (calm) return 0.35;
      const j = segment(u * end);
      return Math.atan2(points[j + 1]![1] - points[j]![1], points[j + 1]![0] - points[j]![0]);
    },
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.12,
  });
}

export default defineEffect({
  id: 'light.shard-panel-ricochet',
  title: 'Shard panel ricochet',
  category: 'light',
  use: 'Centre on a reflector puzzle or deflection combo to send a crystal bouncing between three panels that flash on contact.',
  find: {
    en: ['bouncing shard flashes panels', 'crystal ricochet', 'reflector pads', 'zigzag light trail', 'mirror panel hits'],
    zh: ['碎晶弹跳点亮面板', '晶片反弹', '折线光迹', '反射板闪光'],
  },
  events: ['bullet.impact', 'hit.light'],
  timing: 'once', duration: 1.6, extent: 2.04, extentMax: 2.55,
  kind: 'pathpulse', objects: ['panels'], elemental: true,
  params,
  variants: {
    pinball: { about: 'A tight golden ricochet with short tails and extra flying chips.', colors: ['#ffb320', '#bd411a', '#fff57a'], params: { spacing: 0.8, height: 0.6, tail: 0.15, beat: 0.34, sparks: 12 } },
    glacier: { about: 'A large blue ice crystal leaves long tracks over widely spaced reflectors.', colors: ['#53dfff', '#3355ce', '#bcfff9'], params: { spacing: 1.25, shardSize: 0.42, beat: 0.44, tail: 0.5 } },
    laser: { about: 'A thin pink beam skips between tall banks of mirrors without shedding chips.', colors: ['#ff488c', '#9025c8', '#ffce99'], parts: { chips: { off: true } }, params: { shardSize: 0.2, height: 1.17, flare: 0.96, panelSize: 0.41 } },
  },
  build(fx) { ricochet(fx, false); },
  reduced(fx) { ricochet(fx, true); },
});
