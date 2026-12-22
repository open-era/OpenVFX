import { defineEffect } from '../../core/index.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'nature.bleached-grass-fade',
  title: 'Bleached grass patch fading',
  category: 'nature',
  use: 'Place at the centre of a patch of sunburnt turf as the last dry grass withers away.',
  find: {
    en: ['bleached grass patch fading', 'dry grass disappearing', 'sun scorched lawn', 'withered straw tufts', 'parched turf fading away'],
    zh: ['褪色草斑消散', '枯草逐渐消失', '晒白的草丛', '干草枯萎', '干旱草地'],
  },
  events: ['weather.thunder'],
  timing: 'once', duration: 2.2, extent: 2.55, extentMax: 3.4, center: [0, 0.36],
  kind: 'strips', objects: [],
  params: {
    radius: { default: 1.85, min: 1.15, max: 2.3, about: 'Horizontal radius of the patch in units.' },
    depth: { default: 0.69, min: 0.34, max: 1, about: 'Front to back half-depth of the tuft bed.' },
    tufts: { default: 23, min: 12, max: 32, about: 'Number of rooted fans of straw.' },
    height: { default: 0.98, min: 0.55, max: 1.35, about: 'Length of the tall blades in each fan.' },
    width: { default: 0.105, min: 0.065, max: 0.15, about: 'Breadth of a blade near its base.' },
    splay: { default: 0.54, min: 0.26, max: 0.8, about: 'Sideways bow of the two outside leaves.' },
    hold: { default: 0.23, min: 0.08, max: 0.41, about: 'Fraction of the play before the outer grass starts to fade.' },
    chaff: { default: 19, min: 0, max: 36, about: 'Loose husks carried off the drying grass, 0 for none.' },
  },
  variants: {
    straw: { about: 'Tall wheat-coloured grass bends low in an open hayfield.', colors: ['#e6bf6e', '#90603c', '#f6d995', '#fff6d9'], params: { height: 1.3, tufts: 17, splay: 0.72 } },
    stubble: { about: 'A short, closely cropped patch quickly disappears after harvest.', speed: 1.35, params: { height: 0.56, depth: 0.88, tufts: 31, hold: 0.1, chaff: 5 } },
    frostKill: { about: 'Thin icy blades linger in a narrow strip after a killing frost.', colors: ['#a0c5dd', '#556b91', '#c3f3ef', '#f8ffff'], params: { width: 0.075, depth: 0.4, splay: 0.3, hold: 0.39, chaff: 32 } },
    sunbleached: {
      about: 'A broad sun-bleached meadow: pale sunburnt grass shifts from warm straw roots to bleached cream tips and pales slowly inward across the field.',
      colors: [{ at: 0, color: '#b08d59' }, { at: 0.35, color: '#e8d2a2' }, { at: 0.72, color: '#f8edd0' }, { at: 1, color: '#fffdf2' }],
      speed: 0.55,
      params: { radius: 2.3, depth: 1, tufts: 32, height: 1.18, width: 0.125, splay: 0.42, hold: 0.08, chaff: 10 },
    },
  },
  build(fx) {
    const { radius, depth, tufts, height, width, splay, hold, chaff } = fx.p as Record<
      'radius' | 'depth' | 'tufts' | 'height' | 'width' | 'splay' | 'hold' | 'chaff', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const motion = fx.reduced ? 0.18 : 1;
    const count = Math.round(tufts);
    const phase = fx.rand.range(0, 6.28);
    // Distribute roots by area, then paint the far edge first so the front blades overlap it.
    const roots = Array.from({ length: count }, (_, i) => {
      const r = Math.sqrt((i + 0.3) / count);
      const a = phase + 2.39996 * i + fx.rand.range(-0.14, 0.14);
      return { x: r * Math.cos(a), y: r * Math.sin(a), r };
    }).sort((a, b) => b.y - a.y);
    for (const { x, y, r } of roots) {
      const bx = x * radius * k, by = y * depth * k, bz = -y * radius * k * 0.85;
      const h = height * k * fx.rand.range(0.72, 1.12) * (1.12 - 0.32 * r);
      const lean = fx.rand.range(-0.2, 0.21) + x * 0.18;
      const delay = 0.45 * (1 - r) + 0.11 * (1 + x) + fx.rand.range(0, 0.09);
      const start = hold + (0.94 - hold) * delay;
      const finish = start + (0.96 - start) * (0.48 + 0.5 * (1 - r));
      const wilt = (u: number) => smooth((u - start) / (finish - start));
      const show = (u: number) => smooth((u + 0.03) / 0.1) * (1 - wilt(u));
      const span = k * fx.rand.range(0.24, 0.49);
      const tilt = fx.rand.range(-0.15, 0.15) * k;
      const dry = fx.recoloured('thatch') ? 'primary' : 'gold';
      fx.ribbon({
        name: 'thatch', dur: 2.2, segments: 2, color: ['secondary', dry, 'accent'],
        path: s => [bx + span * (2 * s - 1), by + tilt * (2 * s - 1) + k * (0.06 * Math.sin(3.14 * s) - 0.06), bz + tilt * 0.65 * (2 * s - 1)],
        width: u => 0.84 * width * k * show(u), taper: s => 4 * s * (1 - s),
        alpha: u => flat ? 1 : 0.75 * show(u), glow: 0,
      });
      for (let j = -2; j <= 2; j += 2) {
        const side = j * 0.45 + fx.rand.range(-0.16, 0.16);
        const length = h * (1 - 0.26 * Math.abs(side)) * fx.rand.range(0.6, 1.22);
        const curve = side * splay + lean + fx.rand.range(-0.18, 0.18);
        const zCurve = side * 0.36 * splay + fx.rand.range(-0.22, 0.22);
        const crook = fx.rand.range(-0.18, 0.18);
        const thick = width * k * fx.rand.range(1.08, 1.63);
        const bladePhase = phase + 2.1 * x + fx.rand.range(-0.35, 0.35);
        const outer = Math.abs(j) === 2;
        const name = outer ? 'fringe' : 'blades';
        const straw = fx.recoloured(name) ? 'primary' : 'gold';
        fx.ribbon({
          name, dur: 2.2, segments: 4, glow: 0,
          color: outer ? ['secondary', 'accent', straw, 'core'] : ['secondary', straw, 'core', 'core'],
          path: (s, u) => {
            const fold = wilt(u + 0.035 * side);
            const gust = motion * 0.075 * Math.sin(bladePhase + u * 6.9);
            const bend = curve * (0.35 + 0.65 * s) + crook * Math.sin(3.14 * s) + gust * s + motion * fold * 0.29 * s;
            const reach = length * s * (1 - 0.76 * smooth((fold - 0.46) / 0.54));
            return [
              bx + side * thick * 0.56 + reach * bend,
              by + reach * (1 - 0.24 * Math.abs(side) * s - fold * (0.28 + 0.51 * s)),
              bz + reach * (zCurve * (0.35 + 0.65 * s) + motion * 0.05 * Math.cos(bladePhase + u * 5.2) * s),
            ];
          },
          width: u => thick * show(u), taper: s => (1 - s) * (0.78 + 1.8 * s),
          alpha: u => flat ? 1 : show(u),
        });
      }
    }
    fx.sprites({
      name: 'chaff', sprite: 'shard', count: chaff * fx.intensity, at: hold * 1.6, emit: 0.75,
      from: { shape: 'box', w: 1.57 * radius * k, h: 1.1 * depth * k, at: [0, height * 0.61 * k] },
      flight: { from3d: { shape: 'sphere', at: [0, height * 0.61 * k, 0], r: 0.78 * radius * k }, tilt: 0.16, dragZ: 1.3, flowZ: 0.14 },
      life: [0.36, 0.68], dir: 0.45, spread: 1.15, speed: [0.32 * k, 1.15 * k], gravity: 1.65, drag: 1.3,
      size: [0.028, 0.053], aspect: [1.6, 2.8], spin: [-5, 5], color: ['core', 'primary', 'accent'],
      sizeOver: u => smooth(u / 0.2) * (1 - smooth((u - 0.4) / 0.6)), glow: 0,
    });
    fx.sound('whoosh', { at: hold * 1.6, volume: 0.13, pitch: 0.78 });
  },
});
