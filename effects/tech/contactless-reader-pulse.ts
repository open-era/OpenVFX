import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { tapCard, tapReceipt, tapTerminal, tapWave } from '../../shapes/contactless-reader-pulse.ts';

const duration = 1.15;

function sampleAt(curve: number | ((u: number) => number), u: number): number {
  return typeof curve === 'function' ? curve(u) : curve;
}

function roundedBox(s: number, hw: number, hh: number, r: number): [number, number] {
  const sx = Math.max(0.01, hw - r);
  const sy = Math.max(0.01, hh - r);
  const seg = [2 * sx, Math.PI * 0.5 * r, 2 * sy, Math.PI * 0.5 * r, 2 * sx, Math.PI * 0.5 * r, 2 * sy, Math.PI * 0.5 * r];
  const total = seg.reduce((a, b) => a + b, 0);
  let d = (((s % 1) + 1) % 1) * total;
  const arc = (cx: number, cy: number, a0: number, f: number): [number, number] => {
    const a = a0 + f * Math.PI * 0.5;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  if (d < seg[0]!) return [-sx + d, hh];
  d -= seg[0]!;
  if (d < seg[1]!) return arc(sx, sy, Math.PI * 0.5, -d / seg[1]!);
  d -= seg[1]!;
  if (d < seg[2]!) return [hw, sy - d];
  d -= seg[2]!;
  if (d < seg[3]!) return arc(sx, -sy, 0, -d / seg[3]!);
  d -= seg[3]!;
  if (d < seg[4]!) return [sx - d, -hh];
  d -= seg[4]!;
  if (d < seg[5]!) return arc(-sx, -sy, -Math.PI * 0.5, -d / seg[5]!);
  d -= seg[5]!;
  if (d < seg[6]!) return [-hw, -sy + d];
  d -= seg[6]!;
  return arc(-sx, sy, -Math.PI, -Math.min(1, d / seg[7]!));
}

function tap(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { count, spread, thickness, reach, cardSize, readerSize, scanTime } = fx.p as Record<'count' | 'spread' | 'thickness' | 'reach' | 'cardSize' | 'readerSize' | 'scanTime', number>;
  const k = 1.65 * Math.sqrt(fx.intensity);
  const settle = keys([0, 0], [0.065, 0.92], [0.13, 1], [0.76, 1], [0.84, 0.91], [0.95, 0]);
  const size = (u: number) => k * settle(u);
  const tilt = fx.rand.range(0.07, 0.17);
  const terminal = { span: readerSize, centre: 0.61 };
  const cardTilt = calm ? tilt : keys([0, tilt + 0.12], [0.26, tilt], [0.62, tilt], [1, tilt + 0.09]);
  const cardCentre = calm ? -0.56 : keys([0, -0.63], [0.24, -0.55], [0.62, -0.55], [0.82, -0.63], [1, -0.63]);
  fx.shape(tapTerminal, {
    name: 'reader', dur: duration, facing: 'upright', pos: [0, 0, 0.005 * k], size, color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: terminal,
  });
  for (const bz of [-0.1 * k, -0.2 * k]) {
    fx.ribbon({
      name: 'reader', dur: duration, segments: 32, glow: 0,
      color: ['secondary', 'primary'],
      width: u => Math.max(0.02, 0.22 * readerSize) * size(u),
      alpha: u => 0.86 * Math.min(1, settle(u) * 2.5),
      taper: () => 1,
      path: (s, u): Vec3 => {
        const [rx, ry] = roundedBox(s, 0.94 * readerSize, 1.59 * readerSize, 0.26 * readerSize);
        const sc = size(u);
        return [(terminal.centre + rx) * sc, ry * sc, bz * settle(u)];
      },
    });
  }
  fx.shape(tapCard, {
    name: 'card', dur: duration, facing: 'upright', pos: [0, 0, 0.05 * k], size, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
    p: { span: cardSize, tilt: cardTilt, centre: cardCentre },
  });
  fx.ribbon({
    name: 'card', dur: duration, segments: 24, glow: 0,
    color: ['secondary', 'accent'],
    width: u => Math.max(0.018, 0.14 * cardSize) * size(u),
    alpha: u => 0.82 * Math.min(1, settle(u) * 2.5),
    taper: () => 1,
    path: (s, u): Vec3 => {
      const [lx, ly] = roundedBox(s, 0.95 * cardSize, 0.58 * cardSize, 0.12 * cardSize);
      const t = sampleAt(cardTilt, u);
      const c = Math.cos(t);
      const sn = Math.sin(t);
      const sc = size(u);
      return [(sampleAt(cardCentre, u) + lx * c - ly * sn) * sc, (0.04 + lx * sn + ly * c) * sc, -0.02 * k * settle(u)];
    },
  });

  // A train opens from the chip towards the glass; the outer crest triggers the receipt.
  const n = Math.round(count);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const radius = 0.136 + t * reach * ((0.648 - readerSize) / 0.4);
    const start = 0.135 + (calm ? 0 : t * scanTime);
    const life = 0.76 + 0.11 * t - start;
    const weight = thickness * Math.min(1, 3.8 / n);
    const angleCurve = calm ? spread : keys([0, 0.15], [0.2, spread], [0.74, spread], [1, 0]);
    const radiusCurve = calm ? radius : keys([0, radius * 0.68], [0.32, radius], [0.7, radius + 0.014], [1, radius + 0.05]);
    const widthCurve = keys([0, 0], [0.19, weight * 1.25], [0.43, weight], [0.72, weight], [1, 0]);
    const col = i % 2 === 0 ? 'accent' : 'primary';
    fx.shape(tapWave, {
      name: 'waves', at: start, dur: life, facing: 'upright', pos: [0, 0, 0.02 * k], size: k,
      color: col, color2: 'core', glow: 0.26,
      p: { origin: -0.245, angle: angleCurve, shine: fx.look.edge * 0.44, radius: radiusCurve, width: widthCurve },
    });
    fx.ribbon({
      name: 'waves', at: start, dur: life, segments: 12, glow: 0.26,
      color: [col, 'core'],
      width: u => sampleAt(widthCurve, u) * k * 1.45,
      alpha: u => 0.72 * Math.min(1, (sampleAt(widthCurve, u) / Math.max(0.001, weight)) * 1.1),
      taper: s => 0.35 + 0.65 * Math.sin(Math.PI * s) ** 0.5,
      path: (s, u): Vec3 => {
        const ang = (s * 2 - 1) * sampleAt(angleCurve, u);
        const rad = sampleAt(radiusCurve, u);
        const bow = (0.14 + 0.09 * t) * Math.sin(Math.PI * s);
        return [(-0.245 + rad * Math.cos(ang)) * k, (0.04 + rad * Math.sin(ang)) * k, (0.02 + bow) * k];
      },
    });
  }
  const accepted = 0.25 + scanTime;
  fx.shape(tapReceipt, {
    name: 'check', at: accepted, dur: duration - accepted, facing: 'upright', pos: [0, 0, 0.055 * k],
    size: u => size((accepted + u * (duration - accepted)) / duration),
    color: 'primary', color2: 'core', glow: 0.16,
    p: { ...terminal, draw: calm ? 1 : keys([0, 0], [0.1, 0.33], [0.26, 1], [1, 1]),
      weight: keys([0, 0], [0.12, 0.14], [0.78, 0.14], [1, 0.09]) },
  });
  fx.signal('read', accepted);
  fx.sound('pickup' as Parameters<typeof fx.sound>[0], { at: accepted });
}

