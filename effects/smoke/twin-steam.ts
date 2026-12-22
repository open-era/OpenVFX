import { defineEffect, keys, materialShape } from '../../core/index.ts';
import { twinSteam } from '../../shapes/twin-steam.ts';

function plumes(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { gap, lean, width, height, curl, twist, billows, fringe } = fx.p as Record<'gap' | 'lean' | 'width' | 'height' | 'curl' | 'twist' | 'billows' | 'fringe', number>;
  const reach = height / 1.73;
  const flow = (u: number) => calm ? 0.12 * Math.sin(u * Math.PI * 2) : u * Math.PI * 2;
  const weight = Math.sqrt(fx.intensity);
  for (const side of [-1, 1] as const) {
    const facing = [side * 0.58, 0.14, 1] as const;
    for (const layer of [2, 0, 1]) {
      const name = layer === 0 ? 'plumes' : layer === 1 ? 'folds' : 'wisps';
      const layerZ = layer === 2 ? -0.06 : layer === 0 ? 0 : 0.06;
      fx.shape(twinSteam, {
        name, size: [1.55, reach], facing, pos: [0, reach * 0.85, side * 0.28 + layerZ],
        ...(layer === 2 ? materialShape('steam') : {
          color: layer === 0 ? 'secondary' : 'core',
          color2: layer === 0 ? 'accent' : 'primary',
          color3: layer === 0 ? 'core' : 'accent',
        }),
        glow: 0.04,
        p: {
          side, layer, gap: gap / 3.1, lean, width: width * (layer === 2 ? fringe : 1) * weight / 1.55,
          curl: curl / 1.55, twist, billows, phase: flow, drift: calm ? 0.45 : 1, open: 1,
        },
        close: {
          size: keys([0, 1], [0.36, 0.96], [0.68, 0.58], [0.9, 0], [1, 0]),
          p: { open: keys([0, 1], [0.45, layer === 2 ? 0.15 : 0.72], [0.9, 0], [1, 0]) },
        },
      });
    }
  }
  fx.sound('whoosh', { loop: true, volume: 0.15, pitch: 1.3 });
}

export default defineEffect({
  id: 'smoke.twin-steam',
  title: 'Twin steam plumes',
  category: 'smoke',
  use: 'Place midway between two vents or hot cups for two streams of steam that lean together and mingle overhead.',
  find: {
    en: ['two steam plumes leaning together', 'twin steam jets', 'converging wisps', 'paired rising vapour', 'steam from two cups'],
    zh: ['两股蒸汽相互靠拢', '双股水汽', '两缕热气汇合', '双喷口蒸汽'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 3, release: 0.65,
  center: [0, 1.32], extent: 1.65, extentMax: 2.25,
  kind: 'vapour', objects: [],
  params: {
    gap: { default: 1.34, min: 0.9, max: 1.7, about: 'Distance between the two steam sources.' },
    lean: { default: 1.04, min: 0.72, max: 1.34, about: 'How far the columns bend toward one another.' },
    width: { default: 0.23, min: 0.15, max: 0.32, about: 'Half-width of the expanding steam.' },
    height: { default: 2.65, min: 1.95, max: 3.15, about: 'Height where the last wisps dissipate.' },
    curl: { default: 0.13, min: 0.04, max: 0.23, about: 'Sideways roll of each rising fold.' },
    twist: { default: 0, min: 0, max: 1, about: 'Amount of braiding, from a simple inward lean to a full intertwine.' },
    billows: { default: 4, min: 2, max: 6, about: 'Number of rolling billows over the height of each column.' },
    fringe: { default: 1, min: 0.72, max: 1.36, about: 'Spread of the wisps that peel away from the steam.' },
  },
  variants: {
    twisting: {
      about: 'Two narrow plumes twist around each other as they rise from paired vents.',
      params: { twist: 1, width: 0.19, curl: 0.08, gap: 1.12, height: 3 },
      colors: ['#a7dcea', '#5288ae', '#e6fcff'],
    },
    tea: {
      about: 'Thin, slow wisps drift together above two newly filled teacups.',
      params: { height: 2, gap: 1, width: 0.16, billows: 3, curl: 0.09 },
      speed: 0.68, colors: ['#fce8c8', '#c48c79', '#fff5e9'],
    },
    boiler: {
      about: 'Wide pressure vents drive thick, restless banks of steam into each other.',
      params: { height: 3.1, gap: 1.64, width: 0.31, lean: 1.26, curl: 0.21, billows: 5.4 },
      speed: 1.4, colors: ['#d5ebff', '#718698', '#bbccda'],
    },
  },
  build(fx) { plumes(fx, false); },
  reduced(fx) { plumes(fx, true); },
});
