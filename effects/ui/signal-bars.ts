import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { signalCell } from '../../shapes/signal-cell.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function reception(calm: boolean) {
  return function build(fx: Fx) {
    const { count, width, height, gap, corner, beats, lag, depth, loss, shine } = fx.p as Record<
      'count' | 'width' | 'height' | 'gap' | 'corner' | 'beats' | 'lag' | 'depth' | 'loss' | 'shine', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const pitch = width * k / (n - gap);
    const half = pitch * (1 - gap) / 2;
    const phase = fx.rand.range(-0.045, 0.045);
    const tracks = fx.recoloured('tracks');
    const bars = fx.recoloured('bars');
    const glints = fx.recoloured('glints');
    const flat = fx.look.solid > 0;
    const close = { size: keys([0, 1], [0.24, 0.88], [0.68, 0], [1, 0]) };
    for (let i = 0; i < n; i++) {
      const fraction = i / (n - 1);
      const h = height * k * (0.25 + 0.75 * fraction) / 2;
      const x = (i - (n - 1) / 2) * pitch;
      const y = h - height * k / 2;
      const cycle = (u: number) => u * (calm ? 1 : Math.round(beats)) + phase - (calm ? 0 : fraction * lag);
      const power = (u: number) => 1 - depth * (calm ? 0.23 : 1) * (0.5 + 0.5 * Math.cos(2 * Math.PI * cycle(u)));
      // Take the highest steps offline first; hold at the trough before reconnecting from the left.
      const lit = (u: number) => {
        const outage = smooth((u - 0.1) / 0.32) * (1 - smooth((u - 0.52) / 0.39));
        return 1 - smooth((outage * loss * n - (n - 1 - i)) / 0.85);
      };
      const p = { height: h / half, corner, power, lit };
      const cell = { pos: [x, y] as const, size: [half * 1.45, h + 0.45 * half] as const, close };
      fx.shape(signalCell, {
        ...cell, name: 'tracks', color: tracks ? 'secondary' : 'good', color2: 'good', p: { ...p, layer: 0 },
      });
      fx.shape(signalCell, {
        ...cell, name: 'bars', color: bars ? 'primary' : 'good', color2: bars ? 'secondary' : 'good',
        color3: bars ? 'accent' : flat ? 'good' : 'core', glow: 0.18,
        p: { ...p, layer: 1 },
      });
      fx.shape(signalCell, {
        ...cell, name: 'glints', color: glints ? 'accent' : 'good', color2: 'core', glow: 0.28,
        p: { ...p, layer: 2, shine, sweep: u => calm ? 0.78 : 1.6 * (cycle(u) - Math.floor(cycle(u))) - 0.3 },
      });
    }
    fx.sound('hit', { at: 0.12, pitch: 1.75, volume: 0.12 });
  };
}

export default defineEffect({
  id: 'ui.signal-bars', title: 'Green signal bars pulsing', category: 'ui',
  use: 'Place at the centre of a network status icon to show live reception with a pulse across ascending green bars.',
  find: {
    en: ['green signal bars pulsing', 'reception bars', 'cellular signal strength', 'network connection indicator', 'phone signal icon'],
    zh: ['绿色信号格脉动', '手机信号强度', '网络连接指示器', '信号满格'],
  },
  events: ['ui.target'], kind: 'hud', objects: [],
  timing: 'loop', duration: 2, release: 0.38, extent: 1.55, extentMax: 2.15,
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of ascending reception steps.' },
    width: { default: 2.55, min: 1.85, max: 3.4, about: 'Total width from the first bar to the last.' },
    height: { default: 2.1, min: 1.55, max: 2.9, about: 'Height of the strongest reception step.' },
    gap: { default: 0.27, min: 0.16, max: 0.43, about: 'Share of each step reserved for the space between bars.' },
    corner: { default: 0.32, min: 0.08, max: 0.85, about: 'Corner radius as a fraction of the bar half-width.' },
    beats: { default: 2, min: 1, max: 3, about: 'Number of light pulses per two-second cycle.' },
    lag: { default: 0.16, min: 0, max: 0.45, about: 'Pulse delay across the steps in cycles, with 0 for a unison pulse.' },
    depth: { default: 0.94, min: 0.25, max: 1, about: 'How far the illuminated faces dim between beats.' },
    loss: { default: 0, min: 0, max: 1, about: 'Fraction of bars lost and restored each cycle, with 0 for steady reception.' },
    shine: { default: 0.12, min: 0.06, max: 0.21, about: 'Half-height of the travelling reflection relative to its bar.' },
  },
  variants: {
    dropRefill: { about: 'The signal drops to empty and then lights back up a step at a time.', params: { loss: 1, beats: 1, depth: 0.38 } },
    compact: { about: 'Three broad rounded steps pulse together for a small phone display.', params: { count: 3, width: 1.9, height: 1.65, corner: 0.7, lag: 0 } },
    relay: { about: 'Four slim blue steps pass a bright wave along a radio link.', colors: ['#30baff', '#2453ba', '#91f6ff'], params: { count: 4, gap: 0.42, lag: 0.44, beats: 3, shine: 0.18 } },
    offline: { about: 'Dim grey steps breathe slowly all at once for a disconnected offline status.', colors: ['#9aa5ae', '#48525b', '#d9e1e8'], brightness: 0.85, speed: 0.5, parts: { glints: { off: true } }, params: { beats: 1, lag: 0, depth: 1, loss: 0 } },
  },
  build: reception(false), reduced: reception(true),
});
