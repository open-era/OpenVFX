import { defineEffect, ease, keys } from '../../core/index.ts';
import { chimeCrate, crateGlint, crateShade } from '../../shapes/wooden-box-chime.ts';

const duration = 1.5;

type Builder = Parameters<typeof defineEffect>[0]['build'];

function play(fx: Parameters<Builder>[0], calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const pair = p.boxes! >= 1.5;
  const scale = k * p.size!;
  const settle = keys([0, 0.36], [0.09, calm ? 1 : 1.07], [0.18, 1], [0.76, 1], [0.84, 0.89], [0.96, 0], [1, 0]);
  const ringAt = 0.12;
  const wobble = (u: number) => {
    const t = u * duration - ringAt;
    const sway = (age: number) => age <= 0 ? 0 : Math.sin(29 * age) * Math.exp(-5.2 * age);
    return calm ? 0 : p.rock! * (sway(t) - 0.74 * sway(t - p.interval!));
  };
  const timber = fx.recoloured('boxes');
  const box = (i: number) => {
    const sign = i === 0 ? -1 : 1;
    const s = pair ? (i === 0 ? 0.82 : 0.67) : 1;
    const x = pair ? (i === 0 ? -0.54 : 0.57) : 0;
    const y = pair ? (i === 0 ? -0.06 : -0.19) : 0;
    const z = pair ? (i === 0 ? -0.18 : 0.24) : 0;
    const lean = pair ? sign * -p.lean! : -p.lean!;
    const tilt = (u: number) => lean + wobble(u) * sign;
    // Pivot around whichever front corner is lower, keeping it on the floor.
    const foot = (u: number) => {
      const a = tilt(u);
      const left = 0.83 * Math.sin(a) + 0.675 * Math.cos(a);
      const right = -0.47 * Math.sin(a) + 0.785 * Math.cos(a);
      return y + s * (Math.max(left, right) - 0.785);
    };
    return { x, y, z, s, tilt, foot };
  };
  const boxes = pair ? [box(0), box(1)] : [box(0)];
  const frame = pair ? 1.95 : 1.33;
  for (const { x, y, z, s } of boxes) {
    const span = pair ? 2.24 : 1.95;
    fx.shape(crateShade, {
      name: 'shadow', dur: duration, pos: [0, 0, (z - 0.3) * scale], facing: 'upright',
      size: u => span * scale * settle(u), glow: 0,
      color: 'secondary', color2: 'dark',
      p: { x: x / span, y: (y - 0.7 * s) / span, zoom: s / span, cast: p.shadow! },
    });
  }
  for (const { x, z, s, tilt, foot } of boxes) {
    const placement = { x: x / frame, y: (u: number) => foot(u) / frame, zoom: s / frame, tilt, brace: p.brace! };
    const size = (u: number) => frame * scale * settle(u);
    fx.shape(chimeCrate, {
      name: 'boxes', dur: duration, pos: [0, 0, z * scale], facing: 'upright', size, glow: 0,
      color: timber ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      p: { ...placement, stain: timber ? 0.94 : 0.19 },
    });
    fx.shape(chimeCrate, {
      name: 'boxes', dur: duration, pos: [0, 0, (z + 0.03) * scale], facing: 'upright', size, glow: 0,
      color: timber ? 'secondary' : 'gold', p: { ...placement, boards: 1 },
    });
  }

  // Each strike sends a close pair of curved sound marks out from both sides.
  const reach = pair ? 1.34 : 0.9;
  for (let beat = 0; beat < 2; beat++) {
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const start = ringAt + beat * p.interval! + i * 0.072;
        const r = (u: number) => scale * (reach + (calm ? 0.12 : ease.outCubic(u)) * p.reach! + i * 0.19);
        fx.ribbon({
          name: 'echoes', at: start, dur: 0.46, glow: 0.28,
          color: i === 0 ? ['primary', 'secondary', 'secondary', 'primary'] : ['core', 'accent', 'accent', 'core'],
          path: (s, u) => {
            const a = (s - 0.5) * (i === 0 ? 1.02 : 0.72);
            const z = scale * ((i === 0 ? -0.24 : 0.22) + (i === 0 ? -0.28 : 0.28) * Math.sin(Math.PI * s));
            return [sign * Math.cos(a) * r(u), scale * 0.1 + Math.sin(a) * r(u), z];
          },
          width: u => scale * p.weight! * (i === 0 ? 1 : 0.72) * Math.sin(Math.PI * Math.pow(u, 0.65)),
          taper: s => 0.1 + 0.9 * Math.sin(Math.PI * s),
        });
      }
    }
  }

  const count = Math.max(2, Math.round(p.glints! * k));
  const offset = fx.rand.range(0, 1) * 0.38;
  for (let i = 0; i < count; i++) {
    const start = 0.085 + (i / count) * 0.88;
    const life = 0.26 + fx.rand.range(0, 1) * 0.13;
    const a = offset + i * 2.4;
    const x = Math.cos(a) * (pair ? 1.23 : 0.86);
    const y = 0.3 + Math.sin(a) * 0.79;
    const z = Math.sin(a * 1.7 + i) * 0.44 * scale;
    const radius = p.sparkSize! * (0.72 + 0.54 * fx.rand.range(0, 1));
    const span = 1.8;
    fx.shape(crateGlint, {
      name: 'glints', at: start, dur: life, pos: [0, 0, z], facing: 'camera', size: scale * span, glow: 0.52,
      color: i % 3 === 0 ? 'secondary' : i % 3 === 1 ? 'accent' : 'primary', color2: 'core',
      p: {
        x: x / span, y: y / span,
        radius: u => radius * Math.sin(Math.PI * u) ** 2 / span,
        angle: u => calm ? 0 : 0.45 * (u - 0.5),
      },
    });
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: ringAt });
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: ringAt + p.interval!, pitch: 1.5 });
}

