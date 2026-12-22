import { defineEffect, fade, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'nature.sea-lily-silt',
  title: 'Sea lily shakes off sediment',
  category: 'nature',
  use: 'Place at the foot of a disturbed sea lily as its feathery arms shake loose a cloud of silt.',
  find: {
    en: ['sea lily shakes off sediment', 'crinoid shaking silt loose', 'feather star dust cloud', 'underwater fronds shedding sand'],
    zh: ['海百合抖落泥沙', '海底羽状腕摆动', '海羊齿扬起沉积物', '水下淤泥扩散'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.4, center: [0, 1.2], extent: 2.55, extentMax: 3.5,
  kind: 'grains', objects: ['stalk', 'arms', 'pinnules'],
  params: {
    reach: { default: 1.75, min: 1.3, max: 2.15, about: 'Length of the feathered arms from the cup to their tips.' },
    fan: { default: 1.42, min: 1.05, max: 1.8, about: 'Angle in radians from the centre to either outer arm.' },
    feather: { default: 0.3, min: 0.19, max: 0.38, about: 'Length of the paired filaments along each arm.' },
    flick: { default: 0.28, min: 0.09, max: 0.44, about: 'How sharply the fan snaps open after curling in.' },
    count: { default: 18, min: 7, max: 32, about: 'Number of grains dislodged per arm.' },
    drift: { default: 1.2, min: 0.55, max: 1.85, about: 'Initial speed of the silt before water resistance slows it.' },
    grain: { default: 0.048, min: 0.03, max: 0.075, about: 'Size of individual sediment grains.' },
  },
  variants: {
    lagoon: { about: 'Long turquoise arms open into a wide fan above a pale sand bank.',
      colors: ['#2ab9ab', '#19598d', '#ffce7e', '#fff3ca'], params: { reach: 2.1, fan: 1.75, feather: 0.29 } },
    fineSilt: { about: 'A dense veil of fine mud hangs over the crown in still water.',
      params: { count: 32, grain: 0.033, drift: 0.7, flick: 0.14 }, speed: 0.8 },
    coarseSand: { about: 'A compact crown gives a hard flick and throws a few heavy grains.',
      params: { fan: 1.1, reach: 1.4, flick: 0.43, grain: 0.075, count: 9, drift: 1.7 }, gravity: 1.8 },
  },
  build(fx) {
    const { reach, fan, feather, flick, count, drift, grain } = fx.p as Record<
      'reach' | 'fan' | 'feather' | 'flick' | 'count' | 'drift' | 'grain', number>;
    const motion = fx.reduced ? 0.25 : 1;
    const phase = fx.rand.angle();
    const dur = 2.2;
    const width = keys([0, 0.12], [0.09, 1], [0.76, 1], [1, 0]);
    const snap = keys([0, 0], [0.12, -0.75], [0.19, 1], [0.26, -0.55], [0.34, 0.38], [0.44, -0.16], [0.6, 0]);
    const sway = (u: number) => motion * (0.09 * Math.sin(6 * u + phase) + 0.32 * flick * snap(u));
    const stem = (s: number, u: number): [number, number, number] =>
      [
        s * sway(u) - 0.075 * Math.sin(5 * s) * (1 - s),
        0.88 * s,
        0.05 * s * Math.sin(s * Math.PI) + 0.06 * s * motion * Math.cos(5 * u + phase),
      ];
    fx.ribbon({ name: 'stalk', dur, path: stem, segments: 12, color: ['secondary', 'primary', 'accent'],
      width: u => 0.11 * width(u), taper: s => 0.72 + 0.65 * s ** 5 + 0.14 * Math.cos(45 * s) });
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'stalk', dur, segments: 8, color: ['primary', 'secondary'],
        path: (s, u) => {
          const base = stem(0.21, u);
          return [base[0] + side * 0.37 * s, 0.185 * (1 - s) ** 2, base[2] + side * 0.22 * s];
        },
        width: u => 0.1 * width(u), taper: s => 1 - s * s });
    }

    for (let i = -3; i <= 3; i++) {
      const lane = i / 3;
      const length = reach * (0.93 + 0.07 * Math.sin(fx.rand.angle()));
      const curl = 0.18 * Math.sin(fx.rand.angle()) - 0.27 * lane;
      const zCup = (i % 2 === 0 ? 1 : -1) * (0.34 + 0.38 * (1 - Math.abs(lane) * 0.6));
      const angle = (s: number, u: number) => lane * fan + curl * s ** 3 +
        motion * (flick * (lane + 0.24) * snap(u - 0.045 * s - 0.012 * Math.abs(i)) * s +
          0.08 * s * Math.sin(7 * u + phase + lane - 3 * s));
      const arm = (s: number, u: number): [number, number, number] => {
        const a = angle(s, u);
        const top = stem(1, u);
        const bowZ = zCup * length * Math.sin(Math.min(1, s) * Math.PI * 0.62) * 0.66;
        return [top[0] + length * s * Math.sin(a), top[1] + length * s * Math.cos(a), top[2] + bowZ];
      };
      fx.ribbon({ name: 'arms', dur, path: arm, segments: 16, width: u => 0.132 * width(u),
        taper: s => 1 - 0.78 * s, color: ['secondary', 'primary', 'core'] });
      // Both rows grow from the same moving spine, with the second row half a joint behind.
      for (let j = 0; j < 7; j++) {
        for (const side of [-1, 1]) {
          const root = 0.2 + j * 0.115 + side * 0.018;
          const span = feather * (0.4 + 0.64 * Math.sin(Math.PI * root));
          fx.ribbon({ name: 'pinnules', dur, segments: 3, width: u => 0.106 * width(u),
            taper: s => (1 - s) ** 0.54, color: side > 0 ? ['primary', 'accent'] : ['secondary', 'primary'],
            path: (s, u) => {
              const [x, y, z] = arm(root, u);
              const a = angle(root, u) + side * (1.14 - 0.45 * s) + curl * 2 * root ** 3;
              return [
                x + s * span * Math.sin(a),
                y + s * span * Math.cos(a),
                z + side * s * span * 0.36 * Math.cos(a),
              ];
            } });
        }
      }
      // Sample the actual moving arm at release. Only the loosened material drifts with the current.
      const at = 0.47 + 0.03 * Math.abs(i) + 0.05 * Math.sin(fx.rand.angle());
      const from = arm(0.69 + 0.18 * Math.sin(fx.rand.angle()), at / dur);
      const mid = arm(0.68, at / dur);
      const speed = drift * (fx.reduced ? 0.5 : 1);
      const dir = Math.PI / 2 - lane * 0.74 - 0.34;
      const haze = 1 - 0.36 * fx.look.solid;
      fx.sprites({ name: 'cloud', sprite: 'puff', at, emit: 0.18, count: count * 0.45 * fx.intensity,
        from: { shape: 'disc', at: [from[0], from[1]], r: 0.18 },
        flight: { from3d: { shape: 'sphere', at: from, r: 0.24 }, tilt: 0.14, dragZ: 1.4, flowZ: 0.1 },
        life: [0.85, 1.48], dir, spread: 1.7,
        speed: [speed * 0.35, speed], drag: 1.8, gravity: 0.23, size: [0.18 * haze, 0.34 * haze],
        sizeOver: keys([0, 0.12], [0.46, 1.2], [1, 0]), color: ['accent', 'secondary'],
        alpha: 0.28, alphaOver: fade(0.22, 0.62), glow: 0 });
      const grit = grain * (fx.look.theme.pixel > 0 ? 0.72 : 1);
      const fromA = arm(0.42, at / dur);
      const fromB = arm(0.93, at / dur);
      fx.sprites({ name: 'silt', sprite: 'mote', at, emit: 0.16, count: count * fx.intensity,
        from: { shape: 'line', from: [fromA[0], fromA[1]], to: [fromB[0], fromB[1]] },
        flight: { from3d: { shape: 'sphere', at: mid, r: 0.34 }, tilt: 0.18, dragZ: 1.3, flowZ: 0.1 },
        life: [0.82, 1.5], dir, spread: 2.45,
        speed: [speed * 0.48, speed * 1.4], drag: 1.7, gravity: 0.85, wobble: { amp: 0.055 * motion, freq: 1.6 },
        size: [grit * 0.58, grit * 1.35], sizeOver: keys([0, 0.5], [0.13, 1], [0.58, 0.86], [1, 0]),
        color: ['accent', 'accent', 'secondary'], alphaOver: fade(0.08, 0.45), glow: 0.08 });
    }
    fx.shape(disc, { name: 'stalk', dur, pos: u => stem(1, u), size: u => 0.19 * width(u),
      color: 'secondary', color2: 'accent', p: { hole: -0.1, radius: 0.86, bloom: 0 } });
    fx.sound('hit', { at: 0.44, pitch: 0.65, volume: 0.14 });
  },
});
