import { clamp01, defineEffect, ease, lerp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ironNail, nailMagnet } from '../../shapes/iron-nails-leap-to-magnet.ts';

type Param = 'count' | 'length' | 'spread' | 'reach' | 'magnetSize' | 'stagger' | 'fan' | 'gauge';

function build(fx: Fx<Param>): void {
  const { count, length, spread, reach, magnetSize, stagger, fan, gauge } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const n = Math.min(10, Math.max(2, Math.round(count * Math.sqrt(fx.intensity))));
  const pole = 0.48 * magnetSize;
  const scale = (u: number): number => 1 - ease.smooth(clamp01((u - 0.75) / 0.21));
  const enter = (u: number): number => ease.outCubic(clamp01(u / 0.11));
  const first = 0.56;
  const last = first + stagger;

  // Paired flux curves tighten towards the pole faces before the last nail lands.
  for (let j = 0; j < 3; j++) {
    const depth = (0.29 + 0.19 * j) * reach;
    fx.ribbon({
      name: 'field', at: 0.08 + 0.055 * j, dur: last - 0.055 * j, segments: 30,
      path: (s, u) => {
        const a = Math.PI * s;
        const bow = (calm ? 0.7 : 1 - 0.56 * ease.in(u)) * depth;
        return [-Math.cos(a) * (pole + 0.23 * bow * Math.sin(a)), -bow * Math.sin(a)];
      },
      taper: s => 0.25 + 0.75 * Math.sin(Math.PI * s),
      width: u => (0.036 + 0.018 * j) * Math.sin(Math.PI * u) * magnetSize,
      color: ['primary', 'accent', 'secondary'], glow: 0.43,
    });
  }
  fx.shape(nailMagnet, {
    name: 'magnet', dur: fx.duration,
    pos: u => [0, 0.72 * magnetSize * scale(u)],
    size: u => magnetSize * scale(u) * (0.76 + 0.24 * enter(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    p: { shine: u => calm ? -0.4 : lerp(-1.3, 1.3, ease.smooth(clamp01((u - 0.2) / 0.54))) },
  });

  const contacts: { x: number; side: number; hit: number }[] = [];
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rank = Math.floor(i / 2);
    const perSide = Math.ceil((n - i % 2) / 2);
    const lane = perSide === 1 ? 0 : 2 * rank / (perSide - 1) - 1;
    const size = 0.55 * length * fx.rand.range(0.9, 1.05);
    const x = side * (pole + lane * 0.155 * magnetSize);
    // Leave a gap between the two innermost points even on a narrow magnet.
    const inward = Math.asin(Math.min(0.95, 0.78 * Math.abs(x) / (1.77 * size)));
    const tilt = side * Math.max(-inward, 0.15 + lane * fan + fx.rand.range(-0.075, 0.075));
    const loose = side * fx.rand.range(1.12, 1.9) * (rank % 2 ? -1 : 1);
    const sx = side * spread * (0.58 + 0.32 * lane + fx.rand.range(-0.025, 0.025));
    const sy = -reach * (0.76 + 0.22 * (rank % 2) + fx.rand.range(-0.035, 0.035));
    const hit = first + stagger * i / (n - 1);
    const flight = fx.rand.range(0.34, 0.46);
    const progress = (u: number): number => clamp01(1 + (u * fx.duration - hit) / flight);
    const angle = (u: number): number => {
      const t = progress(u);
      const settle = clamp01((u * fx.duration - hit) / 0.21);
      if (calm) return tilt + 0.1 * side * (1 - t);
      return lerp(loose, tilt, ease.smooth(t)) + side * 0.21 * Math.sin(9 * settle) * (1 - settle) ** 2;
    };
    // Rotate about the head after contact, then shrink the whole assembly as one.
    const position = (u: number): Vec2 => {
      const a = angle(u);
      const t = progress(u);
      const pull = calm ? 0.8 + 0.2 * ease.smooth(t) : ease.in(t);
      const bow = calm ? 0 : side * Math.sin(Math.PI * t) * 0.23 * spread;
      const anchor = 0.83 * size;
      return [scale(u) * (lerp(sx, x + anchor * Math.sin(a), pull) + bow),
        scale(u) * lerp(sy, -anchor * Math.cos(a), pull)];
    };
    fx.shape(ironNail, {
      name: 'nails', dur: fx.duration, pos: position, rot: angle,
      size: u => size * scale(u) * enter(u), p: { gauge },
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.07,
    });
    if (!calm) contacts.push({ x, side, hit });
    fx.sound('hit', { at: hit, pitch: 1.35 + 0.4 * (i % 3), volume: 0.5 / Math.sqrt(n) });
  }
  // Keep the contact flecks in one foreground batch above the nail heads.
  for (const { x, side, hit } of contacts) {
    fx.sprites({
      name: 'contactSparks', at: hit, from: { shape: 'point', at: [x, 0] },
      sprite: 'spark', count: 4 * fx.intensity, life: [0.1, 0.18],
      dir: side < 0 ? Math.PI + 0.24 : -0.24, spread: 1.55, speed: [2.1, 4.3], drag: 3, gravity: 3,
      size: [0.045 * length, 0.071 * length], aspect: [1.6, 2.9], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'primary'], glow: 0.65,
    });
  }
  fx.sound('charge', { at: 0.09, pitch: 1.36, volume: 0.22 });
  fx.signal('attached', last);
}

