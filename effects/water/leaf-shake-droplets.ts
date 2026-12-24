import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { fallingDrop, shakenLeaf, waterBead } from '../../shapes/water-leaf-shake-droplets.ts';

type Control = 'span' | 'breadth' | 'shake' | 'shakes' | 'count' | 'bead' | 'fling' | 'weight' | 'fine';
const duration = 1.65;
const PIVOT: Vec2 = [-1.05, -0.52];
const BASE = 0.2;
const MAX_AT = 0.86;

function shakeLeaf(fx: Fx<Control>, calm: boolean) {
  const p = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.38 : 1;
  const L = p.span * k;
  const W = p.breadth * k;
  const amp = p.shake * motion;
  const freq = p.shakes;
  const env = (t: number) => Math.sqrt(clamp01(t / 0.08)) * Math.exp(-1.0 * t)
    * (1 - ease.smooth(clamp01((t - 0.70) / 0.6)));
  const sway = (t: number) => env(t) * Math.sin(TAU * freq * t);
  const angle = (t: number) => BASE + amp * sway(t);
  const bendAt = (t: number) => -0.5 * motion * env(t) * Math.cos(TAU * freq * t);
  const blade = (u: number) => 1 - ease.smooth(clamp01((u - 0.87) / 0.11));

  fx.shape(shakenLeaf, {
    name: 'leaf', dur: duration,
    size: [u => L * blade(u), u => W * blade(u)],
    pos: u => {
      const t = u * duration;
      const a = angle(t);
      const s = L * blade(u);
      return [PIVOT[0] + s * Math.cos(a), PIVOT[1] + s * Math.sin(a)];
    },
    rot: u => angle(u * duration),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: { bend: u => bendAt(u * duration) },
  });

  // A point on the upper face of the blade: s runs 0 at the base of the blade to 1 at its tip.
  const xOf = (s: number) => -0.78 + 1.76 * s;
  const widthUv = (s: number) => {
    const t = clamp01(s);
    const tw = Math.pow(t, 0.78);
    return 0.78 * Math.pow(Math.max(Math.sin(Math.PI * tw), 0), 0.82);
  };
  const surface = (s: number, t: number): Vec2 => {
    const x0 = xOf(s);
    const a = angle(t);
    const r = (x0 + 1) * L;
    const bow = 0.10 * (1 - x0 * x0);
    const bendOff = bendAt(t) * (x0 + 1) * (x0 + 1) * 0.25;
    const yLocal = (bow + bendOff + widthUv(s) * 0.66) * W;
    return [PIVOT[0] + r * Math.cos(a) - yLocal * Math.sin(a), PIVOT[1] + r * Math.sin(a) + yLocal * Math.cos(a)];
  };

  // Droplets leave on the upward flick of the leaf: the positive peaks of its sway.
  const beats: number[] = [];
  const j0 = Math.max(0, Math.ceil(0.03 * freq - 0.25));
  const j1 = Math.floor(MAX_AT * freq - 0.25);
  for (let j = j0; j <= j1; j++) beats.push((0.25 + j) / freq);
  if (!beats.length) beats.push(Math.min(0.12, MAX_AT));

  const n = Math.max(2, Math.round(p.count * fx.intensity));
  const ax = fx.look.wind;
  const ay = fx.look.lift - p.weight * fx.look.gravity;
  const floor = fx.look.floor;
  const byBeat: { at: number; pos: Vec2; dir: number; speed: number }[][] = beats.map(() => []);

  for (let i = 0; i < n; i++) {
    const s = clamp01(0.14 + 0.72 * ((i + 0.5 + fx.rand.range(-0.28, 0.28)) / n));
    const bi = Math.round(i * (beats.length - 1) / Math.max(1, n - 1));
    const at = Math.min(MAX_AT, Math.max(0.025, beats[bi]! + fx.rand.range(-0.01, 0.01)));
    const radius = p.bead * k * fx.rand.range(0.68, 1.12);
    const dir = BASE + 0.7 + fx.rand.range(0, 0.55) - 0.1 * (s - 0.5);
    const speed = p.fling * k * motion * fx.rand.range(0.7, 1.08);
    const vx = Math.cos(dir) * speed;
    const vy = Math.sin(dir) * speed;
    const launch = surface(s, at);
    const life = Math.min(0.82, duration - at - 0.03);
    byBeat[bi]!.push({ at, pos: launch, dir, speed });

    // The bead clings to the moving blade, swelling and drawing up into a neck before it lets go.
    const swellW = keys([0, 0.92], [0.7, 0.97], [0.9, 1.06], [1, 1.14]);
    const swellH = keys([0, 0.9], [0.7, 0.96], [0.9, 1.16], [1, 1.4]);
    fx.shape(waterBead, {
      name: 'droplets', dur: at,
      pos: u => surface(s, u * at), rot: u => angle(u * at),
      size: [u => radius * swellW(u), u => radius * swellH(u)],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.16,
      p: { swell: u => 0.4 * u },
    });

    // Once loose the drop flies free and falls under the game's gravity and wind.
    const posAt = (u: number): Vec2 => {
      const t = u * life;
      const x = launch[0] + vx * t + 0.5 * ax * t * t;
      let y = launch[1] + vy * t + 0.5 * ay * t * t;
      if (floor && launch[1] >= floor.y) y = Math.max(y, floor.y);
      return [x, y];
    };
    const rotAt = (u: number): number => {
      const t = u * life;
      return Math.atan2(vy + ay * t, vx + ax * t);
    };
    const body = keys([0, 1], [0.74, 1], [0.92, 0.7], [1, 0]);
    const tailK = keys([0, 0.85], [0.3, 0.55], [0.7, 0.42], [1, 0.26]);
    fx.shape(fallingDrop, {
      name: 'droplets', at, dur: life,
      pos: posAt, rot: rotAt,
      size: [u => radius * body(u) * (1.24 + 0.34 * tailK(u)), u => radius * body(u) * 1.34],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.2,
      p: { tail: tailK },
    });
  }

  // A fan of fine spray water thrown off with each flick.
  for (let b = 0; b < beats.length; b++) {
    const group = byBeat[b]!;
    if (group.length) {
      let x = 0;
      let y = 0;
      let dx = 0;
      let dy = 0;
      for (const g of group) {
        x += g.pos[0];
        y += g.pos[1];
        dx += Math.cos(g.dir);
        dy += Math.sin(g.dir);
      }
      const count = Math.max(2, Math.round(p.fine * fx.intensity / beats.length));
      fx.sprites({
        name: 'spray', at: group[0]!.at + 0.006, sprite: 'mote', count,
        from: { shape: 'point', at: [x / group.length, y / group.length] },
        dir: Math.atan2(dy, dx), spread: 0.92,
        speed: [0.3, 0.86].map(v => v * p.fling * k * motion) as [number, number],
        drag: 0.9, gravity: p.weight * 0.86, life: [0.2, 0.46],
        size: [0.03 * k, 0.07 * k],
        sizeOver: keys([0, 0.5], [0.22, 1], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.4,
      });
    }
  }

  fx.sound('whoosh', { at: 0.04, pitch: 1.5, volume: 0.28 });
  for (let b = 0; b < Math.min(4, beats.length); b++) {
    if (byBeat[b]!.length) fx.sound('drip', { at: beats[b]! + 0.05, pitch: 1.2 + 0.09 * b, volume: 0.14 });
  }
}

export default defineEffect({
  id: 'water.leaf-shake-droplets',
  title: 'Droplets shaken off a leaf',
  category: 'water',
  use: 'Place at the stem of a wet leaf when it is flicked by hand, wind or a passing body and sheds its beads of water.',
  find: {
    en: ['droplets shaken off a leaf', 'shake water off a leaf', 'flick dew from a leaf', 'water drops flung from foliage', 'wet leaf sheds droplets'],
    zh: ['抖落树叶上的水珠', '摇晃叶子甩掉水珠', '叶片上的水滴飞散', '抖掉树叶的水滴'],
  },
  events: ['water.splash', 'hit.light'],
  timing: 'once', duration, center: [0.55, -0.35], extent: 2.05, extentMax: 2.95,
  kind: 'drops', objects: ['leaf'], elemental: true,
  params: {
    span: { default: 1.16, min: 0.92, max: 1.36, about: 'Half-length of the leaf blade.' },
    breadth: { default: 0.44, min: 0.3, max: 0.56, about: 'Half-width of the leaf blade at its widest.' },
    shake: { default: 0.26, min: 0.12, max: 0.4, about: 'Swing of the leaf tip in radians.' },
    shakes: { default: 3.9, min: 2.4, max: 5.8, about: 'Shakes of the leaf per second.' },
    count: { default: 6, min: 3, max: 10, about: 'Number of beads shaken loose.' },
    bead: { default: 0.165, min: 0.1, max: 0.21, about: 'Radius of a full drop before release.' },
    fling: { default: 3.8, min: 2.4, max: 5.0, about: 'Launch speed of the drops in units per second.' },
    weight: { default: 10, min: 7.5, max: 13, about: 'Downward pull on the flying drops.' },
    fine: { default: 28, min: 8, max: 48, about: 'Number of fine spray drops thrown off.' },
  },
  variants: {
    dew: {
      about: 'A gentle morning flick slips a few fat dewdrops slowly off a small green leaf.',
      params: { shake: 0.13, shakes: 2.8, count: 4, bead: 0.19, fling: 2.6, weight: 9, fine: 12 },
      speed: 0.86,
      parts: {
        leaf: { colors: ['#9be36d', '#2f7a4c', '#e9f5a8'] },
        droplets: { colors: ['#8fe3ff', '#2c7fc4', '#f4ffff'] },
        spray: { colors: ['#d9f8ff', '#74ccff', '#ffffff'] },
      },
    },
    downpour: {
      about: 'A long broad leaf is shaken hard, showering many drops high and wide in a downpour.',
      params: { span: 1.3, breadth: 0.54, shake: 0.4, shakes: 5.0, count: 9, bead: 0.15, fling: 4.6, weight: 12, fine: 40 },
      speed: 1.14,
    },
    autumn: {
      about: 'A dry amber leaf lets go of a few golden drops in a slow drift.',
      params: { shake: 0.2, shakes: 3.4, count: 5, bead: 0.17, fling: 3.2, weight: 11, fine: 18 },
      speed: 0.84,
      parts: {
        leaf: { colors: ['#e8a23c', '#8a4a1f', '#ffd985'] },
        droplets: { colors: ['#ffe08a', '#d98a24', '#fffbe0'] },
        spray: { colors: ['#fff3c4', '#ffbe55', '#fffdf0'] },
      },
    },
    snap: {
      about: 'A quick sharp double flick snaps tiny bright drops off a taut leaf with dense spray.',
      params: { shake: 0.36, shakes: 5.6, count: 6, bead: 0.13, fling: 4.2, weight: 10, fine: 46 },
      speed: 1.22,
    },
    wheatGust: {
      about: 'A gust of wind shakes a slender golden wheat blade, driving its drops sideways across the field.',
      params: { span: 1.36, breadth: 0.3, shake: 0.4, shakes: 4.8, count: 8, bead: 0.13, fling: 4.0, weight: 10.5, fine: 40 },
      speed: 1.12,
      wind: 3,
      parts: {
        leaf: { colors: ['#efc24c', '#9b6b22', '#ffe9a3'] },
        droplets: { colors: ['#d4efff', '#4f93cf', '#fffdf2'] },
        spray: { colors: ['#edf9ff', '#b0dcff', '#fffbe6'] },
      },
    },
  },
  build(fx) { shakeLeaf(fx, false); },
  reduced(fx) { shakeLeaf(fx, true); },
});
