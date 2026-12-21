import { defineEffect } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { darkMirror } from '../../shapes/smoke-dark-mirror-reveal.ts';

function smooth(a: number, b: number, u: number): number {
  const v = Math.min(1, Math.max(0, (u - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'smoke.dark-mirror-reveal',
  title: 'Smoke parting over a dark mirror',
  category: 'smoke',
  use: 'Play at the centre of a scrying mirror when the smoke clears to reveal the dark glass.',
  find: {
    en: ['smoke parting over dark mirror', 'scrying mirror reveal', 'mist clearing from black glass', 'smoke curtain opens', 'enchanted looking glass'],
    zh: ['烟雾散开露出黑镜', '占卜镜显现', '魔镜迷雾消散', '烟幕向两边散开'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.4, extent: 2.25, extentMax: 3.3,
  kind: 'vapour', objects: ['mirror'], elemental: true,
  params: {
    radius: { default: 1.65, min: 1.25, max: 1.95, about: 'Half-height of the mirror and its veil in world units.' },
    oval: { default: 0.72, min: 0.55, max: 0.93, about: 'Width of the glass relative to its height.' },
    rim: { default: 0.105, min: 0.06, max: 0.18, about: 'Width of the polished bevel around the glass.' },
    gleam: { default: 0.72, min: 0.18, max: 0.96, about: 'Strength of the paired reflections on the glass.' },
    count: { default: 5, min: 4, max: 6, about: 'Rolling lobes along each side of the veil.' },
    thickness: { default: 0.57, min: 0.43, max: 0.72, about: 'Size of the billows relative to the mirror.' },
    spread: { default: 0.88, min: 0.64, max: 1.05, about: 'Distance each bank opens in mirror radii.' },
    partTime: { default: 0.43, min: 0.26, max: 0.56, about: 'Fraction of the play taken by the parting motion.' },
  },
  variants: {
    moonlit: { about: 'Silver mist slips quickly off a round moonlit mirror.', colors: ['#9adaff', '#344381', '#d4edff'], params: { oval: 0.92, partTime: 0.27, gleam: 0.86, thickness: 0.47 } },
    haunted: { about: 'Heavy violet smoke hangs over a tall cursed looking glass.', colors: ['#b181ec', '#472973', '#9ff8cd'], params: { count: 6, oval: 0.59, thickness: 0.69, partTime: 0.55 }, speed: 0.8 },
    handMirror: { about: 'A small gilt mirror clears with a short puff for an inventory reveal.', scale: 0.67, speed: 1.4, colors: ['#ffa85b', '#6c3341', '#ffeaa3'], params: { count: 4, rim: 0.17, spread: 0.74 } },
  },
  build(fx) {
    const { radius, oval, rim, gleam, count, thickness, spread, partTime } = fx.p as Record<
      'radius' | 'oval' | 'rim' | 'gleam' | 'count' | 'thickness' | 'spread' | 'partTime', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const gap = (u: number) => smooth(0.12, 0.12 + partTime, u);
    const envelope = (u: number) => smooth(0, 0.15, u) * (1 - smooth(0.78, 0.965, u));
    const tilt = 0.025 * Math.sin(fx.rand.angle());
    fx.shape(darkMirror, {
      name: 'mirror', dur: 2.4, size: u => scale * envelope(u), rot: tilt,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      alpha: flat ? 1 : u => envelope(u),
      p: { oval, rim, gleam, gap, sweep: u => calm ? -0.26 : -0.72 + 1.01 * smooth(0.21, 0.77, u) },
    });

    // Centre clears first; higher and lower folds of the veil lag behind it.
    const lobes = Math.round(count);
    for (const side of [-1, 1]) {
      for (let i = 0; i < lobes; i++) {
        const h = 2 * i / (lobes - 1) - 1;
        const phase = fx.rand.angle();
        const lag = 0.085 * Math.abs(h) + 0.023 * Math.sin(phase);
        const reach = spread * (0.97 - 0.16 * h * h + 0.06 * Math.cos(phase));
        const size = scale * thickness * (1.04 - 0.17 * h * h + 0.08 * Math.sin(phase));
        const opening = (u: number) => gap(u - lag);
        const life = (u: number) => smooth(0.022, 0.12, u) * (1 - smooth(0.47 + lag, 0.765 + lag, u));
        fx.shape(billow, {
          name: 'smoke', dur: 2.4,
          pos: u => {
            const t = opening(u);
            const x = calm ? 0.36 + 0.38 * reach * t : 0.17 + (reach - 0.17) * t;
            return [side * scale * x, scale * (h * (0.56 + 0.08 * t) + 0.062 * Math.sin(phase + t * 3))];
          },
          rot: u => phase + side * (calm ? 0.12 : 0.88) * opening(u),
          size: u => size * life(u) * (1 - 0.19 * opening(u)),
          color: 'accent', color2: 'primary', color3: 'secondary', material: 'smoke', glow: 0,
          alpha: flat ? 1 : u => life(u) * 0.82,
          p: { age: u => 0.12 + 0.66 * smooth(0.1, 0.91, u), light: u => 0.18 + 0.55 * opening(u) },
        });
      }
      fx.sprites({
        name: 'wisps', at: 0.34, count: Math.round(count * 2 * fx.intensity), emit: 0.58,
        from: { shape: 'line', from: [0, -scale * 0.61], to: [0, scale * 0.61] },
        sprite: 'puff', material: 'smoke', size: [scale * 0.033, scale * 0.088], life: [0.58, 1.02],
        dir: side < 0 ? Math.PI : 0, spread: 0.5, speed: [scale * spread, scale * spread * 1.68],
        gravity: -0.7, drag: 1.25, spin: [-2, 2], color: ['secondary', 'primary', 'accent'],
        alphaOver: u => smooth(0, 0.14, u) * (1 - smooth(0.28, 0.97, u)), glow: 0.1,
      });
    }
    fx.sound('whoosh', { at: 0.24, pitch: 0.61, volume: 0.43 });
  },
});
