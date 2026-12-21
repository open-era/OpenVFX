import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { broomDew } from '../../shapes/broom-bristle-dew.ts';

export default defineEffect({
  id: 'water.broom-bristle-dew',
  title: 'Dew dripping from broom bristles',
  category: 'water',
  use: 'Place at the lower edge of a damp straw broom as dew gathers on the bristle tips and drips off.',
  find: {
    en: ['dew dripping from broom bristles', 'wet broom shedding drops', 'water beading on brush tips', 'dripping straw broom'],
    zh: ['扫帚毛尖滴落露珠', '湿扫把滴水', '刷毛末端凝结水珠', '草扫帚上的露水'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.6, extent: 2.06, extentMax: 2.58,
  kind: 'drops', objects: ['handle', 'bristles', 'binding'], elemental: true,
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of drops that separate from the straw.' },
    radius: { default: 0.135, min: 0.085, max: 0.18, about: 'Half width of a ripe bead of dew.' },
    span: { default: 1.16, min: 0.76, max: 1.54, about: 'Half width of the splayed broom head.' },
    length: { default: 0.94, min: 0.69, max: 1.18, about: 'Bristle length below the binding.' },
    lean: { default: 0.32, min: -0.46, max: 0.6, about: 'Sideways displacement of the binding from the tips.' },
    hang: { default: 0.46, min: 0.24, max: 0.65, about: 'Seconds spent gathering into a pendant drop.' },
    fall: { default: 1.67, min: 1.02, max: 2.04, about: 'Distance a free drop travels at normal gravity.' },
  },
  variants: {
    soaked: { about: 'A broad yard broom releases a heavy succession of large drops.', params: { count: 9, radius: 0.17, span: 1.51, hang: 0.32, lean: -0.35 } },
    whisk: { about: 'Three tiny drops cling to a short narrow hand brush.', params: { length: 0.7, span: 0.78, count: 3, radius: 0.096, lean: 0.08, fall: 1.19 }, speed: 0.86 },
    sunrise: { about: 'Long amber straw catches the morning light above slow blue beads.', params: { length: 1.16, hang: 0.64, lean: 0.55, radius: 0.16 }, parts: { bristles: { colors: ['#edb955', '#9c5127', '#ffe7a7'] }, handle: { colors: '#a75d36' }, binding: { colors: '#da6441' }, dew: { colors: '#42cfff' }, drops: { colors: '#42cfff' } } },
  },
  build(fx) {
    const { count, radius, span, length, lean, hang, fall } = fx.p as Record<
      'count' | 'radius' | 'span' | 'length' | 'lean' | 'hang' | 'fall', number>;
    const strength = Math.sqrt(fx.intensity);
    const broomLife = 2.48;
    const open = (u: number) => ease.outCubic(clamp01(u / 0.08)) * ease.smooth(clamp01((1 - u) / 0.19));
    const shaft = (s: number, u: number, edge: number): Vec2 => [
      (lean * (1 + 0.92 * s) + edge) * open(u), (length - 0.02 + 0.96 * s) * open(u),
    ];
    fx.ribbon({ dur: broomLife, name: 'handle', path: (s, u) => shaft(s, u, 0), segments: 4,
      width: u => 0.19 * open(u), color: ['secondary', 'primary', 'secondary'] });
    fx.ribbon({ dur: broomLife, name: 'handle', path: (s, u) => shaft(s, u, -0.042), segments: 4,
      width: u => 0.04 * open(u), color: ['primary', 'accent'] });

    // The bound roots stay tight; below the cord each tuft fans out and splits.
    const spanWeight = (s: number) => 0.62 + 0.54 * Math.sin(Math.PI * s * 0.78) - 0.45 * s ** 6;
    const tips: Vec2[] = [];
    for (let i = 0; i < 17; i++) {
      const f = i / 8 - 1;
      const x = span * f + fx.rand.range(-0.021, 0.021);
      const y = 0.12 * f * f - 0.22 * lean * f + fx.rand.range(-0.063, 0.055);
      const bow = fx.rand.range(-0.046, 0.046) - lean * 0.12;
      tips.push([x, y]);
      const strand = (s: number, u: number, split: number): Vec2 => {
        const arch = s * (1 - s);
        return [open(u) * (lerp(lean + 0.21 * f, x, s) + 4 * arch * bow + split * s * s),
          open(u) * (lerp(length + 0.11, y, s) + 0.03 * f * arch)];
      };
      fx.ribbon({ dur: broomLife, name: 'bristles', segments: 10, path: (s, u) => strand(s, u, 0),
        width: u => open(u) * span * 0.166, taper: spanWeight,
        color: i % 3 === 0 ? ['secondary', 'accent', 'primary'] : ['secondary', 'primary', 'secondary'] });
      fx.ribbon({ dur: broomLife, name: 'bristles', segments: 9, path: (s, u) => strand(s, u, -0.052 * span),
        width: u => open(u) * 0.033 * span, taper: s => 1 - 0.58 * s ** 3,
        color: i % 2 ? ['primary', 'accent', 'accent'] : ['accent', 'secondary', 'primary'] });
    }
    for (let i = 0; i < 3; i++) {
      const band = i === 2 ? 0.28 : i * 0.085;
      const w = 0.34 + band * (span - 0.21);
      fx.ribbon({ dur: broomLife, name: 'binding', segments: 12, width: u => (i === 2 ? 0.074 : 0.109) * open(u),
        path: (s, u) => [(lean * (1 - band) + w * (2 * s - 1)) * open(u),
          (length + 0.064 - band - 0.036 * Math.sin(Math.PI * s) - 0.09 * lean * (2 * s - 1)) * open(u)],
        color: i === 1 ? ['primary', 'accent', 'primary'] : ['secondary', 'accent', 'secondary'] });
    }

    const water = (part: string) => fx.recoloured(part, true) ? 'primary' as const : 'accent' as const;
    const n = Math.min(12, Math.max(2, Math.round(count * strength)));
    const start = fx.rand.int(15);
    const flight = 0.66;
    const gravity = 2 * fall * (fx.reduced ? 0.34 : 1) / (flight * flight);
    for (let i = 0; i < n; i++) {
      const [x, y] = tips[1 + (start + i * 4) % 15]!;
      const release = 0.59 + 1.17 * i / (n - 1) + fx.rand.range(-0.028, 0.028);
      const collect = Math.min(hang, release - 0.17);
      const r = radius * fx.rand.range(0.79, 1.1) * Math.sqrt(strength);
      const swell = (u: number) => r * ease.out(u);
      const height = (u: number) => swell(u) * (1 + 0.64 * u ** 4);
      const base = y - 0.85 * height(1);
      fx.shape(broomDew, { name: 'dew', at: release - collect, dur: collect,
        pos: u => [x, y - 0.85 * height(u)], size: [swell, height],
        color: water('dew'), color2: 'secondary', color3: 'core', p: { neck: u => u ** 3 } });

      // On separation the stretched bead recoils, then rounds out as it falls.
      const round = keys([0, 1], [0.12, 1.15], [0.28, 1], [0.78, 1], [1, 0]);
      const drift = (u: number): Vec2 => {
        const travel = 0.5 * (flight * u) ** 2;
        const h = base + (fx.look.lift - fx.look.gravity * gravity) * travel;
        const floor = fx.look.floor;
        return [x + fx.look.wind * travel, floor && floor.y <= base ? Math.max(floor.y, h) : h];
      };
      fx.shape(broomDew, { name: 'drops', at: release, dur: flight, pos: drift,
        size: [u => r * round(u), u => r * round(u) * (1.04 + 0.6 * Math.exp(-18 * u) + 0.27 * u)],
        color: water('drops'), color2: 'secondary', color3: 'core', p: { neck: u => Math.exp(-12 * u) } });
      fx.sprites({ name: 'pearls', at: release + 0.06, sprite: 'mote', count: 2 * fx.intensity,
        from: { shape: 'point', at: [x, y] }, speed: [0.04, 0.27], dir: 0, spread: Math.PI * 2,
        gravity, life: [0.31, 0.51], size: [0.24 * r, 0.43 * r], sizeOver: u => 1 - u ** 3,
        color: ['core', 'primary', 'accent'], glow: 0.28 });
      fx.sound('pop', { at: release, pitch: 1.61 - r * 2.4, volume: 0.09 });
    }
  },
});
