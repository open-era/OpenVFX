import { defineEffect, keys } from '../../core/index.ts';
import { bristleHalo } from '../../shapes/bristle-halo.ts';

export default defineEffect({
  id: 'light.bristle-halo',
  title: 'Flickering backlit bristle halos',
  category: 'light', kind: 'rim', objects: [],
  use: 'Centre the open rim on a furry creature or a charged brush to catch stray hairs in flickering backlight.',
  find: {
    en: ['flickering backlit bristle halos', 'rim lit fur', 'shimmering hair fringe', 'glowing whisker tips', 'bristling aura'],
    zh: ['逆光闪烁的鬃毛光环', '绒毛轮廓光', '毛发边缘闪光', '发光毛尖'],
  },
  events: ['buff.defense', 'invincible'],
  timing: 'loop', duration: 3, release: 0.46, elemental: true,
  extent: 1.7, extentMax: 2.45,
  params: {
    radius: { default: 0.85, min: 0.56, max: 1.25, about: 'Radius of the open rim at the roots of the bristles.' },
    length: { default: 0.7, min: 0.34, max: 1, about: 'Reach of the longest stray hairs beyond the rim.' },
    count: { default: 64, min: 36, max: 108, about: 'Number of fibres spaced around the rim.' },
    weight: { default: 0.66, min: 0.36, max: 0.88, about: 'How much of each gap is filled by the root of a hair.' },
    lean: { default: 0.24, min: -0.4, max: 0.48, about: 'Sweep the tips clockwise or counterclockwise along the rim.' },
    width: { default: 0.082, min: 0.04, max: 0.14, about: 'Half-width of the backlight behind the roots.' },
    flutter: { default: 0.94, min: 0.26, max: 1, about: 'Contrast of the flickering light and movement of the tips.' },
    cadence: { default: 2, min: 1, max: 3, about: 'Number of light sweeps per three-second cycle, rounded to whole sweeps.' },
  },
  variants: {
    velvet: { about: 'Short dense velvet catches a slow light on a soft coat.', params: { count: 106, length: 0.36, lean: -0.16, cadence: 1, width: 0.05 }, hue: 52 },
    quills: { about: 'Long stiff quills stand up around a threatened creature.', params: { count: 44, weight: 0.84, length: 0.99, lean: 0.02, radius: 0.68 }, colors: ['#ffad45', '#a53d34', '#ffe893'] },
    frostComb: { about: 'Icy tips sweep sharply backwards around a broad frozen rim.', params: { radius: 1.14, lean: -0.4, width: 0.12, cadence: 3 }, colors: ['#67d7f8', '#4956c9', '#baffff'] },
    windMane: {
      about: 'Long golden backlit hair fans out from the head in a slow windblown mane.',
      params: { radius: 0.56, length: 1, count: 86, weight: 0.5, lean: 0.48, width: 0.048, flutter: 0.38, cadence: 1 },
      colors: ['#ff9a2e', '#6e2a10', '#ffd27a', '#fff7dd'],
      stretch: [1.22, 0.88], speed: 0.72,
      parts: { backlight: { off: true }, tips: { glow: 1.55 } },
    },
  },
  build(fx) {
    const { radius, length, count, weight, lean, width, flutter, cadence } = fx.p as Record<
      'radius' | 'length' | 'count' | 'weight' | 'lean' | 'width' | 'flutter' | 'cadence', number>;
    const seed = fx.rand.next();
    const box = radius + length + 0.15;
    const size = box * Math.sqrt(fx.intensity);
    const cycles = fx.reduced ? 1 : Math.round(cadence);
    const p = {
      seed, radius: radius / box, reach: length / box, width: width / box, lean, weight,
      count: Math.round(count), flutter: fx.reduced ? 0.14 : flutter,
      phase: (u: number) => 2 * Math.PI * (cycles * u + seed),
    };
    // 3D-first: the halo is a faceted cylindrical aura wrapping the creature. A flat centre panel stands in
    // front of the body and two wings on each side hinge back around vertical fold lines at the body's flanks,
    // every panel turned about its own vertical axis (facing normal yawed outward) and stepping back in depth,
    // so the rim of bristles curves around the body's volume and reads as a crown from every side. Each panel
    // carries one vertical strip of the original ring drawing untouched, so the 2D projection rebuilds the
    // exact same ring, timing and release.
    const margin = 0.0004;
    const pad = 0.1;
    const hy = 1 + pad;
    const b0 = 0.4, b1 = 0.8;
    const yaw1 = (32 * Math.PI) / 180;
    const c1 = Math.cos(yaw1), s1 = Math.sin(yaw1);
    const c2 = (b1 * (1 + c1) - 1) / (2 * b1 - 1);
    const yaw2 = Math.acos(c2), s2 = Math.sin(yaw2);
    const zcB = -b0 * s1 + (b1 - 0.5) * s2;
    // [strip low, strip high, quad centre x, signed yaw, quad centre depth] in ring units.
    const panels: [number, number, number, number, number][] = [
      [b0, b1, 0.4, yaw1, 0],
      [b1, 1, 0.5, yaw2, zcB],
      [-b0, b0, 0, 0, 0],
      [-b1, -b0, -0.4, -yaw1, 0],
      [-1, -b1, -0.5, -yaw2, zcB],
    ];
    const shrink = keys([0, 1], [0.22, 0.9], [0.78, 0], [1, 0]);
    const inv = (end: number) => 1 / Math.max(1e-5, shrink(end));
    const close = {
      size: 1,
      alpha: keys([0, 1], [0.74, 1], [0.78, 0]),
      p: { xc: inv, hx: inv, xa: inv, xb: inv, sy: inv },
    };
    for (const [lo, hi, xc, yaw, zc] of panels) {
      const hx = Math.max(Math.abs(xc - (lo - pad)), Math.abs(hi + pad - xc));
      const pos: [number, number, number] = [xc * size, 0, zc * size];
      const facing: [number, number, number] = [Math.sin(yaw), 0, Math.cos(yaw)];
      const cell = { xc, hx, xa: lo - margin, xb: hi + margin, sy: hy };
      const plate = { size: [hx * size, hy * size] as [number, number], pos, facing };
      fx.shape(bristleHalo, { ...plate, close, name: 'backlight', color: 'primary', color2: 'secondary', color3: 'core', glow: 0.7, p: { ...p, pass: 0, ...cell } });
      fx.shape(bristleHalo, { ...plate, close, name: 'bristles', color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.18, p: { ...p, pass: 1, ...cell } });
      fx.shape(bristleHalo, { ...plate, close, name: 'tips', color: 'accent', color2: 'core', glow: 0.95, p: { ...p, pass: 2, ...cell } });
    }
    fx.sound('shield', { volume: 0.22 });
  },
});
