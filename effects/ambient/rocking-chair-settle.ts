import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { chairCushion, rockerSway, rockingChair } from '../../shapes/rocking-chair-settle.ts';

type Controls = 'size' | 'amplitude' | 'rocks' | 'damping' | 'settle' | 'curve' | 'width' | 'back' | 'dust';
const FLOOR = -0.82;
const BASE_R = 0.92;
const duration = 5.6;

function settleScene(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { size, amplitude, rocks, damping, settle, curve, width, back, dust } = fx.p as Record<Controls, number>;
    const s = 1.05 * size * Math.sqrt(fx.intensity);
    const R = BASE_R * curve;
    const cy = FLOOR + R;
    const side = fx.rand.sign();
    const pace = fx.rand.range(0.94, 1.06);
    const kick = fx.rand.range(0.94, 1.06);
    const peak = amplitude * (calm ? 0.36 : 1) * kick;
    const S = settle * duration;
    const finish = (u: number) => 1 - ease.inOut(clamp01((u - 0.86) / 0.09));
    const decay = (t: number) => (t >= S ? 0 : (1 - t / S) ** damping);
    // Starts upright and moving; each turning point is a peak of sin(2 pi rocks t / S).
    const angleAt = (t: number) => side * peak * decay(t) * Math.sin(TAU * rocks * pace * (t / S));
    // A runner is a circle of radius R rolling without slip on the floor at y = 0: the contact point is the
    // circle's foot, x = -s R a, and the whole chair turns by a about the rolling circle's centre.
    const poseAt = (t: number) => {
      const a = angleAt(t);
      const sn = Math.sin(a);
      const cs = Math.cos(a);
      const px = -s * R * a + s * cy * sn;
      return { a, px, py: s * R - s * cy * cs, cx: -s * R * a, seatX: px - s * sn * 0.23 };
    };
    const frame = (u: number) => {
      const t = u * duration;
      return { p: poseAt(t), a: angleAt(t), f: finish(u), t };
    };

    // Contact shadow on the floor, sliding with the chair and narrowing as it settles and disappears.
    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur: duration,
      pos: (u: number) => { const k = frame(u); return [k.p.seatX * k.f, 0.02]; },
      size: [(u: number) => 0.68 * s * finish(u), (u: number) => 0.22 * s * finish(u)],
      color: 'secondary', color2: 'secondary', alpha: 0.46, glow: 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0 },
    });

    // The wooden chair frame and its cushion, rolling true on the two curved runners.
    const posePos = (u: number): [number, number] => { const k = frame(u); return [k.p.px * k.f, k.p.py * k.f]; };
    const poseRot = (u: number) => frame(u).a;
    const poseSize = (u: number) => s * finish(u);
    fx.shape(rockingChair, {
      name: 'chair', dur: duration, pos: posePos, rot: poseRot, size: poseSize,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { curve, width, back },
    });
    fx.shape(chairCushion, {
      name: 'cushion', dur: duration, pos: posePos, rot: poseRot, size: poseSize,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { width, back },
    });

    // Sway arcs on the side the back leans toward; they shrink with each smaller arc until still.
    const leanNorm = (t: number) => {
      const a = angleAt(t);
      return peak === 0 ? 0 : -a / peak;
    };
    fx.shape(rockerSway, {
      name: 'sway', dur: duration,
      pos: (u: number) => { const k = frame(u); return [k.p.px * 0.55 * k.f, 1.18 * s * finish(u)]; },
      size: [(u: number) => 0.92 * s * finish(u), (u: number) => 0.56 * s * finish(u)],
      color: 'accent', color2: 'core', glow: 0.16,
      p: { lean: (u: number) => leanNorm(u * duration) },
    });

    // Faint scuff marks on the floor where the two runners sweep back and forth, shrinking as the arcs die.
    const across = 0.115 * s;
    const windowSec = 1.0;
    for (let i = 0; i < 2; i++) {
      fx.ribbon({
        name: 'scuffs', space: 'ground', dur: duration, segments: 22,
        color: ['accent', 'primary', 'core'], glow: 0.45, alpha: (u: number) => finish(u),
        width: (u: number) => 0.068 * s * Math.min(1, (u * duration) / 0.35) * (0.24 + 0.76 * decay(u * duration)) * finish(u),
        taper: (s0: number) => Math.pow(Math.sin(Math.PI * s0), 0.45),
        path: (s0: number, u: number) => {
          const t = Math.max(0, u * duration - windowSec * (1 - s0));
          return [poseAt(t).cx, i === 0 ? -across : across];
        },
      });
    }

    // Turning points: a low wooden creak and a puff of dust that weakens as the arcs shrink.
    const omega = rocks * pace;
    const contacts: { t: number; x: number; dir: number; f: number }[] = [];
    for (let k = 0; k < 24; k++) {
      const t = S * (0.25 + 0.5 * k) / omega;
      const f = t < S ? decay(t) : 0;
      if (t < S && f >= 0.05) {
        const x = -s * R * angleAt(t);
        contacts.push({ t, x, dir: x >= 0 ? 0.62 : Math.PI - 0.62, f });
      }
    }
    const dustN = Math.round(dust);
    if (dustN > 0) {
      for (const c of contacts) {
        const n = Math.max(1, Math.round(dustN * fx.intensity * (0.4 + 0.6 * c.f)));
        fx.field({
          name: 'motes', sprite: 'mote', at: c.t, count: n, emit: 0.09,
          life: [0.55, 1.0],
          from3d: { shape: 'box', at: [c.x, 0.05 * s, 0], w: 0.3 * s, h: 0.12 * s, d: 0.4 * s },
          dir: c.dir, spread: 1.15, tilt: 0.2, speed: [0.38 * s, 1.1 * s], gravity: 1.55 * s, drag: 1.6,
          size: [0.055 * s, 0.105 * s], sizeOver: (u: number) => 1 - u * u,
          alphaOver: (u: number) => Math.min(1, u / 0.1) * (1 - u) ** 0.75,
          color: ['core', 'primary', 'secondary'], glow: 0.55,
        });
      }
    }
    for (const c of contacts) {
      fx.sound('click', { at: c.t, volume: 0.05 + 0.13 * c.f, pitch: 0.40 + 0.20 * c.f });
    }
    fx.sound('click', { at: S, volume: 0.10, pitch: 0.34 });
    fx.signal('settled', S);
  };
}