export default defineEffect({
  id: 'ambient.iron-nails-leap-to-magnet', category: 'ambient', title: 'Iron nails leap to magnet',
  use: 'Place between the poles of a horseshoe magnet as scattered iron nails turn head first, jump up and stick.',
  find: {
    en: ['iron nails leap to magnet', 'magnetic attraction', 'horseshoe magnet', 'loose nails snap to poles', 'metal pickup'],
    zh: ['磁铁吸铁钉', '铁钉跳起吸附', '马蹄形磁铁', '磁力吸引', '金属拾取'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.56, extent: 2.43, extentMax: 3.05,
  kind: 'debris', objects: ['magnet'],
  params: {
    count: { default: 6, min: 2, max: 10, about: 'Number of loose iron nails.' },
    length: { default: 0.94, min: 0.64, max: 1.19, about: 'Length of each nail in units.' },
    spread: { default: 1.86, min: 1.15, max: 2.38, about: 'Half span of the loose pile.' },
    reach: { default: 1.86, min: 1.35, max: 2.32, about: 'Distance below the pole faces where the nails start.' },
    magnetSize: { default: 1.39, min: 1.06, max: 1.72, about: 'Size of the horseshoe and spacing of its poles.' },
    stagger: { default: 0.39, min: 0.12, max: 0.55, about: 'Seconds between the first and last click.' },
    fan: { default: 0.56, min: 0.22, max: 0.86, about: 'Angle in radians the nails fan out on either side of a pole.' },
    gauge: { default: 0.151, min: 0.105, max: 0.19, about: 'Shank thickness as a fraction of nail length.' },
  },
  variants: {
    tacks: { about: 'A quick rattle of short brass tacks for a workbench pickup.', speed: 1.3,
      colors: ['#ba4532', '#463043', '#edac45', '#fff2c0'], params: { length: 0.65, count: 10, gauge: 0.15, stagger: 0.21 } },
    spikes: { about: 'Four long heavy spikes snap onto a large industrial magnet.',
      colors: ['#e7a22f', '#303958', '#96bed9', '#efffff'], params: { count: 4, length: 1.18, magnetSize: 1.68, fan: 0.38 } },
    instant: { about: 'A compact blue magnet grabs nearby nails almost simultaneously.',
      colors: ['#336eff', '#272356', '#66e6ec', '#e7fcff'], params: { reach: 1.4, stagger: 0.12, spread: 1.25, magnetSize: 1.1 }, speed: 1.48 },
    rods: { about: 'Long thin plain steel rods rise straight up in a narrow column and hang from a slim magnet.', speed: 0.85,
      colors: ['#8291a0', '#2f3944', '#b6c4d3', '#f2f7fc'],
      params: { count: 6, length: 1.19, spread: 1.15, reach: 2.0, magnetSize: 1.06, stagger: 0.32, fan: 0.22, gauge: 0.105 } },
  },
  build, reduced: build,
});
