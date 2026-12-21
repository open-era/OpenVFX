import { clamp01, defineEffect, type Vec2 } from '../../core/index.ts';
import { fiberCandle } from '../../shapes/candlelit-fibers.ts';

const tau = 2 * Math.PI;
const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Short wax pillar standing from -0.91 to -0.63 around the shared bundle pivot (base rests on y = 0).
const WAX_PROFILE: readonly Vec2[] = [
  [0.19, -0.91], [0.194, -0.88], [0.195, -0.68], [0.202, -0.642], [0.186, -0.63], [0, -0.63],
];

function flameProfile(flameH: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const r = i === 0 || i === 8 ? 0 : flameH * 0.34 * Math.sqrt(t) * (1 - t) * 1.85;
    pts.push([r, -0.59 + flameH * t]);
  }
  return pts;
}

export default defineEffect({
  id: 'light.candlelit-fibers', category: 'light', title: 'Candlelight climbing fibers',
  use: 'Place at the centre of a hanging bundle of threads to send flickering candlelight up each strand.',
  find: {
    en: ['flickering candlelight climbing fiber strands', 'candlelit threads', 'wick light travelling up fibres', 'shimmering silk filaments'],
    zh: ['烛光沿纤维向上闪烁', '烛火照亮丝线', '丝束上的流光', '烛光爬升'],
  },
  events: ['fire.burn'], timing: 'loop', duration: 3, release: 0.56,
  kind: 'pathpulse', objects: ['fibers', 'wax'], center: [0, 2.05], extent: 2.2, extentMax: 3.0,
  params: {
    radius: { default: 2.1, min: 1.4, max: 2.7, about: 'Half-height of the bundle and candle in units.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of separate strands catching the light.' },
    spread: { default: 0.66, min: 0.43, max: 0.76, about: 'Half-span of the loose ends relative to the radius.' },
    curl: { default: 0.105, min: 0.035, max: 0.16, about: 'Sideways bend of the loose filaments.' },
    thickness: { default: 0.016, min: 0.011, max: 0.024, about: 'Half-width of the yarn relative to the radius.' },
    reach: { default: 0.19, min: 0.11, max: 0.29, about: 'Length of the trailing reflection along each thread.' },
    climbs: { default: 2, min: 1, max: 3, about: 'Light crests passing each strand in three seconds.' },
    flame: { default: 0.38, min: 0.26, max: 0.48, about: 'Height of the flame relative to the radius.' },
    flicker: { default: 0.7, min: 0.15, max: 1, about: 'Strength of the draft that bends the flame and modulates the reflections.' },
  },
  variants: {
    votive: { about: 'A tall flame sends one lingering wave up three thick cords.', params: { count: 3, thickness: 0.024, flame: 0.47, climbs: 1, reach: 0.28, spread: 0.48 } },
    spunGold: { about: 'Fine amber silk spreads wide over a small hot wick.', colors: ['#d58037', '#733044', '#ffbf46', '#fff4ba'], params: { count: 8, thickness: 0.012, spread: 0.76, flame: 0.3, curl: 0.05 } },
    frost: { about: 'Pale blue light runs in short glints along rippled silver threads.', colors: ['#9ac8f2', '#454e99', '#4fe8ff', '#edfaff'], params: { curl: 0.16, reach: 0.12, flicker: 0.25, climbs: 3 }, speed: 0.85 },
  },
  build(fx) {
    const { radius, count, spread, curl, thickness, reach, climbs, flame, flicker } = fx.p as Record<
      'radius' | 'count' | 'spread' | 'curl' | 'thickness' | 'reach' | 'climbs' | 'flame' | 'flicker', number>;
    const k = Math.sqrt(fx.intensity);
    const scale = radius * k;
    const lift = 0.91 * scale;
    // Align both wax and flame mesh pivots with the shared shape pivot in the flat 30-degree projection.
    const away = (2 - Math.sqrt(3)) * lift;
    const planeZ = -away;
    const phase = fx.rand.range(0, tau);
    const seed = fx.rand.range(0, tau);
    const strandCount = Math.round(count);
    const climbCount = Math.round(climbs);
    const breath = (u: number) => flicker * (fx.reduced ? 0.12 * Math.sin(tau * u + phase) :
      0.51 * Math.sin(3 * tau * u + phase) + 0.31 * Math.sin(5 * tau * u - seed) + 0.18 * Math.sin(8 * tau * u + seed));
    const closeSize = (u: number) => Math.max(0, 1 - u * 1.25) ** 2;
    const closeAlpha = (u: number) => (closeSize(u) > 0.01 ? 1 : 0);
    const close = { size: closeSize };
    const ribbonClose = { size: closeSize, alpha: closeAlpha };
    const travel = (u: number) => fx.reduced ? 0.49 + 0.025 * Math.sin(tau * u) : climbCount * u;
    const source = { flame, breath, lean: (u: number) => 0.13 * breath(u) + (fx.reduced ? 0 : 0.055 * flicker * Math.sin(4 * tau * u + seed)) };

    // Turned wax pillar candle and flickering flame core sharing the exact bundle pivot (base stands at y = 0).
    fx.mesh({
      name: 'wax', pos: [0, away, lift], size: scale, variation: 0,
      geometry: { kind: 'lathe', profile: WAX_PROFILE, segments: 16 },
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.55, emissive: 0.12, fallback: 'none', close,
    });
    fx.shape(fiberCandle, {
      name: 'wax', facing: 'camera', pos: [0, lift, planeZ], size: scale,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0, p: source, close,
    });
    fx.mesh({
      name: 'flame', pos: [0, away, lift], size: scale, variation: 0,
      geometry: { kind: 'lathe', profile: flameProfile(flame), segments: 12 },
      color: 'gold', color2: 'accent', color3: 'core',
      rim: 0.9, emissive: 0.72, fallback: 'none', close,
    });
    fx.shape(fiberCandle, {
      name: 'flame', facing: 'camera', pos: [0, lift, planeZ], size: scale,
      color: 'gold', color2: 'accent', color3: 'core', glow: 0.38, p: { ...source, lit: 1 }, close,
    });

    // Separate undulating 3D fiber strands fanning around the candle in depth, each carrying climbing light crests.
    for (let i = 0; i < strandCount; i++) {
      const side = strandCount > 1 ? (2 * i) / (strandCount - 1) - 1 : 0;
      const p = seed + 2.4 * i;
      const foot = -0.58 + 0.06 * Math.abs(side) + (Math.abs(side) < 0.01 ? 0.54 : 0);
      const endY = 0.9 - 0.21 * side * side + 0.045 * Math.sin(p);
      const root = Math.sign(side) * (0.11 + 0.2 * Math.abs(side));
      const rootZ = Math.sin(i * 2.15 + seed) * 0.18;
      const fanZ = Math.sin(i * 2.15 + seed) * spread * 0.62;
      const lag = 0.17 * Math.abs(side) + 0.075 * Math.sin(p);
      const strandPoint = (t: number, u: number): [number, number, number] => {
        const s = clamp01(t);
        const curve = Math.sin(Math.PI * s);
        const mixT = smooth(0.02, 0.93, s);
        const sway = curl * curve * smooth(0.04, 0.4, s);
        const draft = fx.reduced ? 0 : curl * curve * 0.28 * Math.sin(tau * u + p);
        const x = root + (side * spread - root) * mixT + sway * (Math.sin(7.2 * s + 0.51 * side + seed) + 0.68 * Math.sin(9.3 * s + p)) + draft;
        const y = foot + (endY - foot) * s;
        const z = rootZ + (fanZ - rootZ) * mixT + sway * 0.72 * Math.cos(7.2 * s + p);
        return [x * scale, lift + y * scale, planeZ + z * scale];
      };
      const crestAt = (u: number) => (((travel(u) - lag) % 1) + 1) % 1;
      fx.ribbon({
        name: 'fibers', segments: 18,
        path: (s, u) => strandPoint(s, u),
        width: scale * thickness * 2.15,
        taper: (s) => 1 - 0.68 * smooth(0.84, 1, s),
        color: ['secondary', 'primary', 'accent'], glow: 0, close: ribbonClose,
      });
      fx.ribbon({
        name: 'reflections', segments: 10,
        path: (s, u) => strandPoint(s, u),
        tail: (u) => Math.max(0, crestAt(u) - reach * 1.15),
        head: (u) => Math.min(1, crestAt(u) + reach * 0.42),
        width: (u) => scale * thickness * 3.8 * (1 + 0.34 * breath(u)) * Math.sin(Math.PI * crestAt(u)) ** 0.5,
        taper: (s) => Math.sin(Math.PI * s) ** 0.65,
        alpha: (u) => (Math.sin(Math.PI * crestAt(u)) > 0.08 ? 1 : 0),
        color: ['accent', 'gold', 'core'], glow: 0.74, close: ribbonClose,
      });
    }
    fx.sound('whoosh', { volume: 0.1, pitch: 1.2 });
  },
});
