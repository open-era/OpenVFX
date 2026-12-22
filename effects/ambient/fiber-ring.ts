import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { fiberGrip } from '../../shapes/fiber-grip.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

function winding(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, thickness, twists, hands, gather, slack, wraps } = fx.p as Record<
      'radius' | 'thickness' | 'twists' | 'hands' | 'gather' | 'slack' | 'wraps', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 2 * Math.PI);
    const turn = Math.round(twists) * Math.PI * 2;
    const wind = (u: number) => smooth((u - 0.055) / (gather - 0.055));
    const lift = (u: number) => calm ? 0.87 + 0.13 * wind(u) : wind(u);
    const release = (u: number) => smooth((u - gather - 0.038) / 0.155);
    const appear = (u: number) => smooth(u / 0.084);
    const finish = (u: number) => 1 - smooth((u - 0.822) / 0.155);
    const scale = (u: number) => k * appear(u) * finish(u);
    const alpha = (u: number) => fx.look.solid > 0 ? 1 - smooth((u - 0.91) / 0.055) : finish(u);
    const tie = (u: number) => smooth((u - gather + 0.04) / 0.115);
    const grip = (u: number) => hands * k * appear(u) * (1 - smooth((u - gather - 0.078) / 0.122));

    // Develop the loop in 3D: the slack belly bows forward while the two plies braid helically in depth.
    function cord(s: number, u: number, strand = 0): [number, number, number] {
      const t = 2 * s - 1;
      const w = lift(u);
      const a = t * (1.22 + (Math.PI - 1.22) * w);
      const ang = turn * s + phase + (calm ? 0 : 2.5 * w);
      const f = Math.sin(ang);
      const fc = Math.cos(ang);
      const r = radius + strand * thickness * 0.245 * f;
      const bend = 1 - w;
      const x = r * Math.sin(a) + t * 0.38 * bend;
      const y = -r * Math.cos(a) + bend * (0.33 - slack * (1 - t * t));
      const z = strand * thickness * 0.42 * fc + bend * 0.28 * Math.sin(Math.PI * s);
      const size = scale(u);
      return [x * size, y * size, z * size];
    }

    fx.ribbon({ alpha, name: 'cord', segments: 84, path: (s, u) => cord(s, u),
      width: u => thickness * scale(u), taper: () => 1, color: 'secondary', glow: 0 });
    for (const side of [-1, 1]) {
      fx.ribbon({ alpha, name: 'ply', segments: 160, path: (s, u) => cord(s, u, side),
        width: u => thickness * 0.39 * scale(u), taper: () => 1,
        color: side > 0 ? 'accent' : 'primary', glow: 0 });
    }

    // Short crosswise turns arch over the front of the cut ends, laid down from left to right.
    const n = Math.round(wraps);
    for (let i = 0; i < n; i++) {
      const offset = (i - (n - 1) * 0.5) * 0.063;
      fx.ribbon({ alpha, name: 'binding', segments: 8, color: i % 2 ? 'primary' : 'core', glow: 0,
        width: u => 0.081 * scale(u) * smooth(tie(u) * n - i), taper: s => 0.7 + 0.3 * Math.sin(Math.PI * s),
        path: (s, u) => {
          const x = offset + thickness * (s - 0.5) * 0.37;
          const sc = scale(u);
          return [x * sc, (radius - x * x / (2 * radius) + thickness * (s - 0.5) * 1.34) * sc,
            thickness * 0.65 * Math.sin(Math.PI * s) * sc];
        } });
    }
    for (const side of [-1, 1]) {
      for (const dz of [-0.08, 0, 0.08]) {
        fx.shape(fiberGrip, {
          name: side < 0 ? 'leftHand' : 'rightHand', facing: 'upright',
          color: dz < 0 ? 'secondary' : 'primary', color2: 'secondary', color3: dz < 0 ? 'secondary' : 'core', glow: 0,
          size: grip, pos: u => {
            const [x, y, z] = cord(side < 0 ? 0 : 1, u);
            const drawBack = release(u) * k * (calm ? 0.12 : 0.62);
            return [x + side * (0.74 * grip(u) + drawBack + 0.083 * smooth((lift(u) - 0.93) / 0.07) * k),
              y + drawBack * 0.42, z + dz * grip(u)];
          },
          p: { side, open: u => 0.13 + 0.83 * release(u) },
        });
      }
    }
    fx.sound('hit', { at: gather * fx.duration, pitch: 1.42, volume: 0.19 });
  };
}

export default defineEffect({
  id: 'ambient.fiber-ring',
  title: 'Hands coiling a fiber ring',
  category: 'ambient',
  use: 'Center on a crafting slot as two hands curl a loose length of twisted fiber into a ring and bind the ends.',
  find: {
    en: ['hands coiling fiber into ring', 'wind twine into a loop', 'tie a rope hoop', 'bend braided cord', 'handmade wreath base'],
    zh: ['双手把纤维盘成环', '手绕麻绳', '编绳成圈', '捆扎绳圈', '手工制作花环'],
  },
  events: ['ui.confirm'], timing: 'once', duration: 2.2,
  extent: 2.45, extentMax: 2.95, kind: 'rings', objects: ['leftHand', 'rightHand'],
  params: {
    radius: { default: 1, min: 0.74, max: 1.27, about: 'Radius of the finished hoop.' },
    thickness: { default: 0.285, min: 0.16, max: 0.33, about: 'Diameter of the twisted cord.' },
    twists: { default: 12, min: 6, max: 18, about: 'Number of twists in the two plies.' },
    hands: { default: 0.59, min: 0.44, max: 0.74, about: 'Size of the hands gripping the ends.' },
    gather: { default: 0.54, min: 0.37, max: 0.62, about: 'Fraction of the play before the fingertips meet.' },
    slack: { default: 0.18, min: 0.03, max: 0.49, about: 'Extra sag in the middle before the hands draw the ends up.' },
    wraps: { default: 5, min: 3, max: 8, about: 'Turns of thread lashed across the join.' },
  },
  variants: {
    jute: { about: 'Heavy ochre rope with a broad, closely bound joint for rustic crafts.',
      colors: ['#e9ae66', '#824633', '#ffdb93'], params: { thickness: 0.33, twists: 8, wraps: 8 }, speed: 0.85 },
    silk: { about: 'Fine violet strands close quickly into a little bracelet.',
      colors: ['#b792fc', '#6334a6', '#fcb6e4'], params: { radius: 0.78, thickness: 0.16, wraps: 3 }, speed: 1.32 },
    wreath: { about: 'A wide green hoop of tightly wound fiber for a wreath base.',
      colors: ['#72bd69', '#225547', '#e0ec8b'], params: { radius: 1.26, twists: 17, slack: 0.47, gather: 0.61 } },
  },
  build: winding(false), reduced: winding(true),
});
