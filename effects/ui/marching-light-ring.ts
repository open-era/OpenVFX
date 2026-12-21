import { defineEffect, keys } from '../../core/index.ts';
import { lights } from '../../shapes/marching-light-ring.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

function march(fx: Parameters<Builder>[0], calm: boolean) {
  const { count, radius, width, length, turns, crest, charge } = fx.p as Record<'count' | 'radius' | 'width' | 'length' | 'turns' | 'crest' | 'charge', number>;
  const n = Math.round(count);
  const travel = calm ? 0 : Math.round(turns) * n;
  const common = {
    // The ring is a floor marker around the selected target: its plane lies flat on the ground,
    // and the three light layers stand proud of the floor at slightly different heights so they
    // read as a shallow stack of light rather than one camera-facing card.
    space: 'ground' as const,
    size: radius / 0.74 * Math.sqrt(fx.intensity),
    close: { size: keys([0, 1], [0.16, 1.025], [0.74, 0], [1, 0]) },
  };
  const p = {
    count: n, width, length, crest, charge, calm: calm ? 1 : 0,
    phase: (u: number) => travel * u,
  };
  fx.shape(lights, {
    ...common, name: 'sockets', color: 'secondary', color2: 'accent', glow: 0.12,
    pos: [0, 0, 0],
    p: { ...p, layer: 0 },
  });
  fx.shape(lights, {
    ...common, name: 'lights', color: 'primary', color2: 'accent', glow: 0.32,
    pos: [0, 0, 0.02],
    p: { ...p, layer: 1 },
  });
  fx.shape(lights, {
    ...common, name: 'filaments', color: 'core', color2: 'core', glow: 0.64,
    pos: [0, 0, 0.04],
    p: { ...p, layer: 2 },
  });
  fx.sound('tick' as Parameters<typeof fx.sound>[0], { volume: 0.24 });
}

export default defineEffect({
  id: 'ui.marching-light-ring',
  title: 'Marching dashed light ring',
  category: 'ui',
  use: 'Centre this ring of moving light bars on a selected target or a busy control, then stop it to clear the marker.',
  find: {
    en: ['marching dashed light ring', 'rotating dashed circle', 'chasing light segments', 'spinning selection ring', 'circular marquee lights'],
    zh: ['流动虚线光环', '旋转虚线圈', '环形跑马灯', '选中光圈'],
  },
  events: ['ui.select'],
  timing: 'sustained', duration: 5, release: 0.32,
  extent: 1.65, extentMax: 2.3,
  kind: 'orbit', objects: [], elemental: true,
  params: {
    count: { default: 16, min: 9, max: 26, about: 'Number of separate lights around the circle.' },
    radius: { default: 1.22, min: 0.8, max: 1.7, about: 'Distance from the target centre to the lights.' },
    width: { default: 0.044, min: 0.028, max: 0.067, about: 'Thickness of each lamp relative to the ring size.' },
    length: { default: 0.61, min: 0, max: 0.86, about: 'Length of the bars between gaps, with 0 for round bulbs.' },
    turns: { default: 1, min: -2, max: 2, about: 'Whole clockwise turns per cycle, negative to reverse and 0 to stand still.' },
    crest: { default: 0.32, min: 0.13, max: 0.75, about: 'Fraction of the circle carrying the brighter chase colour.' },
    charge: { default: 0, min: 0, max: 4, about: 'Seconds to light the lamps in order and hold them, or 0 to start fully lit.' },
  },
  variants: {
    fillingLights: {
      about: 'Small round lights fill clockwise from the top and stay on to mark a completed charge.',
      params: { length: 0, count: 22, width: 0.048, charge: 3.5, turns: 0 },
      colors: ['#36f2bb', '#1b6276', '#ffdd72'],
    },
    warning: {
      about: 'Wide amber bars race backwards around a hazard.',
      params: { turns: -2, count: 10, width: 0.065, length: 0.78, crest: 0.55 },
      colors: ['#ffa627', '#b53718', '#fff066'],
    },
    pinwheel: {
      about: 'A compact ring of short violet ticks picks out a small moving target.',
      params: { radius: 0.88, count: 20, length: 0.36, width: 0.037, turns: -1 },
      colors: ['#bc82ff', '#5529a6', '#ff79cb'],
      parts: { filaments: { off: true } },
    },
  },
  build(fx) { march(fx, false); },
  reduced(fx) { march(fx, true); },
});
