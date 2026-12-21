import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param = 'radius' | 'count' | 'width' | 'gap' | 'travel' | 'stagger' | 'clasp';

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function build(fx: Fx<Param>) {
  const { radius, count, width, gap, travel, stagger, clasp } = fx.p as Record<Param, number>;
  const n = Math.round(count);
  const pitch = TAU / n;
  const span = pitch * (1 - gap);
  const phase = Math.PI / 2 + pitch * fx.rand.range(-0.14, 0.14);
  const band = radius * width * Math.pow(fx.intensity, 0.3);
  const tooth = Math.min(band * 0.82, radius * span * 0.34);
  const calm = fx.reduced;
  const delay = calm ? 0 : stagger;

  for (let i = 0; i < n; i++) {
    // Two banks unlock from the top and meet at the bottom. The root of each arc never turns.
    const root = phase - i * pitch;
    const start = 0.035 + delay * Math.min(i, n - i) / Math.floor(n / 2);
    const dur = start + travel;
    const latchEnd = dur + 0.046;
    const pull = (u: number) => smooth((u * dur - start) / travel);
    const length = (u: number) => span * (1 - pull(u) * (calm ? 0.24 : 1));
    const weight = (u: number) => band * (1 - (calm ? pull(u) : smooth((pull(u) - 0.73) / 0.27)));
    const seat = (u: number) => smooth((1 - u) * latchEnd / 0.092);
    const arc = (s: number, u: number, r: number): [number, number] => {
      const a = root - s * length(u);
      return [r * Math.cos(a), r * Math.sin(a)];
    };

    fx.ribbon({
      name: 'segments', dur, segments: 14, path: (s, u) => arc(s, u, radius),
      width: weight, taper: () => 1, color: ['secondary', 'primary', 'primary'], glow: 0.22,
    });
    fx.ribbon({
      name: 'rails', dur, segments: 14, path: (s, u) => arc(s, u, radius + band * 0.78),
      width: u => (fx.look.theme.pixel > 0 ? 0.4 : 0.32) * weight(u), taper: () => 1, color: 'accent', glow: 0.35,
    });
    // Bright shoes travel with the free ends, visibly shortening the arcs instead of fading a dial.
    fx.ribbon({
      name: 'shoes', dur, segments: 4,
      path: (s, u) => arc(1 - (1 - s) * Math.min(0.48, 0.17 * span / Math.max(0.001, length(u))), u, radius),
      width: u => 1.26 * weight(u), taper: () => 1, color: ['accent', 'core'], glow: 0.45,
    });
    fx.ribbon({
      name: 'clasps', dur: latchEnd, segments: 4,
      path(s, u) {
        const r = radius + (s - 0.5) * band * clasp * seat(u);
        return [r * Math.cos(root), r * Math.sin(root)];
      },
      width: u => tooth * seat(u), taper: s => 1 - 1.75 * Math.abs(s - 0.5),
      color: ['secondary', 'accent', 'core'], glow: 0.25,
    });
  }
  fx.sound('rise', { at: 0, pitch: 1.75, volume: 0.2 });
  fx.sound('sparkle', { at: 0.035 + travel + delay * 0.5, pitch: 1.45, volume: 0.32 });
}

export default defineEffect({
  id: 'ui.ready-ring-retract', category: 'ui', title: 'Ready ring retraction',
  use: 'Play over an ability icon when its ready state clears and the lit segments zip back into their clasps.',
  find: {
    en: ['ready ring segments rapidly retract', 'segmented ready indicator retracts', 'skill ready ring withdrawal', 'ability spent', 'retracting HUD arcs'],
    zh: ['就绪环分段快速回缩', '技能就绪环收回', '技能已消耗', '分段圆环缩回'],
  },
  events: ['ui.ready'], kind: 'hud', objects: [], elemental: true,
  timing: 'once', duration: 0.52, extent: 1.46, extentMax: 2.12,
  params: {
    radius: { default: 1.15, min: 0.75, max: 1.6, about: 'Radius of the lit band around the icon.' },
    count: { default: 8, min: 4, max: 12, about: 'Number of independently retracting sections.' },
    width: { default: 0.135, min: 0.085, max: 0.19, about: 'Thickness of the band as a fraction of its radius.' },
    gap: { default: 0.23, min: 0.16, max: 0.46, about: 'Fraction of each section left open between arcs.' },
    travel: { default: 0.26, min: 0.19, max: 0.29, about: 'Seconds for a free end to reach its clasp.' },
    stagger: { default: 0.085, min: 0, max: 0.11, about: 'Delay in seconds from top to bottom, 0 for simultaneous retraction.' },
    clasp: { default: 2, min: 1.35, max: 2.7, about: 'Length of each docking tooth in band widths.' },
  },
  variants: {
    quickSlot: { about: 'Four wide sections snap away together on a small shortcut icon.', scale: 0.78, params: { count: 4, width: 0.18, stagger: 0, travel: 0.19 } },
    fineDial: { about: 'A dozen thin blades pull back in sequence around a precision dial.', params: { count: 12, width: 0.09, stagger: 0.11, clasp: 2.6 }, hue: 65 },
    heavyLatch: { about: 'Six widely separated bars sink into long teeth on a heavy ability switch.', params: { count: 6, gap: 0.43, width: 0.19, clasp: 2.7, travel: 0.29 }, speed: 0.8, parts: { rails: { off: true } } },
  },
  build, reduced: build,
});
