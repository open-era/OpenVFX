import { defineEffect } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rimeSeal, suspendedPrism } from '../../shapes/midair-burst.ts';

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));

export default defineEffect({
  id: 'ice.midair-burst', title: 'Midair ice burst', category: 'ice',
  use: 'Play at the centre of a frost blast to stop a circle of flying ice shards in midair before they scatter.',
  find: {
    en: ['circular ice burst freezes midair', 'frozen shard nova', 'ice crystals suspended in the air', 'freeze frame frost explosion'],
    zh: ['环形冰爆定格在半空', '冰晶悬停', '冰棱向四周炸开后凝固', '冻结冰环'],
  },
  events: ['hit.heavy', 'hit.crit'], timing: 'once', duration: 1.36,
  extent: 2.6, extentMax: 3.45, elemental: true, kind: 'spray', objects: [],
  params: {
    radius: { default: 1.68, min: 1.22, max: 2.25, about: 'Distance to the outer rank of suspended crystals.' },
    count: { default: 8, min: 4, max: 11, about: 'Number of opposing pairs of ice splinters caught in the burst.' },
    length: { default: 0.54, min: 0.32, max: 0.77, about: 'Half length of the leading ice spears.' },
    breadth: { default: 0.21, min: 0.13, max: 0.32, about: 'Thickness of the cut crystal faces.' },
    flight: { default: 0.26, min: 0.16, max: 0.38, about: 'Seconds from the first impact until every shard stops.' },
    release: { default: 0.88, min: 0.64, max: 0.99, about: 'Time in seconds when the suspended shards break free.' },
    seal: { default: 0.72, min: 0.46, max: 0.92, about: 'Radius of the frost crystal that locks the burst in place.' },
    dust: { default: 28, min: 10, max: 55, about: 'Number of tiny ice chips shed as the burst stops.' },
  },
  variants: {
    hail: { about: 'A tight, fast burst of chunky hail for a close hit.', speed: 1.35, params: { radius: 1.25, count: 5, length: 0.34, breadth: 0.31, dust: 43 } },
    needles: { about: 'Long thin needles freeze in a wide circle around the target.', params: { radius: 2.16, count: 11, length: 0.76, breadth: 0.13, flight: 0.18 } },
    deepFreeze: { about: 'A large frost seal holds heavy blue crystals in place for a long stun.', speed: 0.72, colors: ['#54cfff', '#3847af', '#c5fff9'], params: { seal: 0.8, release: 0.99, count: 6, breadth: 0.32, length: 0.68 } },
    fogBurst: {
      about: 'A billowing blue fog puff bursts out and hangs frozen in midair instead of ice shards.',
      colors: ['#4fb8ff', '#0080ff', '#9fe0ff', '#e8f8ff'],
      params: { radius: 1.22, flight: 0.36, release: 0.99, seal: 0.92, dust: 38 },
      parts: {
        front: { sprite: 'smoke', size: 1.45, opacity: 0.5, glow: 1, speed: 0.55, rotation: 0.9 },
        snowflake: { sprite: 'smoke', size: 2.8, opacity: 0.95, glow: 1.25 },
        spears: { off: true },
        splinters: { off: true },
        iceDust: { sprite: 'smoke', size: 5.5, opacity: 0.7, density: 1, glow: 0.9, colors: '#3aa8ff' },
      },
    },
  },
  build(fx) {
    const { radius, count, length, breadth, flight, release, seal, dust } = fx.p as Record<
      'radius' | 'count' | 'length' | 'breadth' | 'flight' | 'release' | 'seal' | 'dust', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const phase = fx.rand.angle();
    const n = Math.round(count);
    // The front travels in the camera plane, not on the ground. It pinches shut at the lock.
    fx.shape(ring, {
      name: 'front', dur: flight + 0.14, size: r * 1.14, color: 'primary', color2: 'accent', glow: 0.48,
      p: { radius: u => 0.88 - (calm ? 0.15 : 0.8) * (1 - clamp(u * 1.35)) ** 2,
        width: u => (0.05 + breadth * 0.4) * (1 - u) ** 1.5, bloom: 0.45 },
      alpha: u => 1 - smooth((u - 0.52) / 0.48),
    });
    // Use the same absolute clock for every piece: even the slowest ones snap still on the same frame.
    for (let i = 0; i < n; i++) {
      const a = phase + (i + fx.rand.range(-0.16, 0.16)) * Math.PI / n;
      const outer = i % 2 === 0;
      // With an odd count, bridge the two ranks rather than placing two full spears side by side.
      const bridge = outer && i === n - 1;
      const range = r * fx.rand.range(0.88, 1.04) * (bridge ? 0.81 : outer ? 1 : 0.69);
      const size = k * fx.rand.range(0.82, 1.09) * (bridge ? 0.78 : outer ? 1 : 0.68);
      const tilt = fx.rand.range(-0.32, 0.32);
      const turn = fx.rand.range(-1.15, 1.15) * (calm ? 0.08 : 1);
      const split = release + fx.rand.range(0, 0.065);
      const delay = flight * fx.rand.range(0, 0.24);
      const time = (u: number) => u * fx.duration;
      const flightLeft = (u: number) => 1 - clamp((time(u) - delay) / (flight - delay));
      const thaw = (u: number) => clamp((time(u) - split) / (1.26 - split));
      const scale = (u: number) => size * smooth((time(u) - delay) / (flight * 0.54)) * (1 - smooth(thaw(u)));
      const glintAt = flight + (release - flight) * (0.08 + 0.65 * i / n);
      const distance = (u: number) => {
        const left = flightLeft(u);
        return range * (1 - (calm ? 0.15 : 0.97) * left * (0.58 + 0.42 * left) + (calm ? 0 : 0.32) * thaw(u) ** 2);
      };
      const half = (u: number) => Math.min(length * scale(u), distance(u) * 0.83);
      const span = (u: number) => distance(u) + half(u);
      fx.shape(suspendedPrism, {
        name: outer ? 'spears' : 'splinters',
        rot: u => a + tilt * 0.22 + turn * (0.36 * flightLeft(u) - 0.15 * thaw(u)),
        size: [u => 1.16 * span(u), u => 1.24 * breadth * scale(u)],
        color: 'core', color2: outer ? 'primary' : 'accent', color3: 'secondary', glow: 0.18,
        p: { cut: fx.rand.range(-0.12, 0.12), shine: u => calm ? -2 : (time(u) - glintAt) * 14,
          fraction: u => half(u) / span(u), offset: fx.rand.range(0, 0.22) },
      });
    }
    const sealStart = flight * 0.35;
    const sealLife = release + 0.22 - sealStart;
    fx.shape(rimeSeal, {
      name: 'snowflake', at: sealStart, dur: sealLife,
      size: u => seal * k * smooth(u * sealLife / (flight - sealStart)) * (1 - smooth((u * sealLife + sealStart - release) / 0.22)),
      rot: phase, color: 'secondary', color2: 'accent', glow: 0.32, p: { stem: 0.091 },
    });
    fx.sprites({
      name: 'iceDust', sprite: 'shard', at: flight * 0.78, emit: 0.07,
      count: dust * fx.intensity, from: { shape: 'disc', r: r * 0.7 }, life: [0.21, 0.47],
      speed: [0.6 * k, 2.4 * k], drag: 4, gravity: 1.3, size: [0.036 * k, 0.076 * k], aspect: [1.1, 2.3],
      sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.55,
    });
    fx.feel({ shake: 0.1 });
    fx.sound('hit', { volume: 0.56, pitch: 1.16 });
    fx.sound('hit', { at: flight, volume: 0.34, pitch: 1.87 });
  },
});
