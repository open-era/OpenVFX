import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { dewbead, dewgleam, dewdrop } from '../../shapes/ambient-hanging-dewdrop-settle.ts';

type Param = 'length' | 'dropSize' | 'point' | 'swing' | 'cycles' | 'damping' | 'gauge' | 'glint' | 'specks';

const duration = 5.2;
const settle = 0.72;

function settleDrop(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { length, dropSize, point, swing, cycles, damping, gauge, glint, specks } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const size = dropSize * k;
    const direction = fx.rand.next() < 0.5 ? -1 : 1;
    const amplitude = direction * swing * (0.9 + 0.1 * fx.rand.next()) * (calm ? 0.18 : 1) * k;
    const freq = cycles * (calm ? 0.55 : 1);
    const beat = TAU * freq;
    // Start on a turning point and let both angle and its speed reach zero exactly at plumb.
    const angle = (u: number): number => {
      const t = clamp01(u / settle);
      const env = (1 - t) ** damping;
      return amplitude * env * (Math.cos(beat * t) + (damping / beat) * Math.sin(beat * t));
    };
    const keep = (u: number): number => 1 - ease.inOut(clamp01((u - 0.85) / 0.11));
    const swingPulse = (u: number): number => {
      const t = clamp01(u / settle);
      return Math.abs(Math.sin(TAU * freq * t)) * (1 - t) ** damping;
    };
    const place = (along: number, side: number, a: number): Vec2 => [
      along * Math.sin(a) + side * Math.cos(a),
      -along * Math.cos(a) + side * Math.sin(a),
    ];
    const topY = -0.24 + 0.6 * (1 + point);
    const attach = Math.max(length - topY * size, 0.2);

    // The silk thread: a taut dark strand with a brighter core, bowing very slightly behind the swing.
    const threadPath = (s: number, u: number): Vec2 => {
      const kp = keep(u);
      const t = clamp01(u / settle);
      const lag = -0.04 * k * Math.sin(TAU * freq * t) * (1 - t) ** damping;
      return place(s * attach * kp, lag * Math.sin(Math.PI * s) * kp, angle(u));
    };
    fx.ribbon({
      name: 'thread', dur: duration, segments: 10, path: threadPath,
      width: (u) => 0.068 * gauge * k * keep(u), alpha: keep, color: 'secondary', glow: 0,
    });
    fx.ribbon({
      name: 'thread', dur: duration, segments: 10, path: threadPath,
      width: (u) => 0.03 * gauge * k * keep(u), alpha: keep, color: ['primary', 'accent', 'primary'], glow: 0.18,
    });
    fx.shape(dewbead, {
      name: 'thread', dur: duration, pos: [0, 0], size: (u) => 0.2 * gauge * k * keep(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.2,
      p: { radius: 0.52, heart: 0.42 },
    });

    // The dewdrop itself, squashing a touch as it whips through bottom and stretching on the climb.
    const stretch = (u: number) => 0.055 * swingPulse(u);
    fx.shape(dewdrop, {
      name: 'bead', dur: duration,
      pos: (u) => place(length * keep(u), 0, angle(u)),
      size: [(u) => size * keep(u) * (1 - 0.7 * stretch(u)), (u) => size * keep(u) * (1 + stretch(u))],
      rot: angle,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16,
      p: { point, rim: 0.11, shine: 1 },
    });

    // A star glint riding the upper-left shoulder of the drop, catching the light as it rocks.
    const twinklePhase = fx.rand.next() * TAU;
    const twinkleRate = 1.35 + fx.rand.next() * 0.8;
    const twinkle = (u: number) => 0.5 + 0.5 * Math.cos(TAU * twinkleRate * u + twinklePhase);
    fx.shape(dewgleam, {
      name: 'glint', dur: duration,
      pos: (u) => {
        const kp = keep(u);
        return place(length * kp - 0.08 * size * kp, -0.26 * size * kp, angle(u));
      },
      size: (u) => 0.52 * size * glint * k * keep(u) * (0.68 + 0.32 * twinkle(u)),
      rot: (u) => angle(u) + 0.3 * u,
      color: 'core', color2: 'accent', color3: 'primary', glow: 1,
      p: { rays: 4, pinch: 0.56, heart: 0.18 },
    });

    // Tiny beads of dew caught along the silk, each with its own size and twinkle.
    const count = Math.max(1, Math.round(specks));
    const specksAt: { frac: number; side: number; scale: number; phase: number }[] = [];
    for (let i = 0; i < count; i += 1) {
      const frac = 0.2 + 0.6 * ((i + 0.5) / count) + fx.rand.range(-0.03, 0.03);
      const side = (i % 2 === 0 ? 1 : -1) * 0.03 * size + fx.rand.range(-0.012, 0.012);
      specksAt.push({ frac: clamp01(frac), side, scale: fx.rand.range(0.72, 1.15), phase: fx.rand.next() * TAU });
    }
    for (const sp of specksAt) {
      fx.shape(dewbead, {
        name: 'specks', dur: duration,
        pos: (u) => {
          const kp = keep(u);
          return place(sp.frac * attach * kp, sp.side * kp, angle(u));
        },
        size: (u) => 0.2 * size * sp.scale * k * keep(u) * (0.82 + 0.18 * Math.cos(TAU * 1.1 * u + sp.phase)),
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.4,
        p: { radius: 0.52, heart: 0.42 },
      });
    }

    const pass = duration * settle / freq;
    fx.sound('whoosh', { at: pass * 0.25, volume: 0.15 * Math.min(1, swing), pitch: 0.62 });
    fx.sound('whoosh', { at: pass * 0.75, volume: 0.075 * Math.min(1, swing), pitch: 0.56 });
    fx.sound('sparkle', { at: pass * 0.5, volume: 0.11, pitch: 1.18 });
    fx.signal('settled', duration * settle);
  };
}