export default defineEffect({
  id: 'tech.contactless-reader-pulse',
  title: 'Contactless reader pulse',
  category: 'tech',
  use: 'Play in the gap between a chip card and a payment terminal as a tap is read and confirmed.',
  find: {
    en: ['contactless reader pulse', 'tap to pay', 'NFC card scan', 'payment terminal confirmation', 'wireless card reader waves'],
    zh: ['非接触式读卡器脉冲', '感应支付', '刷卡成功', '读卡器信号波', '闪付'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 1.7, extentMax: 1.74,
  kind: 'rings', objects: ['card', 'reader'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of expanding signal arcs between the card and reader.' },
    spread: { default: 0.72, min: 0.46, max: 0.98, about: 'Half angle of the contactless signal fan in radians.' },
    thickness: { default: 0.028, min: 0.018, max: 0.036, about: 'Weight of each bright radio crest.' },
    reach: { default: 0.36, min: 0.29, max: 0.4, about: 'Distance covered by the train of arcs.' },
    cardSize: { default: 0.29, min: 0.21, max: 0.32, about: 'Half width of the chip card relative to the field.' },
    readerSize: { default: 0.31, min: 0.22, max: 0.35, about: 'Size of the reader and its confirmation display.' },
    scanTime: { default: 0.31, min: 0.17, max: 0.45, about: 'Seconds between the first and last crest lighting up.' },
  },
  variants: {
    express: { about: 'A quick two-wave tap for a busy transit gate.', speed: 1.38, params: { count: 2, scanTime: 0.17, thickness: 0.036 }, colors: ['#37dec3', '#184464', '#e6fb63'] },
    longRange: { about: 'Five tall amber waves reach across to a compact terminal.', params: { count: 5, spread: 0.96, reach: 0.4, readerSize: 0.23, scanTime: 0.43 }, colors: ['#ffbd54', '#723359', '#ff7639'] },
    signalOnly: { about: 'Use the bare signal fan on top of an existing payment interface.', parts: { reader: { off: true }, card: { off: true }, check: { off: true } }, params: { count: 3, spread: 0.91, thickness: 0.036 } },
  },
  build(fx) { tap(fx, false); },
  reduced(fx) { tap(fx, true); },
});
