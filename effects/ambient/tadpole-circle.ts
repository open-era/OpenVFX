import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { polliwog } from '../../shapes/tadpole-circle.ts';

type Param = 'count' | 'radius' | 'size' | 'spacing' | 'wag' | 'beats' | 'wake' | 'bubbles';

function build(fx: Fx<Param>) {
  const { count, radius, size, spacing, wag, beats, wake, bubbles } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const n = Math.min(11, Math.max(3, Math.round(count * Math.sqrt(fx.intensity))));
  const inside = Math.round(n / 3);
  const start = fx.rand.range(0, TAU);
  const close = { size: (u: number) => Math.max(0, 1 - 1.35*u) ** 2 };
  const surfaceClose = { size: (v: number) => Math.max(0, 1 - 4*v) ** 2,
    alpha: (v: number) => Math.max(0, 1 - (4*v)**2) };

  // The pond occupies the ground plane; suspended beads move along its normal.
  fx.field({ name: 'bubbles', space: 'ground', sprite: 'mote', rate: bubbles * fx.intensity,
    from3d: { shape: 'box', w: 1.46*radius, h: 1.46*radius, d: 0.34, at: [0, 0, -0.22] },
    speed: [0.02, 0.09], gravityZ: 0.3, life: [0.6, 1], size: [0.025, 0.062],
    sizeOver: u => Math.sin(Math.PI*u), color: ['secondary', 'primary', 'core'], glow: 0.34, close: surfaceClose });

  for (let i = 0; i < n; i++) {
    const inner = i < inside;
    const lane = radius * (inner ? 1 - spacing : 1) * fx.rand.range(0.96, 1.04);
    const slot = (inner ? i : i - inside) + fx.rand.range(-0.12, 0.12);
    const a0 = start + TAU*slot/(inner ? inside : n - inside) + (inner ? 0.64 : 0);
    const seed = fx.rand.range(0, TAU);
    const body = size * (inner ? 0.78 : 1) * fx.rand.range(0.88, 1.07);
    const turn = (u: number) => calm ? 0.055*Math.sin(TAU*u + seed) : TAU*u*(inner ? 1 : 2);
    const angle = (u: number) => a0 + turn(u) + 0.062*Math.sin(3*turn(u) + seed);
    const beat = (u: number) => seed + TAU*u*(calm ? 2 : Math.round(beats) + i%3);
    const track = (u: number) => lane * (1 + 0.048*Math.cos(2*angle(u) + seed));
    const pos = (u: number): Vec2 => [track(u)*Math.cos(angle(u)), track(u)*Math.sin(angle(u))];
    const rot = (u: number) => angle(u) + Math.PI/2 + 0.094*Math.sin(2*angle(u) + seed)
      + (calm ? 0.01 : 0.085)*Math.sin(beat(u));

    // Only the inner group skims the surface; the others swim below the ripples.
    if (inner) fx.ribbon({ name: 'ripples', space: 'ground', segments: 16, color: ['primary', 'core', 'accent'],
      close: surfaceClose,
      width: u => body*wake*(0.86 + 0.14*Math.sin(beat(u))), taper: s => Math.sin(Math.PI*s),
      path: (s, u) => {
        const [x, y] = pos(u);
        const a = rot(u);
        const b = a + (s - 0.5)*3.75;
        return [x + body*(0.37*Math.cos(a) + 0.58*Math.cos(b)),
                y + body*(0.37*Math.sin(a) + 0.58*Math.sin(b))];
      } });
    fx.shape(polliwog, { name: 'tadpoles', space: 'ground', pos, rot, size: body, close,
      color: inner ? 'accent' : 'primary', color2: 'secondary', color3: inner ? 'primary' : 'accent',
      p: { beat, wag: wag*(calm ? 0.28 : 1), curl: 0.67*body/lane } });
  }
  fx.sound('chime', { volume: 0.12 });
}

export default defineEffect({
  id: 'ambient.tadpole-circle', title: 'Tadpoles swimming in circles', category: 'ambient',
  use: 'Place at the centre of a shallow pond to send two groups of tadpoles swimming in circles just below the surface.',
  find: {
    en: ['tadpoles swimming in circles', 'circling tadpoles', 'polliwogs in a pond', 'frog larvae wiggling their tails', 'tadpole school'],
    zh: ['蝌蚪绕圈游泳', '池塘里的小蝌蚪', '蝌蚪群游动', '蝌蚪摆尾'],
  },
  events: [], kind: 'orbit', objects: ['tadpoles'], elemental: true,
  timing: 'loop', duration: 8, release: 0.6, extent: 3.16, extentMax: 4.2,
  params: {
    count: { default: 7, min: 4, max: 9, about: 'Number of tadpoles split between the two lanes.' },
    radius: { default: 2.06, min: 1.72, max: 2.85, about: 'Radius of the outer swimming circle.' },
    size: { default: 0.72, min: 0.49, max: 0.88, about: 'Half length of an outer swimmer from nose to tail.' },
    spacing: { default: 0.48, min: 0.33, max: 0.58, about: 'Fraction of the pond radius separating the lanes.' },
    wag: { default: 0.21, min: 0.08, max: 0.32, about: 'Sideways swing of the flexible tail tips.' },
    beats: { default: 17, min: 9, max: 24, about: 'Base number of tail beats per eight seconds.' },
    wake: { default: 0.098, min: 0.032, max: 0.15, about: 'Thickness of the bow ripples on the inner lane.' },
    bubbles: { default: 12, min: 4, max: 32, about: 'Number of rising air beads released each second.' },
  },
  variants: {
    hatchlings: { about: 'A crowd of tiny green hatchlings wriggles close together in a nursery pool.',
      colors: ['#63c581', '#184650', '#ddf7ab'], params: { count: 9, size: 0.5, radius: 1.78, beats: 22, wag: 0.3 } },
    stillPond: { about: 'Four large dark tadpoles glide slowly through clear water with almost no disturbance.',
      speed: 0.67, colors: ['#459291', '#18203c', '#8ae3cc'], params: { count: 4, size: 0.86, beats: 10, wake: 0.033, bubbles: 4 } },
    spring: { about: 'Brisk swimmers part the bubbling surface of a wide spring.',
      speed: 1.22, params: { radius: 2.68, spacing: 0.36, wake: 0.12, bubbles: 31, count: 8 } },
  },
  build, reduced: build,
});
