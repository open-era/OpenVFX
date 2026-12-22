import { defineEffect, fade, keys, type Fx } from '../../core/index.ts';
import { foldedBlade, liftingVeil } from '../../shapes/leaf-fog-reveal.ts';

type Controls = 'radius' | 'rise' | 'curl' | 'clearTime' | 'leafSize' | 'breadth' | 'count' | 'buoyancy';

function reveal(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const travel = calm ? 0.38 : 1;
  const bank = p.radius * k;
  const flat = fx.look.solid > 0;
  const settle = keys([0, 0], [0.15, 0.03], [0.5, 0.53], [0.81, 0.91], [1, 1]);
  const clear = keys([0, 1], [0.27, 1], [0.62, 0.74], [0.83, 0.44], [1, 0]);

  // A low bank stays behind the plant so the last dark tips still have a pale sky.
  fx.shape(liftingVeil, {
    name: 'haze', dur: 2.16, size: [bank * 0.91, bank * 0.74],
    pos: u => [0.09 * k * travel * Math.sin(5 * u), k * (0.03 + 0.24 * travel * u)],
    alpha: fade(0.08, 0.36), glow: 0, color: 'secondary', color2: 'primary', color3: 'core',
    p: { curl: p.curl, phase: u => -1.15 * u * travel, fullness: flat ? 0.95 : 1 },
  });

  // All blades meet at the same point even during the closing fold.
  const size = p.leafSize * k;
  const blades: [number, number, number, number][] = [
    [-0.43, 1.16, 0.1, 0.88], [0.64, 1.01, -0.09, 0.92],
    [-0.87, 0.57, -0.13, 0.87], [0.17, 1.39, 0.09, 1.02],
    [0.88, 0.41, 0.13, 0.86], [-0.64, 0.13, -0.11, 0.7], [0.27, 0.71, -0.08, 0.79],
  ];
  blades.forEach(([x, y, bend, width], i) => {
    const open = keys([0, 0], [0.16, 1], [0.72 + i * 0.009, 1], [0.98, 0]);
    fx.shape(foldedBlade, {
      name: 'leaves', at: 0.17 + i * 0.035, dur: 2.92 - i * 0.035,
      size: u => size * open(u), pos: u => [0, -0.69 * k + 0.54 * size * open(u)],
      color: i % 3 === 0 ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'core' : 'accent',
      glow: 0, alpha: flat ? 1 : fade(0.12, 0.21),
      p: { tipX: x, tipY: y, girth: p.breadth * width,
        arch: u => bend + 0.025 * travel * Math.sin(7 * u + i), vein: 1 },
    });
  });

  // The two lips split unevenly: one brushes the lower leaves, the other lifts past the crown.
  for (const side of [-1, 1]) {
    const high = side > 0;
    fx.shape(liftingVeil, {
      name: 'fog', dur: p.clearTime * (high ? 1 : 0.84),
      pos: u => [side * (0.26 + 0.36 * travel * settle(u)) * k,
        k * ((high ? -0.08 : -0.4) + p.rise * travel * settle(u))],
      size: [u => bank * 0.83 * clear(u), u => bank * (high ? 0.78 : 0.6) * clear(u)],
      color: high ? 'primary' : 'secondary', color2: high ? 'accent' : 'primary', color3: 'core',
      glow: 0, alpha: fade(0.1, 0.46),
      p: { curl: p.curl, phase: u => travel * side * u * 2.3, fullness: 1 },
    });
  }
  fx.sprites({
    name: 'wisps', sprite: 'puff', at: 0.13, count: p.count * fx.intensity, emit: p.clearTime * 0.38,
    from: { shape: 'line', from: [-0.58 * bank, -0.46 * k], to: [0.58 * bank, -0.16 * k] },
    life: [0.88, 1.42], gravity: -p.buoyancy * travel * k, size: [0.09 * bank, 0.18 * bank],
    sizeOver: keys([0, 0.38], [0.38, 1], [1, 0.15]), rot: [-0.26, 0.26], aspect: [1.3, 2.05],
    color: ['primary', 'core', 'accent'], glow: 0, alpha: flat ? 0.65 : 0.52, alphaOver: fade(0.19, 0.58),
  });
  fx.sound('whoosh', { volume: 0.29, pitch: 0.67 });
}

