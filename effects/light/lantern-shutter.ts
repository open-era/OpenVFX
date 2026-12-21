import { defineEffect } from '../../core/index.ts';
import { lanternCase, lanternPane, lanternPool } from '../../shapes/lantern-shutter.ts';

const duration = 1.8;

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'light.lantern-shutter',
  title: 'Lantern shutters close',
  category: 'light',
  use: 'Place at the wick as a watchman hides a lantern or the last light goes out on death.',
  find: {
    en: ['lantern halo narrowing opening', 'shuttered lantern', 'lantern glow squeezes to a slit', 'close lamp shutters', 'hide the light', 'douse lantern'],
    zh: ['灯笼光晕随开口收窄', '遮光灯合拢', '提灯熄灭', '灯光缩成一线', '关闭灯罩'],
  },
  events: ['player.death'],
  timing: 'once', duration, extent: 1.85, extentMax: 2.45,
  kind: 'lightcast', objects: ['lantern'], elemental: true,
  params: {
    radius: { default: 1.8, min: 1.25, max: 2.4, about: 'Half-width of the halo with the shutters open.' },
    height: { default: 1.44, min: 1.08, max: 1.95, about: 'Height of the pool of light above the wick.' },
    casing: { default: 1.05, min: 0.79, max: 1.32, about: 'Size of the lantern body and glass.' },
    opening: { default: 0.34, min: 0.18, max: 0.37, about: 'Initial half-gap between the sliding leaves relative to the case.' },
    shut: { default: 0.74, min: 0.55, max: 0.81, about: 'Fraction of the play when the shutters meet.' },
    rays: { default: 14, min: 7, max: 24, about: 'Number of bright flutes in the edge of the halo.' },
    wick: { default: 0.72, min: 0.43, max: 0.84, about: 'Height of the flame inside the window.' },
  },
  variants: {
    patrol: { about: 'A pocket signal lamp snaps shut to hide a scout.', scale: 0.78, speed: 1.45, params: { radius: 1.3, opening: 0.22, shut: 0.59, rays: 8 } },
    oil: { about: 'A broad amber oil lantern closes slowly at curfew.', colors: ['#ffae32', '#954021', '#ffd56a', '#fffad1'], speed: 0.81, params: { radius: 2.3, height: 1.28, wick: 0.82, rays: 19 } },
    ghost: { about: 'A tall sea-green glow pinches out over a haunted doorway.', colors: ['#5eebce', '#194567', '#92fff0', '#e6ffed'], params: { height: 1.92, radius: 1.32, casing: 0.86, shut: 0.8 } },
    blinds: { about: 'A wide fan of thin slits of light closes off behind the shutter.', colors: ['#5b7ee0', '#354586', '#c2ddff', '#ffffff'], speed: 0.9, glow: 0.9, params: { radius: 2.4, height: 1.18, opening: 0.37, shut: 0.81, rays: 12 } },
  },
  build(fx) {
    const { radius, height, casing, opening, shut, rays, wick } = fx.p as Record<
      'radius' | 'height' | 'casing' | 'opening' | 'shut' | 'rays' | 'wick', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.2, 0.2);
    const gap = (u: number) => 1 - smooth((u - 0.08) / (shut - 0.08));
    const caseSize = (u: number) => k * casing * (1 - smooth((u - shut - 0.02) / (0.96 - shut)));
    const broad = (u: number) => Math.sqrt(gap(u)) * (0.83 + opening * 0.5);
    // The projected light loses width first. The last thread of light dies at the latch.
    fx.shape(lanternPool, {
      name: 'halo', dur: duration, size: [u => k * radius * broad(u), u => k * height * Math.pow(gap(u), 0.29)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.48,
      p: { rays: Math.round(rays), phase, aperture: u => Math.sqrt(gap(u)) },
    });
    fx.shape(lanternPane, {
      name: 'flame', dur: duration, pos: [0, -0.069 * casing * k],
      size: [u => 1.5 * casing * k * opening * gap(u), 0.585 * casing * k],
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.14,
      p: { sway: u => phase + 0.09 * Math.sin(9 * u), wick: u => wick * (0.45 + 0.55 * gap(u)) },
    });
    fx.shape(lanternCase, {
      name: 'lantern', dur: duration, size: caseSize,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { gap: u => opening * gap(u) },
    });
    fx.light({ name: 'halo', dur: duration, color: 'primary', radius: radius * k, intensity: u => fx.intensity * gap(u) });
    fx.sound('hit', { at: duration * shut, pitch: 1.65, volume: 0.18 });
  },
});
