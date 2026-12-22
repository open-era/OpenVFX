import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';

const phase = (t: number, start: number, span: number) => Math.min(1, Math.max(0, (t - start) / span));
const smooth = (x: number) => x * x * (3 - 2 * x);
const duration = 1.48;

export default defineEffect({
  id: 'nature.branch-snap', category: 'nature', title: 'Branch snaps and scatters leaves',
  use: 'Place the break at the point where a blow snaps a leafy tree limb in two.',
  find: {
    en: ['branch snaps scattering leaves', 'tree limb breaks in two', 'breaking twig with flying leaves', 'bough splinters', 'burst of broad leaves'],
    zh: ['树枝折断树叶四散', '枝条断裂', '树枝折断木屑飞溅', '树叶纷飞'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 2.65, extentMax: 3.45,
  kind: 'spray', objects: ['branch', 'twigs', 'foliage'],
  params: {
    length: { default: 1.65, min: 1.15, max: 1.94, about: 'Length of each half of the limb.' },
    thickness: { default: 0.23, min: 0.15, max: 0.33, about: 'Bark width where the wood splits.' },
    snap: { default: 0.21, min: 0.12, max: 0.34, about: 'Seconds of strain before the fibres tear.' },
    recoil: { default: 0.48, min: 0.28, max: 0.72, about: 'Distance the cut faces spring apart on each side.' },
    count: { default: 16, min: 8, max: 28, about: 'Number of broad leaves shaken loose.' },
    leafSize: { default: 0.15, min: 0.1, max: 0.21, about: 'Width of the leaves and the canopy they form.' },
    speed: { default: 3.6, min: 2, max: 4.8, about: 'Launch speed of the outermost leaves.' },
    flutter: { default: 1, min: 0.3, max: 1.6, about: 'Strength of the rolling, side to side leaf motion.' },
  },
  variants: {
    sapling: { about: 'A thin green stem flicks a few tender leaves into the air.', speed: 1.24,
      colors: ['#80ca52', '#376542', '#d8f287'], params: { length: 1.25, thickness: 0.15, count: 8, leafSize: 0.12, recoil: 0.3 } },
    autumn: { about: 'Large copper and golden leaves flutter slowly off a dry bough.', speed: 0.83,
      colors: ['#f68e29', '#873e26', '#ffcf50'], params: { count: 24, leafSize: 0.19, flutter: 1.5, speed: 2.9 } },
    storm: { about: 'A heavy limb wrenches apart with a wide spray of splinters and leaves.',
      params: { thickness: 0.32, recoil: 0.71, speed: 4.7, snap: 0.14, count: 28 }, parts: { chips: { size: 1.4 } } },
    mintBurst: { about: 'A tight puff of mint-green leaves bursts out with no branch showing, for mint tossed inside a pitcher.',
      colors: ['#62e6a4', '#1c7351', '#a8ffd2'], scale: 0.9, intensity: 1.35, shake: 0.35, hitstop: 0.3,
      params: { length: 1.15, thickness: 0.15, snap: 0.12, recoil: 0.34, count: 28, leafSize: 0.18, speed: 4.2, flutter: 1.25 },
      parts: { branch: { off: true }, twigs: { off: true }, foliage: { off: true }, fracture: { off: true }, chips: { off: true } } },
  },
  build(fx) {
    const { length, thickness, snap, recoil, count, leafSize, speed, flutter } = fx.p as
      Record<'length' | 'thickness' | 'snap' | 'recoil' | 'count' | 'leafSize' | 'speed' | 'flutter', number>;
    const calm = fx.reduced;
    const force = calm ? 0.46 : 1;
    const tilt = fx.rand.range(0.13, 0.29);
    const k = Math.sqrt(fx.intensity);
    const close = (u: number) => 1 - smooth(phase(u * duration, snap + 0.39, 0.49));
    const open = (t: number) => ease.outCubic(phase(t, snap, calm ? 0.32 : 0.19));

    // Both cut faces meet at the same stressed joint. The two sides then recoil
    // about their outer supports, taking all of their smaller shoots with them.
    for (const side of [-1, 1]) {
      const bend = fx.rand.range(0.06, 0.13);
      const point = (s: number, t: number, along = 0, across = 0): Vec2 => {
        const split = open(t);
        const load = smooth(phase(t, 0, snap)) * (1 - split);
        const ring = Math.max(0, t - snap);
        const kick = split * recoil * (calm ? 0.66 : 1);
        const wave = force * Math.sin(ring * 26) * Math.exp(-ring * 8);
        const angle = tilt + side * load * 0.15 - kick * (side > 0 ? 1.16 : 0.64) + wave * 0.18;
        const x = side * s * length + along;
        const y = across + bend * Math.sin(s * 5.2) + 0.05 * s * Math.sin(s * 12);
        return [x * Math.cos(angle) - y * Math.sin(angle) + side * kick * 0.67,
          x * Math.sin(angle) + y * Math.cos(angle) - side * (kick * 0.68 + wave * 0.12) - load * 0.19];
      };
      const width = (s: number) => thickness * (1 - s * (side > 0 ? 0.83 : -0.36)) * (1 + 0.05 * Math.sin(17 * s));
      fx.ribbon({ name: 'branch', alpha: close, segments: 24, path: (s, u) => point(s, u * duration),
        width: close, taper: width, color: ['accent', 'secondary', 'secondary', 'secondary'] });
      fx.ribbon({ name: 'branch', alpha: close, segments: 18, path: (s, u) => point(s, u * duration, 0, width(s) * 0.25 * close(u)),
        width: u => close(u) * 0.18, taper: width, color: ['core', 'primary', 'primary', 'secondary'] });
      for (let i = -1; i <= 1; i++) {
        const tooth = thickness * fx.rand.range(0.54, 1.13);
        fx.ribbon({ name: 'branch', alpha: close, segments: 3, color: ['secondary', 'accent', 'core'],
          path: (s, u) => point(0, u * duration, side * (0.04 - s * tooth * open(u * duration)),
            thickness * close(u) * (0.29 * i + 0.1 * s)),
          width: u => thickness * 0.37 * close(u), taper: s => 1 - s });
      }

      for (let j = 0; j < 3; j++) {
        const fork = 0.23 + j * 0.31 + fx.rand.range(-0.035, 0.035);
        const up = j === 1 ? -1 : 1;
        const reach = fx.rand.range(0.27, 0.44);
        const shoot = (s: number, t: number, x = 0, y = 0) => point(fork, t,
          x + side * reach * (0.42 * s + 0.36 * s * s), y + up * reach * s);
        fx.ribbon({ name: 'twigs', alpha: close, segments: 6, path: (s, u) => shoot(s, u * duration),
          width: u => thickness * 0.4 * close(u), taper: s => 1 - 0.78 * s, color: ['secondary', 'primary'] });
        const at = snap + j * 0.032;
        const blade = leafSize * fx.rand.range(0.91, 1.19);
        for (let i = 0; i < 3; i++) {
          const a = (i - 1) * 1.18 + fx.rand.range(-0.22, 0.22) + 0.57;
          const dx = side * Math.cos(a), dy = up * Math.sin(a);
          const size = (u: number) => blade * close(u) * (i === 1 && j !== 1 ? 1 : 1 - smooth(phase(u * duration, at, 0.085)));
          fx.ribbon({ name: 'foliage', alpha: u => size(u) / blade, segments: 9,
            path: (s, u) => shoot(1, u * duration, size(u) * (dx * 2.36 * s - dy * 0.36 * Math.sin(Math.PI * s)),
              size(u) * (dy * 2.36 * s + dx * 0.36 * Math.sin(Math.PI * s))),
            width: u => 1.44 * size(u), taper: s => Math.sin(Math.PI * s) ** 0.74,
            color: i === 0 ? ['secondary', 'accent', 'accent'] : ['secondary', 'primary', 'primary'] });
        }
        // The outer sprays angle back toward the break rather than leaving the canopy.
        const dir = j === 2 ? (side > 0 ? 2.43 : 0.71) : (side > 0 ? 1.15 : 1.99);
        const breadth = blade * (fx.look.solid > 0 ? 1.04 : 1.7);
        fx.sprites({ name: 'leaves', sprite: 'petal', at, emit: 0.05, count: count * fx.intensity / 6,
          from: { shape: 'disc', at: shoot(1, at), r: blade * 0.94 }, dir, spread: j === 2 ? 1.8 : 3.75,
          speed: [speed * 0.57 * force, speed * force], gravity: 5.6 * force, drag: 1.92,
          life: [0.72, 1], size: [breadth * 0.8, breadth * 1.15], aspect: [0.84, 1.26],
          sizeOver: u => 1 - smooth(phase(u, 0.61, 0.39)), rot: [-3.14, 3.14], spin: [-5 * force, 5 * force],
          wobble: { amp: 0.1 * flutter * force, freq: 2.1 }, color: j ? ['accent', 'accent', 'primary'] : ['primary', 'primary', 'secondary'],
          each(p) {
            const roll = 0.57 + 0.43 * Math.abs(Math.cos(p.r[0] * 6.28 + p.age * 8 * flutter * force));
            p.size *= roll;
            p.aspect /= roll;
            p.rot += 0.6 * force * Math.sin(p.r[1] * 6.28 + 9 * p.age * flutter);
          },
        });
      }
    }
    // Short, uneven crack accents pull away from the exposed wood.
    for (let i = 0; i < 6; i++) {
      const angle = (i < 3 ? 1.45 : -1.69) + (i % 3 - 1) * 0.6 + fx.rand.range(-0.13, 0.13);
      const reach = recoil * fx.rand.range(1.25, 2.1) * force;
      fx.ribbon({ name: 'fracture', at: snap, dur: 0.21, segments: 4,
        path: s => [Math.cos(angle) * s * reach, Math.sin(angle) * s * reach - 0.19],
        head: u => ease.outCubic(phase(u, 0, 0.7)), tail: u => smooth(phase(u, 0.12, 0.88)),
        width: u => thickness * 0.53 * (1 - u * u), taper: s => 1 - s, color: ['core', 'accent'], glow: 0.32 });
    }
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'chips', sprite: 'shard', at: snap, emit: 0.035, count: 6 * fx.intensity,
        from: { shape: 'disc', at: [0, -0.19], r: thickness * 0.38 },
        dir: side * 1.35, spread: 1.85, speed: [2.2 * force, 4.9 * force], drag: 3.2,
        gravity: 9 * force, life: [0.26, 0.53], size: [thickness * 0.13 * k, thickness * 0.26 * k],
        aspect: [1.8, 3.6], rot: [-0.45, 0.45], spin: [-8 * force, 8 * force],
        color: ['core', 'accent', 'secondary'], sizeOver: u => 1 - smooth(phase(u, 0.34, 0.66)) });
    }
    fx.feel({ at: snap, shake: 0.14, hitstop: 28 });
    fx.sound('hit', { at: snap, pitch: 1.46, volume: 0.73 });
    fx.sound('whoosh', { at: snap + 0.04, pitch: 1.33, volume: 0.31 });
  },
});
