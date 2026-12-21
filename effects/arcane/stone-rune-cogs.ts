import { defineEffect, ease } from '../../core/index.ts';
import { stoneRuneCog } from '../../shapes/stone-rune-cog.ts';

export default defineEffect({
  id: 'arcane.stone-rune-cogs',
  title: 'Turning stone cogs reveal runes',
  category: 'arcane',
  use: 'Play at the centre of a floor lock when a puzzle turns its stone gears and awakens the carved runes.',
  find: {
    en: ['turning stone cogs reveal runes', 'interlocking stone gears', 'rotating rune puzzle', 'ancient clockwork seal', 'carved glyphs light up'],
    zh: ['石齿轮转动显现符文', '石制齿轮咬合', '机关解谜', '旋转符文锁', '发光石刻'],
  },
  events: ['spell.cast'],
  elemental: true, timing: 'once', duration: 2.8, extent: 2.65, extentMax: 3.55,
  kind: 'glyph', objects: ['wheel', 'pinion'],
  params: {
    radius: { default: 1.42, min: 0.95, max: 1.78, about: 'Pitch radius of the driving wheel.' },
    axis: { default: 0.61, min: 0.12, max: 1.32, about: 'Slope in radians from the driving wheel to the smaller pinion.' },
    turn: { default: 2.5, min: 0.85, max: 4.8, about: 'Radians the driving wheel travels before it locks.' },
    engage: { default: 0.57, min: 0.37, max: 0.68, about: 'Fraction of the play spent turning and lighting the inscriptions.' },
    cut: { default: 0.039, min: 0.025, max: 0.058, about: 'Half width of the luminous chisel cuts in wheel radii.' },
    roughness: { default: 0.82, min: 0.18, max: 1, about: 'Strength of mineral mottling and chips along the teeth.' },
    count: { default: 32, min: 10, max: 65, about: 'Shards ground loose where the teeth meet.' },
  },
  variants: {
    vault: { about: 'Heavy bronze wheels grind through a long turn before the vault opens.', colors: ['#ffc872', '#80503c', '#f6a339'], params: { turn: 4.6, engage: 0.67, count: 60, axis: 0.2 }, speed: 0.8 },
    jade: { about: 'A small polished jade lock with thin silver inscriptions snaps into place.', colors: ['#5de7bd', '#235868', '#d8f9ee'], params: { radius: 1.08, turn: 1, roughness: 0.22, cut: 0.027, count: 12 }, speed: 1.22 },
    obelisk: { about: 'Two weathered wheels stacked nearly upright blaze with violet cuts.', colors: ['#c195f4', '#594171', '#fc9cde'], params: { axis: 1.3, cut: 0.056, roughness: 1, engage: 0.42 } },
  },
  build(fx) {
    const { radius, axis, turn, engage, cut, roughness, count } = fx.p as Record<'radius' | 'axis' | 'turn' | 'engage' | 'cut' | 'roughness' | 'count', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.angle();
    const x = Math.cos(axis), y = Math.sin(axis);
    const clamp = (t: number) => Math.max(0, Math.min(1, t));
    const grow = (u: number) => R * ease.outCubic(clamp(u / 0.16)) * (1 - ease.smooth(clamp((u - 0.79) / 0.19)));
    const progress = (u: number) => ease.smooth(clamp((u - 0.09) / engage));
    const travel = (u: number) => seed + (fx.reduced ? 0.22 : turn) * progress(u);
    // Equal tooth pitch: the pinion travels 12/8 as far, with a gap facing each driving tooth.
    for (const small of [false, true]) {
      const teeth = small ? 8 : 12;
      const offset = (small ? 5 / 3 : 0) - 0.625;
      const scale = small ? 1.28 : 1.21;
      const wheel = {
        space: 'ground' as const,
        size: (u: number) => grow(u) * scale * teeth / 12,
        pos: (u: number) => [offset * x * grow(u), offset * y * grow(u)] as const,
      };
      const angle = (u: number) => axis + (small ? Math.PI / 8 - 1.5 * travel(u) : travel(u));
      const front = (u: number) => (teeth / 2 + 0.4) * clamp((progress(u) - (small ? 0.24 : 0.04)) / 0.74) - 0.14;
      const p = { angle, seed: seed + (small ? 0.73 : 0), teeth, scale, roughness, cut, front };
      fx.shape(stoneRuneCog, {
        ...wheel, name: small ? 'pinion' : 'wheel', color: small ? 'secondary' : 'primary',
        color2: small ? 'primary' : 'secondary', color3: 'accent', p,
      });
      fx.shape(stoneRuneCog, { ...wheel, name: 'runes', color: 'accent', color2: 'primary', color3: 'core', glow: 0.65, p: { ...p, layer: 1 } });
    }
    const lock = (0.09 + engage) * 2.8;
    fx.field({
      name: 'grit', space: 'ground', sprite: 'shard', at: 0.4, emit: lock - 0.4, count: Math.round(count * fx.intensity),
      from3d: { shape: 'sphere', at: [0.375 * x * R, 0.375 * y * R, 0.05 * R], r: 0.085 * R },
      life: [0.25, 0.5], dir: axis - Math.PI / 2, spread: 0.92, tilt: 0.42,
      speed: [1.6 * R, 3.2 * R], drag: 1.1, gravityZ: -5 * R, spin: [-6, 6],
      size: [0.024 * R, 0.059 * R], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'secondary'], glow: 0.32,
    });
    fx.sound('hit', { at: 0.21, pitch: 0.59, volume: 0.34 });
    fx.sound('hit', { at: lock, pitch: 0.78, volume: 0.48 });
    fx.signal('unlocked', lock);
  },
});
