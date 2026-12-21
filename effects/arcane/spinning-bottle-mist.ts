import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { turningFlask } from '../../shapes/turning-flask.ts';

const params = {
  size: { default: 1.36, min: 1.05, max: 1.58, about: 'Half-height of the turning bottle and its stopper.' },
  depth: { default: 0.59, min: 0.43, max: 0.84, about: 'Thickness of the flask relative to its broad face.' },
  level: { default: -0.12, min: -0.48, max: 0.15, about: 'Height of the liquid line within the glass.' },
  turns: { default: 2, min: 1, max: 4, about: 'Whole rotations of the flask in each four-second loop.' },
  radius: { default: 1.32, min: 1.04, max: 1.66, about: 'Radius of the mist orbit in space.' },
  tilt: { default: 0.32, min: 0.14, max: 0.52, about: 'Angle of the vapour orbit above the horizontal in radians.' },
  thickness: { default: 0.29, min: 0.18, max: 0.4, about: 'Radius of the rolling vapour puffs.' },
  count: { default: 112, min: 56, max: 184, about: 'Puffs emitted per second around the loop.' },
};

function build(fx: Fx<keyof typeof params>) {
  const { size, depth, level, turns, radius, tilt, thickness, count } = fx.p as Record<keyof typeof params, number>;
  const calm = fx.reduced;
  const phase = fx.rand.range(0, TAU);
  const start = fx.rand.range(-0.64, 0.64);
  const roll = (u: number) => start + (calm ? 0.16 * Math.sin(TAU*u) : TAU*Math.round(turns)*u);
  const k = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.15, 1.04], [0.7, 0], [1, 0]) };
  const clear = { size: keys([0, 1], [0.34, 0], [1, 0]) };
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  // Rotate an inclined circle about the view axis; use its tangent for flight.
  const point = (a: number): [number, number, number] => {
    const x = radius * Math.cos(a), z = radius * Math.sin(a);
    return [ct*x - st*0.34*z, st*x + ct*0.34*z, 0.94*z];
  };
  for (const side of [0, 1]) {
    if (side === 1) {
      fx.shape(turningFlask, {
        name: 'bottle', size, color: 'primary', color2: 'secondary', color3: 'core', close,
        pos: u => [0, (calm ? 0.018 : 0.075)*Math.sin(TAU*u + phase)],
        rot: u => -0.12 + (calm ? 0.02 : 0.13)*Math.sin(TAU*u + phase + 0.8),
        p: { turn: roll, level, depth, wave: calm ? 0.008 : 0.035 },
      });
    }
    const base = side * Math.PI;
    fx.ribbon({
      name: 'current', segments: 48, close: { size: clear.size, alpha: clear.size },
      path(s, u) {
        const a = base + s*Math.PI;
        const [x,y] = point(a);
        return [x, y + thickness*0.22*Math.sin(5*a + phase - (calm ? 0 : 2*TAU*u))];
      },
      width: thickness * 0.22 * k, taper: s => 0.12 + 0.88*Math.sin(Math.PI*s),
      alpha: fx.look.solid > 0 ? 1 : 0.64, color: ['primary', 'accent', 'core', 'accent'], glow: 0.22,
    });
    const emitters = 6;
    for (let i = 0; i < emitters; i++) {
      const a = base + Math.PI*(i + 0.1)/emitters;
      const at = point(a);
      const [dx,dy,dz] = point(a + Math.PI/2);
      const v = (calm ? 0.18 : 0.85) * radius;
      const puff = thickness * fx.rand.range(0.78, 1.18) * k * (fx.look.solid > 0 ? 0.92 : 1.52);
      fx.field({
        name: 'mist', sprite: fx.look.solid > 0 ? 'puff' : 'glow', rate: count*fx.intensity/(2*emitters), life: [0.62, 1],
        aspect: [1, 1.38], rot: 'velocity',
        from3d: { shape: 'sphere', at, r: thickness*0.43 },
        dir: Math.atan2(dy,dx), tilt: Math.atan2(dz, Math.hypot(dx,dy)), spread: 0.35,
        speed: [v*0.55,v], drag: 1.8, gravity: -0.26, spin: [-1.8,1.8],
        size: [puff*0.63,puff], sizeOver: keys([0, 0], [0.3, 0.88], [0.61, 1], [1, 0]),
        alpha: fx.look.solid > 0 ? 0.5 : 0.34 * Math.min(1, 112/count),
        glow: 0.06, alphaOver: u => Math.sin(Math.PI*u),
        color: ['secondary', 'accent', 'primary', 'core'], close: clear,
      });
    }
  }
  fx.field({
    name: 'droplets', sprite: 'mote', rate: count * fx.intensity * 0.24, life: [0.65, 1],
    from3d: { shape: 'sphere', at: [0,0,0], r: radius*0.94 },
    speed: [0.06, calm ? 0.12 : 0.35], gravity: -0.55, drag: 1,
    size: [0.034,0.078], sizeOver: u => Math.sin(Math.PI*u),
    color: ['accent','core','primary'], glow: 0.58, close: clear,
  });
  fx.sound('hum', { loop: true, volume: 0.21, pitch: 1.12 });
}

export default defineEffect({
  id: 'arcane.spinning-bottle-mist', title: 'Spinning bottle in mist', category: 'arcane',
  use: 'Centre on a potion reward to suspend a spinning bottle inside a continuous loop of mist.',
  find: {
    en: ['spinning bottle mist loop', 'rotating potion in fog', 'orbiting vapour around a flask', 'floating elixir'],
    zh: ['旋转药瓶雾环', '药水瓶环绕薄雾', '悬浮药剂瓶', '旋转瓶子循环'],
  },
  events: ['buff.luck', 'charge.gather'], elemental: true,
  timing: 'loop', duration: 4, release: 0.54, extent: 1.95, extentMax: 2.55,
  kind: 'orbit', objects: ['bottle'], params,
  variants: {
    antidote: { about: 'A squat green antidote turns slowly in a low bank of mist.', colors: ['#49dc9b','#175361','#bcff73'], params: { size: 1.1, depth: 0.82, level: 0.1, tilt: 0.14, turns: 1 } },
    perfume: { about: 'A narrow rose flacon spins inside a fine, steep wisp.', colors: ['#fa8eb7','#753898','#ffcc95'], params: { depth: 0.45, turns: 3, tilt: 0.5, thickness: 0.19, count: 74 } },
    storm: { about: 'A fast blue flask stirs a broad, heavy cloud of vapour.', colors: ['#77c5ff','#39349e','#b394ff'], params: { turns: 4, radius: 1.56, thickness: 0.39, count: 164, level: -0.4 } },
  },
  build, reduced: build,
});
