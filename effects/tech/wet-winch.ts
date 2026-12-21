import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { wetWinchDrum } from '../../shapes/wet-winch-drum.ts';

const duration = 2.4;
const smooth = (x: number) => clamp01(x) ** 2 * (3 - 2 * clamp01(x));

export default defineEffect({
  id: 'tech.wet-winch', category: 'tech', title: 'Wet winch cable unspooling',
  use: 'Place at the drum axle when a soaked tow cable pays out to the right and throws off water.',
  find: {
    en: ['wet winch cable unspooling', 'water spraying off wire rope', 'dripping tow line',
      'pay out soaked cable', 'unreeling a wet hoist', 'winch drum unwinding'],
    zh: ['绞盘放出湿钢缆', '缆绳甩水', '湿绳放卷', '卷扬机放绳', '拖缆滴水'],
  },
  events: ['charge.release'], timing: 'once', duration, elemental: true,
  kind: 'cord', objects: ['drum', 'cable', 'eye'],
  center: [1.35, -0.8], extent: 2.65, extentMax: 3.55,
  params: {
    radius: { default: 1, min: 0.74, max: 1.23, about: 'Size of the winch drum and its flanges.' },
    length: { default: 3.45, min: 2.25, max: 4.25, about: 'Length of cable fed out from the drum.' },
    width: { default: 0.13, min: 0.09, max: 0.21, about: 'Gauge of the twisted steel line.' },
    slack: { default: 0.38, min: 0.08, max: 0.76, about: 'Bow in the line before tension takes up the slack.' },
    payout: { default: 1.55, min: 1.13, max: 1.76, about: 'Seconds spent paying out the line before braking.' },
    count: { default: 5, min: 2, max: 9, about: 'Drops shed each time a bead detaches.' },
    bead: { default: 0.079, min: 0.052, max: 0.115, about: 'Radius of water beads clinging to the braid.' },
    spray: { default: 1.45, min: 0.65, max: 2.15, about: 'Speed of the spray thrown clear by the cable.' },
  },
  variants: {
    trawler: { about: 'A heavy marine hawser sags low and sheds a dense shower of brine.',
      colors: ['#4abdcf', '#163a61', '#ffb745', '#edfeff'], params: { width: 0.2, slack: 0.72, count: 9, bead: 0.11, radius: 1.2 } },
    rescue: { about: 'A fast rescue line snaps taut with a fine fan of water.',
      colors: ['#ff912e', '#5f2b32', '#65cfff'], params: { payout: 1.13, slack: 0.08, length: 4.2, spray: 2.12, bead: 0.06 } },
    fishingReel: { about: 'A small reel lets out a short fine line with a few large drips.',
      scale: 0.76, params: { width: 0.09, radius: 0.76, length: 2.4, count: 2, spray: 0.7, payout: 1.76 } },
  },
  build(fx) {
    const { radius, length, width, slack, payout, count, bead, spray } = fx.p as Record<
      'radius' | 'length' | 'width' | 'slack' | 'payout' | 'count' | 'bead' | 'spray', number>;
    const phase = fx.rand.int(65536) * TAU / 65536;
    const calm = fx.reduced;
    const span = (u: number) => smooth((u * duration - 0.06) / payout);
    const open = (u: number) => smooth(u / 0.07) * (1 - smooth((u - 0.78) / 0.19));
    const pack = (u: number) => 0.6 - 0.13 * span(u);
    const turn = (u: number) => phase + span(u) * length / (radius * 0.535) * (calm ? 0.22 : 1);
    const reach = (u: number) => length * ((calm ? 0.55 : 0.2) + (calm ? 0.45 : 0.8) * span(u));
    // Cable exits the underside of the shrinking pack. The unloaded bow straightens as the brake bites.
    const line = (s: number, u: number): Vec2 => {
      const x = reach(u) * s;
      const bow = slack * (0.28 + 0.72 * Math.sin(Math.PI * span(u))) * 4 * s * (1 - s);
      const scale = open(u);
      return [(0.12 * radius + x) * scale, (-radius * pack(u) - 0.29 * x - bow) * scale];
    };
    fx.shape(wetWinchDrum, { name: 'drum', size: u => radius * open(u),
      color: 'primary', color2: 'secondary', color3: 'accent', p: { turn, pack } });
    fx.ribbon({ alpha: open, name: 'cable', path: line, width: u => width * open(u), segments: 36,
      taper: () => 1, color: 'secondary' });
    // The crest of a strand moves with the line, not at a fixed fraction of the extending span.
    fx.ribbon({ alpha: open, name: 'cable', path: (s, u) => {
      const [x, y] = line(s, u);
      const twist = TAU * (s - 1) * reach(u) / (width * 1.95) + phase;
      return [x, y + width * open(u) * (0.13 + 0.21 * Math.sin(twist))];
    }, width: u => width * 0.48 * open(u), segments: 152, taper: () => 1, color: ['primary', 'core', 'primary'] });
    const tip = (u: number): Vec2 => line(1, u);
    fx.ribbon({ alpha: open, name: 'eye', segments: 5, taper: () => 1,
      path: (s, u) => line(1 - (0.12 + 1.35 * width - 1.18 * width * s) / reach(u), u),
      width: u => 1.56 * width * open(u), color: ['accent', 'primary', 'core', 'accent'] });
    fx.shape(ring, { name: 'eye', pos: tip, size: u => (0.12 + width) * open(u), color: 'accent', color2: 'primary',
      p: { radius: 0.64, width: 0.42, bloom: 0 } });
    for (let i = 0; i < 11; i++) {
      const t = (i + 0.45 + fx.rand.int(30) / 100) / 11;
      const at = 0.1 + payout * (0.12 + 0.83 * t);
      const u = at / duration;
      const s = 0.18 + 0.75 * ((i * 0.618 + phase / TAU) % 1);
      const behind = reach(u) * (1 - s);
      const r = bead * (0.84 + fx.rand.int(51) / 100);
      const ride = 0.13 + 0.09 * t;
      const attached = (v: number): Vec2 => {
        const age = (at - ride * (1 - v)) / duration;
        const [x, y] = line(Math.max(0, 1 - behind / reach(age)), age);
        return [x, y - 0.33 * width - r * v * 0.8];
      };
      fx.shape(disc, { name: 'beads', pos: attached, at: at - ride, dur: ride,
        size: [v => 1.35 * r * smooth(3 * v), v => 1.35 * r * smooth(3 * v) * (1 + 0.56 * v)],
        color: 'primary', color2: 'core', p: { hole: -0.1, radius: 0.72, bloom: 0 } });
      const [x, y] = attached(1);
      const z = radius * 0.18 * Math.sin(phase + i * 2.4);
      const speed = spray * (calm ? 0.36 : 1);
      const drop = r * (fx.look.solid > 0 ? 0.82 : 1.48);
      fx.sprites({ name: 'spray', sprite: 'mote', at, count: count * fx.intensity, emit: 0.045,
        from: { shape: 'point', at: [x, y] },
        flight: { from3d: { shape: 'sphere', at: [x, y, z], r: r * 0.42 }, tilt: 0.55 * Math.cos(phase + i), dragZ: 0.8 },
        life: [0.32, 0.54], speed: [0.23 * speed, speed], dir: -0.24, spread: 2.15, gravity: 9.2, drag: 0.85,
        size: [0.62 * drop, 1.18 * drop], sizeOver: keys([0, 0.75], [0.17, 1], [0.63, 0.91], [1, 0]),
        velocityStretch: { amount: 0.23, max: 2.15 }, rot: 'velocity',
        color: ['core', 'accent', 'primary'], glow: 0.21 });
    }
    fx.sound('hit', { at: payout + 0.04, volume: 0.22, pitch: 0.68 });
  },
});
