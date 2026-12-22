import { clamp01, defineEffect } from '../../core/index.ts';
import { guideLights, jamb, passage, pleats, splitLatch } from '../../shapes/folding-wall-tunnel.ts';

const duration = 2.4;
function smooth(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'portal.folding-wall-tunnel',
  title: 'Corridor wall folds into a tunnel',
  category: 'portal',
  use: 'Play at the centre of a false wall when its panels fold back to reveal a secret passage.',
  find: {
    en: ['corridor wall folds into tunnel', 'secret passage opens', 'folding wall panels', 'hidden hallway reveal', 'accordion blast door'],
    zh: ['走廊墙壁折叠成隧道', '暗门开启', '折叠墙板', '隐藏通道显现'],
  },
  events: ['teleport.out'], timing: 'once', duration, extent: 2.6, extentMax: 3.4,
  kind: 'peel', objects: ['tunnel', 'surround', 'lock'],
  params: {
    radius: { default: 2.5, min: 1.6, max: 3.3, about: 'Half the overall width of the wall in world units.' },
    pairs: { default: 2, min: 1, max: 3, about: 'Pairs of hinged panels on each side of the split.' },
    depth: { default: 0.17, min: 0.08, max: 0.245, about: 'How far the peaks of the pleats project past the lintel.' },
    bays: { default: 5, min: 3, max: 8, about: 'Number of lit cross ribs down the tunnel.' },
    rail: { default: 0.044, min: 0.025, max: 0.08, about: 'Thickness of the luminous wall inlays and guide rails.' },
    opening: { default: 0.38, min: 0.23, max: 0.54, about: 'Share of the play spent folding the panels away.' },
    latch: { default: 0.18, min: 0.12, max: 0.26, about: 'Radius of the split diamond at the seam.' },
    sparks: { default: 14, min: 5, max: 30, about: 'Glints kicked loose as the lock unseats.' },
  },
  variants: {
    vault: { about: 'A heavy bronze vault opens slowly on two broad hinges.', colors: ['#da9048', '#503045', '#ffe187'], params: { pairs: 1, opening: 0.53, latch: 0.26, depth: 0.23 } },
    airlock: { about: 'A quick pneumatic hatch reveals a short strip-lit corridor.', colors: ['#72dff4', '#173254', '#ff7632'], params: { opening: 0.24, bays: 3, rail: 0.074, sparks: 6 }, speed: 1.25 },
    catacomb: { about: 'Many thin violet folds conceal a long, narrow underground gallery.', stretch: [0.77, 1], params: { pairs: 3, bays: 8, rail: 0.028, latch: 0.14 }, colors: ['#ac93f8', '#44347a', '#a4ffd8'] },
    starryBanner: { about: 'A star-flecked indigo banner folds its tall pleats into a glowing night portal.', colors: ['#4a62e0', '#10163f', '#ffe9a0'], stretch: [0.8, 1.1], intensity: 1.5, params: { pairs: 2, bays: 6, depth: 0.2, rail: 0.03, opening: 0.46, latch: 0.22, sparks: 30 } },
  },
  build(fx) {
    const { radius, pairs, depth, bays, rail, opening, latch, sparks } = fx.p as Record<
      'radius' | 'pairs' | 'depth' | 'bays' | 'rail' | 'opening' | 'latch' | 'sparks', number>;
    const offset = (fx.rand.next() - 0.5) * 0.21;
    const calm = fx.reduced;
    const open = (u: number) => smooth((u - 0.15) / opening);
    const size = (u: number) => radius * (1 - smooth((u - 0.76) / 0.18));
    const charge = (u: number) => smooth(u / 0.15) * (1 - smooth((u - 0.19) / 0.23));
    const common = { dur: duration, size, glow: 0 };
    const perspective = { bays, shift: offset, rail, travel: (u: number) => calm ? 0 : 0.62 * smooth((u - 0.19) / 0.57) };
    fx.shape(passage, {
      ...common, name: 'tunnel', color: 'primary', color2: 'secondary', color3: 'accent', p: perspective,
    });
    fx.shape(guideLights, {
      ...common, name: 'guides', color: 'core', color2: 'accent', glow: 0.45, p: perspective,
    });
    fx.shape(jamb, {
      ...common, name: 'surround', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { rail, light: u => 0.33 + 0.67 * smooth((u - 0.09) / 0.18) },
    });
    fx.shape(pleats, {
      ...common, name: 'wall', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { open, leaves: 2 * Math.round(pairs), depth: calm ? depth * 0.5 : depth, rail },
    });
    fx.shape(splitLatch, {
      ...common, name: 'lock', color: 'accent', color2: 'secondary', color3: 'core',
      p: { open, charge, size: latch },
    });
    fx.sprites({
      name: 'glints', at: 0.15 * duration, count: sparks * fx.intensity, emit: 0.14,
      sprite: 'spark', from: { shape: 'disc', r: latch * radius * 0.5 },
      speed: [radius * 0.63, radius * 1.85], drag: 3.2, gravity: radius * 1.2,
      size: [radius * 0.014, radius * 0.031], sizeOver: u => 1 - u * u, aspect: [1.2, 2.5],
      life: [0.24, 0.54], color: ['core', 'accent', 'primary'], glow: 0.6,
    });
    fx.signal('open', (0.15 + opening) * duration);
    fx.sound('hit', { at: 0.13 * duration, pitch: 0.78, volume: 0.44 });
    fx.sound('whoosh', { at: 0.18 * duration, pitch: 0.69, volume: 0.65 });
    fx.sound('portal', { at: (0.11 + opening) * duration, pitch: 0.88, volume: 0.36 });
  },
});
