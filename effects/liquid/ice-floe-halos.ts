import { defineEffect, keys, TAU } from '../../core/index.ts';
import { floeHalos } from '../../shapes/ice-floe-halos.ts';

export default defineEffect({
  id: 'liquid.ice-floe-halos', title: 'Floating ice reflecting glowing rings', category: 'liquid',
  use: 'Mark a protected crossing by placing a hovering pair of halos over a floating slab of ice at the waterline.',
  find: {
    en: ['floating ice reflecting glowing rings', 'ice floe with mirrored halos', 'luminous circles on frozen water', 'floating frost platform'],
    zh: ['浮冰倒映发光圆环', '冰面光环倒影', '漂浮冰台', '冰块水波'],
  },
  events: ['shield.on', 'buff.defense'], kind: 'rings', objects: ['floe'], elemental: true,
  timing: 'loop', duration: 4, release: 0.6, extent: 2.1, extentMax: 2.65,
  params: {
    radius: { default: 2.1, min: 1.4, max: 2.65, about: 'Half span of the ice and its surrounding wake.' },
    thickness: { default: 0.24, min: 0.15, max: 0.34, about: 'Depth of ice visible below the polished face.' },
    bob: { default: 0.056, min: 0.012, max: 0.095, about: 'Vertical travel of the floe with the swell.' },
    lift: { default: 0.34, min: 0.27, max: 0.41, about: 'Height of the lower light ring above the ice.' },
    span: { default: 0.52, min: 0.39, max: 0.62, about: 'Radius of the lower halo relative to the wake.' },
    width: { default: 0.034, min: 0.022, max: 0.055, about: 'Thickness of the glowing bands and their mirrored tracks.' },
    polish: { default: 0.86, min: 0.42, max: 1, about: 'Strength of the reflected light on the ice.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of suspended rings and matching reflections.' },
    sweep: { default: 1, min: 0.4, max: 1.6, about: 'Travel of the bright glints along each ring in a swell.' },
  },
  variants: {
    stillPool: { about: 'A broad low ring hangs over a thin, nearly motionless sheet.', params: { count: 1, bob: 0.014, lift: 0.27, span: 0.61, thickness: 0.15 }, speed: 0.7 },
    beacon: { about: 'Three bright tiers mark a deep slab in rough water.', params: { count: 3, thickness: 0.33, width: 0.048, span: 0.59, bob: 0.086 }, speed: 1.25 },
    moonShard: { about: 'A small violet floe catches narrow silver bands.', colors: ['#9adfff', '#414895', '#c397ff', '#f3fbff'], params: { radius: 1.45, span: 0.41, width: 0.024, lift: 0.4, polish: 1 } },
  },
  build(fx) {
    const { radius, thickness, bob, lift, span, width, polish, count, sweep } = fx.p as Record<
      'radius' | 'thickness' | 'bob' | 'lift' | 'span' | 'width' | 'polish' | 'count' | 'sweep', number>;
    const phase = fx.rand.next() * TAU;
    const motion = fx.reduced ? 0.15 : 1;
    const size = 1.18 * radius * Math.sqrt(fx.intensity);
    const sUnit = radius * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.12, 0.96], [0.6, 0.1], [0.7, 0]) };
    const ribbonClose = {
      size: keys([0, 1], [0.12, 0.96], [0.45, 0.08], [0.56, 0]),
      alpha: keys([0, 1], [0.12, 0.96], [0.4, 0.05], [0.48, 0]),
    };
    const cut = fx.rand.next() - 0.5;
    const wave = (u: number) => Math.sin(u * TAU * 2 + phase) * bob * motion;
    const turn = (u: number) => Math.sin(u * TAU + phase) * motion;
    const roll = (u: number) => Math.cos(u * TAU + phase) * motion;
    const rings = Math.round(count);
    const p = {
      thickness, lift, span, width, polish, count: rings, sweep: sweep * motion,
      wave, turn, roll, cut,
    };
    const flat = fx.look.solid > 0;
    const ice = flat ? 'accent' : 'primary';
    const light = flat ? 'primary' : 'accent';
    fx.shape(floeHalos, { name: 'wake', facing: 'upright', pos: [0, 0, -0.05 * size], size, close, color: ice, color2: 'secondary', color3: 'core', glow: 0.32, p: { ...p, layer: 0 } });
    fx.shape(floeHalos, { name: 'floe', facing: 'upright', pos: [0, 0, 0], size, close, color: ice, color2: 'secondary', color3: 'core', glow: 0, p: { ...p, layer: 1 } });
    fx.shape(floeHalos, { name: 'reflection', facing: 'upright', pos: [0, 0, 0.03 * size], size, close, color: light, color2: ice, color3: 'core', glow: 0.12, p: { ...p, layer: 2 } });
    // True 3D hovering circular halos suspended in horizontal space above the ice slab.
    for (let i = 0; i < rings; i++) {
      fx.ribbon({
        name: 'halos', dur: 4, segments: 44, close: ribbonClose, taper: () => 1,
        color: [light, 'core', light, ice, 'core', light],
        glow: flat ? 0 : 0.74,
        width: 1.55 * width * (1 - 0.12 * i) * sUnit,
        path: (s, u) => {
          const wv = wave(u), tr = turn(u), rl = roll(u);
          const r = span * (1 - 0.245 * i) * (1 + 0.045 * rl) * sUnit;
          const cx = (0.042 * tr + 0.045 * rl) * sUnit;
          const height = lift + 0.232 * i + 0.03 * tr - 0.55 * wv;
          const cy = (-0.095 + wv + height) * sUnit;
          const angle = s * TAU + i * 2.3 + sweep * motion * 2.1 * tr + 0.5;
          const xOff = Math.cos(angle) * r;
          const sinA = Math.sin(angle);
          return [
            cx + xOff,
            cy + sinA * r * 0.19 + xOff * (0.043 * rl + 0.03 * cut),
            sinA * r * 0.85,
          ];
        },
      });
    }
    fx.sound('shield', { volume: 0.32 });
  },
});
