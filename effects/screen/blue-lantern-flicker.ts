import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { lanternDusk, lanternRays, lanternTongue, wayLamp } from '../../shapes/blue-lantern-flicker.ts';

function soften(x: number): number {
  return ease.smooth(clamp01(x));
}

export default defineEffect({
  id: 'screen.blue-lantern-flicker', title: 'Blue screen dim with lantern flicker', category: 'screen',
  use: 'Play at the lantern position as night closes over the screen and the last wick sputters back to life.',
  find: {
    en: ['blue screen dim lantern flicker', 'night falls around a guttering lamp', 'lantern light in a blue vignette', 'flickering oil lantern screen darken'],
    zh: ['蓝色画面变暗提灯闪烁', '夜幕降临油灯摇曳', '提灯忽明忽暗', '蓝色暗角灯火'],
  },
  events: ['checkpoint'], timing: 'once', duration: 3.6, extent: 2, extentMax: 3.1,
  kind: 'wash', objects: ['lantern'], elemental: true,
  params: {
    dim: { default: 0.83, min: 0.42, max: 0.98, about: 'Depth of the night tint at the screen edges.' },
    reach: { default: 0.72, min: 0.38, max: 1.12, about: 'Radius of the clear area in half screen heights.' },
    radius: { default: 1.28, min: 0.83, max: 1.55, about: 'Half height of the lantern including its handle.' },
    pane: { default: 0.32, min: 0.26, max: 0.45, about: 'Width of the glass relative to its height.' },
    spill: { default: 1.5, min: 1.08, max: 1.97, about: 'Size of the light pool in lamp radii.' },
    flicker: { default: 0.83, min: 0.21, max: 1, about: 'How far the flame retreats into the burner during a gust.' },
    gust: { default: 0.061, min: 0.032, max: 0.098, about: 'Fraction of the play for each dip and recovery.' },
  },
  variants: {
    midnight: { about: 'A narrow band of deep blue light surrounds a small lamp struggling to stay lit.', colors: ['#348fff', '#242d87', '#7cecff', '#ebfbff'], params: { dim: 0.97, reach: 0.4, radius: 0.95, flicker: 1, gust: 0.089 } },
    hearth: { about: 'A broad amber lamp burns steadily in a gentle dusk.', colors: ['#f39836', '#602344', '#ffda72', '#fffde6'], params: { dim: 0.57, reach: 1.05, pane: 0.44, flicker: 0.26, spill: 1.9 } },
    ghostLight: { about: 'A tall green spirit light gives a slow shudder in a pool of fog.', colors: ['#29d5ae', '#164866', '#adffcb', '#eefff7'], speed: 0.74, params: { radius: 1.53, pane: 0.26, gust: 0.097, spill: 1.14 } },
    lanternBeam: { about: 'A narrow shaft of lantern light stretches up from the wick and dims as the lamp settles.', colors: ['#63d8ff', '#17246b', '#d6f6ff', '#ffffff'], params: { dim: 0.9, reach: 0.62, spill: 1.22, flicker: 0.3 }, parts: { spill: { stretch: [1.4, 0.27], offset: [0, 0.9], rotation: Math.PI / 2 } } },
  },
  build(fx) {
    const { dim, reach, radius, pane, spill, flicker, gust } = fx.p as Record<
      'dim' | 'reach' | 'radius' | 'pane' | 'spill' | 'flicker' | 'gust', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const first = fx.rand.range(0.24, 0.31);
    const last = fx.rand.range(0.62, 0.69);
    const dip = (u: number, at: number) => soften(1 - Math.abs(u - at) / gust);
    const heat = (u: number) => {
      if (calm) return 0.8 + 0.06 * Math.sin(7 * u + phase);
      const drop = 0.72 * dip(u, first) + 0.45 * dip(u, first + 0.12) + 0.92 * dip(u, last);
      return 0.93 - flicker * (0.81 * drop + 0.07 * Math.sin(42 * u + phase) + 0.04 * Math.sin(63 * u));
    };
    const night = (u: number) => soften(u / 0.22) * soften((0.98 - u) / 0.22);
    const size = (u: number) => radius * soften((u - 0.025) / 0.135) * soften((0.946 - u) / 0.14);
    const height = (u: number) => size(u) * (0.062 + 0.238 * heat(u));
    const flat = fx.look.solid > 0;
    // The outer shadow stays still while the colder inner pool contracts with the flame.
    const depth = Math.min(1, dim * Math.sqrt(fx.intensity));
    const wash = (u: number) => night(u) * depth;
    fx.post(lanternDusk, {
      name: 'dusk', anchored: true, color: flat && !fx.recoloured('dusk') ? 'accent' : 'primary',
      alpha: wash, p: { reach, band: 0 },
    });
    fx.post(lanternDusk, {
      name: 'rim', anchored: true, color: flat && !fx.recoloured('rim') ? 'accent' : 'secondary',
      alpha: wash, p: { reach, band: 1 },
    });
    fx.post(lanternDusk, {
      name: 'aura', anchored: true, color: 'accent', alpha: u => night(u) * (0.63 + 0.35 * heat(u)),
      p: { reach: u => reach * (0.78 + 0.22 * heat(u)), band: 2 },
    });
    const pool = (u: number) => size(u) * spill * (0.49 + 0.51 * heat(u));
    if (flat) {
      fx.shape(lanternRays, {
        name: 'spill', size: pool, color: 'primary', color2: 'accent', glow: 0,
        p: { spread: u => 0.13 + 0.14 * heat(u) },
      });
    } else {
      fx.shape(glow, {
        name: 'spill', size: pool, color: 'primary', color2: 'accent', glow: 0.59,
        p: { power: 2.45 }, alpha: u => 0.85 * heat(u),
      });
    }
    fx.shape(wayLamp, {
      name: 'lantern', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { pane, heat },
    });
    fx.shape(lanternTongue, {
      name: 'flame', pos: u => [0, -0.412 * size(u) + height(u)],
      size: [u => size(u) * pane * (0.24 + 0.37 * heat(u)), height],
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.35,
      p: { bend: u => (calm ? 0.045 : 0.37) * Math.sin(28 * u + phase) },
    });
    fx.sound('sweep', { pitch: 0.55, volume: 0.23 });
    fx.sound('hit', { at: last * fx.duration, pitch: 1.46, volume: 0.085 });
  },
});
