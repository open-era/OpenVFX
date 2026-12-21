import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { crystalReed } from '../../shapes/crystal-reed.ts';

type ReedParam = 'height' | 'spread' | 'thickness' | 'count' | 'speed' | 'ripple' | 'delay';

function snap(fx: Fx<ReedParam>, calm: boolean) {
  const { height, spread, thickness, count, speed, ripple, delay } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(count);

  for (let j = 0; j < 2; ++j) {
    fx.shape(ring, {
      name: 'ripples', space: 'ground', at: delay + j * 0.11, dur: 0.48,
      size: [ripple * k * 1.12, ripple * k * 0.605], color: j ? 'secondary' : 'primary', color2: 'accent',
      p: { radius: ramp(calm ? 0.48 : 0.11, 0.79 - j * 0.16, ease.outCubic),
        width: ramp(0.17, 0.043) }, alpha: fall(0.55), glow: 0.45,
    });
  }
  const breaks: { at: number; side: number; base: Vec2; tip: Vec2 }[] = [];
  for (let i = 0; i < n; ++i) {
    const side = i * 2 / (n - 1) - 1;
    const a = side * spread;
    const h = height * k * (1 - 0.35 * Math.abs(side) - 0.14 * ((i + Math.floor(n / 2)) % 2));
    const x = side * 0.57 * k;
    const point = (t: number): Vec2 => [x + h * t * Math.sin(a), h * t * Math.cos(a)];
    const joint = 0.35 + 0.11 * ((i * 3) % 5) / 4;
    const at = delay + (side + 1) * 0.072;
    const dur = at + 0.33;
    const grow = keys([0, 0.68], [0.12 / dur, 1], [(at + 0.13) / dur, 1], [1, 0]);
    fx.shape(crystalReed, {
      name: 'reeds', dur, pos: u => point(grow(u) / 2), rot: -a,
      size: [u => thickness * k * grow(u), u => h * grow(u) / 2],
      color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'primary' : 'accent',
      glow: 0.14, p: { joint, gleam: ramp(0, 1.9),
        split: keys([0, 0], [at / dur, 0], [(at + 0.062) / dur, 1], [1, 1]) },
    });
    breaks.push({ at, side, base: point(joint), tip: point(0.93) });
  }
  for (const i of [0, Math.floor(n / 2), n - 1]) {
    const { at, base } = breaks[i]!;
    fx.shape(burst, {
      name: 'fractures', at, dur: 0.18, pos: base, size: ramp(0.48 * k, 0, ease.out),
      color: 'core', color2: 'accent', p: { spikes: 5, sharp: 2 }, glow: 0.65,
    });
  }
  for (const [i, { at, side, base, tip }] of breaks.entries()) {
    const v = speed * k * (calm ? 0.32 : 1);
    fx.sprites({
      name: 'shards', at, sprite: 'shard', count: 5 * fx.intensity,
      from: { shape: 'line', from: base, to: tip },
      life: [0.42, 0.7], speed: [v * 0.42, v], dir: Math.PI / 2 - side * spread * 2.3, spread: 1.25,
      gravity: 8 * k, drag: 3.7, spin: calm ? 0 : [-11, 11], rot: [0, TAU],
      size: [0.061 * k, 0.118 * k], aspect: [1.65, 2.95], sizeOver: fall(0.36),
      color: i % 2 ? ['accent', 'primary', 'secondary'] : ['core', 'secondary', 'primary'], glow: 0.38,
    });
  }
  fx.sprites({
    name: 'chips', sprite: 'spark', at: delay, emit: 0.14, count: n * 3 * fx.intensity,
    from: { shape: 'line', from: [-0.68 * k, 0.12 * k], to: [0.68 * k, 0.12 * k] },
    life: [0.2, 0.42], speed: [speed * k * 0.4, speed * k], gravity: 9 * k, drag: 2,
    dir: Math.PI / 2, spread: 1.7, size: [0.04 * k, 0.073 * k],
    aspect: [1.4, 3], sizeOver: fall(0.2), color: ['core', 'accent', 'primary'],
  });
  fx.sound('hit', { at: delay, pitch: 1.8, volume: 0.54 });
  fx.sound('sparkle', { at: delay + 0.105, pitch: 1.45, volume: 0.62 });
  if (!calm) fx.feel({ at: delay, shake: 0.1, hitstop: 20 });
}

export default defineEffect({
  id: 'destruction.crystal-reed-snap',
  title: 'Crystal reed snap',
  category: 'destruction',
  use: 'Place at the roots when a brittle clump of crystal reeds breaks apart.',
  find: {
    en: ['crystal reeds snapping into shards', 'shatter glass stalks', 'break crystal grass'],
    zh: ['水晶芦苇碎裂', '玻璃草折断', '晶体碎片飞散'],
  },
  events: ['break.glass'], timing: 'once', duration: 1.32, elemental: true,
  extent: 2.48, extentMax: 3.46, center: [0, 0.92], kind: 'debris', objects: ['reeds'],
  params: {
    count: { default: 7, min: 3, max: 9, about: 'Number of reeds that split in succession.' },
    height: { default: 2.36, min: 1.1, max: 2.85, about: 'Height of the tallest stalk in units.' },
    thickness: { default: 0.154, min: 0.095, max: 0.21, about: 'Half width of each prism.' },
    spread: { default: 0.55, min: 0.18, max: 0.85, about: 'Outward lean of the outer reeds in radians.' },
    delay: { default: 0.31, min: 0.18, max: 0.42, about: 'Seconds before the first stalk snaps.' },
    speed: { default: 4.4, min: 2, max: 5.6, about: 'Launch speed of the flying splinters.' },
    ripple: { default: 1.43, min: 0.72, max: 2.5, about: 'Reach of the paired rings at the roots.' },
  },
  variants: {
    crystalRipple: { about: 'Wide blue ripples scatter crystal shards across the water.',
      colors: ['#49d9ff', '#6665db', '#b1fffb'], parts: { reeds: { off: true }, shards: { size: 1.18 } },
      params: { height: 1.1, ripple: 2.18, spread: 0.8, delay: 0.18, count: 9 } },
    amber: { about: 'Three thick amber canes break slowly into heavy pieces.',
      colors: ['#ffb42c', '#c24a19', '#fff298'], speed: 0.8,
      params: { count: 3, thickness: 0.21, spread: 0.28, speed: 2.4 } },
    thicket: { about: 'A dense purple thicket splinters in a quick outward spray.',
      colors: ['#d983ff', '#6828d9', '#ff97bd'], speed: 1.22,
      params: { count: 9, height: 1.7, thickness: 0.11, spread: 0.82, delay: 0.2 } },
    glintSplit: { about: 'Slender upright crystal reeds split open along a bright flashing seam.',
      colors: ['#ffd76b', '#57ccff', '#ffffff'], glow: 1.8, intensity: 1.2, speed: 0.75,
      parts: { shards: { density: 0.55, size: 0.9, colors: ['#ffffff', '#ffd76b', '#57ccff'] } },
      params: { count: 3, height: 2.85, thickness: 0.095, spread: 0.18, delay: 0.22 } },
  },
  build(fx) { snap(fx, false); },
  reduced(fx) { snap(fx, true); },
});
