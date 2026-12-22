import { defineEffect, type Fx } from '../../core/index.ts';
import { snowNozzle, snowThroat } from '../../shapes/snow-nozzle.ts';

type Control = 'sweep' | 'spread' | 'speed' | 'rate' | 'flakeSize' | 'barrel' | 'settle';
interface Grain {
  x: number; y: number; vx: number; vy: number;
  age: number; life: number; size: number; roll: number; shade: number;
}

function build(fx: Fx<Control>) {
  const { sweep, spread, speed, rate, flakeSize, barrel, settle } = fx.p as Record<Control, number>;
  const calm = fx.reduced;
  const phase = fx.rand.range(-0.45, 0.45);
  const aim = (u: number) => 0.11 + sweep * (calm ? 0.26 : 1) * Math.sin(2 * Math.PI * u + phase);
  const pressure = speed * (calm ? 0.6 : 1);
  const flat = fx.look.solid > 0;
  const close = { size: (u: number) => Math.max(0, 1 - 2.4 * u) ** 2 };

  // Each parcel keeps its launch bearing. Old powder hangs at the previous
  // limit of travel while the fresh jet crosses back through the centre.
  for (const name of ['powder', 'flakes'] as const) {
    const mist = name === 'powder';
    const perSecond = rate * (mist ? 0.32 : 1) * fx.intensity;
    fx.sim({
      name,
      init: () => ({ grains: [] as Grain[], carry: 0 }),
      step(state, dt, t, rng, io) {
        const list = state.grains;
        if (!io.stopped) {
          state.carry += perSecond * io.density * dt;
          while (state.carry >= 1) {
            state.carry--;
            const delay = rng.next() * dt;
            const theta = aim((t - delay) / fx.duration);
            const offset = barrel * rng.range(-0.14, 0.14);
            const angle = theta + spread * (mist ? 0.64 : 1) * rng.range(-1, 1);
            const v = pressure * (mist ? rng.range(0.63, 0.96) : rng.range(0.76, 1.13));
            const vx = v * Math.cos(angle), vy = v * Math.sin(angle);
            list.push({ x: -offset * Math.sin(theta) - vx * delay, y: offset * Math.cos(theta) - vy * delay,
              vx, vy, age: -delay, life: mist ? rng.range(0.42, 0.69) : rng.range(0.49, 0.86),
              size: flakeSize * (mist ? rng.range(1.65, 3.1) : rng.range(0.55, 1.2)),
              roll: rng.angle(), shade: rng.next() });
          }
        }
        const drag = Math.exp(-(mist ? 1.65 : 1.12) * dt);
        let live = 0;
        for (const g of list) {
          g.age += dt;
          if (g.age < g.life) {
            g.vx = g.vx * drag + io.wind * dt;
            g.vy = g.vy * drag - settle * io.gravity * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            if (io.floor && g.y < io.floor.y && g.vy < 0) {
              g.y = io.floor.y;
              g.vy *= -io.floor.bounce;
              g.vx *= 1 - io.floor.friction;
            }
            list[live++] = g;
          }
        }
        list.length = live;
      },
      draw(state, pen, _t, io) {
        const dissolve = mist ? Math.max(0, 1 - io.sinceStop * 2.2) : 1;
        for (const g of state.grains) {
          const u = g.age / g.life;
          const end = Math.min(1, (1 - u) * 3) * dissolve;
          const weight = flat ? (mist ? 0.82 : 1) : (mist ? 1.85 : 1.46);
          const size = weight * g.size * end * (mist ? (0.56 + 1.35 * u) : (0.78 + 0.42 * u));
          pen.mark({ x: g.x, y: g.y, size, age: g.age, life: g.life, rand: g.shade,
            sprite: mist ? 'puff' : g.shade > 0.78 ? 'star' : 'disc',
            color: mist ? (g.shade < 0.44 ? 'secondary' : g.shade < 0.8 ? 'primary' : 'core') : (g.shade < 0.26 ? 'accent' : 'core'),
            rot: g.roll + (calm ? 0 : 3 * g.age), glow: mist ? 0.08 : 0.32,
            alpha: flat ? 1 : end * (mist ? 0.68 : 0.96) });
        }
      },
    });
  }

  // The pressurised throat closes with the barrel, leaving only airborne snow.
  fx.shape(snowThroat, { name: 'jet', close, rot: aim, pos: [0, 0, 0.04], facing: 'upright',
    size: [pressure * 0.12, barrel * 0.19 + spread * 0.14],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.22 });
  // A dark slice behind the gun body gives the nozzle thickness in depth (hidden behind the front face in 2D).
  fx.shape(snowNozzle, { name: 'nozzle', size: barrel * 0.94, rot: aim, close, pos: [0, 0, -0.12], facing: 'upright',
    color: 'dark', color2: 'dark', color3: 'dark', glow: 0 });
  fx.shape(snowNozzle, { name: 'nozzle', size: barrel, rot: aim, close, pos: [0, 0, 0], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent' });
  fx.sound('rain', { loop: true, volume: 0.32, pitch: 1.2 });
}

export default defineEffect({
  id: 'ice.sweeping-snow-cannon', title: 'Sweeping snow cannon', category: 'ice',
  use: 'Place at the mouth of a snow gun to swing a jet of powder from side to side across a ski run until stopped.',
  find: {
    en: ['snow cannon sweeping sideways', 'oscillating snow gun', 'snowmaker spraying powder', 'side to side snow jet'],
    zh: ['左右扫射的造雪机', '摇摆喷雪炮', '滑雪场喷雪', '横扫的雪雾'],
  },
  events: ['weather.snow'], kind: 'spray', objects: ['nozzle'], elemental: true,
  timing: 'sustained', duration: 3, attack: 0.08, release: 0.9,
  center: [1.4, 0], extent: 3.6, extentMax: 5.5,
  params: {
    sweep: { default: 0.62, min: 0.22, max: 0.88, about: 'Angle in radians from the centre to either end of the sweep.' },
    spread: { default: 0.24, min: 0.09, max: 0.4, about: 'Half angle in radians of the powder cone at launch.' },
    speed: { default: 7.2, min: 5, max: 8.8, about: 'Launch speed of the snow in units per second.' },
    rate: { default: 200, min: 110, max: 310, about: 'Flakes per second with a matching flow of fine powder.' },
    flakeSize: { default: 0.078, min: 0.055, max: 0.112, about: 'Typical radius of a snowflake in units.' },
    barrel: { default: 0.96, min: 0.7, max: 1.28, about: 'Length of the gun and proportional width of its mouth in units.' },
    settle: { default: 2.1, min: 0.6, max: 4, about: 'Downward acceleration of loose snow in units per second squared.' },
  },
  variants: {
    piste: { about: 'A broad slow sweep coats an entire ski run in dense powder.', speed: 0.8, params: { sweep: 0.86, rate: 300, spread: 0.35 } },
    lance: { about: 'A narrow gun throws a fast fine stream along a short arc.', params: { barrel: 0.75, flakeSize: 0.056, spread: 0.1, speed: 8.7, sweep: 0.3 } },
    flurry: { about: 'Large loose flakes tumble down from a short, gentle spray.', params: { settle: 3.9, speed: 5.2, flakeSize: 0.11, rate: 130 }, colors: ['#9edaff', '#436ca9', '#cffaff', '#f7ffff'] },
  },
  build, reduced: build,
});
