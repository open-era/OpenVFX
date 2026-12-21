import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { metalJaws, walnutShell } from '../../shapes/metal-jaws-walnut-crush.ts';

type Params =
  | 'gape'
  | 'jawSize'
  | 'shellSize'
  | 'crushTime'
  | 'shardCount'
  | 'shardSpeed'
  | 'dustCount'
  | 'dustSize';

const DURATION = 1.75;

/** Shared builder for the normal and the calm reduced-motion play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { gape, jawSize, shellSize, crushTime, shardCount, shardSpeed, dustCount, dustSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const D = DURATION;
  const crush = Math.min(D - 0.5, Math.max(0.3, crushTime));
  const contact = crush * 0.56;
  const jawHalf = 1.5 * jawSize * k;
  const sw = 0.46 * shellSize * k;
  const sh = 0.54 * shellSize * k;
  const gapContact = clamp01((sw / jawHalf - 0.06) / 0.30);
  const closeGape = 0.42;
  const openGape = gape;
  const seedTilt = (fx.rand.next() - 0.5) * 0.32;
  const seedPhase = fx.rand.next() * TAU;
  const jawShift = (fx.rand.next() - 0.5) * 0.06 * k;
  const grain = fx.rand.next();
  const beat = calm ? 0 : 1;

  // Jaw opening: hold open, close onto the shell by contact, squeeze shut by crush, rattle, then retract.
  const jawGape = (t: number): number => {
    const hold = contact * 0.20;
    if (t < hold) return openGape;
    if (t < contact) {
      const s = (t - hold) / Math.max(0.01, contact - hold);
      return openGape + (gapContact - openGape) * ease.inOut(s);
    }
    if (t < crush) {
      const s = (t - contact) / Math.max(0.01, crush - contact);
      return gapContact + (closeGape - gapContact) * ease.in(s);
    }
    const rattleEnd = crush + 0.12;
    if (t < rattleEnd) {
      const s = (t - crush) / 0.12;
      return closeGape + 0.025 * Math.sin(s * 12.5) * beat * (1 - s);
    }
    const retractEnd = crush + 0.40;
    if (t < retractEnd) {
      const s = (t - (crush + 0.12)) / Math.max(0.05, retractEnd - (crush + 0.12));
      return closeGape + (openGape * 0.92 - closeGape) * ease.outCubic(s);
    }
    return openGape * 0.92;
  };

  const jawSizeAt = (t: number): number => {
    const enter = ease.outCubic(clamp01(t / 0.10));
    const leave = 1 - ease.inCubic(clamp01((t - (D - 0.22)) / 0.17));
    return jawHalf * enter * Math.max(0, leave);
  };

  // ── Metal jaws: the press that does the squeezing.
  fx.shape(metalJaws, {
    name: 'jaws', dur: D, pos: [0, jawShift],
    size: (u) => Math.max(0, jawSizeAt(u * D)),
    rot: (u) => {
      if (calm) return 0;
      const t = u * D;
      const sq = t > contact && t < crush + 0.1 ? 1 : 0;
      return 0.010 * Math.sin(t * 52) * sq;
    },
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.10 : 0,
    p: { gape: (u) => jawGape(u * D), grain },
  });

  // ── Walnut shell: sits between the jaws, squashes and bulges until it splits at crush.
  const shellSizeAt = (t: number): [number, number] => {
    if (t <= 0 || t >= crush) return [0, 0];
    const tip = (0.06 + 0.30 * jawGape(t)) * jawHalf;
    const w0 = Math.min(sw, Math.max(sw * 0.18, tip * 1.04));
    const ratio = clamp01(sw / Math.max(w0, 1e-4));
    const h0 = sh * Math.min(1.42, Math.sqrt(ratio));
    const enter = ease.outCubic(clamp01(t / 0.08));
    const leave = 1 - ease.inCubic(clamp01((t - (crush - 0.025)) / 0.025));
    const f = Math.max(0, enter * leave);
    return [w0 * f, h0 * f];
  };
  fx.shape(walnutShell, {
    name: 'shell', dur: D,
    rot: (u) => {
      const t = u * D;
      const sq = clamp01((t - contact) / Math.max(0.01, crush - contact));
      return seedTilt + (calm ? 0 : 0.035 * Math.sin(t * 42 + seedPhase) * sq * sq);
    },
    size: [(u) => shellSizeAt(u * D)[0], (u) => shellSizeAt(u * D)[1]],
    color: 'accent', color2: 'primary', color3: 'core',
    glow: soft ? 0.14 : 0,
    alpha: keys([0, 1], [crush / D, 1], [Math.min(0.999, (crush + 0.015) / D), 0], [1, 0]),
    p: {
      crack: (u) => {
        const t = u * D;
        const s = clamp01((t - contact) / Math.max(0.01, crush - contact));
        return Math.pow(s, 1.35);
      },
    },
  });

  // ── Shell shards flung outwards as the shell bursts, tumbling and falling under gravity.
  fx.sprites({
    name: 'shards', sprite: 'shard', at: crush,
    count: Math.max(4, Math.round(shardCount * (calm ? 0.65 : 1) * fx.intensity)), emit: 0.05,
    life: [0.30, 0.46],
    from: { shape: 'box', w: sw * 1.0, h: sh * 0.72 },
    speed: [shardSpeed * 0.42 * (calm ? 0.6 : 1), shardSpeed * (calm ? 0.6 : 1)],
    gravity: 2.8, drag: 2.2,
    size: [0.095 * shellSize * k, 0.18 * shellSize * k], aspect: [1.15, 1.75],
    rot: [0, TAU], spin: calm || pix ? 0 : [-10, 10],
    sizeOver: keys([0, 0.55], [0.10, 1], [0.80, 0.80], [0.95, 0]),
    alphaOver: flat ? undefined : keys([0, 0.9], [0.08, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.40 : 0.05,
  });

  // ── Husk dust puffed out of the crushed shell.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: Math.max(0, crush - 0.02),
    count: Math.max(3, Math.round(dustCount * (calm ? 0.7 : 1) * fx.intensity)), emit: 0.10,
    life: [0.34, 0.56],
    from: { shape: 'box', w: sw * 1.35, h: sh * 0.9 },
    speed: [0.5, 1.5], gravity: 1.0, drag: 2.2,
    size: [0.13 * dustSize * k, 0.24 * dustSize * k], aspect: [0.85, 1.2],
    rot: [0, TAU], spin: calm ? 0 : [-1.4, 1.4],
    sizeOver: keys([0, 0.45], [0.22, 0.95], [0.78, 1.25], [0.95, 0]),
    alphaOver: flat ? undefined : keys([0, 0.25], [0.14, 0.7], [0.65, 0.55], [1, 0]),
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.28 : 0.04,
  });

  // ── Metal glints squeezed out between the teeth during the press.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: contact,
    count: Math.max(4, Math.round(9 * fx.intensity)), emit: Math.max(0.05, crush - contact - 0.04),
    life: [0.16, 0.34],
    from: { shape: 'box', w: sw * 1.5, h: sh * 0.6 },
    speed: [1.2, 2.8], gravity: 6.5, drag: 2.6,
    size: [0.032 * k, 0.062 * k], aspect: [1.6, 2.9],
    rot: 'velocity',
    sizeOver: keys([0, 0.9], [0.15, 1], [0.75, 0.6], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0.9], [0.1, 0.85], [1, 0]),
    color: ['core', 'accent', 'secondary'],
    glow: soft ? 0.55 : 0.12,
  });

  // ── Bright burst of sparks at the moment the shell gives way.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: crush,
    count: Math.max(6, Math.round(14 * (calm ? 0.5 : 1) * fx.intensity)), emit: 0.04,
    life: [0.15, 0.32],
    from: { shape: 'box', w: sw * 0.9, h: sh * 0.55 },
    speed: [2.0, 4.8], gravity: 6.5, drag: 2.2,
    size: [0.036 * k, 0.070 * k], aspect: [1.8, 3.4],
    rot: 'velocity',
    sizeOver: keys([0, 0.9], [0.12, 1], [0.7, 0.55], [1, 0]),
    alphaOver: flat ? undefined : keys([0, 0.9], [0.1, 0.85], [1, 0]),
    color: ['core', 'accent', 'secondary'],
    glow: soft ? 0.62 : 0.14,
  });

  // ── Pressure ring and crack star at the crush.
  fx.shape(ring, {
    name: 'shock', at: crush + 0.01, dur: Math.min(0.34, D - crush - 0.01),
    size: 1.45 * shellSize * k,
    color: 'accent', color2: 'core',
    glow: soft ? 0.45 : 0.10,
    alpha: keys([0, 0], [0.12, 0.95], [0.55, 0.55], [1, 0]),
    p: { radius: ramp(0.18, 0.92, ease.outCubic), width: ramp(0.17, 0.02, ease.out) },
  });
  fx.shape(burst, {
    name: 'shock', at: crush + 0.01, dur: 0.24,
    size: keys([0, 0.35 * k], [0.16, 1.05 * k], [0.5, 0.88 * k], [1, 0]),
    color: 'core', color2: 'accent',
    glow: soft ? 0.55 : 0.12,
    alpha: keys([0, 0.9], [0.45, 0.75], [1, 0]),
    p: { radius: 0.9, spikes: 9, sharp: 1.5, inner: 0.28, jitter: 0.35 },
  });

  fx.signal('crush', crush);
  fx.feel({ at: contact, shake: calm ? 0.02 : 0.07 });
  fx.feel({ at: crush, shake: calm ? 0.05 : 0.22, hitstop: calm ? 0 : 40, zoom: calm ? 0 : 0.035 });
  fx.sound('click', { at: contact, pitch: 0.68, volume: 0.75 });
  fx.sound('heavy', { at: crush, pitch: 0.82 });
  fx.sound('pop', { at: crush + 0.04, pitch: 1.35, volume: 0.32 });
}

export default defineEffect({
  id: 'destruction.metal-jaws-walnut-crush',
  title: 'Metal jaw walnut crush',
  category: 'destruction',
  use: 'Place on a walnut between two steel crusher jaws to show the jaws close, squeeze the shell and burst it into shards.',
  find: {
    en: ['metal jaws squeezing walnut shell', 'crusher jaws crush nut', 'steel clamp cracking walnut', 'vise jaw nut crush', 'walnut shell squeezed apart'],
    zh: ['金属钳口夹碎核桃', '钢夹挤压核桃壳', '核桃压碎', '金属夹钳坚果'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 2.7,
  kind: 'debris',
  objects: ['jaws', 'shell'],
  params: {
    gape: { default: 1, min: 0.85, max: 1.15, about: 'How far the metal jaws open before closing in jaw-scale units.' },
    jawSize: { default: 1, min: 0.75, max: 1.25, about: 'Size of the metal jaws and the reach of their teeth.' },
    shellSize: { default: 1, min: 0.72, max: 1.3, about: 'Size of the walnut shell sitting between the jaws.' },
    crushTime: { default: 0.82, min: 0.48, max: 1.05, about: 'Seconds until the jaws squeeze the shell apart.' },
    shardCount: { default: 16, min: 6, max: 28, about: 'Number of shell shards flung out when it breaks.' },
    shardSpeed: { default: 4.8, min: 2.4, max: 6.2, about: 'Launch speed of the shell shards in units per second.' },
    dustCount: { default: 14, min: 5, max: 26, about: 'Number of husk dust puffs squeezed from the shell.' },
    dustSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the husk dust puffs.' },
  },
  variants: {
    heavyPress: {
      about: 'A slow heavy hydraulic press with chunkier jaws, a big shell and fewer heavier shards.',
      speed: 0.85,
      params: { gape: 1.12, jawSize: 1.2, shellSize: 1.15, crushTime: 1.0, shardCount: 10, shardSpeed: 3.4, dustCount: 22, dustSize: 1.35 },
    },
    snapCracker: {
      about: 'A quick bright crack on a small shell with a fast wide spray of shards and little dust.',
      colors: ['#e0a84f', '#8a5a2c', '#ffe9b8'],
      speed: 1.25,
      params: { gape: 0.88, jawSize: 0.88, shellSize: 0.76, crushTime: 0.52, shardCount: 26, shardSpeed: 5.6, dustCount: 8, dustSize: 0.8 },
    },
    huskCloud: {
      about: 'A dusty crush buried in a thick cloud of husk powder with fewer slow shards.',
      colors: ['#b9a48a', '#6c5f52', '#efe6d4'],
      params: { gape: 0.92, shellSize: 1.05, crushTime: 1.0, shardCount: 8, shardSpeed: 2.8, dustCount: 26, dustSize: 1.5 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
