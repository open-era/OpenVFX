import { clamp01, defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { pendantPool, pendantShade, reachingLeaf } from '../../shapes/lampward-leaves.ts';

function smooth(x: number) {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'nature.lampward-leaves', category: 'nature', title: 'Leaves turning toward a warm lamp',
  use: 'Place at the centre of a greenhouse sprout when a grow lamp switches on and the leaves reach for it.',
  find: {
    en: ['leaves turning toward warm lamp', 'plant bends toward light', 'phototropism', 'grow light wakes a seedling', 'leaves following lamplight'],
    zh: ['叶子转向暖灯', '植物向光性', '枝叶朝向灯光', '生长灯唤醒幼苗'],
  },
  events: ['spawn'], kind: 'sweep', objects: ['lamp'],
  timing: 'once', duration: 3, extent: 2.36, extentMax: 2.85,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of leaves that turn in succession.' },
    reach: { default: 1.26, min: 0.88, max: 1.52, about: 'How far the outer stalks fan out from the root.' },
    length: { default: 1.03, min: 0.78, max: 1.25, about: 'Length of the leaf blades before foreshortening.' },
    breadth: { default: 0.46, min: 0.31, max: 0.57, about: 'Fullness of each blade around the central rib.' },
    response: { default: 0.41, min: 0.26, max: 0.53, about: 'Fraction of the play each leaf takes to face the bulb.' },
    offset: { default: 0.42, min: -0.84, max: 0.84, about: 'Horizontal position of the hanging lamp relative to the root.' },
    shade: { default: 0.65, min: 0.45, max: 0.87, about: 'Size of the shade and its exposed bulb.' },
    spread: { default: 0.74, min: 0.38, max: 0.86, about: 'Width of the pool of warm light beneath the bulb.' },
  },
  variants: {
    seedling: { about: 'Three broad young leaves cup a low amber glow.', params: { count: 3, reach: 0.89, breadth: 0.56, offset: 0.1, shade: 0.48 }, scale: 0.8 },
    moonGarden: { about: 'Slender silver foliage turns slowly toward a cool light on the left.', colors: ['#7dded0', '#375c9a', '#c5baff', '#fcffff'], params: { offset: -0.8, response: 0.53, breadth: 0.32, spread: 0.5 }, speed: 0.8 },
    sunRoom: { about: 'A wide fan of seven leaves springs up under a broad golden shade.', params: { count: 7, reach: 1.5, shade: 0.85, response: 0.27, spread: 0.85 }, parts: { leaves: { colors: ['#7fc445', '#156553', '#ffe692'] } } },
  },
  build(fx) {
    const { count, reach, length, breadth, response, offset, shade, spread } = fx.p as Record<
      'count' | 'reach' | 'length' | 'breadth' | 'response' | 'offset' | 'shade' | 'spread', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const calm = fx.reduced;
    const show = (u: number) => smooth(u / 0.11) * smooth((0.985 - u) / 0.15);
    const power = (u: number) => smooth((u - 0.08) / 0.13) * smooth((0.91 - u) / 0.17);
    const lampX = k * offset;
    const lampY = 1.17 * k;
    const lightY = lampY - k * shade * 0.22;
    const warm = fx.recoloured('light') ? 'primary' : 'gold';
    // 3D-first: the pendant hangs in front of the plant at its own depth, turned a little about
    // the vertical, and the light cone below it stands in the same plane behind the shade.
    // The leaves stand upright in space in a cupped fan: outer blades recede, inner blades come
    // toward the viewer and every blade turns inward toward the lamp, with the stems arcing out
    // to meet them in depth. Flat hosts ignore z and facing and project the original drawing.
    const LAMP_YAW = 0.3;
    const lampZ = 0.58 * k;
    const lampFace: Vec3 = [Math.sin(LAMP_YAW), 0, Math.cos(LAMP_YAW)];
    fx.shape(pendantPool, { name: 'light', dur: 2.86, color: warm, color2: 'accent', glow: 0.52,
      size: [u => 1.68 * k * power(u), u => 1.2 * k * power(u)],
      pos: u => [lampX, lightY - 1.1 * k * power(u), lampZ - 0.07 * k], facing: lampFace, p: { spread },
      alpha: fx.look.solid ? 1 : 0.68 });
    fx.shape(pendantShade, { name: 'lamp', dur: 2.86, pos: [lampX, lampY, lampZ], facing: lampFace,
      size: [u => k * shade * show(u), u => k * 0.98 * show(u)],
      color: 'secondary', color2: fx.recoloured('lamp') ? 'accent' : 'gold', color3: 'core', p: { power, height: 0.98 / shade } });

    for (let i = 0; i < n; i++) {
      const side = 2 * i / (n - 1) - 1;
      const sign = side < 0 || (side === 0 && offset >= 0) ? -1 : 1;
      const x = k * (reach * side * (1 + 0.065 * Math.max(0, n - 5)) + fx.rand.range(-0.045, 0.045));
      const y = k * (-0.49 - 0.32 * Math.abs(side) + (i % 2 ? -0.1 : 0.1) + fx.rand.range(-0.055, 0.055));
      const radius = k * length * fx.rand.range(0.49, 0.56) * (0.9 + 0.1 * Math.abs(side)) * Math.min(1, 5.45 / n);
      const bow = -sign * fx.rand.range(0.09, 0.21);
      const start = Math.PI / 2 - sign * (0.73 + 0.96 * Math.abs(side));
      const aim = Math.atan2(lightY - y, lampX - x);
      const delay = 0.17 + 0.12 * Math.abs(side) + fx.rand.range(-0.025, 0.025);
      const turn = (u: number) => smooth((u - delay) / response);
      const angle = (u: number) => {
        const t = turn(u);
        const tilt = calm ? 0.25 * (1 - t) : 1 - t - 0.09 * Math.sin(Math.PI * t) * t;
        return aim + (start - aim) * tilt;
      };
      const retract = (u: number) => calm ? 1 : smooth((0.985 - u) / 0.105);
      const stalkX = (u: number) => (x + 0.08 * k * (offset - side) * turn(u)) * retract(u);
      const stalkY = (u: number) => -1.74 * k + (y + 1.74 * k + 0.1 * k * turn(u)) * retract(u);
      const size = (u: number) => radius * show(u) * (0.87 + 0.13 * turn(u));
      // Each blade stands at its own depth in a cupped fan and yaws outward like an open hand;
      // the stalk arcs from the root at z = 0 to the blade's base in depth.
      const yaw = side * 0.32;
      const leafFace: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
      const restZ = k * (0.54 - 0.84 * side * side);
      const leafZ = (u: number) => restZ * retract(u);
      const tipZ = (u: number) => leafZ(u) + 0.9 * size(u) * Math.cos(angle(u)) * Math.sin(yaw);
      fx.ribbon({ name: 'stems', dur: 2.86, width: u => 0.135 * k * show(u), segments: 14,
        color: ['secondary', 'primary'], taper: s => 1 - 0.5 * s,
        path: (s, u) => [stalkX(u) * s * (0.46 + 0.54 * s), -1.74 * k + (stalkY(u) + 1.74 * k) * s * (1.48 - 0.48 * s),
          tipZ(u) * s * s * (3 - 2 * s)] });
      fx.shape(reachingLeaf, { name: 'leaves', dur: 2.86, rot: angle, size, facing: leafFace,
        pos: u => [stalkX(u) + 0.9 * size(u) * Math.cos(angle(u)), stalkY(u) + 0.9 * size(u) * Math.sin(angle(u)), leafZ(u)],
        color: fx.recoloured('leaves') ? 'primary' : 'good', color2: 'secondary', color3: fx.recoloured('leaves') ? 'accent' : 'gold',
        p: { breadth: u => breadth * (0.72 + 0.28 * turn(u)), bend: bow, lit: u => turn(u) * power(u) } });
    }
    fx.sound('sweep', { at: 0.31, volume: 0.12, pitch: 1.38 });
  },
});
