import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Controls = 'streams' | 'span' | 'width' | 'rate' | 'settling' | 'grainSize' | 'sway';

function settle(fx: Fx<Controls>) {
  const { streams, span, width, rate, settling, grainSize, sway } = fx.p as Record<Controls, number>;
  const n = Math.round(streams);
  const spacing = span / (n - 1);
  const calm = fx.reduced;
  const drift = Math.min(sway, spacing * 0.12) * (calm ? 0.25 : 1);
  const size = grainSize * Math.min(1, Math.sqrt(spacing / 0.68));
  const radius = size * (1 + 0.48 * fx.look.edge) * (calm ? 1.15 : 1) / Math.sqrt(fx.look.chunk);
  const life = fx.duration;
  const drag = 4;
  for (let i = 0; i < n; i++) {
    // Pixel-sized grains cannot shrink below one block, so taper the three fractions in turn.
    const end = 0.28 + 0.14 * i / (n - 1);
    const close = { size: keys([0, 1], [0.12, 0.72], [end, 0]) };
    // Keep a clear channel of water on either side, even when a game crowds the streams together.
    const x = (i - (n - 1) / 2 + (fx.rand.int(201) - 100) * 0.0012) * spacing;
    const w = Math.min(width * (0.68 + fx.rand.int(59) / 100), spacing * 0.24);
    const current = drift * (fx.rand.int(201) - 100) / 100;
    const speed = settling * (0.87 + fx.rand.int(21) / 100) * (calm ? 0.62 : 1);
    const y = (life - 1 / drag) * speed * 0.5 + (fx.rand.int(101) - 50) * 0.005;
    const feed = rate * fx.intensity * (0.74 + fx.rand.int(51) / 100);
    const common = { life, drag, close, speed: Math.abs(current) * drag, dir: current < 0 ? Math.PI : 0, spread: 0, glow: 0 };
    // The fine fraction hangs back in a thin, wavering fringe beside the faster grains.
    fx.sprites({ ...common, name: 'fines', close: { size: keys([0, 1], [end * 0.5, 0]) }, sprite: 'mote', rate: feed * 1.3,
      from: { shape: 'box', at: [x, y], w: 1.8 * w, h: 0.28 }, gravity: speed * drag * 0.85,
      size: [radius * 0.45, radius * 0.88], color: 'secondary', alpha: 0.65,
      wobble: { amp: drift, freq: 0.65 }, alphaOver: fade(0.16, 0.35), sizeOver: fade(0.1, 0.25) });
    fx.sprites({ ...common, name: 'threads', sprite: 'mote', rate: feed,
      from: { shape: 'box', at: [x, y], w, h: 0.18 }, gravity: speed * drag,
      size: [radius * 0.62, radius * 1.15], color: ['primary', 'primary', 'accent', 'secondary'],
      wobble: { amp: drift * 0.48, freq: 0.55 }, alphaOver: fade(0.09, 0.24), sizeOver: fade(0.08, 0.22) });
    fx.sprites({ ...common, name: 'flakes', close: { size: keys([0, 1], [end * 0.78, 0]) }, sprite: 'shard', rate: feed * 0.26,
      from: { shape: 'box', at: [x, y], w: w * 1.2, h: 0.12 }, gravity: speed * drag * 1.08,
      size: [radius * 0.8, radius * 1.28], aspect: [1, 1.42], spin: [-1.5, 1.5], color: 'accent',
      wobble: { amp: drift * 0.7, freq: 0.4 }, alphaOver: fade(0.12, 0.3), sizeOver: fade(0.12, 0.24) });
  }
  fx.sound('rain', { loop: true, volume: 0.09, pitch: 0.7 });
}

export default defineEffect({
  id: 'water.silt-streams', title: 'Silt streams', category: 'water',
  use: 'Place midway below a submerged ledge where disturbed sediment sinks in separate narrow lines.',
  find: {
    en: ['silt drifting down in lines', 'underwater sediment streams', 'fine sand falling in strands', 'sinking silt trails', 'parallel trickles of grit'],
    zh: ['泥沙成线下沉', '水下泥沙细流', '细沙一缕缕落下', '沉降的泥沙', '水中沙线'],
  },
  events: ['ambient.dust'], kind: 'grains', objects: [],
  timing: 'loop', duration: 4, release: 0.75, extent: 2.5, extentMax: 3.4,
  params: {
    streams: { default: 5, min: 2, max: 7, about: 'Number of separate lines of settling silt.' },
    span: { default: 3.5, min: 2.5, max: 5.4, about: 'Distance between the outer two streams in units.' },
    width: { default: 0.13, min: 0.045, max: 0.24, about: 'Width of each grain thread before it spreads in the water.' },
    rate: { default: 12, min: 7, max: 18, about: 'Main grains released per second from each opening.' },
    settling: { default: 1.04, min: 0.74, max: 1.35, about: 'Settling speed in units per second after drag takes hold.' },
    grainSize: { default: 0.061, min: 0.044, max: 0.085, about: 'Typical half-width of a grain in units.' },
    sway: { default: 0.065, min: 0.01, max: 0.14, about: 'How far the finest particles wander across each line.' },
  },
  variants: {
    riverSand: { about: 'Fast, thick streams of ochre sand fall from a crumbling bank.',
      colors: ['#d4a86b', '#926342', '#ffe5ab'], params: { streams: 3, grainSize: 0.079, settling: 1.28, rate: 16 } },
    glacierFlour: { about: 'Pale mineral flour drifts slowly in many slender lines under ice.',
      colors: ['#a4d1cc', '#64848f', '#e2fff7'], params: { streams: 7, span: 4.6, width: 0.065, grainSize: 0.05 }, speed: 0.65 },
    trickle: { about: 'Two thin threads of grit leak through nearby cracks.',
      params: { streams: 2, span: 2.5, rate: 11, width: 0.105, grainSize: 0.076, sway: 0.03 } },
  },
  build: settle,
  reduced: settle,
});
