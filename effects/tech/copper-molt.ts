import { defineEffect, ease, keys } from '../../core/index.ts';
import { moltChassis, moltFan } from '../../shapes/copper-molt.ts';

export default defineEffect({
  id: 'tech.copper-molt', title: 'Mechanical bird shedding copper', category: 'tech',
  use: 'Place the chest at the flight point when a mechanical bird shakes loose its copper plumage.',
  find: {
    en: ['mechanical bird shedding copper', 'clockwork bird losing metal feathers', 'copper wing plates falling off', 'automaton molting', 'brass feather debris'],
    zh: ['机械鸟抖落铜羽', '发条鸟换羽', '铜制羽片脱落', '金属翅膀碎片', '机械鸟掉羽毛'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.1,
  extent: 2.35, extentMax: 3.1, kind: 'debris', objects: ['wings', 'bird'],
  params: {
    span: { default: 1.8, min: 1.3, max: 2.1, about: 'Half-span of the opened wings in units.' },
    spread: { default: 0.19, min: 0.145, max: 0.245, about: 'Angle between adjacent vanes in radians.' },
    stroke: { default: 0.32, min: 0.12, max: 0.49, about: 'Angle swept either side of the level wing position.' },
    tail: { default: 1, min: 0.68, max: 1.25, about: 'Length of the forked tail relative to the breastplate.' },
    count: { default: 3, min: 1, max: 5, about: 'Copper pieces shed per loosening vane.' },
    width: { default: 0.109, min: 0.073, max: 0.135, about: 'Half-width of the broadest loose plates.' },
    speed: { default: 0.78, min: 0.4, max: 1.22, about: 'Outward kick of the freed plates in units per second.' },
    fall: { default: 4.5, min: 2.5, max: 6, about: 'Downward acceleration of detached copper pieces.' },
  },
  variants: {
    copper: { about: 'Rose copper panels catch pale highlights as heavy plates break free.', colors: ['#d76a39', '#532237', '#ffbd75', '#ffedd1'], params: { width: 0.11, fall: 5.7, count: 2 } },
    verdigris: { about: 'A weathered green bird sheds a fine spray of oxidised flakes.', colors: ['#3fae95', '#163952', '#f1ac5e', '#fffada'], params: { count: 5, width: 0.074, stroke: 0.46, spread: 0.225 } },
    fledgling: { about: 'A small quick bird flicks a few narrow plates from short wings.', params: { span: 1.34, tail: 0.75, count: 1, spread: 0.16, speed: 0.52 }, speed: 1.35 },
  },
  build(fx) {
    const { span, spread, stroke, tail, count, width, speed, fall } = fx.p as Record<'span' | 'spread' | 'stroke' | 'tail' | 'count' | 'width' | 'speed' | 'fall', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.22, 0.22);
    const size = span * k;
    const open = keys([0, 0], [0.13, 1], [0.72, 1], [0.94, 0]);
    const sweep = (u: number) => 0.21 + stroke * (calm ? 0.12 : 1) * Math.cos(4 * Math.PI * u + phase);
    const wing = (u: number) => size * ease.out(open(u));
    const dur = 1.88;
    const metal = (part: string) => fx.recoloured(part) ? 'primary' : 'gold';
    fx.shape(moltFan, {
      name: 'wings', dur, size: wing, color: metal('wings'), color2: fx.recoloured('wings') ? 'secondary' : 'bad', color3: 'accent', glow: 0.03,
      p: { sweep, spread, shed: u => (u * dur - 0.31) / 0.205, glint: u => 1.3 * u + phase },
    });
    fx.shape(moltChassis, {
      name: 'bird', dur, size: u => wing(u) * 0.61, color: metal('bird'), color2: 'secondary', color3: 'accent', glow: 0.02,
      p: { tail, turn: u => phase + (calm ? 0.12 : 3.14) * u },
    });

    // The middle row lets go first, then successive pairs either side of it.
    for (let i = 0; i < 6; i++) {
      const at = 0.34 + Math.abs(i - 2) * 0.205;
      const angle = sweep(at / dur) + (2.5 - i) * spread;
      const arm = 0.728 - 0.059 * i;
      for (const side of [-1, 1]) {
        const x = side * size * (0.135 + arm * Math.cos(angle));
        const y = size * (0.075 + arm * Math.sin(angle));
        const drift = speed * k * (calm ? 0.42 : 1);
        const spin = fx.rand.range(3.8, 7.8) * side * (calm ? 0.16 : 1);
        const w = width * k / Math.sqrt(fx.look.chunk);
        // Built in 3D: the wings are raked back in depth, outer vanes furthest from the breastplate, so each
        // shed point sits on a different depth plane. Plates and filings are born from a small sphere around
        // that point and kicked outward in x, y and z, while the planar `from` stays authored for the 2D view.
        const zAt = -size * (0.05 + 0.16 * arm);
        fx.sprites({
          name: 'plates', at, sprite: 'diamond', count: Math.round(count * fx.intensity), emit: 0.09, life: [0.68, 0.93],
          from: { shape: 'point', at: [x, y] }, dir: side > 0 ? angle : Math.PI - angle, spread: 1.32,
          flight: { from3d: { shape: 'sphere', at: [x, y, zAt], r: Math.max(0.025, 0.55 * w) }, tilt: 0.42, dragZ: 0.95, flowZ: 0.24 * side },
          gravity: fall * k * (calm ? 0.52 : 1), speed: [drift * 0.31, drift], drag: 0.9,
          rot: side > 0 ? angle : Math.PI - angle, spin: [spin * 0.4, spin], aspect: [1.55, 2.55], size: [w * 0.63, w],
          sizeOver: keys([0, 0.75], [0.14, 1], [0.61, 0.92], [1, 0]),
          color: [metal('plates'), fx.recoloured('plates') ? 'secondary' : 'bad', metal('plates'), 'core', 'secondary'], glow: 0.08,
        });
        fx.sprites({
          name: 'filings', at, sprite: 'spark', count: Math.round(1.4 * count * fx.intensity), life: [0.19, 0.42],
          from: { shape: 'point', at: [x, y] }, speed: [drift, drift * 2.2], gravity: fall * k, drag: 3,
          flight: { from3d: { shape: 'sphere', at: [x, y, zAt], r: Math.max(0.02, 0.38 * w) }, tilt: 0.48, dragZ: 2.4, flowZ: 0.26 * side },
          size: [w * 0.31, w * 0.64], aspect: [1.4, 2.8], sizeOver: u => 1 - u * u,
          color: ['core', metal('filings'), 'accent'], glow: 0.7,
        });
      }
    }
    fx.sound('sparkle', { at: 0.33, pitch: 1.22, volume: 0.27 });
    fx.sound('sparkle', { at: 0.76, pitch: 0.82, volume: 0.19 });
  },
});
