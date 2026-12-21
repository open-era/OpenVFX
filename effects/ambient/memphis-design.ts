import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { memphisField } from '../../shapes/ambient-memphis.ts';
import { disc } from '../../shapes/basic.ts';

// Three seconds: a whole number of drawings in the stepped themes (45 at 15 a second, 36 at 12), so the loop is exact.
const PERIOD = 3;
// Seconds the squiggle hangs at the top before it drops.
const HANG = 0.15;
// Where the squiggle comes to rest, in units (the panel's floor), and the panel's half-size.
const FLOOR = -0.7;
const PANEL = 1.7;
// The three bounces after the first drop, as shares of the drop height (the `bounce` parameter scales them).
const BOUNCES = [0.55, 0.28, 0.12];
// How long the first drop takes, seconds. A bounce takes sqrt(share) of a second, as a real one does.
const DROP = 0.5;
// The lift at the end of the period starts here, and ends at LIFT_END; the width closes to nothing by the seam.
const LIFT = 2.4;
const LIFT_END = 2.85;

interface Hop {
  /** Landing time of the drop or bounce, seconds into the period. */
  land: number;
  /** How hard it lands, 1 for the first drop down to a quarter. */
  force: number;
}

export default defineEffect({
  id: 'ambient.memphis-design',
  title: 'Bouncing squiggle',
  category: 'ambient', kind: 'cord', objects: [],
  use: 'A bold pop-pattern flourish for a menu, title card or pause: a thick squiggle drops onto a flat panel, bounces three times and throws loops along its length at each landing.',
  find: {
    en: ['squiggle', 'bouncing squiggle', 'pop pattern', 'memphis', 'wavy line', 'retro pattern', 'playful background', 'loopy line', 'title card', 'menu decoration'],
    zh: ['波浪线', '弹跳线条', '孟菲斯', '波普图案', '装饰背景', '标题装饰', '卷曲线'],
  },
  events: ['ambient.fireflies', 'buff.luck'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  attack: 0.2,
  extent: 1.8,
  extentMax: 2.5,
  elemental: true,
  params: {
    length: { default: 2.6, min: 1.4, max: 3.2, about: 'Length of the squiggle, in units.' },
    amplitude: { default: 0.17, min: 0.04, max: 0.32, about: 'Height of each wave of the squiggle, in units.' },
    waves: { default: 3.5, min: 2, max: 6, about: 'Waves along the squiggle: 2 a lazy S, 6 a tight zigzag of curves.' },
    thickness: { default: 0.2, min: 0.08, max: 0.38, about: 'Thickness of the squiggle, in units.' },
    drop: { default: 1.5, min: 0.8, max: 2.2, about: 'How high the squiggle starts above the panel floor, in units.' },
    bounce: { default: 1, min: 0.4, max: 1.5, about: 'How high the bounces go, as a share of the usual height.' },
    curl: { default: 1, min: 0, max: 1.6, about: 'How big the loops thrown out at each landing are; 0 for none, leaving a plain squiggle that only bounces.' },
    confetti: { default: 8, min: 0, max: 22, about: 'Pieces of confetti thrown up at each landing; 0 for none.' },
  },
  variants: {
    jelly: {
      about: 'A soft jelly squiggle: fat, slow waves that bounce high and throw big loops.',
      colors: ['#ff4fa3', '#ffd23c', '#44d9e6'],
      params: { thickness: 0.34, waves: 2.5, bounce: 1.4, curl: 1.5, amplitude: 0.26 },
    },
    wire: {
      about: 'A thin wire squiggle: a long tight zigzag with fine loops and a few small pieces of confetti.',
      colors: ['#f4f4f4', '#ff6a3d', '#6cf0c2'],
      params: { thickness: 0.09, waves: 5.5, length: 3.1, curl: 0.8, confetti: 3, amplitude: 0.12 },
    },
    tumble: {
      about: 'A heavy drop from high up: a short fat squiggle that lands hard, bounces low and kicks up a lot of confetti.',
      params: { drop: 2.1, bounce: 0.5, length: 1.8, thickness: 0.3, confetti: 20, curl: 0.5 },
    },
    quiet: {
      about: 'A calm backdrop: no confetti, a small plain squiggle settling in slowly.',
      scale: 0.8,
      speed: 0.7,
      params: { confetti: 0, curl: 0, amplitude: 0.1 },
      parts: { echo: { off: true } },
    },
  },
  build(fx) {
    const k = fx.intensity;
    const { length: L, amplitude: amp, waves, drop: top, bounce, curl, thickness, confetti } = fx.p as Record<
      'length' | 'amplitude' | 'waves' | 'drop' | 'bounce' | 'curl' | 'thickness' | 'confetti', number>;
    const phase = fx.rand.range(-0.35, 0.35);
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;

    // The landings: the first drop, then three bounces whose height and length follow the parameters.
    const hops: Hop[] = [{ land: HANG + DROP, force: 1 }];
    const flights = BOUNCES.map((b) => b * bounce);
    for (let i = 0; i < flights.length; i++) {
      const last = hops[hops.length - 1]!;
      hops.push({ land: last.land + Math.sqrt(flights[i]!) * 1.0, force: 1 - 0.25 * (i + 1) });
    }

    /** Height above the floor, in units, at second t of the period. */
    const height = (t: number): number => {
      if (t <= HANG) return top;
      const first = hops[0]!;
      if (t < first.land) return top * (1 - ((t - HANG) / DROP) ** 2);
      for (let i = 1; i < hops.length; i++) {
        const a = hops[i - 1]!.land;
        const b = hops[i]!.land;
        if (t < b) {
          const x = (t - a) / (b - a);
          return top * flights[i - 1]! * 4 * x * (1 - x);
        }
      }
      if (t < LIFT) return 0;
      if (t < LIFT_END) return top * ease.in((t - LIFT) / (LIFT_END - LIFT));
      return top;
    };

    /** How strongly a loop is thrown at place s (0..1 along the squiggle) at second t: a packet leaving the middle at each landing. */
    const packet = (s: number, t: number): number => {
      let g = 0;
      const d = Math.abs(s - 0.5);
      for (const h of hops) {
        const age = t - h.land;
        const z = (d - age * 0.95) / 0.17;
        if (age >= 0 && age <= 0.9) g += h.force * Math.exp(-z * z) * Math.exp(-age * 2.2);
      }
      return Math.min(g, 1.3);
    };

    // The squiggle: a wave along x that rides the height, with loops thrown out of its crests by the packets.
    const path = (lag: number, drop: number) => (s: number, u: number): [number, number, number] => {
      const t = (((u * PERIOD - lag) % PERIOD) + PERIOD) % PERIOD;
      const g = packet(s, t) * curl;
      const th = TAU * waves * s + 0.6;
      const a = amp * (1 + 0.45 * g);
      const loop = g * (L / (TAU * waves)) * 2.4;
      const lift = height(t);
      const z = (0.25 + 0.13 * lift + 0.42 * a * Math.cos(th + phase) + 0.33 * loop) * (lag ? 0.65 : 1);
      return [L * (s - 0.5) + loop * Math.cos(th), FLOOR + lift + a * Math.sin(th) - drop, z - 0.4];
    };
    const edge = keys([0, 0], [0.05, 1], [0.94, 1], [1, 0]);
    const wide = thickness * Math.sqrt(chunk);
    const close = { size: keys([0, 1], [0.5, 1], [0.9, 0]), alpha: keys([0, 1], [0.6, 1], [0.95, 0]) };

    // ---- the panel: a flat ground of colour with a grid of dots that swell a little at each landing.
    const swell = (u: number): number => {
      let b = 0;
      for (const h of hops) {
        const a = u * PERIOD - h.land;
        if (a >= 0 && a < 0.3) b += h.force * Math.sin((Math.PI * a) / 0.3);
      }
      return 0.21 * (1 + 0.4 * Math.min(b, 1));
    };
    fx.shape(memphisField, {
      name: 'field', facing: 'upright', pos: [0, 0, -0.4], size: PANEL, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { half: 0.92, dots: 7, dot: swell, border: 0.03 * Math.sqrt(chunk) },
      close: { size: keys([0, 1], [0.7, 1], [0.95, 0]), alpha: keys([0, 1], [0.8, 1], [0.97, 0]) },
    });

    // ---- the shadow on the floor: it shrinks and darkens as the squiggle rises and spreads as it lands.
    const shadow = (u: number): number => 0.35 + 0.65 * Math.max(0, 1 - height(u * PERIOD) / (top * 0.9));
    fx.shape(disc, {
      name: 'shadow', facing: 'upright', pos: [0, FLOOR - 0.2, -0.39], size: [(u) => 0.6 * L * 0.5 * shadow(u), (u) => 0.14 * shadow(u)], color: 'dark', color2: 'dark', glow: 0,
      alpha: (u) => edge(u), p: { radius: 0.8, hole: -1, bloom: 0 },
      close,
    });

    // ---- confetti: pieces thrown up from the floor at each of the first three landings. They fall on real gravity.
    for (const h of hops.slice(0, 3)) {
      fx.sprites({
        name: 'confetti', sprite: 'shard', at: h.land, dur: 0.9, count: confetti * h.force * k, emit: 0.05, life: [0.5, 0.85],
        depthOffset: p => -0.15 + (p.r[3] - 0.5) * amp + p.r[2] * h.force * p.u * 0.55,
        from: { shape: 'box', w: 0.85 * L, h: 0.05, at: [0, FLOOR + 0.05] }, dir: Math.PI / 2, spread: 0.9, speed: [2.0, 4.0],
        gravity: 7, drag: 0.6, size: [0.07, 0.13], sizeOver: pix ? keys([0, 1], [0.7, 1], [1, 0]) : keys([0, 1], [0.6, 1], [1, 0.1]),
        spin: [-6, 6], color: ['accent', 'core', 'primary'], glow: 0, close: { size: keys([0, 1], [0.4, 0]) },
      });
    }

    // ---- the squiggle and its echo: a second, thinner line a hand's width below, a beat late.
    fx.ribbon({
      name: 'echo', path: path(0.07, 0.3), head: 1, tail: 0, width: (u) => wide * 0.65 * edge(u), taper: () => 1,
      color: 'accent', alpha: 1, glow: 0, segments: 96, close,
    });
    fx.ribbon({
      name: 'squiggle', path: path(0, 0), head: 1, tail: 0, width: (u) => wide * edge(u), taper: (s) => 0.55 + 0.45 * Math.sin(Math.PI * s) ** 0.5,
      color: ['primary', 'core', 'primary'], alpha: 1, glow: 0.5, segments: 96, close,
    });

    fx.sound('pop', { at: hops[0]!.land, volume: 0.5 });
    fx.sound('pop', { at: hops[1]!.land, volume: 0.35 });
  },
});