export default defineEffect({
  id: 'reward.wooden-box-chime',
  title: 'Wooden box chime',
  category: 'reward',
  use: 'Play at the centre of an unopened prize to show a wooden crate ringing and glinting when its contents are ready.',
  find: {
    en: ['wooden box ringing with glints', 'sparkling wooden crate', 'chiming loot box', 'rattling prize crate'],
    zh: ['木箱叮当闪光', '发光的木箱', '木箱震动', '奖励箱提示'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration, extent: 1.85, extentMax: 3.1,
  kind: 'rings', objects: ['boxes', 'shadow'],
  params: {
    boxes: { default: 1, min: 1, max: 2, about: 'Number of crates sharing the chime, rounded to a whole box.' },
    size: { default: 1, min: 0.7, max: 1.24, about: 'Scale of the timber boxes and their ringing marks.' },
    lean: { default: 0.035, min: 0, max: 0.32, about: 'Resting tilt in radians, with 0 for upright boxes.' },
    rock: { default: 0.19, min: 0, max: 0.36, about: 'Swing of the initial rattle in radians, with 0 for no rattle.' },
    brace: { default: 0.115, min: 0.07, max: 0.21, about: 'Width of the diagonal strip across each box.' },
    shadow: { default: 0.49, min: 0.16, max: 0.98, about: 'Length of the shadow cast to the right of each base.' },
    interval: { default: 0.38, min: 0.24, max: 0.58, about: 'Seconds between the two chime notes.' },
    reach: { default: 0.53, min: 0.28, max: 0.85, about: 'Distance each pair of sound marks travels.' },
    weight: { default: 0.114, min: 0.07, max: 0.18, about: 'Thickness of the sound marks at their widest.' },
    glints: { default: 8, min: 4, max: 12, about: 'Number of star glints around the rim.' },
    sparkSize: { default: 0.26, min: 0.15, max: 0.38, about: 'Reach of each glint from its bright centre.' },
  },
  variants: {
    leaningPair: {
      about: 'Two leaning wooden boxes cast long shadows without the sound marks or sparkles.',
      params: { boxes: 2, lean: 0.24, shadow: 0.96, rock: 0 },
      colors: ['#d48a44', '#73391e', '#ffcc7a'], parts: { echoes: { off: true }, glints: { off: true } },
    },
    iceCache: {
      about: 'A small blue cache gives a quick double ping with a few large white glints.',
      colors: ['#68caff', '#3454ce', '#c8fcff'], params: { size: 0.79, interval: 0.25, glints: 5, sparkSize: 0.37 },
    },
    jackpot: {
      about: 'A heavy prize box rocks hard with thick golden waves and a shower of stars.',
      colors: ['#ff9d32', '#d44b23', '#ffe556'], params: { weight: 0.17, rock: 0.34, glints: 12, reach: 0.82, brace: 0.18 },
    },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
