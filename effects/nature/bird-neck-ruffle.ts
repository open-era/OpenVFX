import { defineEffect, type Fx, type Vec3 } from '../../core/index.ts';
import { neckVane, ruffBird } from '../../shapes/bird-neck-ruffle.ts';

function rise(x: number) {
  const a = Math.max(0, Math.min(1, x));
  return a * a * (3 - 2 * a);
}

const HEAD_PROFILE: readonly [number, number][] = Array.from({ length: 11 }, (_, k) => {
  const t = k / 10;
  const a = (t - 0.5) * Math.PI;
  const r = Math.max(0, Math.cos(a));
  return [k === 0 || k === 10 ? 0 : r * 0.96, Math.sin(a) * 0.92 + 1] as [number, number];
});
const HEAD_SOLID = { kind: 'lathe' as const, profile: HEAD_PROFILE, segments: 14 };

function ruffle(calm: boolean) {
  return (fx: Fx) => {
    const { pairs, length, breadth, lift, delay, band, bill } = fx.p as Record<
      'pairs' | 'length' | 'breadth' | 'lift' | 'delay' | 'band' | 'bill', number>;
    const energy = Math.min(1.14, Math.sqrt(fx.intensity)) * (calm ? 0.32 : 1);
    const show = (u: number) => rise(u / 0.13) * rise((0.97 - u) / 0.16);
    // Fade the last few pixels of a soft edge before the quills become subpixel.
    const opacity = fx.look.solid > 0 ? 1 : (u: number) => rise(show(u) / 0.4);
    const puff = (t: number) => rise(t / 0.14) * rise((0.51 - t) / 0.31);
    const blink = fx.rand.range(0.29, 0.39);
    const count = Math.round(pairs);

    // The back row opens first. Each quill rotates around its own fixed root in a 3D collar.
    for (const front of [false, true]) {
      if (front) {
        fx.mesh({
          name: 'bird',
          geometry: HEAD_SOLID,
          count: 1, variation: 0, rot: 0, tilt: 0,
          pos: [-0.015, 0.14, 0],
          size: u => 0.24 * show(u),
          color: 'primary', color2: 'secondary', color3: 'accent',
          alpha: opacity, rim: 0.45, fallback: 'none',
        });
        fx.shape(ruffBird, {
          name: 'bird', size: u => 1.2 * show(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: opacity,
          pos: [0, 0, 0.01], facing: [0, 0, 1],
          p: { bill, blink: u => 1 - (calm ? 0 : 0.83) * rise(1 - Math.abs(u - blink) / 0.049) },
        });
      }
      const n = front ? 2 : count;
      for (let i = n; i >= 0; --i) {
        for (const side of i === 0 ? [1] : [-1, 1]) {
          const lane = side * i / n;
          const rootX = -0.06 + lane * (front ? 0.29 : 0.36);
          const rootY = (front ? 0.004 : -0.097) + lane * lane * 0.15;
          const arch = 1 - lane * lane;
          const rootZ = front
            ? 0.09 + 0.11 * arch + (n - i) * 0.012
            : -0.07 - 0.16 * arch - (n - i) * 0.012;
          const offset = 0.128 + delay * (0.5 + lane * 0.5) + (front ? 0.062 : 0) + fx.rand.range(-0.012, 0.012);
          const phase = fx.rand.range(-0.55, 0.55);
          const half = length * (front ? 0.354 : 0.54) * (1 - 0.16 * lane * lane) * fx.rand.range(0.92, 1.055);
          const width = breadth * (front ? 0.99 : 1) * Math.sqrt(3.5 / n);
          const yaw = lane * (front ? 0.42 : 0.62);
          const pitch = front ? 0.24 : -0.28;
          const facing: Vec3 = [Math.sin(yaw), pitch, Math.cos(yaw)];
          const angle = (u: number) => {
            const t = u - offset;
            const wave = puff(t);
            const flutter = calm ? 0 : 0.095 * Math.sin(42 * t + phase + lane * 2.3);
            return 0.24 * lane - 0.055 + energy * wave * (lane * lift + flutter);
          };
          const kick = (u: number) => {
            const wave = puff(u - offset);
            return (front ? 0.18 : -0.22) * energy * wave * (0.55 + 0.45 * arch);
          };
          fx.shape(neckVane, {
            name: front ? 'throat' : 'hackles', glow: 0, alpha: opacity,
            size: [u => 1.32 * width * show(u), u => 1.23 * half * show(u)], rot: angle,
            facing,
            pos: (u): Vec3 => [
              show(u) * (rootX + 0.86 * half * Math.sin(angle(u))),
              show(u) * (rootY - 0.86 * half * Math.cos(angle(u))),
              show(u) * (rootZ + kick(u)),
            ],
            color: front ? 'accent' : 'primary', color2: front ? 'primary' : 'secondary', color3: front ? 'core' : 'accent',
            p: { curl: -lane * 0.16 + phase * 0.09, band: band + phase * 0.055 },
          });
        }
      }
    }
    fx.sound('whoosh', { at: 0.23, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'nature.bird-neck-ruffle', title: 'Bird neck feathers ruffling', category: 'nature',
  use: 'Play at the base of a startled bird’s head to lift and settle its neck feathers, with objects off for an existing bird sprite.',
  find: {
    en: ['bird neck feathers ruffling', 'bird fluffs up', 'raised hackles', 'ruffled throat plumage', 'feather collar fans out', 'bird shakes its neck feathers'],
    zh: ['鸟颈羽毛蓬起', '鸟儿抖动颈羽', '鸟类炸毛', '颈羽竖起又落下', '喉羽展开'],
  },
  events: ['spawn'], timing: 'once', duration: 1.6, extent: 1.27, extentMax: 1.61,
  kind: 'wave', objects: ['bird'],
  params: {
    pairs: { default: 3, min: 2, max: 4, about: 'Pairs of hackles flanking the central feather, rounded to whole pairs.' },
    length: { default: 0.95, min: 0.73, max: 1.21, about: 'Length of the hanging outer feathers.' },
    breadth: { default: 0.177, min: 0.135, max: 0.24, about: 'Width of the vane on either side of its shaft.' },
    lift: { default: 1.06, min: 0.48, max: 1.42, about: 'Extra angle in radians swept by the outermost quills.' },
    delay: { default: 0.092, min: 0.018, max: 0.17, about: 'Fraction of a play between the nape and throat lifting.' },
    band: { default: 0.78, min: 0.55, max: 0.94, about: 'Position of the pale terminal band along each feather.' },
    bill: { default: 1, min: 0.65, max: 1.32, about: 'Length of the bill relative to the head.' },
  },
  variants: {
    startled: { about: 'A quick, wide flare of long neck feathers for an alarm call.', speed: 1.33, params: { length: 1.18, lift: 1.4, delay: 0.038, pairs: 4 } },
    nestling: { about: 'Short, rounded down in a slow puff on a little chick.', scale: 0.78, params: { pairs: 3, breadth: 0.235, length: 0.74, lift: 0.64, bill: 0.7 }, speed: 0.8, colors: ['#ffcb56', '#8e4538', '#ff933b', '#fff5ce'] },
    kingfisher: { about: 'A long bill above a dense blue and copper collar with narrow tips.', colors: ['#168ba7', '#163b60', '#ed8635', '#fff1ce'], params: { bill: 1.32, pairs: 4, band: 0.92, delay: 0.155 } },
    chestWave: { about: 'A soft, shallow ripple that lifts short chest feathers outward and lets them settle.', speed: 0.75, intensity: 0.66, colors: ['#e0a35c', '#7a4a32', '#ffd08a', '#fff2d8'], params: { lift: 0.62, length: 0.88, breadth: 0.19, delay: 0.17, band: 0.66 }, parts: { bird: { off: true }, hackles: { off: true } } },
  },
  build: ruffle(false), reduced: ruffle(true),
});
