import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { orchardApple, wicker } from '../../shapes/swaying-fruit-basket.ts';

function build(fx: Fx) {
  const { count, span, fruitSize, height, flight, swing, depth, reeds, bounce } = fx.p as Record<
    'count' | 'span' | 'fruitSize' | 'height' | 'flight' | 'swing' | 'depth' | 'reeds' | 'bounce', number>;
  const n = Math.round(count);
  const radius = span * Math.sqrt(fx.intensity);
  const duration = fx.duration;
  const calm = fx.reduced ? 0.24 : 1;
  const side = fx.rand.sign();
  const phase = fx.rand.range(-0.58, 0.58);
  const display = keys([0, 0.24], [0.055, 0.94], [0.09, 1], [0.79, 1], [0.84, 0.96], [0.93, 0.22], [0.975, 0]);
  const impacts: { time: number; torque: number }[] = [];

  // Swing about the top of the handle. An off-centre catch adds torque and compresses the sling.
  const pose = (t: number) => {
    let angle = 0.66 * side * Math.sin(5.6*t + phase) * Math.exp(-0.45*t);
    let dip = 0;
    for (const { time, torque } of impacts) {
      const dt = t - time;
      if (dt > 0) {
        angle -= torque * Math.sin(8.6*dt) * Math.exp(-3.1*dt);
        dip += 0.024 * (1 - Math.exp(-13*dt)) + 0.16 * Math.sin(17*dt) * Math.exp(-6.4*dt);
      }
    }
    const a = angle * swing * calm;
    return { a, x: 0.89*Math.sin(a), y: 0.89*(1-Math.cos(a)) - dip*calm };
  };
  const seat = (t: number, x: number, y: number): [number, number] => {
    const p = pose(t);
    const r = radius * display(t / duration);
    return [r * (p.x + x*Math.cos(p.a) - y*Math.sin(p.a)), r * (p.y + x*Math.sin(p.a) + y*Math.cos(p.a))];
  };
  const basket = {
    dur: duration, size: (u: number) => radius * display(u),
    pos: (u: number) => seat(u*duration, 0, 0), rot: (u: number) => pose(u*duration).a,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
  } as const;
  fx.shape(wicker, { ...basket, name: 'handle', p: { front: 0 } });

  for (let i = 0; i < n; i++) {
    const at = 0.045 + i * 1.02 / (n - 1);
    const offset = side * (i === 0 ? -1 : i === 1 ? 1 : i === 3 ? -0.55 : i === 4 ? 0.55 : 0);
    const x = (n === 2 ? 0.28 : 0.47) * offset;
    const lowerSeat = -0.021 + (0.37 - fruitSize)*0.42;
    const y = lowerSeat + (i < 3 ? 0 : fruitSize*1.01) + fx.rand.range(-0.015, 0.02);
    const r = radius * fruitSize * fx.rand.range(0.93, 1.035);
    const tilt = fx.rand.range(-0.33, 0.33);
    const turn = fx.rand.range(-1.45, 1.45) * calm;
    const travel = flight * fx.rand.range(0.96, 1.04);
    const g = fx.look.gravity;
    const fallTime = g > 0 ? travel / Math.sqrt(g) : Infinity;
    const air = Math.min(fallTime, 0.78);
    const hit = at + air;
    const [tx, ty] = seat(hit, x, y);
    const drift = 0.5 * fx.look.wind * air * air;
    const lands = fallTime <= air && Math.abs(drift) < 0.25*radius;
    const drop = radius * height * (fx.reduced ? 0.38 : 1) * fx.rand.range(0.9, 1);
    const dur = lands ? duration - at : air;
    const hang = (t: number) => bounce * calm * Math.abs(Math.sin(16*t)) * Math.exp(-6.7*t);
    const entry = fx.rand.range(-0.18, 0.18) * radius * calm;
    const pos = (u: number): [number, number] => {
      const dt = dur*u;
      if (dt < air || !lands) {
        const f = dt / air;
        return [tx + entry*(1-f) + drift*f*f, ty + drop*(1-g*(dt/travel)**2)];
      }
      const since = dt - air;
      return seat(at+dt, x + drift/radius*Math.exp(-12*since), y + hang(since));
    };
    const size = (u: number) => r * Math.min(1, dur*u/0.092) * (lands ? display((at+dur*u)/duration) : Math.min(1,(1-u)*5));
    const press = (u: number) => lands ? 0.23*calm*Math.exp(-25*Math.abs(dur*u-air)) : 0;
    fx.shape(orchardApple, {
      name: 'fruit', at, dur, pos,
      size: [u => size(u)*(1+press(u)), u => size(u)*(1-press(u))],
      rot: u => tilt + turn*Math.max(0, 1-dur*u/air) + pose(at+dur*u).a*Math.min(1,dur*u/air),
      color: i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'secondary' : 'primary',
      color2: i % 3 === 1 ? 'primary' : 'secondary', color3: 'core', glow: 0,
      p: { lean: fx.rand.sign() },
    });
    if (lands) {
      impacts.push({ time: hit, torque: 1.65*x + side*0.17 });
      fx.sound('hit', { at: hit, pitch: 1.16 + i*0.13, volume: 0.34 });
      fx.sprites({
        name: 'flecks', at: hit, from: { shape: 'point', at: [tx + drift, ty + 0.25*r] },
        count: 7*fx.intensity, life: [0.15, 0.3], sprite: 'spark', size: [0.035*radius, 0.057*radius],
        dir: Math.PI/2, spread: 2.95, speed: [1.65*radius*calm, 3.4*radius*calm], gravity: 9*radius*calm,
        aspect: [1.4, 2.6], sizeOver: u => 1-u*u, color: ['core', 'accent', 'primary'], glow: 0.36,
      });
    }
  }
  fx.shape(wicker, { ...basket, name: 'basket', p: { front: 1, depth, reeds: Math.round(reeds) } });
}

