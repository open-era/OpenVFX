import { defineEffect, ease, TAU } from '../../core/index.ts';
import { banknote } from '../../shapes/banknote-sash.ts';

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};

type Controls = 'span' | 'rise' | 'bow' | 'width' | 'count' | 'bill' | 'fan' | 'tilt' | 'depth' | 'tempo' | 'flutter';

export default defineEffect({
  id: 'reward.banknote-sash',
  title: 'Banknotes spreading along a sash',
  category: 'reward',
  use: 'Play at the centre of a prize or payout reveal where a diagonal sash unfurls and bills pop out and fan along it.',
  find: {
    en: ['banknotes spreading along sash', 'bills fanning along a sash', 'cash sash unfurl', 'money ribbon garland', 'banknotes popping along ribbon'],
    zh: ['钞票沿绶带散开', '纸币沿着饰带展开', '现金绶带奖励', '钞票排开'],
  },
  events: ['reward.big', 'score.gain'],
  timing: 'once',
  duration: 2.4,
  extent: 3.6,
  extentMax: 4.9,
  kind: 'strips',
  objects: ['sash'],
  params: {
    span: { default: 2.35, min: 1.8, max: 3.0, about: 'Half-width of the diagonal sash across the scene in units.' },
    rise: { default: 1.15, min: 0.7, max: 1.55, about: 'Vertical half-rise between the low and the high end of the sash.' },
    bow: { default: 0.8, min: 0.25, max: 1.25, about: 'How far the middle of the sash bows toward the viewer.' },
    width: { default: 0.58, min: 0.36, max: 0.8, about: 'Width of the cloth sash band in units.' },
    count: { default: 8, min: 4, max: 12, about: 'Number of banknotes that pop out along the sash.' },
    bill: { default: 0.6, min: 0.44, max: 0.72, about: 'Half-width of each banknote in units.' },
    fan: { default: 0.42, min: 0.14, max: 0.62, about: 'How far each banknote fans away from the sash centre line.' },
    tilt: { default: 0.72, min: 0.3, max: 0.98, about: 'Angle each banknote turns away from the sash inside the fan.' },
    depth: { default: 0.85, min: 0.2, max: 1.35, about: 'Depth spread of the banknotes in front of the sash.' },
    tempo: { default: 1.05, min: 0.6, max: 1.4, about: 'Seconds over which the banknotes pop out along the sash.' },
    flutter: { default: 0.55, min: 0.1, max: 0.95, about: 'Strength of the paper flutter once a banknote has settled.' },
  },
  variants: {
    windfall: { about: 'A shower of many small bills with a wide fan, deep layers and lively flutter.', speed: 0.9, params: { count: 12, bill: 0.46, fan: 0.58, tilt: 0.92, depth: 1.2, flutter: 0.9, tempo: 1.4 } },
    cashier: { about: 'Four large, neatly tucked bills on a short sash that lands fast.', speed: 1.25, params: { count: 4, bill: 0.68, fan: 0.2, tilt: 0.36, depth: 0.45, flutter: 0.2, tempo: 0.68, span: 1.9 } },
    gilded: { about: 'A deep bowed crimson-and-gold sash carrying broad gold-trimmed notes for a jackpot.', colors: ['#e8b03a', '#5c1a26', '#ff8a3d', '#fff3d2'], params: { span: 2.8, rise: 1.4, bow: 1.2, width: 0.78, tilt: 0.85, bill: 0.62 } },
    pettyCash: { about: 'A cool silver-blue sash with five small bills and a quick, calm flutter.', colors: ['#3f8fd0', '#1e2f55', '#57c4f5', '#eaf4ff'], speed: 1.3, params: { count: 5, bill: 0.46, span: 2.0, rise: 0.85, fan: 0.26, tilt: 0.45, flutter: 0.25, tempo: 0.7 } },
  },
  build(fx) {
    const { span, rise, bow, width, count, bill, fan, tilt, depth, tempo, flutter } = fx.p as Record<Controls, number>;
    const D = fx.duration;
    const motion = fx.reduced ? 0.32 : 1;
    const theta = Math.atan2(rise, span);
    const tx = Math.cos(theta);
    const ty = Math.sin(theta);
    const nx = -ty;
    const ny = tx;
    const ph1 = fx.rand.range(0, TAU);
    const ph2 = fx.rand.range(0, TAU);
    const ph3 = fx.rand.range(0, TAU);
    const sway = 0.05;
    // The sash lives in space: a diagonal band that bows toward the viewer in its middle and ripples gently.
    const sashAt = (s: number, t: number): readonly [number, number, number] => {
      const env = Math.sin(Math.PI * s);
      const wave = sway * motion * Math.sin(TAU * (s * 1.5 - t * 0.8) + ph1) * env;
      const x = span * (2 * s - 1) + nx * wave;
      const y = rise * (2 * s - 1) + ny * wave;
      const z = bow * env * (0.78 + 0.22 * Math.sin(TAU * (s * 1.1 - t * 0.55) + ph2))
        + 0.08 * bow * motion * Math.sin(TAU * (s * 2.2 - t * 0.7) + ph3) * env;
      return [x, y, z];
    };
    const reveal = 0.48;
    const closeAt = 1.9;
    const head = (u: number) => ease.outCubic(clamp01((u * D) / reveal));
    const tail = (u: number) => smooth(clamp01((u * D - closeAt) / 0.4));
    const taper = (s: number) => 0.45 + 0.55 * Math.min(1, Math.min(s, 1 - s) / 0.07);
    const path = (s: number, u: number) => sashAt(s, u * D);
    fx.ribbon({ name: 'sash', path, head, tail, width, taper, color: ['secondary', 'primary'], segments: 48, glow: 0 });
    fx.ribbon({ name: 'sash', path, head, tail, width: width * 0.3, taper, color: 'accent', segments: 48, glow: 0 });

    const glintCount = Math.max(4, Math.round(46 * fx.intensity));
    fx.field({
      name: 'glints', at: 0.12, dur: D - 0.12, sprite: 'flare', count: glintCount, emit: 1.15,
      from3d: { shape: 'box', at: [0, 0, bow * 0.5], w: span * 1.85, h: rise * 1.7 + 0.35, d: bow * 0.9 + depth * 0.9 + 0.4 },
      life: [0.55, 0.92], speed: [0.1, 0.42], drag: 1.5, gravity: -0.5, gravityZ: 0.12,
      size: [0.06, 0.13], sizeOver: u => Math.sin(Math.PI * clamp01(u)),
      alphaOver: u => Math.sin(Math.PI * clamp01(u)), color: ['core', 'gold', 'accent'], glow: 0.85,
      flow: { strength: 0.22, scale: 0.8, scroll: 0.9, z: 0.16 },
    });

    const n = Math.max(2, Math.round(count));
    const popDur = 0.36;
    const exitBase = 1.9;
    const exitDur = 0.4;
    for (let i = 0; i < n; i++) {
      const base = (i + 0.5) / n;
      const si = 0.07 + 0.86 * base + fx.rand.range(-0.012, 0.012);
      const side = i % 2 === 0 ? 1 : -1;
      const at = 0.06 + tempo * Math.pow(base, 0.92) + fx.rand.range(-0.015, 0.015);
      const dur = D - at;
      const offMag = (fan * 0.82 + 0.1) * fx.rand.range(0.82, 1.12);
      const fanAngle = tilt * fx.rand.range(0.75, 1.12) * (0.72 + 0.28 * Math.sin(Math.PI * base));
      const noteBill = bill * fx.rand.range(0.9, 1.08);
      const along = fx.rand.range(-0.08, 0.08);
      const exitStart = exitBase + 0.04 * (1 - si);
      const yaw = (-0.36 + 0.72 * base) + fx.rand.range(-0.06, 0.06);
      const pitch = side * 0.14 + fx.rand.range(-0.05, 0.05);
      const cp = Math.cos(pitch);
      const facing: readonly [number, number, number] = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
      const phaseR = fx.rand.range(0, TAU);
      const phaseW = fx.rand.range(0, TAU);
      const phaseZ = fx.rand.range(0, TAU);
      const phaseF = fx.rand.range(0, TAU);
      const phaseC = fx.rand.range(0, TAU);
      const pop = (t: number) => ease.outCubic(clamp01((t - at) / popDur));
      const grow = (t: number) => ease.outBack(clamp01((t - at) / 0.26));
      const exitK = (t: number) => smooth(clamp01((t - exitStart) / exitDur));
      const scaleAt = (t: number) => Math.max(0, grow(t) * (1 - exitK(t)));
      const pos = (u: number): readonly [number, number, number] => {
        const lt = u * dur;
        const t = at + lt;
        const e = pop(t);
        const sp = sashAt(si, t);
        const ex = exitK(t);
        const wob = 0.035 * flutter * motion * Math.sin(TAU * 0.9 * lt + phaseW) * e;
        const off = offMag * e * (1 + 0.18 * flutter * motion * Math.sin(TAU * 0.7 * lt + phaseW)) + wob;
        const drift = 0.4 * ex;
        const x = sp[0] + nx * (side * off) + tx * along + (nx * side * 0.7 + 0.45) * drift;
        const y = sp[1] + ny * (side * off) + ty * along + (ny * side * 0.7 + 0.55) * drift;
        const z = sp[2] + 0.05 + depth * (0.12 + 0.88 * base) * e
          + 0.05 * depth * motion * Math.sin(TAU * 0.6 * lt + phaseZ) * e + 0.6 * drift;
        return [x, y, z];
      };
      fx.shape(banknote, {
        name: 'notes', at, dur, facing, pos,
        size: [
          (u: number) => noteBill * scaleAt(at + u * dur),
          (u: number) => noteBill * 0.5 * scaleAt(at + u * dur),
        ],
        rot: (u: number) => {
          const lt = u * dur;
          const e = pop(at + lt);
          const flt = (0.08 + 0.2 * flutter * motion * Math.sin(TAU * 0.85 * lt + phaseR)) * e;
          return theta + side * (fanAngle * e + flt) + side * 0.55 * exitK(at + lt);
        },
        color: 'core', color2: 'secondary', color3: 'accent',
        p: {
          flip: (u: number) => {
            const lt = u * dur;
            const e = pop(at + lt);
            return e * (0.2 + 0.34 * flutter * motion * (0.5 + 0.5 * Math.sin(TAU * 0.8 * lt + phaseF)));
          },
          curl: (u: number) => {
            const lt = u * dur;
            return 0.75 * motion * Math.sin(TAU * 0.55 * lt + phaseC) * pop(at + lt);
          },
          shine: (u: number) => -1.3 + 2.6 * smooth(clamp01((u * dur - 0.2) / 0.42)),
        },
      });
      fx.sound('coin', { at: at + 0.12, pitch: 0.9 + 0.4 * base, volume: 0.13 + 0.05 * (1 - base) });
    }
    fx.sound('sweep', { volume: 0.36, pitch: 1.08 });
    fx.sound('sparkle', { at: 0.52, volume: 0.3, pitch: 1.1 });
  },
});