export default defineEffect({
  id: 'ambient.hanging-dewdrop-settle',
  title: 'Hanging dewdrop swings to rest',
  category: 'ambient',
  use: 'Place the pivot at the tip of a leaf or branch after a passing step nudges the dewdrop so it rocks in shorter arcs and hangs still.',
  find: {
    en: ['hanging dewdrop swings to rest', 'dewdrop on a thread settles', 'dangling dew bead sways still', 'damped pendulum dewdrop', 'dew drop pendulous swing'],
    zh: ['悬挂的露珠摆动后静止', '露珠吊坠摇晃停下', '蛛丝上的露珠摇摆静止', '摆动的露珠逐渐停止', '垂挂的露滴'],
  },
  events: ['footstep'],
  timing: 'once', duration, center: [0, -1.2], extent: 1.95, extentMax: 3.1,
  kind: 'cord', objects: ['thread', 'bead', 'specks'],
  params: {
    length: { default: 1.95, min: 1.45, max: 2.55, about: 'Distance from the overhead pivot to the centre of the dewdrop.' },
    dropSize: { default: 0.62, min: 0.42, max: 0.86, about: 'Size of the dewdrop bead.' },
    point: { default: 0.7, min: 0.2, max: 0.95, about: 'How long and pointed the drop neck is above its round belly.' },
    swing: { default: 0.78, min: 0.28, max: 1.05, about: 'Deflection of the first swing from vertical in radians.' },
    cycles: { default: 2.6, min: 1.6, max: 3.8, about: 'Number of pendulum swings before the drop hangs plumb.' },
    damping: { default: 1.7, min: 1.15, max: 3.2, about: 'How quickly the swing loses its reach.' },
    gauge: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the silk thread and the knot at its pivot.' },
    glint: { default: 1, min: 0.5, max: 1.7, about: 'Size of the star glint on the dewdrop.' },
    specks: { default: 3, min: 1, max: 5, about: 'Number of tiny dew beads clinging along the thread.' },
  },
  variants: {
    heavy: {
      about: 'A big ripe drop on a long thread swings slowly in wide arcs before hanging still.',
      params: { length: 2.45, dropSize: 0.82, point: 0.72, swing: 0.98, cycles: 1.75, damping: 1.35, gauge: 1.25, glint: 1.05 }, speed: 0.85,
    },
    tiny: {
      about: 'A small round bead on a short thread settles with quick little swings.',
      colors: ['#ff9ad5', '#8a2460', '#ffd6f0', '#fff2fb'],
      params: { length: 1.7, dropSize: 0.52, point: 0.45, swing: 0.72, cycles: 3.1, damping: 2.3, gauge: 0.9, glint: 1.3, specks: 2 }, speed: 1.22,
    },
    frost: {
      about: 'A pale pointed ice drop glints cold, with no dew beads on its thread.',
      colors: ['#cfefff', '#3a6fae', '#8fd6ff', '#ffffff'],
      params: { point: 0.9, dropSize: 0.68, length: 1.85, swing: 0.88, cycles: 2.4, damping: 1.5, glint: 1.35 },
      parts: { specks: { off: true } },
    },
    honey: {
      about: 'A golden amber drop with a round belly sways lazily to rest.',
      colors: ['#ffc24d', '#7a3210', '#ffe08a', '#fff6d0'],
      params: { point: 0.32, dropSize: 0.72, length: 2.05, swing: 0.7, cycles: 2.15, damping: 1.9, gauge: 1.1, glint: 0.9 }, speed: 0.9,
    },
  },
  build: settleDrop(false), reduced: settleDrop(true),
});
