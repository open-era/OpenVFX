import { defineEffect, fall, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

// Progress along the jump, measured from the takeoff point to the landing.
function arc(t: number, reach: number, height: number): [number, number] {
  return [reach * t, 4 * height * t * (1 - t)];
}

const flight = 0.84;

export default defineEffect({
  id: 'trail.jump-arc-sparkler-tail',
  title: 'Jump arc sparkler tail',
  category: 'trail',
  use: 'Play at takeoff facing the landing spot to trace a jump with a fizzing tail of falling stars.',
  find: {
    en: ['jump arc sparkler tail', 'sparkling leap trail', 'glittering parabolic jump', 'hop with falling sparks', 'sparkler streak over a gap'],
    zh: ['跳跃弧线火花拖尾', '跳跃星光轨迹', '抛物线烟花尾迹', '腾跃闪光火星'],
  },
  events: ['jump'],
  timing: 'once',
  duration: 1.28,
  center: [2, 0.92],
  extent: 2.75,
  extentMax: 3.65,
  elemental: true,
  kind: 'trail',
  objects: [],
  params: {
    reach: { default: 4, min: 3, max: 4.8, about: 'Distance from takeoff to landing in game units.' },
    height: { default: 1.95, min: 1.1, max: 2.8, about: 'Height of the jump at its midpoint.' },
    tail: { default: 0.58, min: 0.32, max: 0.88, about: 'Fraction of the jump kept lit behind the tip.' },
    width: { default: 0.19, min: 0.095, max: 0.26, about: 'Width of the bright track at the leading end.' },
    flare: { default: 0.4, min: 0.2, max: 0.48, about: 'Length of the rays at the tip of the sparkler.' },
    count: { default: 5, min: 2, max: 9, about: 'Number of sparks shed at each crackle.' },
    scatter: { default: 3.3, min: 1.1, max: 4.4, about: 'Speed at which sparks fly away from the arc.' },
    ember: { default: 0.082, min: 0.05, max: 0.115, about: 'Thickness of the individual flying sparks.' },
  },
  variants: {
    bunnyHop: { about: 'A quick low hop with a stubby pink trail for small obstacles.', speed: 1.3, colors: ['#ef306e', '#941a66', '#ff842e'], params: { reach: 3.35, height: 1.28, tail: 0.48, width: 0.25, flare: 0.46, count: 4 } },
    highVault: { about: 'A high ice blue vault with a long fine arc for a boosted jump.', colors: ['#279bea', '#4242b8', '#23cdbb'], params: { height: 2.75, tail: 0.86, width: 0.15, scatter: 1.4 } },
    firework: { about: 'A broad shower of gold and orange sparks for a celebratory leap.', colors: ['#ffbe38', '#ff5e18', '#fff4a1'], params: { count: 9, flare: 0.45, scatter: 3.4, ember: 0.078, reach: 4.5 } },
    seaRoute: { about: 'Stars trace a long, low route over deep ocean blue for a sea crossing by night.', speed: 0.82, glow: 1.1, colors: ['#2b9de0', '#0f2f6e', '#ffe3a1', '#fffdf0'], params: { reach: 4.75, height: 1.12, tail: 0.88, width: 0.14, flare: 0.48, count: 5, scatter: 1.15, ember: 0.086 } },
    glowArc: { about: 'A clean neon glowing arc hops over pieces with a bright star tip and landing ring.', glow: 2.1, brightness: 1.12, colors: ['#39e6ff', '#2f6bff', '#fff6a8'], params: { height: 1.72, tail: 0.74, width: 0.25, flare: 0.48, count: 2, scatter: 1.1, ember: 0.06 }, parts: { sparks: { off: true }, glints: { off: true }, arc: { size: 1.12 }, star: { size: 1.2 }, landing: { size: 1.25 } } },
  },
  build(fx) {
    const { reach, height, tail, width, flare, count, scatter, ember } = fx.p as Record<'reach' | 'height' | 'tail' | 'width' | 'flare' | 'count' | 'scatter' | 'ember', number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const grain = ember / Math.sqrt(Math.max(1, fx.look.chunk));
    const rotation = fx.rand.range(0, Math.PI);
    const trackTime = flight + 0.25;
    const weight = keys([0, 0.15], [0.08, 1], [flight / trackTime, 1], [1, 0]);
    // Slide a tapered window along the parabola, then reel the tail into the landing.
    function track(s: number, u: number): [number, number] {
      const t = u * trackTime;
      const head = Math.min(1, t / flight);
      const start = Math.max(0, head - tail) + tail * Math.max(0, (t - flight) / 0.25);
      return arc(start + (head - start) * s, reach, height);
    }
    fx.ribbon({ name: 'arc', dur: trackTime, path: track, width: u => width * 1.7 * k * weight(u),
      taper: s => s ** 0.48, color: ['secondary', 'primary'], glow: 0.3 });
    fx.ribbon({ name: 'arc', dur: trackTime, path: track, width: u => width * 0.62 * k * weight(u),
      taper: s => s, color: ['accent', 'core'], glow: 0.85 });

    for (let i = 0; i < 17; i++) {
      const t = (i + fx.rand.range(0.05, 0.9)) / 17;
      const origin = arc(t, reach, height);
      fx.sprites({ name: 'sparks', at: t * flight, from: { shape: 'point', at: origin },
        count: count * fx.intensity, sprite: 'spark', life: [0.18, 0.39], dir: Math.PI, spread: Math.PI * 2,
        speed: [scatter * 0.36, scatter], gravity: 5, drag: 2, size: [grain * 0.68, grain * 1.16],
        aspect: [1.2, 2.8], sizeOver: keys([0, 0.7], [0.25, 1], [0.6, 0.73], [1, 0]), color: ['core', 'accent', 'secondary'], glow: 0.8 });
      if (i % 2 === 0) {
        // Delayed pinwheels blink on alternate sides after the tip passes.
        const side = i % 4 ? -1 : 1;
        const offset = side * fx.rand.range(0.72, 1.24) * flare;
        const tilt = fx.rand.range(-0.48, 0.48);
        const bloom = keys([0, 0], [0.28, 1], [0.54, 0.62], [1, 0]);
        for (let ray = 0; ray < 2; ray++) {
          const a = tilt + ray * Math.PI / 2;
          fx.ribbon({ name: 'glints', at: t * flight + 0.045, dur: 0.32,
            path: (s, u) => {
              const r = (2 * s - 1) * flare * k * bloom(u) * (ray ? 0.85 : 0.58);
              return [origin[0] + r * Math.cos(a), origin[1] + offset + r * Math.sin(a)];
            }, width: u => flare * k * 0.38 * bloom(u), taper: s => 1 - Math.abs(2 * s - 1),
            color: ray ? 'accent' : 'primary', glow: 0.6 });
        }
        fx.sprites({ name: 'glints', at: t * flight, from: { shape: 'point', at: origin },
          count: 2 * fx.intensity, sprite: 'flare', life: [0.3, 0.42], dir: i % 4 ? 0.8 : 2.5, spread: 1.8,
          speed: [scatter * 0.5, scatter * 0.94], gravity: 6.2, drag: 1.7, size: [grain * 1.7, grain * 2.55],
          sizeOver: keys([0, 0], [0.36, 1], [0.58, 0.48], [0.72, 0.7], [1, 0]), color: ['primary', 'accent', 'secondary'], glow: 0.75 });
      }
    }
    // Two different lengths of crossing rays rotate together; short rays flicker between them.
    for (let j = 0; j < 4; j++) {
      const phase = rotation + j * Math.PI / 4;
      const length = flare * k * (j % 2 ? 0.62 : 1);
      const starTime = flight + 0.16;
      const shine = keys([0, 0.7], [0.065, 1], [flight / starTime, 1], [0.88, 1.32], [1, 0]);
      fx.ribbon({ name: 'star', dur: starTime, path: (s, u) => {
        const [x, y] = arc(Math.min(1, u * starTime / flight), reach, height);
        const angle = phase + u * 2.6;
        const r = (2 * s - 1) * length * shine(u) * (1 + 0.18 * Math.sin(36 * u + j));
        return [x + r * Math.cos(angle), y + r * Math.sin(angle)];
      }, width: u => flare * k * (flat ? 0.43 : 0.35) * shine(u), taper: s => 1 - Math.abs(s * 2 - 1),
      color: j % 2 ? 'accent' : 'core', glow: 0.95 });
    }
    fx.shape(ring, { name: 'landing', at: flight, dur: 0.29, pos: [reach, 0],
      size: u => flare * k * (0.6 + 1.8 * (1 - (1 - u) ** 3)),
      color: 'primary', color2: 'accent', p: { radius: 0.58, width: u => 0.21 * (1 - u) }, alpha: fall(0.32), glow: 0.55 });
    fx.sound('hit', { at: flight, volume: 0.28 });
  },
  reduced(fx) {
    const { reach, height, width, flare } = fx.p as Record<'reach' | 'height' | 'width' | 'flare', number>;
    const weight = keys([0, 0], [0.18, 1], [0.67, 0.85], [1, 0]);
    fx.ribbon({ name: 'arc', dur: 1.1, path: s => arc(s, reach, height),
      width: u => 1.45 * width * weight(u), taper: s => Math.sin(Math.PI * s) ** 0.5,
      color: ['secondary', 'primary', 'accent'], glow: 0.35 });
    for (let i = 0; i < 6; i++) {
      const t = (i + fx.rand.range(0.15, 0.85)) / 6;
      fx.sprites({ name: 'sparks', at: 0.08 + t * 0.2, count: 2 * fx.intensity, sprite: 'flare',
        from: { shape: 'point', at: arc(t, reach, height) }, life: 0.8, speed: 0,
        size: flare * 0.45, sizeOver: weight, color: 'accent', glow: 0.5 });
    }
    fx.sound('hit', { at: flight, volume: 0.28 });
  },
});
