import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { leafBacklight, leafBlade, leafMines } from '../../shapes/backlit-leaf-tunnels.ts';

type Controls = 'leafSize' | 'breadth' | 'tunnels' | 'winding' | 'thickness' | 'sweep' | 'backlight' | 'motes';

function reveal(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const size = p.leafSize * k;
  const end = fx.duration;
  const sweep = calm ? p.sweep * 1.25 : p.sweep;
  const open = keys([0, 0], [0.045, 1], [0.86, 1], [1, 0]);
  const glow = calm
    ? keys([0, 0], [0.1, 1], [0.82, 1], [1, 0])
    : keys([0, 0], [0.07, 1], [0.72, 1], [0.86, 0.55], [1, 0]);

  // The light sits behind the leaf and peeks out around its edge and between its rays.
  fx.shape(leafBacklight, {
    name: 'backlight', dur: end, size: size * 1.3,
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.8, alpha: glow,
    p: { size: p.backlight, rays: 1 },
  });

  // The leaf itself: lit from behind, its rim and tip thin enough to glow through.
  fx.shape(leafBlade, {
    name: 'leaf', dur: end, size,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: open,
    p: { breadth: p.breadth },
  });

  // Meandering mines lighting up inside the blade, one after another, as the light sweeps across.
  fx.shape(leafMines, {
    name: 'tunnels', dur: end, size,
    color: 'core', color2: 'accent', color3: 'secondary', glow: 0.55, alpha: open,
    p: {
      breadth: p.breadth,
      tunnels: Math.max(1, Math.round(p.tunnels)),
      winding: p.winding,
      thick: p.thickness,
      sweep,
    },
  });

  // Dust motes caught in the backlight, drifting up and out.
  fx.sprites({
    name: 'motes', sprite: 'mote',
    at: 0.22, count: Math.round(p.motes * fx.intensity), emit: calm ? 1.0 : 1.18,
    from: { shape: 'disc', r: 0.68 * size, at: [0, 0.14 * size] },
    life: calm ? [0.9, 1.25] : [0.72, 1.2],
    speed: [0.04, calm ? 0.16 : 0.28], drag: 0.7, gravity: -0.55 * k,
    size: [0.055 * k, 0.11 * k], sizeOver: keys([0, 0.35], [0.3, 1], [1, 0.45]),
    rot: [-0.4, 0.4], aspect: [1, 1.5], color: ['core', 'accent', 'primary'],
    alpha: 1, alphaOver: keys([0, 0], [0.14, 1], [0.68, 1], [1, 0]), glow: 1,
    wobble: calm ? undefined : { amp: 0.045, freq: 1.5 },
  });

  fx.sound('shimmer', { volume: 0.34, pitch: 0.82 });
  fx.sound('rise', { at: 0.18, volume: 0.26, pitch: 0.92 });
}

export default defineEffect({
  id: 'nature.backlit-leaf-tunnels',
  title: 'Backlit leaf tunnels',
  category: 'nature',
  use: 'Place on a leaf in a shaft of backlight, when the light behind it slowly exposes winding mines inside the blade.',
  find: {
    en: ['backlit leaf reveals winding tunnels', 'leaf mines in backlight', 'light through a leaf exposing tunnels', 'meandering mines inside a leaf', 'translucent leaf glowing paths'],
    zh: ['逆光叶片显出蜿蜒矿道', '背光叶子里的迂回矿洞', '透光叶片显露弯曲隧道'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 3.2,
  extent: 2.05,
  extentMax: 2.4,
  kind: 'lightcast',
  objects: ['leaf'],
  params: {
    leafSize: { default: 1.5, min: 1.25, max: 1.75, about: 'Half-size of the leaf in effect units.' },
    breadth: { default: 1, min: 0.78, max: 1.24, about: 'Width of the leaf blade relative to its length.' },
    tunnels: { default: 6, min: 3, max: 8, about: 'How many winding mine galleries cross the leaf.' },
    winding: { default: 0.85, min: 0.35, max: 1, about: 'How far each gallery meanders across the blade.' },
    thickness: { default: 1, min: 0.6, max: 1.55, about: 'Width of the mine galleries and their chambers.' },
    sweep: { default: 1, min: 0.7, max: 1.45, about: 'Speed of the light sweeping the mines open.' },
    backlight: { default: 1, min: 0.78, max: 1.25, about: 'Size and reach of the glow behind the leaf.' },
    motes: { default: 18, min: 4, max: 34, about: 'Number of glowing dust specks drifting in the backlight.' },
  },
  variants: {
    autumn: {
      about: 'A copper leaf in low amber light with broad glowing mines and a slower sweep.',
      colors: ['#ffb347', '#b8501f', '#ffe9a8', '#fff7d6'],
      params: { thickness: 1.35, tunnels: 5, sweep: 0.85, winding: 0.7 },
      speed: 1.08,
    },
    moonlit: {
      about: 'A cool blue leaf with thin bright mines and plenty of drifting dust for night scenes.',
      colors: ['#5db4ff', '#1b3a6b', '#a8f0ff', '#f2ffff'],
      params: { backlight: 1.22, winding: 0.92, motes: 30, thickness: 0.72, tunnels: 7 },
    },
    pocket: {
      about: 'A small, quick leaf opening a few thick mines for close-up or UI use.',
      scale: 0.82, speed: 1.35,
      params: { leafSize: 1.32, breadth: 0.84, tunnels: 4, thickness: 1.35, backlight: 0.94, motes: 9, winding: 0.6 },
    },
  },
  build(fx) { reveal(fx, false); },
  reduced(fx) { reveal(fx, true); },
});
