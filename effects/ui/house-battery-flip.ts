import { defineEffect, keys } from '../../core/index.ts';
import { houseBattery } from '../../shapes/ui-house-battery-flip.ts';

export default defineEffect({
  id: 'ui.house-battery-flip',
  title: 'House battery tile flip',
  category: 'ui',
  use: 'Center on a home energy gauge when its backup battery charges, flipping each minus plate over to a plus.',
  find: {
    en: ['house battery tiles flipping sequentially', 'home battery charge indicator', 'flip cell power meter', 'backup power filling up'],
    zh: ['家庭储能电池逐格翻转', '家用电池充电指示', '备用电源电量表', '电量翻牌动画'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: 2, extent: 2, extentMax: 2.5,
  kind: 'hud', objects: ['roof', 'case'],
  params: {
    radius: { default: 2, min: 1.3, max: 2.5, about: 'Half-size of the home display in game units.' },
    cells: { default: 5, min: 3, max: 8, about: 'Number of hinged charge tiles.' },
    gap: { default: 0.14, min: 0.08, max: 0.32, about: 'Fraction of each slot left between neighboring plates.' },
    height: { default: 0.25, min: 0.16, max: 0.36, about: 'Plate half-height relative to the display radius.' },
    roof: { default: 0.46, min: 0.34, max: 0.62, about: 'Rise of the roof above the battery casing.' },
    rim: { default: 0.052, min: 0.035, max: 0.078, about: 'Thickness of the casing and roof beams.' },
    turn: { default: 0.18, min: 0.12, max: 0.21, about: 'Fraction of the play taken by a single half-turn.' },
    run: { default: 0.45, min: 0.3, max: 0.48, about: 'Fraction of the play between the first and last hinges starting.' },
  },
  variants: {
    reserve: { about: 'Three wide amber plates show a small emergency reserve.', colors: ['#ffad36', '#80363e', '#ffd55c'], params: { cells: 3, radius: 1.55, gap: 0.21 } },
    solar: { about: 'Eight slim green cells turn quickly under a high roof for a solar bank.', colors: ['#42e899', '#175a72', '#ffce54'], params: { cells: 8, roof: 0.59, turn: 0.13, height: 0.21 } },
    discharge: { about: 'A tall pack flips back to empty as the house draws power.', reverse: true, params: { height: 0.35, rim: 0.075, cells: 4 } },
  },
  build(fx) {
    const { radius, cells, gap, height, roof, rim, turn, run } = fx.p as Record<
      'radius' | 'cells' | 'gap' | 'height' | 'roof' | 'rim' | 'turn' | 'run', number>;
    const count = Math.round(cells);
    const calm = fx.reduced ? 1 : 0;
    const grain = fx.rand.next();
    const size = keys([0, 0], [0.085, radius], [0.86, radius], [0.95, 0]);
    const common = { cells: count, gap, height, roof, rim, turn, run, grain, calm };
    fx.shape(houseBattery, { name: 'roof', size, color: 'accent', color2: 'secondary',
      p: { ...common, layer: 0 } });
    fx.shape(houseBattery, { name: 'case', size, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...common, layer: 1 } });
    fx.shape(houseBattery, { name: 'bolt', size, color: 'accent', color2: 'core',
      glow: 0.23 * fx.intensity, p: { ...common, layer: 2 } });
    fx.shape(houseBattery, { name: 'tiles', size, color: 'primary', color2: 'secondary', color3: 'core',
      p: { ...common, layer: 3 } });
    for (let i = 0; i < count; i++) {
      const phase = i / (count - 1);
      fx.sound('hit', { at: (0.10 + run * phase + turn * 0.85) * fx.duration,
        pitch: 1.2 + phase * 0.65, volume: 0.13 });
    }
    fx.sound('coin', { at: (0.10 + run + turn) * fx.duration, volume: 0.32 });
  },
});
