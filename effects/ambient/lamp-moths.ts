import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { disc, glow, burst } from '../../shapes/basic.ts';
import { globePost, lampMoth } from '../../shapes/lamp-moths.ts';

type Param = 'count' | 'radius' | 'height' | 'span' | 'turns' | 'flutter' | 'globe' | 'bloom' | 'post';

function swarm(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(3, Math.round(p.count * Math.min(1, k) * (calm ? 0.56 : 1)));
  const bulb = p.globe * k;
  const close = { size: keys([0, 1], [0.16, 0.95], [0.86, 0]) };
  const flat = fx.look.solid > 0;
  const pulse = (u: number) => 1 + (calm ? 0.01 : 0.045) * Math.sin(TAU * u * 2);

  if (!flat) {
    fx.shape(glow, {
      name: 'halo', size: u => p.bloom * k * pulse(u), color: 'secondary', color2: 'primary',
      alpha: 0.72, glow: 0.8, p: { power: 2.3 }, close,
    });
  }
  fx.shape(burst, {
    name: 'halo', size: u => bulb * (1.1 + p.bloom * 0.7) * pulse(u), color: 'primary', color2: 'accent',
    p: { spikes: 12, inner: 0.45, sharp: 2, jitter: 0.28 }, glow: 0.5, close,
  });
  fx.shape(globePost, {
    name: 'lamp', size: [bulb * 1.2, 1.2 * (bulb * 0.76 + p.post * k)],
    color: 'primary', color2: 'secondary', color3: 'accent', close,
    p: { stem: p.post / (p.post + p.globe * 0.76) },
  });
  fx.shape(disc, {
    name: 'globe', size: bulb * 1.25, color: 'primary', color2: 'core', glow: 0.25, p: { hole: -0.1 }, close,
  });
  fx.shape(disc, {
    name: 'globe', size: u => bulb * 0.74 * pulse(u),
    color: 'core', color2: 'core', glow: 0.65, p: { hole: -0.1 }, close,
  });
  fx.light({ name: 'halo', radius: p.bloom * 1.5 * k, intensity: u => 0.6 * pulse(u), color: 'primary' });

  const start = fx.rand.next() * TAU;
  for (let i = 0; i < count; i++) {
    const phase = start + TAU * (i + 0.34 * fx.rand.next()) / count;
    const roll = TAU * fx.rand.next();
    const orbit = k * p.radius * (0.67 + 0.29 * fx.rand.next());
    const turns = (i % 4 === 3 ? -1 : 1) * (Math.round(p.turns) + (i % 3 === 2 ? 1 : 0));
    const laps = (u: number) => calm ? 0.08 * Math.sin(TAU * u + roll) : TAU * turns * u;
    const angle = (u: number) => phase + laps(u) + 0.14 * Math.sin(3 * laps(u) + roll);
    const size = k * p.span * (0.9 + 0.2 * fx.rand.next()) * (fx.look.theme.pixel ? 1.14 : 1);
    const beats = calm ? 2 : Math.round(p.flutter * (0.85 + 0.3 * fx.rand.next()));
    fx.shape(lampMoth, {
      name: 'moths',
      pos(u) {
        const a = angle(u);
        const r = orbit * (1 + 0.12 * Math.sin(4 * a + roll));
        return [r * Math.cos(a), r * p.height * Math.sin(a) + 0.09 * k * Math.sin(7 * a + roll)];
      },
      rot: u => angle(u) + (turns < 0 ? Math.PI : 0) + 0.36 * Math.cos(5 * angle(u) + roll),
      size: u => size * (1 - 0.16 * Math.sin(angle(u))),
      color: i % 3 === 1 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
      p: { spread: u => 1 - (calm ? 0.08 : 0.23) * (1 + Math.cos(TAU * u * beats + roll)) },
      close: { size: keys([0, 1], [0.22, 0.86], [0.75 + 0.16 * fx.rand.next(), 0]) },
    });
  }
  fx.sound('whoosh', { loop: true, pitch: 1.65, volume: calm ? 0.04 : 0.1 });
}

export default defineEffect({
  id: 'ambient.lamp-moths',
  title: 'Moths circling a glowing lamp',
  category: 'ambient',
  use: 'Place the centre on a light source at dusk for a looping swarm of moths drawn to its glow.',
  find: {
    en: ['insects orbiting glowing light', 'moths around lamp', 'bugs circling bulb', 'night insect swarm'],
    zh: ['飞蛾绕灯', '飞虫围绕光源', '路灯下的虫群'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: 4,
  release: 0.5,
  extent: 1.85,
  extentMax: 2.55,
  kind: 'flock',
  objects: ['lamp', 'moths'],
  params: {
    count: { default: 8, min: 4, max: 10, about: 'Number of insects at normal intensity.' },
    radius: { default: 1.38, min: 0.98, max: 1.85, about: 'Outer orbit radius in units.' },
    height: { default: 0.75, min: 0.48, max: 1, about: 'Height of each orbit relative to its width.' },
    span: { default: 0.22, min: 0.11, max: 0.27, about: 'Half the wingspan of a nearby moth.' },
    turns: { default: 2, min: 1, max: 4, about: 'Whole trips around the lamp per loop for the slower moths.' },
    flutter: { default: 19, min: 8, max: 30, about: 'Typical number of wingbeats per loop.' },
    globe: { default: 0.31, min: 0.2, max: 0.43, about: 'Radius of the luminous globe.' },
    bloom: { default: 1.48, min: 0.86, max: 2.04, about: 'Reach of the halo and length of its rays.' },
    post: { default: 0.47, min: 0.18, max: 1.48, about: 'Length of the lamp stem below the bulb.' },
  },
  variants: {
    streetLight: {
      about: 'Small insects gather around an amber streetlight on a tall post.',
      colors: ['#ffb637', '#483452', '#fff39c'], params: { post: 1.43, span: 0.17, count: 10, height: 0.58 },
    },
    moonMoths: {
      about: 'A few broad silver moths drift around a cool blue light.',
      colors: ['#65baff', '#394d8f', '#d8fff6'], params: { count: 5, span: 0.25, turns: 1, flutter: 10, height: 0.94 },
    },
    gnats: {
      about: 'A dense cloud of tiny flies whirls close to a narrow bulb.',
      params: { count: 10, radius: 1.04, span: 0.11, turns: 4, globe: 0.2, bloom: 1 },
    },
    blackBerries: {
      about: 'A black berry glowing with toxic green light draws a few pale moths to circle it.',
      colors: { primary: '#a4ff5e', secondary: '#2a3f22', accent: '#f2ffd4', core: '#ffffff' },
      params: { count: 5, radius: 1.1, span: 0.24, globe: 0.43, bloom: 1.35, turns: 1, flutter: 12 },
      parts: { lamp: { off: true }, globe: { colors: ['#040407', '#211236'], size: 1.3 } },
    },
  },
  build(fx) { swarm(fx, false); },
  reduced(fx) { swarm(fx, true); },
});
