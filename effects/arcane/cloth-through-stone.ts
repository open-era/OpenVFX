import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { passingVeil, veilSeam, veilStone } from '../../shapes/cloth-through-stone.ts';

const duration = 2.4;
const smooth = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));
// Standing stone: the drawn slab spans 0.89 of the card half-height, so its base rests on the floor.
const STONE_SPAN = 0.89 / 0.86;
const STONE_CENTER = 1.32 * STONE_SPAN;

export default defineEffect({
  id: 'arcane.cloth-through-stone',
  title: 'Cloth afterimages phasing through stone',
  category: 'arcane',
  use: 'Play at the centre of a solid stone barrier as a silk scarf and its translucent echoes pass through it.',
  find: {
    en: ['cloth afterimages phasing through stone', 'ghost scarf through rock', 'translucent fabric echoes', 'silk passing through a solid block', 'spectral veil trail'],
    zh: ['布料残影穿过石块', '幽灵丝巾穿墙', '半透明布料重影', '穿石幻影'],
  },
  events: ['spell.cast'], timing: 'once', duration, elemental: true,
  extent: 2.95, extentMax: 3.6, center: [0, STONE_CENTER], kind: 'echo', objects: ['stone'],
  params: {
    echoes: { default: 3, min: 2, max: 5, about: 'Number of trailing cloth impressions.' },
    delay: { default: 0.19, min: 0.11, max: 0.27, about: 'Fraction of the play between the lead scarf and the final echo.' },
    length: { default: 1.12, min: 0.84, max: 1.36, about: 'Half length of the outstretched fabric.' },
    breadth: { default: 0.82, min: 0.55, max: 1.04, about: 'Width of the fabric across the folds.' },
    flutter: { default: 0.95, min: 0.35, max: 1.22, about: 'Depth of the undulations rolling down the hem.' },
    reach: { default: 1.8, min: 1.52, max: 2.16, about: 'Travel on either side of the stone centre.' },
    slab: { default: 0.72, min: 0.48, max: 0.94, about: 'Half thickness of the stone the cloth travels through.' },
    height: { default: 1.32, min: 1.04, max: 1.65, about: 'Half height of the stone slab.' },
  },
  variants: {
    funeralSilk: {
      about: 'A broad violet mourning veil drifts through dark slate in five impressions.',
      colors: ['#c7a4ff', '#4b486f', '#93f7ee'], speed: 0.78,
      params: { echoes: 5, delay: 0.26, breadth: 1, flutter: 0.58, slab: 0.87 },
    },
    emberSash: {
      about: 'A narrow red sash slips quickly through a squat stone with two gold echoes.',
      colors: ['#ff5141', '#783651', '#ffd770'], speed: 1.4,
      params: { breadth: 0.58, height: 1.08, echoes: 2, length: 1.34, delay: 0.14 },
    },
    frostGate: {
      about: 'Short ice blue pennants ripple through a tall narrow pillar.',
      colors: ['#58dcff', '#375aa0', '#e1faff'],
      params: { length: 0.85, height: 1.64, slab: 0.5, reach: 1.55, flutter: 1.21 },
    },
  },
  build(fx) {
    const { echoes, delay, length, breadth, flutter, reach, slab, height } = fx.p as Record<
      'echoes' | 'delay' | 'length' | 'breadth' | 'flutter' | 'reach' | 'slab' | 'height', number>;
    const calm = fx.reduced;
    const count = calm ? 2 : Math.round(echoes);
    const phase = fx.rand.next() * TAU;
    const k = Math.sqrt(fx.intensity);
    const scale = (u: number) => k * smooth(u / 0.105) * smooth((0.94 - u) / 0.115);
    const stride = reach * (calm ? 0.54 : 1);
    const travel = (u: number) => stride * (2 * smooth((u - 0.09) / (0.78 - delay)) - 1);
    const drift = (u: number) => (calm ? 0.04 : 0.16) * Math.sin(phase + u * 6.5);
    // The stone stands on the floor as a real extruded slab: its silhouette cut from the drawn slab
    // outline, extruded back in depth, with the weathered drawing on its front face.
    const y0 = height * STONE_SPAN;
    const depth = slab * 1.6;
    const stoneW = slab / 0.84;
    const stoneH = height / 0.86;
    const outline: [number, number][] = [
      [-0.87, -0.7375], [-0.626, -0.89], [0.626, -0.89], [0.87, -0.7375],
      [0.87, 0.7375], [0.626, 0.89], [-0.626, 0.89], [-0.87, 0.7375],
    ].map(([u, v]) => [u! * stoneW * 0.86, v! * stoneH * 0.87] as [number, number]);
    // While the slab fades in or out from nothing, the solid shrinks a little faster than its drawn face,
    // so its projected silhouette stays inside the drawn rock instead of showing past the soft edge.
    const solidSize = (u: number) => {
      const s = scale(u);
      return s * Math.pow(Math.min(1, s / 0.55), 1.1);
    };
    const frontZ = (u: number) => solidSize(u) * depth / 2;
    fx.mesh({
      name: 'stone', dur: duration, geometry: { kind: 'extrude', outline, depth, bevel: 0.02 },
      size: solidSize, pos: [0, 0, y0], color: 'secondary', color2: 'secondary', color3: 'core',
      rim: 0.32, emissive: 0.06, fallback: 'none',
    });
    fx.shape(veilStone, {
      name: 'stone', dur: duration, pos: (u: number): Vec3 => [0, y0, frontZ(u) + 0.012], facing: 'upright',
      size: [u => scale(u) * stoneW, u => scale(u) * stoneH],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, p: { grain: fx.rand.next() },
    });

    // Each copy samples the same moving hem at an earlier time, including its bends.
    for (let i = count; i >= 0; --i) {
      const lag = delay * i / count;
      const x = (u: number) => travel(u - lag);
      const fraction = i / count;
      const open = (u: number) => smooth((u - lag) / 0.115) * smooth((0.935 - 0.52 * (delay - lag) - u) / 0.115);
      const span = (u: number) => length * open(u);
      // Trailing copies sit on distinct planes through the slab's depth, the lead scarf just in front of
      // its face and the latest echo emerging behind the stone.
      const z = (u: number) => scale(u) * (depth / 2 + 0.055 - depth * 1.05 * fraction);
      fx.shape(passingVeil, {
        name: i === 0 ? 'cloth' : 'echoes', dur: duration, facing: 'upright',
        pos: (u: number): Vec3 => [scale(u) * x(u), y0 + scale(u) * drift(u - lag), z(u)],
        size: [u => scale(u) * span(u), u => scale(u) * breadth * open(u)],
        color: i === 0 ? 'primary' : 'accent', color2: i === 0 ? 'secondary' : 'primary', color3: i === 0 ? 'accent' : 'core',
        glow: i === 0 ? 0.06 : 0.23,
        p: { roll: u => phase + (u - lag) * (calm ? 1.6 : 11), wave: flutter,
          echo: i === 0 ? 0 : 0.6 + 0.39 * fraction, offset: x, span, slab },
      });
    }

    // Light the two interfaces independently, only while fabric crosses each one.
    for (const side of [-1, 1]) {
      const touch = (u: number) => smooth((u - 0.11) / 0.16) * smooth((0.81 - u) / 0.17)
        * smooth(1 - Math.abs(travel(u - 0.35 * delay) - side * slab) / (length + 0.38 * delay));
      fx.shape(veilSeam, {
        name: 'crossings', dur: duration,
        pos: (u: number): Vec3 => [scale(u) * side * slab, y0 + scale(u) * drift(u - 0.35 * delay), scale(u) * (depth / 2 + 0.08)],
        size: [u => scale(u) * touch(u) * 0.23, u => scale(u) * touch(u) * breadth * 1.18],
        color: 'accent', color2: 'core', glow: 0.48, p: { flare: touch },
      });
    }
    fx.sound('whoosh', { at: duration * 0.17, volume: 0.43 });
    fx.sound('sparkle', { at: duration * (0.48 - delay * 0.25), volume: 0.38 });
  },
});
