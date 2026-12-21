import { defineEffect, keys } from '../../core/index.ts';

const tau = Math.PI * 2;

export default defineEffect({
  id: 'energy.treadmill-motor-waves',
  title: 'Treadmill motor sound waves',
  category: 'energy',
  use: 'Anchor at the drive roller while the treadmill belt runs to show a steady motor hum travelling out through the air and deck.',
  find: {
    en: ['treadmill motor radiating sound waves', 'running belt motor hum', 'continuous outward sound waves', 'electric motor vibration', 'machine noise pulses'],
    zh: ['跑步机电机向外发出声波', '跑带马达嗡鸣', '持续扩散的声波', '机械振动'],
  },
  events: ['buff.speed'],
  timing: 'loop', duration: 2, release: 0.42,
  extent: 2.35, extentMax: 3.2,
  kind: 'rings', objects: [],
  params: {
    radius: { default: 2.2, min: 1.55, max: 3, about: 'Distance reached by the last audible crest.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of passing fronts on either side of the drive.' },
    spread: { default: 0.99, min: 0.56, max: 1.37, about: 'Half angle of the two sound fans in radians.' },
    width: { default: 0.18, min: 0.11, max: 0.24, about: 'Thickness of the pressure crests at their strongest.' },
    vibration: { default: 0.34, min: 0.18, max: 0.55, about: 'Peak height of the oscillating signal at the shaft.' },
    depth: { default: 0.48, min: 0.26, max: 0.8, about: 'Front to back spread of the vibration on the deck.' },
    speed: { default: 2, min: 1, max: 3, about: 'Whole wave transits per two seconds, rounded to close the loop.' },
  },
  variants: {
    idle: { about: 'A quiet walking pace with short, widely spaced waves.', params: { radius: 1.6, count: 3, speed: 1, vibration: 0.2, spread: 0.72 } },
    sprint: { about: 'Fast, narrow fans with a strong shaft signal for a sprint.', params: { radius: 2.7, spread: 0.64, count: 6, speed: 3, vibration: 0.5 }, hue: 95 },
    rumble: { about: 'Broad slow pulses with pronounced vibration through the deck.', params: { depth: 0.8, width: 0.18, count: 3, spread: 1.32, speed: 1 }, hue: -65 },
  },
  build(fx) {
    const { radius, count, spread, width, vibration, depth, speed } = fx.p as Record<
      'radius' | 'count' | 'spread' | 'width' | 'vibration' | 'depth' | 'speed', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const cycles = calm ? 1 : Math.round(speed);
    const phase = fx.rand.next();
    const rotor = fx.rand.angle();
    const close = {
      size: keys([0, 1], [0.32, 0.7], [0.78, 0]),
      alpha: keys([0, 1], [0.42, 1], [0.78, 0]),
    };
    const tip = (s: number) => Math.sin(Math.PI * s) ** 0.55;
    const weight = width * k * Math.min(1, radius * 2.35 / n);

    // Each shell crosses the floor and the upright plane at the same distance from the shaft.
    for (let i = 0; i < n; i++) {
      const age = (u: number) => (u * cycles + (i + phase) / n) % 1;
      const distance = (u: number) => k * (0.32 + (radius - 0.32) * age(u));
      const strength = (u: number) => {
        const t = age(u);
        return weight * Math.min(1, t * n * 1.7) * (1 - t ** 3) * (1 - 0.27 * t);
      };
      for (const sign of [-1, 1]) {
        fx.ribbon({
          name: 'deck', space: 'ground', segments: 12, close,
          path(s, u) {
            const a = Math.PI * (0.28 + s * 0.44);
            const r = distance(u);
            return [r * Math.cos(a), sign * (0.68 * k * vibration + r * depth) * Math.sin(a)];
          },
          taper: tip, width: u => strength(u) * 0.48, color: ['primary', 'secondary', 'secondary', 'primary'], glow: 0.22,
        });
        fx.ribbon({
          name: 'waves', segments: 20, close,
          path(s, u) {
            const a = spread * (2 * s - 1);
            const r = distance(u);
            return [sign * r * Math.cos(a), r * Math.sin(a)];
          },
          taper: tip, width: strength, color: ['secondary', 'primary', 'primary', 'accent', 'primary', 'primary', 'secondary'], glow: 0.6,
        });
      }
    }

    // Five signal peaks sample the same spinning shaft with a small lag across the belt.
    for (let j = -2; j <= 2; j++) {
      const x = j * k * 0.115;
      fx.ribbon({
        name: 'signal', segments: 4, close,
        path(s, u) {
          const beat = Math.cos(rotor + tau * u * cycles * 2 - j * 1.18);
          const h = k * vibration * (1 - Math.abs(j) * 0.32) * (0.83 + (calm ? 0.035 : 0.17) * beat);
          return [x, h * (2 * s - 1)];
        },
        width: 0.094 * k, taper: s => 0.7 + 0.3 * tip(s), color: j === 0 ? 'core' : 'accent', glow: 0.7,
      });
    }
    fx.sound('hum', { loop: true, pitch: 0.65 + 0.12 * speed, volume: 0.34 });
  },
});
