import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { cryoDoors, cryoHousing, cryoSpill } from '../../shapes/cryo-pod-opening.ts';

export default defineEffect({
  id: 'tech.cryo-pod-opening',
  title: 'Cryo pod opening',
  category: 'tech',
  use: 'Play at the centre of a sleeper capsule as its pressure doors part to reveal a character in cold light.',
  find: {
    en: ['pod opening with cold light', 'cryo capsule opens', 'stasis chamber release', 'sleeper pod waking up', 'icy airlock reveal', 'frost venting from a split hatch'],
    zh: ['冷冻舱开启', '休眠舱打开透出冷光', '低温舱解封', '冷气喷出', '太空舱苏醒'],
  },
  events: ['respawn', 'spawn'],
  timing: 'once', duration: 1.65, extent: 2.15, extentMax: 3.6,
  kind: 'glow', objects: ['cradle', 'doors'], elemental: true,
  params: {
    height: { default: 1.82, min: 1.28, max: 2.28, about: 'Half-height of the chamber drawing in world units.' },
    breadth: { default: 0.41, min: 0.34, max: 0.5, about: 'Width of the sealed capsule relative to its height.' },
    opening: { default: 0.81, min: 0.47, max: 0.94, about: 'Fraction of each pressure door that slides clear of the cradle.' },
    travel: { default: 0.5, min: 0.27, max: 0.76, about: 'Seconds for the two halves to reach their stops.' },
    brilliance: { default: 0.88, min: 0.32, max: 1, about: 'Strength of the light behind the seal and its first glint.' },
    frost: { default: 14, min: 4, max: 28, about: 'Ice flecks released from each side of the pod.' },
    pressure: { default: 1, min: 0.42, max: 1.42, about: 'Exit speed of air and ice from the lower vents.' },
  },
  variants: {
    quickRelease: { about: 'A narrow escape pod snaps open with a short, strong burst of ice.', speed: 1.36, params: { travel: 0.28, pressure: 1.4, breadth: 0.34, frost: 24 } },
    quarantine: { about: 'A violet containment pod opens just far enough to leak light.', colors: ['#a985ff', '#412981', '#ff789d', '#f7eeff'], params: { opening: 0.48, travel: 0.73, brilliance: 0.49, pressure: 0.58 } },
    deepFreeze: { about: 'A broad blue cryogenic vault vents a dense shower of frost.', colors: ['#56dfff', '#18468e', '#9cefff', '#edffff'], params: { breadth: 0.49, frost: 28, opening: 0.93, travel: 0.67 }, scale: 1.12 },
  },
  build(fx) {
    const { height, breadth, opening, travel, brilliance, frost, pressure } = fx.p as Record<'height' | 'breadth' | 'opening' | 'travel' | 'brilliance' | 'frost' | 'pressure', number>;
    const h = height * Math.sqrt(fx.intensity);
    const duration = 1.56;
    const unlock = 0.24;
    const size = keys([0, 0.78 * h], [0.1, h], [0.73, h], [0.81, 0.94 * h], [0.94, 0.35 * h], [1, 0]);
    const gap = (u: number) => {
      const t = clamp01((u * duration - unlock) / travel);
      return breadth * opening * t * t * (3 - 2 * t);
    };
    const charge = keys([0, 0], [0.15, 1], [0.24, 0.94], [0.66, 0.62], [1, 0]);
    const flash = keys([0, 0], [0.16, 0], [0.24, brilliance], [0.39, 0], [1, 0]);
    const podDepth = (u: number) => 0.72 * breadth * size(u);
    const doorStep = (u: number) => 0.14 + 0.14 * (gap(u) / Math.max(0.01, breadth * opening));
    // Thick recessed cradle housing with perimeter walls standing upright in space.
    const cradleStyle = { name: 'cradle', dur: duration, size, facing: 'upright' as const, color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const, p: { breadth } };
    fx.shape(cryoHousing, { ...cradleStyle, pos: u => [0, 0, -0.68 * podDepth(u)] });
    fx.shape(cryoHousing, { ...cradleStyle, pos: u => [0, 0, -0.36 * podDepth(u)] });
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'cradle', dur: duration, segments: 10, color: ['secondary', 'primary', 'secondary'], glow: 0.04,
        alpha: u => Math.min(1, size(u) / (0.2 * h)),
        width: u => 0.18 * size(u) * breadth,
        path: (s, u) => [side * (breadth - 0.04) * size(u), (-0.72 + s * (1.45 - breadth)) * size(u), -0.36 * podDepth(u)],
      });
    }
    fx.shape(cryoHousing, { ...cradleStyle, pos: u => [0, 0, -0.06 * podDepth(u)] });
    // Pressure doors slide apart in front of the glowing interior cavity; draw order keeps 2D spill on top.
    const doorStyle = { name: 'doors', dur: duration, size, facing: 'upright' as const, color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const, p: { breadth, gap, charge } };
    fx.shape(cryoDoors, { ...doorStyle, pos: u => [0, 0, (doorStep(u) - 0.1) * podDepth(u)] });
    fx.shape(cryoDoors, { ...doorStyle, pos: u => [0, 0, doorStep(u) * podDepth(u)] });
    fx.shape(cryoSpill, {
      name: 'light', dur: duration, size, facing: 'upright', pos: u => [0, 0, 0.02 * podDepth(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.65,
      p: { aperture: u => 0.014 + gap(u) * 0.9, power: u => brilliance * charge(u), glint: flash },
    });
    fx.light({ name: 'light', at: unlock, dur: 0.93, color: 'primary', radius: h * 1.21, intensity: u => brilliance * (1 - u) * (1 - u) });
    for (const side of [-1, 1]) {
      const vent = side * h * breadth * 0.92;
      const dir = side < 0 ? Math.PI : 0;
      fx.sprites({
        name: 'vapour', at: unlock, count: Math.round((3 + frost * 0.28) * fx.intensity), emit: 0.24, life: [0.38, 0.74],
        from: { shape: 'point', at: [vent, -0.49 * h] }, depthOffset: p => (p.r[3] - 0.42) * h * breadth * 1.4,
        sprite: 'puff', dir, spread: 0.34,
        speed: [h * pressure * 1.12, h * pressure * 1.86], gravity: 1.42, drag: 2.25,
        size: [h * 0.094, h * 0.16], sizeOver: keys([0, 0.18], [0.44, 1.1], [1, 0]),
        color: ['core', 'primary', 'secondary'], alphaOver: u => 0.68 * (1 - u * u), glow: 0.21,
      });
      fx.sprites({
        name: 'frost', at: unlock + 0.065, emit: travel * 0.54, count: Math.round(frost * fx.intensity), life: [0.36, 0.78],
        from: { shape: 'line', from: [vent, -0.44 * h], to: [vent, 0.43 * h] },
        depthOffset: p => (p.r[3] - 0.4) * h * breadth * 1.6, sprite: 'shard',
        dir: dir + side * 0.15, spread: 0.94, speed: [h * 1.02 * pressure, h * 2.16 * pressure], drag: 2.5, gravity: 2.5,
        size: [0.022 * h, 0.044 * h], aspect: [1.2, 2.15], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.64,
      });
    }
    fx.signal('open', unlock + travel);
    fx.feel({ at: unlock, shake: 0.065 });
    fx.sound('hit', { at: unlock, volume: 0.23, pitch: 0.78 });
    fx.sound('sweep', { at: unlock, volume: 0.42, pitch: 0.84 });
    fx.sound('sparkle', { at: unlock + travel, volume: 0.25, pitch: 1.23 });
  },
});
