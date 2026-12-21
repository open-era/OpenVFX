import { defineEffect, ease } from '../../core/index.ts';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const duration = 0.96;
const ropeLife = 0.85;

export default defineEffect({
  id: 'destruction.rope-snap', title: 'Rope snap with dust', category: 'destruction',
  use: 'Place at the weak point of a loaded rope along the x axis as it breaks and the frayed ends whip apart through a puff of dust.',
  find: {
    en: ['rope snapping with dust puff', 'frayed rope breaks', 'taut cord snaps in two', 'broken towline recoil', 'burst of hemp fibres'],
    zh: ['绳索断裂扬尘', '麻绳崩断', '绳头回弹', '绳子绷断冒出灰尘'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 2.55, extentMax: 3.35,
  kind: 'cord', objects: ['rope', 'fray'],
  params: {
    span: { default: 2.32, min: 1.65, max: 3.1, about: 'Distance from the break to each anchor.' },
    thickness: { default: 0.23, min: 0.14, max: 0.34, about: 'Width of the twisted rope.' },
    tension: { default: 0.15, min: 0.09, max: 0.24, about: 'Seconds spent pulling the sag out before the break.' },
    recoil: { default: 0.49, min: 0.32, max: 0.68, about: 'Fraction of each half pulled back by the first jerk.' },
    whip: { default: 0.68, min: 0.22, max: 1.05, about: 'Bend of the wave travelling out from each cut end.' },
    fray: { default: 0.45, min: 0.21, max: 0.55, about: 'Length of the longest unravelled fibres.' },
    dust: { default: 0.85, min: 0.48, max: 1.15, about: 'Scale of the dust cloud released at the split.' },
    count: { default: 19, min: 8, max: 34, about: 'Number of loose flecks flung out of the braid.' },
  },
  variants: {
    hawser: { about: 'A heavy dock rope strains slowly and throws off a broad cloud of grit.', colors: ['#d69753', '#743e2a', '#ffdc95'], params: { thickness: 0.34, tension: 0.23, dust: 1.14, count: 32, whip: 0.43 } },
    twine: { about: 'A thin garden tie parts with a quick flick and a trace of powder.', speed: 1.28, colors: ['#30b78d', '#166876', '#dcf45c'], params: { thickness: 0.18, tension: 0.1, fray: 0.23, dust: 0.61, count: 9 } },
    towline: { about: 'A long rescue line kicks back hard with long loose tails.', colors: ['#fc5927', '#932458', '#fff1ae'], params: { span: 3, recoil: 0.65, fray: 0.51, whip: 1.02 } },
  },
  build(fx) {
    const { span, thickness, tension, recoil, whip, fray, dust, count } = fx.p as Record<
      'span' | 'thickness' | 'tension' | 'recoil' | 'whip' | 'fray' | 'dust' | 'count', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const turn = fx.rand.next() < 0.5 ? -1 : 1;
    const since = (u: number) => Math.max(0, u * ropeLife - tension);
    const finish = (u: number) => 1 - smooth((u - 0.64) / 0.36);
    const open = (u: number) => ease.outCubic(clamp(since(u) / (calm ? 0.28 : 0.16)));
    const width = (u: number) => thickness * finish(u) * (1 + 0.14 * (1 - smooth(u * ropeLife / tension)));
    const puff = dust * (calm ? 0.72 : 1);
    fx.sprites({
      name: 'dust', at: tension, sprite: 'puff', count: 11 * fx.intensity, emit: 0.042,
      from: { shape: 'disc', r: puff * 0.11 }, life: [0.37, 0.61], speed: [0.32 * puff, 3.3 * puff], drag: 4.2,
      gravity: -1.4, size: [0.22 * puff, (fx.look.solid > 0 ? 0.4 : 0.54) * puff], spin: [-2.8, 2.8],
      sizeOver: u => (0.33 + ease.outCubic(clamp(u * 3))) * (1 - smooth((u - 0.32) / 0.68)),
      color: ['accent', 'primary', 'secondary'], alphaOver: u => 0.78 * (1 - u * u), glow: 0,
    });

    for (const side of [-1, 1]) {
      const strength = whip * turn * side * (0.84 + 0.24 * fx.rand.next());
      // Track a material point from its fixed anchor (0) to its torn end (1).
      const spine = (s: number, u: number): [number, number] => {
        const t = since(u);
        const slack = 1 - smooth(u * ropeLife / tension);
        const kick = open(u) * recoil * (calm ? 0.76 : 1 - 0.18 * smooth((t - 0.13) / 0.19));
        const x = span * (1 - s * (1 - kick) * finish(u));
        const front = t - 0.17 * (1 - s);
        const wave = 0.5 * (front + Math.hypot(front, 0.045)) * smooth(t / 0.05);
        const bend = calm ? 0.26 * open(u) : Math.sin(wave * 22) * Math.exp(-wave * 4.8) * 1.4;
        const y = -0.31 * slack * s * (2 - s) + strength * bend * s * finish(u);
        return [side * x, y];
      };
      fx.ribbon({ name: 'rope', dur: ropeLife, segments: 24, head: 1, tail: 0, path: spine,
        color: 'secondary', width, taper: s => 1 - 0.14 * s, glow: 0 });
      // Opposite lays meet at the unbroken centre, then travel with their own half.
      for (const lay of [-1, 1]) {
        const twist = (s: number) => phase + side * (1 - s) * span * 4.1 / thickness + lay * Math.PI / 2;
        fx.ribbon({ name: 'rope', dur: ropeLife, segments: 76, head: 1, tail: 0,
          path: (s, u) => {
            const [x, y] = spine(s, u);
            return [x, y + width(u) * 0.21 * Math.sin(twist(s))];
          },
          width: u => 0.51 * width(u), taper: s => 0.69 + 0.3 * Math.cos(twist(s)),
          color: lay > 0 ? 'primary' : 'accent', glow: 0,
        });
      }
      for (let i = -1; i <= 1; i++) {
        const length = fray * (i === 0 ? 1 : 0.58 + 0.36 * fx.rand.next());
        const curl = fx.rand.angle();
        const spread = i * 0.77 + 0.23 * (fx.rand.next() - 0.5);
        fx.ribbon({ name: 'fray', dur: ropeLife, segments: 8, head: 1, tail: 0,
          path: (s, u) => {
            const [x, y] = spine(1, u);
            const [, shoulder] = spine(0.86, u);
            const f = open(u) * finish(u);
            const tilt = Math.atan2(y - shoulder, span * 0.14) * 0.72;
            const flick = Math.sin(4 * s + curl + since(u) * (calm ? 0 : 15));
            const across = i * thickness * 0.21 + length * s * (spread + 0.23 * flick);
            return [x - side * f * (length * s * Math.cos(tilt) - across * Math.sin(tilt)),
              y + f * (length * s * Math.sin(tilt) + across * Math.cos(tilt))];
          },
          width: u => width(u) * open(u) * 0.45, taper: s => 1 - 0.69 * s,
          color: i === 0 ? 'primary' : i > 0 ? 'accent' : 'secondary', glow: 0,
        });
      }
    }
    fx.sprites({ name: 'fibres', at: tension, sprite: 'shard', count: count * fx.intensity,
      from: { shape: 'disc', r: 0.09 }, speed: calm ? [0.6, 1.8] : [2.4, 5.9], drag: 3.2,
      life: [0.22, 0.53], gravity: 4.8, size: [0.028, 0.064], aspect: [1.4, 3.8], spin: [-12, 12],
      sizeOver: u => 1 - smooth((u - 0.18) / 0.82), color: ['core', 'accent', 'secondary'], glow: 0.12 });
    fx.signal('snap', tension);
    fx.feel({ at: tension, shake: 0.13 });
    fx.sound('hit', { at: tension, pitch: 1.55, volume: 0.72 });
  },
});