export default defineEffect({
  id: 'nature.leaf-fog-reveal', title: 'Rising fog revealing leaves', category: 'nature',
  use: 'Play above a patch of ground when lifting mist uncovers a fan of leaves.',
  find: {
    en: ['rising fog revealing leaves', 'mist lifting off foliage', 'leaves emerging from haze', 'fog clears over a plant'],
    zh: ['雾气升起露出叶片', '薄雾散去显露枝叶', '雾中浮现的植物'],
  },
  events: ['spawn'], timing: 'once', duration: 3.2, extent: 2.05, extentMax: 2.65,
  center: [0, 0.22], kind: 'fog', objects: ['leaves'],
  params: {
    radius: { default: 1.85, min: 1.45, max: 2.2, about: 'Half span of the mist across the plant.' },
    rise: { default: 1.65, min: 0.88, max: 2.08, about: 'Height reached by the lifting banks.' },
    curl: { default: 1, min: 0.38, max: 1.55, about: 'Depth of the rolling folds and scalloped edges.' },
    clearTime: { default: 2.1, min: 1.36, max: 2.55, about: 'Seconds before the last foreground bank clears.' },
    leafSize: { default: 1.21, min: 0.9, max: 1.44, about: 'Overall reach of the leaves from the root.' },
    breadth: { default: 0.153, min: 0.095, max: 0.21, about: 'Breadth of the folded blades relative to their length.' },
    count: { default: 18, min: 6, max: 38, about: 'Number of stray wisps peeling off the fog.' },
    buoyancy: { default: 1.48, min: 0.66, max: 1.95, about: 'Upward acceleration of the small wisps.' },
  },
  variants: {
    greySilhouette: {
      about: 'Slowly thinning grey fog reveals a dark plant silhouette against silver haze.',
      colors: ['#9da9b4', '#697684', '#c3cbd0', '#e5e8ea'],
      parts: { haze: { speed: 0.77 }, leaves: { colors: ['#2d3946', '#18212d', '#384652', '#384652'] } },
      params: { rise: 0.97, clearTime: 2.5, curl: 0.58, count: 10 },
    },
    dew: {
      about: 'Mint leaves emerge quickly from fine blue morning mist.',
      colors: ['#66cbe5', '#38838a', '#b2f4ef', '#eafffc'],
      parts: { leaves: { colors: ['#56c785', '#126254', '#a9ec72', '#e1ffb0'] } },
      params: { breadth: 0.115, clearTime: 1.52, count: 31, buoyancy: 1.87 }, speed: 1.2,
    },
    autumn: {
      about: 'Broad copper leaves stand in low amber banks at dusk.',
      colors: ['#ee924a', '#92394a', '#ffd379', '#ffeebe'],
      params: { radius: 2.15, breadth: 0.2, rise: 1.19, leafSize: 1.36, curl: 1.32 },
      parts: { wisps: { off: true } },
    },
    bridgeMist: {
      about: 'Cold river mist lifts slowly off a span of weathered bridge planks.',
      colors: ['#7f97a8', '#4d6373', '#bccdd8', '#e7f0f4'],
      params: { radius: 2.1, rise: 1.08, curl: 0.82, clearTime: 2.35, leafSize: 1.4, breadth: 0.21, count: 13, buoyancy: 1.02 },
      parts: {
        leaves: { colors: ['#8f7a5e', '#55452f', '#bfa985', '#7a664d'], size: 1.1 },
        wisps: { colors: ['#b5c6d0', '#e4ecec', '#91a6b5', '#d2dde0'] },
      },
      speed: 0.92,
    },
    goldFan: {
      about: 'A bright gold fan of leaves snaps open high off the ground in a quick sweep of golden dust.',
      colors: ['#ffd23f', '#a35c0f', '#fff1a0', '#fffce8'],
      params: { radius: 1.55, rise: 1.2, curl: 1.1, clearTime: 1.7, leafSize: 1.4, breadth: 0.18, count: 16, buoyancy: 1.35 },
      parts: {
        haze: { off: true },
        fog: { off: true },
        leaves: { colors: ['#ffd94a', '#b36b12', '#fff3ad', '#fffef2'], size: 1.08, offset: [0, 0.34], stretch: [1.18, 0.92] },
        wisps: { colors: ['#ffd86b', '#fff4bf', '#f3a92a', '#fffbe0'], density: 1.05, size: 1.08, brightness: 1.1 },
      },
      speed: 1.25,
    },
  },
  build(fx) { reveal(fx, false); },
  reduced(fx) { reveal(fx, true); },
});