export default defineEffect({
  id: 'pickup.swaying-fruit-basket', title: 'Fruit dropping into a swaying basket', category: 'pickup',
  use: 'Place at the resting rim of a harvest basket to catch a run of apples and rock under their weight.',
  find: {
    en: ['fruit dropping into swaying basket', 'catch falling apples', 'rocking wicker basket', 'collect orchard harvest', 'fruit lands and bounces'],
    zh: ['水果落入摇摆的篮子', '果篮接苹果', '收集掉落的水果', '摇晃的藤篮', '果园丰收'],
  },
  events: ['pickup.item'], kind: 'debris', objects: ['handle', 'basket'],
  timing: 'once', duration: 2.5, extent: 2.2, extentMax: 3.15, center: [0, 0.67],
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of apples caught in succession.' },
    span: { default: 1.45, min: 1.1, max: 1.72, about: 'Half span of the harvest basket including its swing fittings.' },
    fruitSize: { default: 0.37, min: 0.31, max: 0.42, about: 'Size of an apple relative to the basket span.' },
    height: { default: 1.42, min: 1.08, max: 1.64, about: 'Drop distance in basket radii above each seat.' },
    flight: { default: 0.49, min: 0.36, max: 0.65, about: 'Seconds in free fall under normal gravity.' },
    swing: { default: 0.34, min: 0.1, max: 0.49, about: 'Angular response to the weight of each apple in radians.' },
    depth: { default: 0.65, min: 0.5, max: 0.78, about: 'Depth of the woven wall relative to its span.' },
    reeds: { default: 12, min: 7, max: 17, about: 'Number of upright reeds woven across the basket.' },
    bounce: { default: 0.36, min: 0.1, max: 0.59, about: 'Strength of the first rebound in basket radii.' },
  },
  variants: {
    orchard: { about: 'Five ripe red and gold apples fill a deep honey-coloured wicker basket.',
      colors: ['#e99d43', '#833d24', '#ffdc83'], parts: { fruit: { colors: ['#eba52a', '#bf303a', '#e94925', '#fff5b0'] } },
      params: { count: 5, depth: 0.76, fruitSize: 0.35, reeds: 15 } },
    heavyPair: { about: 'Two large apples thump into a wide swinging basket with a short rebound.',
      params: { count: 2, fruitSize: 0.42, swing: 0.49, bounce: 0.15, flight: 0.4, reeds: 8 }, speed: 0.85 },
    quickCatch: { about: 'A small shallow basket catches a quick bouncing flurry of green fruit.',
      params: { span: 1.14, depth: 0.52, count: 4, bounce: 0.57, flight: 0.38, swing: 0.17 }, speed: 1.3,
      colors: ['#40ad72', '#156572', '#c2ea43'] },
    clayTokens: { about: 'Five pale clay tally tokens drop one at a time and clink into the wicker basket.',
      colors: ['#a05c34', '#5e351e', '#d8ad72'],
      parts: {
        fruit: { sprite: 'disc', colors: ['#f3ead4', '#dccaa6', '#c3a87f', '#fbf6e9'] },
        flecks: { colors: ['#f3ead4', '#dccaa6', '#c3a87f'], size: 0.8 },
      },
      params: { count: 5, fruitSize: 0.33, height: 1.38, flight: 0.45, swing: 0.29, bounce: 0.25 },
      speed: 0.8, sounds: { hit: 'coin' } },
    dicedFruit: { about: 'Small diced fruit cubes of peach, melon and berry tumble and bounce into a shallow handleless bowl.',
      colors: ['#e6dcc6', '#a39070', '#fbf5e4'],
      parts: {
        handle: { off: true },
        fruit: { sprite: 'square', colors: { primary: '#ffb35c', secondary: '#f26d5b', accent: '#8fd46a', core: '#ffe07a' } },
        flecks: { colors: { primary: '#ffb35c', secondary: '#f26d5b', accent: '#8fd46a', core: '#ffe07a' }, size: 0.75 },
      },
      params: { count: 5, fruitSize: 0.36, height: 1.4, flight: 0.42, swing: 0.21, bounce: 0.42, span: 1.32, depth: 0.62, reeds: 14 } },
  },
  build, reduced: build,
});
