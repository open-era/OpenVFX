import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { brassBell, tollWave } from '../../shapes/energy-brass-bell-sound-wave-pulse.ts';

type Param = 'bellSize' | 'swing' | 'count' | 'radius' | 'spread' | 'width' | 'spacing' | 'glints';

function toll(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const side = fx.rand.sign();
  const size = p.bellSize * k;
  const flat = fx.look.solid > 0;
  const count = calm ? 2 : Math.round(p.count);
  const start = .09;

  for (let i = 0; i < count; i++) {
    const reach = p.radius * k * (calm ? .78 - .18 * i : 1);
    const first = i === 0;
    const launch = Math.min(.87 * reach, (first ? .95 + .48 * p.swing : .89) * size);
    const radius = ramp(calm ? reach * .88 : launch, reach, ease.out);
    const thin = fall(.38, ease.in);
    fx.shape(tollWave, {
      name: 'waves', at: start + i * p.spacing, dur: calm ? .79 : .73,
      pos: [0, 0, -0.14 * k - (count - 1 - i) * 0.16 * k], facing: 'upright',
      size: u => radius(u) / .80,
      color: first ? 'primary' : 'secondary', color2: first ? 'core' : 'accent',
      glow: flat ? 0 : .32,
      alpha: flat ? 1 : fall(.48),
      p: {
        spread: u => p.spread * (.78 + .22 * ease.out(u)) * (flat ? thin(u) : 1),
        width: u => Math.min(.27, p.width * k / radius(u)) * thin(u),
      },
    });
  }

  // Keep the eye on its peg. The clapper lags the shell after the first strike.
  const swing = (u: number) => (calm ? .04 : p.swing) * side * Math.exp(-3.9 * u);
  const angle = (u: number) => swing(u) * Math.cos(TAU * 3 * (u - start / 1.23));
  const close = fall(.71, ease.inOut);
  const scale = (u: number) => size * ease.outCubic(clamp01(u / .12)) * close(u);
  fx.shape(brassBell, {
    name: 'bell', dur: 1.23, size: u => .97 * scale(u), rot: angle, facing: 'upright',
    pos: u => [.634 * scale(u) * Math.sin(angle(u)), .634 * scale(u) * (1 - Math.cos(angle(u))), -.10 * scale(u)],
    color: fx.recoloured('bell') ? 'secondary' : 'gold',
    color2: 'secondary', color3: 'secondary',
    glow: 0,
    p: {
      reflection: u => angle(u) * .92,
      clapper: u => -.85 * swing(u) * Math.cos(TAU * 3 * u - .63),
    },
  });
  fx.shape(brassBell, {
    name: 'bell', dur: 1.23, size: scale, rot: angle, facing: 'upright',
    pos: u => [.634 * scale(u) * Math.sin(angle(u)), .634 * scale(u) * (1 - Math.cos(angle(u))), 0],
    color: fx.recoloured('bell') ? 'primary' : 'gold',
    color2: fx.recoloured('bell') ? 'secondary' : 'gold', color3: 'core',
    glow: 0,
    p: {
      reflection: u => angle(u) * .92,
      clapper: u => -.85 * swing(u) * Math.cos(TAU * 3 * u - .63),
    },
  });

  const glints = Math.max(1, Math.round(p.glints * (calm ? 1 : fx.intensity)));
  for (let i = 0; i < glints; i++) {
    const a = (i % 2 ? -1 : 1) * fx.rand.range(.84, 1.37);
    const dx = Math.cos(a) * (i % 4 < 2 ? side : -side);
    const dy = Math.sin(a);
    const distance = fx.rand.range(1.15, 1.59) * size;
    const radius = fx.rand.range(.19, .29) * k;
    const dz = fx.rand.range(-.48, .48);
    const travel = ramp(calm ? distance : size * .67, distance, ease.outCubic);
    fx.shape(burst, {
      name: 'glints', at: start + i / glints * .5, dur: .42,
      size: keys([0, 0], [.25, radius], [1, 0]),
      pos: u => [dx * travel(u), dy * travel(u), dz * travel(u)], facing: 'camera',
      color: 'accent', color2: 'core', glow: .46,
      p: { spikes: 4, sharp: 1.3, inner: .32, jitter: 0 },
    });
  }
  fx.sound('coin', { at: start, pitch: .68, volume: .76 });
  fx.sound('sparkle', { at: start + .06, pitch: .78, volume: .25 });
}

export default defineEffect({
  id: 'energy.brass-bell-sound-wave-pulse',
  title: 'Brass bell sound wave pulse',
  category: 'energy',
  use: 'Ring a brass bell over an ability icon when its cooldown ends or above a guard raising the alarm.',
  find: {
    en: ['brass bell sound wave pulse', 'ringing golden bell', 'chiming bell', 'alarm bell', 'notification sound waves'],
    zh: ['黄铜铃铛声波脉冲', '金铃摇响', '警铃', '提示音波纹'],
  },
  events: ['ui.ready', 'enemy.alert'],
  timing: 'once',
  duration: 1.36,
  extent: 2.28,
  extentMax: 2.95,
  kind: 'rings',
  objects: ['bell'],
  params: {
    bellSize: { default: 1.02, min: .74, max: 1.24, about: 'Size of the bell and the orbit of its glints.' },
    swing: { default: .46, min: .14, max: .72, about: 'Initial swing angle in radians before damping.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of pairs of sound fronts.' },
    radius: { default: 2.15, min: 1.73, max: 2.78, about: 'Distance the sound reaches on either side.' },
    spread: { default: .90, min: .52, max: 1.32, about: 'Half angle of each sound arc in radians.' },
    width: { default: .19, min: .11, max: .28, about: 'Thickness of the broadest part of each wave.' },
    spacing: { default: .14, min: .095, max: .165, about: 'Seconds between successive sound fronts.' },
    glints: { default: 6, min: 2, max: 10, about: 'Number of star glints above and below the bell.' },
  },
  variants: {
    alarm: {
      about: 'A rapid red warning with a broad swing and four tight pulses.',
      colors: ['#ff462b', '#ab1335', '#ffa029'], speed: 1.28, params: { swing: .71, count: 4, spacing: .108 },
    },
    silver: {
      about: 'A small silver chime with fine blue echoes for a quiet reminder.',
      colors: ['#bbdcff', '#4478da', '#6af5ef'], pitch: 1.32, params: { bellSize: .78, width: .12, count: 2, swing: .19 },
    },
    cathedral: {
      about: 'A large slow toll with wide arcs for the start of a ceremony.',
      speed: .73, pitch: .64, params: { radius: 2.74, spread: 1.31, bellSize: 1.22, width: .27, glints: 2 },
    },
  },
  build: fx => toll(fx, false),
  reduced: fx => toll(fx, true),
});