export default defineEffect({
  id: 'ambient.rocking-chair-settle',
  title: 'Rocking chair gradually stops',
  category: 'ambient',
  use: 'Place on the floor at the foot of an empty rocking chair when it has been left rocking, so its curved runners roll in smaller and smaller arcs until it comes to rest.',
  find: {
    en: ['rocking chair gradually stops', 'rocking chair slows to rest', 'empty rocker settles still', 'chair rocks in smaller arcs until still', 'creaking rocker coming to rest'],
    zh: ['摇椅慢慢停下来', '摇椅逐渐停止摇晃', '空摇椅慢慢静止', '木摇椅摇摆减弱', '摇晃的椅子渐停'],
  },
  events: ['footstep'],
  timing: 'once',
  duration,
  extent: 1.4,
  extentMax: 2.15,
  center: [-0.15, 1.05],
  kind: 'jolt',
  objects: ['chair', 'cushion'],
  params: {
    size: { default: 1, min: 0.72, max: 1.28, about: 'Overall size of the chair in effect units.' },
    amplitude: { default: 0.28, min: 0.1, max: 0.38, about: 'Peak lean of the first rocking arc in radians.' },
    rocks: { default: 1.9, min: 1.2, max: 6.5, about: 'Back-and-forth rocks before the chair comes to rest.' },
    damping: { default: 1.35, min: 0.75, max: 2.8, about: 'How quickly each successive arc shrinks.' },
    settle: { default: 0.76, min: 0.55, max: 0.9, about: 'Fraction of the play by which the rocking has died away.' },
    curve: { default: 1, min: 0.72, max: 1.35, about: 'Curvature of the runners and the rolling arc they trace.' },
    width: { default: 1, min: 0.75, max: 1.32, about: 'Thickness of the chair frame and depth of its three-quarter view.' },
    back: { default: 1, min: 0.72, max: 1.3, about: 'Height of the spindle backrest.' },
    dust: { default: 20, min: 0, max: 30, about: 'Dust motes loosed at each swing turning point; 0 for none.' },
  },
  variants: {
    heirloom: {
      about: 'A dark walnut heirloom rocker that swings in deep slow arcs and settles late.',
      colors: ['#8a5a34', '#3f2517', '#d7b06b'],
      params: { amplitude: 0.33, rocks: 1.4, damping: 1.05, settle: 0.88, dust: 10, back: 1.12 },
      speed: 0.9,
    },
    nursery: {
      about: 'A pale birch nursery chair with quick shallow rocks that die out early.',
      colors: ['#e7c9a1', '#8f5f43', '#f8e7c8'],
      params: { amplitude: 0.19, rocks: 4.8, damping: 2.1, settle: 0.62, dust: 7, size: 0.9 },
      speed: 1.1,
    },
    bareSeat: {
      about: 'A stripped pine rocker with the cushion removed, deep curved runners and a heavy dust cloud.',
      colors: ['#c2a578', '#57442d', '#f4dfb4'],
      params: { curve: 1.28, width: 0.82, amplitude: 0.3, rocks: 3, damping: 1.8, dust: 24 },
      parts: { cushion: { off: true } },
    },
    smallCedar: {
      about: 'A child-size cedar rocker that rocks fast and busily before stopping.',
      colors: ['#c97f4a', '#5a2e18', '#ffe0a8'],
      scale: 0.72, speed: 1.25,
      params: { rocks: 6.2, damping: 1.7, amplitude: 0.34, dust: 11, back: 0.86 },
    },
  },
  build: settleScene(false),
  reduced: settleScene(true),
});
