import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { gravelRunoff } from '../../shapes/gravel-runoff.ts';

type Params = 'length' | 'sheetWidth' | 'flowRate' | 'bend' | 'stoneSize' | 'gravelCount' | 'foam' | 'silt';

function stream(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const size = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const shared = {
    space: 'ground' as const, dur: 3, glow: 0,
    size: [p.length * size, p.sheetWidth * size] as const,
    close: { size: keys([0, 1], [0.26, 0.82], [0.65, 0.21], [0.88, 0]) },
  };
  const channel = {
    phase, bend: p.bend, stones: p.stoneSize, count: Math.round(p.gravelCount),
    foam: p.foam, silt: p.silt, rate: calm ? 1 : Math.round(p.flowRate), calm: calm ? 1 : 0,
  };
  // The gold and warm warning roles make the ochre sediment. With a game's palette,
  // the deep and shallow currents separate into its first two colours instead.
  const dyed = fx.recoloured('current');
  fx.shape(gravelRunoff, {
    ...shared, name: 'current', color: dyed ? 'primary' : 'gold', color2: dyed ? 'secondary' : 'bad', color3: 'accent',
    p: { ...channel, pass: 0, natural: dyed ? 0 : 1 },
  });
  fx.shape(gravelRunoff, {
    ...shared, name: 'gravel', color: 'accent', color2: 'secondary', color3: 'core',
    p: { ...channel, pass: 1, natural: fx.recoloured('gravel') ? 0 : 1 },
  });
  fx.shape(gravelRunoff, {
    ...shared, name: 'riffles', color: fx.recoloured('riffles') ? 'core' : 'light', color2: fx.recoloured('riffles') ? 'primary' : 'gold', color3: 'accent',
    p: { ...channel, pass: 2, natural: fx.recoloured('riffles') ? 0 : 1 },
  });
  fx.sound('rain', { loop: true, volume: 0.3 });
}

export default defineEffect({
  id: 'water.gravel-runoff',
  title: 'Brown water flowing over gravel',
  category: 'water',
  use: 'Lay this shallow muddy current along a gravel ford or rain gutter with downstream pointing toward positive x.',
  find: {
    en: ['brown water flow over gravel', 'muddy runoff', 'shallow creek over pebbles', 'silty riverbed', 'rainwater washing across stones', 'gravel riffles'],
    zh: ['褐色水流过碎石', '浑浊的溪流', '雨水冲刷砂砾', '卵石浅滩', '泥水径流'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop', duration: 3, release: 0.55,
  extent: 3.2, extentMax: 4.2,
  kind: 'liquid', objects: ['gravel'],
  params: {
    length: { default: 3.2, min: 2.1, max: 4.2, about: 'Half the length of the run along the creek.' },
    sheetWidth: { default: 1.85, min: 1.2, max: 2.4, about: 'Half the breadth of the gravel bed including the banks.' },
    flowRate: { default: 3, min: 1, max: 5, about: 'Number of sediment waves passing a stone each loop.' },
    bend: { default: 0.17, min: 0.05, max: 0.25, about: 'Depth of the bends in the channel.' },
    stoneSize: { default: 1, min: 0.65, max: 1.3, about: 'Size of each pebble and its standing wave.' },
    gravelCount: { default: 10, min: 7, max: 15, about: 'Number of gravel clusters along the length of the stream.' },
    foam: { default: 1, min: 0.45, max: 1.65, about: 'Thickness of the bow waves and floating foam lines.' },
    silt: { default: 0.72, min: 0.15, max: 1, about: 'Contrast of the streaks of suspended sediment.' },
  },
  variants: {
    freshet: {
      about: 'A broad rust-coloured flood after heavy rain carries thick streaks of foam.',
      colors: ['#b76532', '#633420', '#897462', '#ffe5c2'], params: { flowRate: 5, sheetWidth: 2.35, stoneSize: 0.72, foam: 1.55, silt: 1 },
    },
    trickle: {
      about: 'A narrow twisting trickle between oversize cobbles crosses a drying creek bed.',
      params: { flowRate: 1, sheetWidth: 1.2, bend: 0.25, gravelCount: 7, stoneSize: 1.27, foam: 0.55 }, speed: 0.7,
    },
    snowmelt: {
      about: 'Clear turquoise shallows glide over fine slate gravel below a snowfield.',
      colors: ['#48bcb6', '#225678', '#638496', '#edffff'], params: { gravelCount: 14, bend: 0.08, silt: 0.24, foam: 1.25 },
    },
    gutterFlush: {
      about: 'A narrow straight gutter flushes fast, its brown mud streaks thinning through clear pale water over fine grit.',
      colors: ['#b5ecdc', '#2b7386', '#8f5f33', '#f5f8f1'],
      params: { length: 3.4, sheetWidth: 1.2, flowRate: 5, bend: 0.05, stoneSize: 0.76, gravelCount: 15, foam: 0.95, silt: 0.34 },
      parts: { gravel: { colors: ['#355259', '#6e7a78', '#e8efec'] } },
    },
  },
  build(fx) { stream(fx, false); },
  reduced(fx) { stream(fx, true); },
});
