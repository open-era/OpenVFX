import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { knifePaperCurl } from '../../shapes/knife-paper-curl.ts';

/** Unit facing normal in effect axes: right, height, toward the viewer. */
function normal(x: number, y: number, z: number): Vec3 {
  const n = Math.hypot(x, y, z);
  return [x / n, y / n, z / n];
}

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x*x*(3-2*x);
}

export default defineEffect({
  id: 'ambient.knife-paper-curl', category: 'ambient', title: 'Paper strip curling behind a knife',
  use: 'Place at the centre of a sheet as a craft knife trims a single curling strip from its far edge.',
  find: {
    en: ['paper strip curling behind knife', 'craft knife trimming paper', 'continuous paper offcut', 'cut a curling paper ribbon'],
    zh: ['裁纸刀后卷起的纸条', '美工刀裁纸', '纸张切边卷曲', '卷起一条纸边'],
  },
  kind: 'peel', objects: ['sheet', 'knife'], events: ['ui.confirm'],
  timing: 'once', duration: 1.9, extent: 2.1, extentMax: 2.45,
  params: {
    length: { default: 1.22, min: 0.94, max: 1.31, about: 'Length of the cut as a fraction of the framing radius.' },
    breadth: { default: 0.128, min: 0.083, max: 0.17, about: 'Width of the single strip lifted from the sheet.' },
    radius: { default: 0.23, min: 0.17, max: 0.29, about: 'Outside radius of the roll formed by the free end.' },
    turns: { default: 1.49, min: 0.74, max: 1.69, about: 'Number of windings made by the paper tip.' },
    tool: { default: 0.88, min: 0.66, max: 0.98, about: 'Size of the knife relative to the sheet.' },
    ruling: { default: 9, min: 4, max: 16, about: 'Number of ruled divisions across the sheet.' },
    pace: { default: 1, min: 0.65, max: 1.55, about: 'Weight of the initial resistance before the blade starts to slide.' },
    tilt: { default: 0.12, min: -0.29, max: 0.39, about: 'Direction of the cut in radians.' },
  },
  variants: {
    fineTrim: { about: 'A quick, narrow trim leaves a tightly wound sliver.', speed: 1.32,
      params: { breadth: 0.085, radius: 0.18, tool: 0.72, turns: 1.59, tilt: -0.24, ruling: 15 } },
    kraft: { about: 'A heavy knife lifts a wide, loose loop of brown wrapping paper.', speed: 0.8,
      colors: ['#eac281','#744033','#de6837','#fff3ce'], params: { breadth: 0.165, radius: 0.28, turns: 0.82, tool: 0.98, ruling: 4 } },
    blueprint: { about: 'A short diagonal cut rolls up the margin of a blue drawing.',
      colors: ['#439ada','#193769','#fbbb44','#e5fcff'], params: { tilt: 0.38, length: 0.97, turns: 1.18, pace: 1.4, ruling: 13 } },
  },
  build(fx) {
    const { length, breadth, radius, turns, tool, ruling, pace, tilt } = fx.p as Record<
      'length' | 'breadth' | 'radius' | 'turns' | 'tool' | 'ruling' | 'pace' | 'tilt', number>;
    const lean = fx.rand.range(1.06, 1.21);
    const spring = fx.rand.range(0.95, 1.045);
    const rot = tilt + fx.rand.range(-0.028, 0.028);
    const start = -0.165 - length/2;
    const end = start + length;
    const cut = (u: number) => {
      const t = smooth((u-0.045)/0.69) ** pace;
      return fx.reduced ? 0.5+0.19*t : t;
    };
    const tip = (u: number) => start + length*cut(u);
    const size = 2.1 * Math.sqrt(fx.intensity);
    const layer = { dur: 1.9, rot, glow: 0,
      size: (u: number) => size * smooth(u/0.1) * (1-smooth((u-0.79)/0.19)) };
    const p = { start, end, tip };
    // Depth rework: the sheet reclines on the table, its cut line rides just in front of it, the
    // lifted strip curls forward on its own leaning plane and the craft knife stands nearest the
    // viewer on a turned plane. Flat hosts ignore z and facing, so the 2D sheet is unchanged.
    const sheetFace = normal(0.12, 0.48, 0.869);
    const sheetZ = -0.14;
    const cutZ = -0.122;
    const stripFace = normal(0.52, 0.16, 0.84);
    const stripZ = 0.11;
    const knifeFace = normal(0.16, 0.20, 0.967);
    const knifeZ = 0.25;
    fx.shape(knifePaperCurl, { ...layer, name: 'sheet', color: 'primary', color2: 'secondary', color3: 'core',
      pos: [0, 0, sheetZ], facing: sheetFace,
      p: { ...p, pass: 0, ruling: Math.round(ruling) } });
    fx.shape(knifePaperCurl, { ...layer, name: 'cut', color: 'secondary', color2: 'accent',
      pos: [0, 0, cutZ], facing: sheetFace,
      p: { ...p, pass: 1 } });
    fx.shape(knifePaperCurl, { ...layer, name: 'strip', color: 'primary', color2: 'secondary', color3: 'accent',
      pos: [0, 0, stripZ], facing: stripFace,
      p: { ...p, pass: 2, breadth,
        lead: u => length*cut(u)*0.46,
        radius: u => radius*spring*(0.14+0.86*smooth(cut(u)*1.42)),
        angle: u => turns*2*Math.PI*cut(u) } });
    fx.shape(knifePaperCurl, { ...layer, name: 'knife', color: 'accent', color2: 'secondary', color3: 'core',
      pos: [0, 0, knifeZ], facing: knifeFace,
      p: { ...p, pass: 3, tool, lean: u => lean + (fx.reduced ? 0 : 0.15*smooth((u-0.71)/0.12)),
        bevel: u => 0.07+0.25*cut(u) } });
    fx.sound('hit', { at: 0.16, volume: 0.12, pitch: 1.65 });
    fx.sound('whoosh', { at: 0.48, volume: 0.24, pitch: 1.35 });
  },
});
