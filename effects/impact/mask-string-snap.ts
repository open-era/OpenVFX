import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { dominoMask } from '../../shapes/impact-mask-string-snap.ts';

export default defineEffect({
  id: 'impact.mask-string-snap', category: 'impact', title: 'Mask flies off a broken string',
  use: 'Play over the wearer’s eyes as a hit snaps the tie and flings the mask away along the blow.',
  find: {
    en: ['mask flies off broken string', 'mask knocked off', 'masquerade mask strap snaps', 'disguise torn away', 'unmask on hit'],
    zh: ['面具绳断裂飞出', '面具被打飞', '假面舞会面具脱落', '击破伪装', '面具绑带崩断'],
  },
  events: ['hit.heavy', 'hit.crit'], timing: 'once', duration: 0.96,
  kind: 'cord', objects: ['mask'], extent: 2.25, extentMax: 3.1,
  params: {
    radius: { default: 1.05, min: 0.72, max: 1.28, about: 'Scale of the mask and its fastenings in units.' },
    reach: { default: 1.65, min: 0.85, max: 2.35, about: 'Distance the loose mask sweeps away from the face.' },
    arc: { default: 0.94, min: 0.32, max: 1.56, about: 'Height of the outward swoop in units.' },
    spin: { default: 2.45, min: 0.55, max: 5.6, about: 'Clockwise roll of the mask in radians.' },
    tension: { default: 0.16, min: 0.1, max: 0.26, about: 'Seconds the string holds before the break.' },
    cordWidth: { default: 0.105, min: 0.055, max: 0.16, about: 'Thickness of the two loose ties in units.' },
    fibers: { default: 9, min: 3, max: 18, about: 'Number of thread splinters kicked out of the break.' },
    arch: { default: 0.32, min: 0.14, max: 0.56, about: 'Height of the upswept points over the temples.' },
  },
  variants: {
    silk: { about: 'A slow violet silk mask slips free with a shallow turn and just a few fibers.',
      colors: ['#c184ff', '#543898', '#ffe496'], speed: 0.8, params: { spin: 0.65, fibers: 4, arc: 0.52, cordWidth: 0.06 } },
    whiplash: { about: 'A tight strap gives way suddenly and whips the mask into a long, fast roll.',
      speed: 1.22, params: { reach: 2.27, tension: 0.11, spin: 5.2, fibers: 15, arc: 0.65 } },
    carnival: { about: 'A broad festival mask with high scarlet wings and chunky gold trim flips up close.',
      colors: ['#fa4253', '#701548', '#ffd251'], params: { radius: 1.24, arch: 0.54, arc: 1.42, reach: 1.12, cordWidth: 0.1 } },
  },
  build(fx) {
    const { radius, reach, arc, spin, tension, cordWidth, fibers, arch } = fx.p as
      Record<'radius' | 'reach' | 'arc' | 'spin' | 'tension' | 'cordWidth' | 'fibers' | 'arch', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const sweep = (calm ? 0.34 : 1) * k;
    const roll = spin * (calm ? 0.12 : 1) * (1 + 0.09 * Math.cos(phase));
    const split: Vec2 = [-1.16 * r, 0.12 * r];
    const life = 0.91;
    const flight = (u: number) => Math.max(0, (u * life - tension) / (life - tension));
    const pull = (u: number) => Math.min(1, u * life / tension);
    const shrink = (t: number) => 1 - ease.smooth(Math.max(0, (t - 0.53) / 0.47));
    const size = (u: number) => r * shrink(flight(u));
    const turn = (u: number) => 0.09 * pull(u) - roll * (0.62 * flight(u) + 0.38 * ease.out(flight(u)));
    const pos = (u: number): Vec2 => {
      const t = flight(u);
      const tug = 0.105 * r * (1 - pull(u));
      return [-tug + sweep * reach * ease.out(t), sweep * arc * (3.55 * t * (1 - t) + 0.12 * t) * (1 + 0.1 * Math.sin(phase))];
    };
    // Both pieces share the same break point until the release. The far piece coils back on itself.
    const recoil = (u: number) => Math.min(1, 3.8 * flight(u));
    fx.ribbon({
      name: 'string', dur: life, segments: 26, head: 1, tail: 0, taper: s => 0.8 + 0.2 * s,
      width: u => k * cordWidth * (1 - ease.smooth(Math.min(1, flight(u) * 1.68))),
      color: ['secondary', 'primary', 'accent'],
      path: (s, u): Vec2 => {
        const v = recoil(u);
        const x = split[0] - (0.68 * (1 - s) + 0.31 * s * ease.out(v)) * r;
        const y = split[1] + r * (0.06 * (1 - s) + v * s * (0.44 + 0.21 * Math.sin(6 * s - 5 * v)));
        return [x, y];
      },
    });
    // Local eyelets rotate with the prop. The trailing ends lag behind the turn, not the translation.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'ties', dur: life, head: 1, tail: 0, segments: 22,
        width: u => k * cordWidth * shrink(flight(u)), taper: s => 1 - 0.22 * s,
        color: ['secondary', 'primary', 'accent'],
        path: (s, u): Vec2 => {
          const [cx, cy] = pos(u);
          const a = turn(u);
          const t = flight(u);
          const scale = size(u);
          const x = cx + scale * (side * 0.745 * Math.cos(a) - 0.103 * Math.sin(a));
          const y = cy + scale * (side * 0.745 * Math.sin(a) + 0.103 * Math.cos(a));
          const v = ease.out(recoil(u));
          const wave = (calm ? 0.055 : 0.19) * Math.sin(6.5 * s - 13 * t + phase + side);
          const tipX = side < 0 ? split[0] : 1.43 * r;
          const tipY = side < 0 ? split[1] : -0.13 * r;
          const lead = side * (0.48 - 0.21 * s);
          return [x + s * ((tipX - x) * (1 - v) + v * scale * (lead * Math.cos(a) - 0.44 * s)),
            y + s * ((tipY - y) * (1 - v) + v * scale * (lead * Math.sin(a) + wave - 0.32 * s))];
        },
      });
    }
    fx.shape(dominoMask, {
      name: 'mask', dur: life, pos, rot: turn, size, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { arch, gleam: u => -1.2 + 2.5 * ease.out(flight(u)) },
    });
    fx.shape(burst, {
      name: 'snap', at: tension, dur: 0.2, pos: split, rot: phase, color: 'accent', color2: 'core',
      size: keys([0, 0.15 * r], [0.18, 0.51 * r], [1, 0]), p: { spikes: 6, inner: 0.26, sharp: 2, jitter: 0.28 },
    });
    fx.sprites({
      name: 'fray', at: tension, from: { shape: 'point', at: split }, sprite: 'spark', count: fibers * fx.intensity,
      dir: 1.57, spread: 5.9, speed: [1.4 * sweep, 3.5 * sweep], gravity: 5, drag: 3.4, life: [0.18, 0.43],
      size: [0.032 * k, 0.058 * k], sizeOver: u => 1 - u * u, aspect: [1.8, 3.4], spin: [-8, 8],
      color: ['core', 'accent', 'primary'],
    });
    fx.signal('snap', tension);
    fx.feel({ at: tension, shake: 0.075 });
    fx.sound('hit', { at: tension, pitch: 1.5, volume: 0.56 });
  },
});
