import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { liftBladder, salvageSling } from '../../shapes/salvage-balloon.ts';
import { siltBank } from '../../shapes/silt-bank.ts';

export default defineEffect({
  id: 'water.salvage-balloon', title: 'Salvage balloon lifting a crate', category: 'water',
  use: 'Place on the seabed where an underwater lift bag fills, pulling cargo free in a rolling cloud of silt.',
  find: {
    en: ['rising salvage balloon kicking silt', 'underwater lift bag inflates', 'recover sunken cargo', 'seabed crate rising through bubbles', 'salvage buoy stirring sediment'],
    zh: ['打捞气囊上浮扬起泥沙', '水下浮力袋充气', '海底打捞货箱', '沉箱上浮冒泡', '搅动海底泥沙'],
  },
  events: ['spawn'], timing: 'once', duration: 3.2, center: [0, 1.8], extent: 3.65, extentMax: 4.1,
  kind: 'vapour', objects: ['balloon', 'cargo'], elemental: true,
  params: {
    radius: { default: 0.89, min: 0.65, max: 1.15, about: 'Radius of the inflated lift bag in units.' },
    cargo: { default: 0.56, min: 0.4, max: 0.7, about: 'Scale of the crate and its lifting slings.' },
    height: { default: 2.12, min: 1.1, max: 2.86, about: 'Vertical distance travelled after the crate breaks free.' },
    inflate: { default: 0.61, min: 0.35, max: 0.96, about: 'Seconds to fill the bag and tension the slings.' },
    drift: { default: 0.31, min: -0.86, max: 0.86, about: 'Sideways travel in the current, negative to drift left.' },
    spread: { default: 1.94, min: 1.26, max: 2.6, about: 'Half width of the rolling sediment bank.' },
    grains: { default: 48, min: 12, max: 92, about: 'Number of sand grains thrown out from beneath the cargo.' },
    bubbles: { default: 17, min: 5, max: 34, about: 'Air bubbles released on inflation and lift.' },
    tape: { default: 0.083, min: 0.038, max: 0.15, about: 'Width of the reinforcing tapes on the balloon.' },
  },
  variants: {
    recovery: { about: 'A broad safety orange bag hauls a heavy case slowly through muddy water.',
      colors: ['#ff7829', '#583933', '#ffd572', '#c8fdff'], speed: 0.82,
      params: { cargo: 0.7, radius: 1.11, height: 1.65, spread: 2.5, grains: 85, inflate: 0.9 } },
    reef: { about: 'A compact yellow float lifts a small find with little disturbance to the reef.',
      colors: ['#ffdc34', '#096380', '#81efe0', '#f0ffff'], speed: 1.2,
      params: { cargo: 0.42, radius: 0.71, spread: 1.29, grains: 14, bubbles: 7, drift: -0.63 } },
    airRush: { about: 'A fast fill sends a striped bag racing upward in a shower of air bubbles.',
      params: { inflate: 0.36, height: 2.81, tape: 0.145, bubbles: 33, drift: 0.78 }, speed: 1.26 },
  },
  build(fx) {
    const { radius, cargo, height, inflate, drift, spread, grains, bubbles, tape } = fx.p as Record<
      'radius' | 'cargo' | 'height' | 'inflate' | 'drift' | 'spread' | 'grains' | 'bubbles' | 'tape', number>;
    const k = Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.36 : 1;
    const phase = fx.rand.angle();
    const start = inflate / fx.duration;
    const fill = (u: number) => ease.smooth(clamp01(u / start));
    const rise = (u: number) => ease.smooth(clamp01((u - start) / (0.945 - start)));
    const emerge = (u: number) => ease.outCubic(clamp01(u / 0.085));
    const recede = (u: number) => ease.smooth(clamp01((0.975 - u) / 0.24));
    const size = (u: number) => k * emerge(u) * recede(u);
    const bag = (u: number) => radius * (0.19 + 0.81 * fill(u));
    const sway = (u: number) => motion * Math.sin(phase + 8.7 * u);
    const x = (u: number) => k * rise(u) * (drift * motion + 0.14 * sway(u));
    // Recede around the bag rather than pulling the assembly back towards the bed.
    const y = (u: number) => k * (height * motion * rise(u) + emerge(u) * (1.22 * cargo + 0.79 * bag(u)));
    const kick = inflate * 0.91;
    const bank = spread * k;
    const plume = (u: number) => bank * (0.14 + 0.86 * ease.outCubic(clamp01(1.6 * u))) * (0.5 + 0.5 * motion);
    fx.shape(siltBank, {
      name: 'silt', at: kick, dur: fx.duration - kick - 0.36,
      size: [plume, u => 0.65 * plume(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', alpha: fade(0.095, 0.56), glow: 0,
      p: { age: u => u, curl: motion, loft: 1.2, fray: 1.14, flat: fx.look.solid > 0 ? 1 : 0, drift: drift * 0.16 * motion },
    });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'bubbles', sprite: 'ring', at: 0.12, emit: inflate + 0.7, count: bubbles * 0.5 * fx.intensity,
        from: { shape: 'disc', r: 0.13 * k, at: [side * radius * k * 0.76, k * cargo] },
        life: [0.66, 1.2], dir: Math.PI / 2, spread: 1.45, speed: [0.23 * k, 0.88 * k],
        gravity: -3.1 * k * motion, drag: 0.68, size: [0.055 * k, 0.148 * k],
        color: ['primary', 'core', 'accent'], sizeOver: keys([0, 0], [0.22, 0.8], [0.77, 1], [1, 0]), glow: 0.18,
      });
    }
    fx.shape(salvageSling, {
      name: 'cargo', dur: fx.duration, size: u => 1.2 * cargo * size(u),
      pos: u => [x(u), y(u) - (0.86 * cargo + 0.79 * bag(u)) * size(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    });
    fx.shape(liftBladder, {
      name: 'balloon', dur: fx.duration, size: u => bag(u) * size(u), pos: u => [x(u), y(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { turn: u => sway(u) * 0.105, tape },
    });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'grains', sprite: 'mote', at: kick, emit: 0.36, count: grains * 0.5 * fx.intensity,
        from: { shape: 'disc', r: 0.11 * k, at: [side * 0.22 * k, 0.09 * k] },
        life: [0.86, 1.68], dir: Math.PI / 2 - side * 0.98, spread: 0.82,
        speed: [0.64 * bank * motion, 1.53 * bank * motion], gravity: 0.93 * k * motion, drag: 1.58,
        size: [0.026 * k, 0.058 * k], sizeOver: keys([0, 0.28], [0.1, 1], [0.52, 0.74], [1, 0]),
        color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.06, 0.72), glow: 0.06,
      });
    }
    fx.sound('whoosh', { at: 0.04, volume: 0.28, pitch: 0.68 });
    fx.sound('rise', { at: inflate, volume: 0.24, pitch: 0.78 });
  },
});
