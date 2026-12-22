import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

// A travelling bend reaches the newest leaves last. The fixed bends remain in still air.
function canopy(motion: number) {
  return function build(fx: Fx) {
    const { count, span, length, sway, curl, leafSize, leaves, thickness } = fx.p as Record<
      'count' | 'span' | 'length' | 'sway' | 'curl' | 'leafSize' | 'leaves' | 'thickness', number>;
    const weight = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(count * Math.min(1, 0.65 + 0.35 * weight)));
    const phase = TAU * fx.rand.next();
    const fade = keys([0, 1], [0.32, 1], [0.56, 0]);
    const close = { size: keys([0, 1], [0.18, 0.85], [0.54, 0]), alpha: fade };
    const bladeClose = { size: keys([0, 1], [0.2, 0.8], [0.52, 0]), alpha: fade };
    const edge = fx.look.theme.pixel > 0 ? 1.42 : 1;

    for (let i = 0; i < n; i++) {
      const across = i / (n - 1);
      const root = (across - 0.5) * span;
      const reach = length * (i === Math.floor(n / 2) ? 1 : 0.56 + fx.rand.next() * 0.36);
      const bend = TAU * fx.rand.next();
      const lag = phase - across * 2.6 + fx.rand.next() * 0.32;
      const drift = (fx.rand.next() - 0.5) * 0.3;
      const wave = (t: number, u: number) => TAU * u + lag - 2.35 * t;
      // The roots stand in a staggered row in depth, and the breeze swings each vine on an ellipse, not a flat arc.
      const rootZ = (((i * 0.618 + 0.31) % 1) - 0.5) * span * 0.55;
      const point = (t: number, u: number): Vec3 => {
        const a = wave(t, u);
        const sweep = motion * sway * t * (Math.sin(a) + 0.17 * Math.sin(2 * a - t));
        const twist = curl * (Math.sin(bend + 8 * t) - Math.sin(bend)) * (1 - t * 0.44);
        const surge = motion * sway * t * 0.8 * Math.cos(a + 0.4) + curl * 1.4 * Math.cos(bend + 6 * t) * t;
        return [root + drift * t + twist + sweep, -reach * t + 0.12 * sweep * sweep, rootZ + surge];
      };
      fx.ribbon({ name: 'stems', path: point, head: 1, tail: 0, segments: 14,
        width: thickness * weight * edge, taper: t => 1.12 - 0.52 * t,
        color: ['secondary', 'primary', 'accent'], glow: 0.08, close });

      const buds = Math.max(3, Math.round(leaves * reach / length));
      for (let j = 0; j < buds; j++) {
        const tip = j === buds - 1;
        const t = tip ? 1 : (j + 0.34 + fx.rand.next() * 0.32) / (buds - 0.5);
        const side = (j + i) % 2 === 0 ? 1 : -1;
        const size = leafSize * (0.85 + 0.3 * fx.rand.next()) * (1 - 0.32 * t) * (0.75 + 0.25 * weight);
        const angle = (tip ? 0.12 : 0.65 + fx.rand.next() * 0.65) * side;
        const path = (s: number, u: number): Vec3 => {
          const [x, y, z] = point(t, u);
          const a = wave(t, u);
          const tilt = angle + motion * sway * (0.44 * Math.cos(a) + 0.23 * Math.sin(2 * a + j)) + side * (0.38 - 0.7 * s);
          // Each leaf also turns out of the vine's plane, alternately toward and away from the viewer.
          return [x + size * s * Math.sin(tilt), y - size * s * Math.cos(tilt), z + size * s * 0.55 * side * Math.cos(a + j)];
        };
        fx.ribbon({ name: 'leaves', path, head: 1, tail: 0, segments: 4,
          width: size * 0.54, taper: s => Math.sin(Math.PI * s) ** 0.78 * (1.35 - 0.86 * s),
          color: side > 0 ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'primary'],
          glow: 0.04, close: bladeClose });
        // Only the broad, mature leaves catch a highlight along their midrib.
        if (j < 2) {
          fx.ribbon({ name: 'veins', path, head: 0.8, tail: 0, segments: 2, width: size * 0.105,
            taper: s => 1 - s, color: ['core', 'accent'], glow: 0.1, close: bladeClose });
        }
      }
    }
    fx.sound('whoosh', { loop: true, volume: 0.09, pitch: 0.7 });
  };
}

export default defineEffect({
  id: 'nature.hanging-vines',
  title: 'Gently swaying hanging vines',
  category: 'nature',
  use: 'Place at the middle of a canopy edge or cave ceiling to let trailing vines sway in a passing breeze.',
  find: {
    en: ['hanging vines gentle wave', 'swaying ivy', 'dangling jungle vines', 'trailing leaves in a breeze', 'hanging creepers', 'lianas'],
    zh: ['垂挂藤蔓轻轻摆动', '随风摇曳的常春藤', '垂藤', '丛林藤蔓', '微风吹动藤叶'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 2.65, extentMax: 4, center: [0, -2.05],
  kind: 'strips', objects: [], elemental: true,
  params: {
    count: { default: 5, min: 2, max: 7, about: 'Number of vines hanging from the canopy.' },
    span: { default: 3.5, min: 2.2, max: 4.8, about: 'Distance between the outermost roots.' },
    length: { default: 3.9, min: 2.6, max: 5.3, about: 'Drop to the longest growing tip.' },
    sway: { default: 0.36, min: 0.08, max: 0.7, about: 'Sideways travel of the tips in the breeze.' },
    curl: { default: 0.105, min: 0.035, max: 0.2, about: 'Depth of the natural bends along each stem.' },
    leafSize: { default: 0.49, min: 0.32, max: 0.68, about: 'Length of the broadest leaves near the roots.' },
    leaves: { default: 9, min: 5, max: 12, about: 'Number of leaf nodes on a full length vine.' },
    thickness: { default: 0.096, min: 0.065, max: 0.14, about: 'Width of each stem before it tapers.' },
  },
  variants: {
    jungle: { about: 'A dense curtain of broad green leaves for a rainforest entrance.',
      colors: ['#43ac61', '#12554c', '#bedb57'], params: { count: 7, leafSize: 0.63, leaves: 11, length: 4.05 } },
    autumn: { about: 'A few curling copper trails move in a brisk autumn breeze.',
      colors: ['#f5983c', '#983737', '#ffdc6b'], speed: 1.35, params: { count: 3, curl: 0.19, leaves: 6, sway: 0.64 } },
    overhang: { about: 'Short, slow ivy fringes a wide stone ledge.',
      speed: 0.7, params: { span: 4.7, length: 2.65, count: 6, sway: 0.15, leafSize: 0.39, leaves: 7 } },
    hoses: { about: 'Thick dark rubber hoses with no foliage sway overhead in a light breeze.',
      colors: ['#3c4550', '#12161b', '#5f6c7a'], speed: 0.9,
      parts: { leaves: { off: true }, veins: { off: true }, stems: { size: 2.3 } },
      params: { count: 4, span: 3.2, length: 3.7, sway: 0.5, curl: 0.19, thickness: 0.14 } },
    hoseSwing: { about: 'Two nearly straight green garden hoses hang from hooks and swing gently in a light breeze.',
      colors: ['#2e744a', '#123322', '#93b97c'], speed: 0.6,
      parts: { leaves: { off: true }, veins: { off: true }, stems: { size: 2.3 } },
      params: { count: 2, span: 2.2, length: 4.4, sway: 0.44, curl: 0.04, thickness: 0.14 } },
  },
  build: canopy(1),
  reduced: canopy(0.15),
});
