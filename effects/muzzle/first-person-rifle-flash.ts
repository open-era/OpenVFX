import { defineEffect, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { boreFlare, sightHood } from '../../shapes/first-person-rifle-flash.ts';

export default defineEffect({
  id: 'muzzle.first-person-rifle-flash',
  title: 'First-person rifle muzzle flash',
  category: 'muzzle',
  use: 'Place at the front sight when the player fires down the barrel of a rifle; disable objects to draw behind your own weapon.',
  find: {
    en: ['rifle muzzle flash in first person', 'first person muzzle flash', 'FPS gunshot', 'aim down sights', 'rifle fire from behind', 'looking down the barrel', 'iron sight flare'],
    zh: ['第一人称步枪枪口火光', '瞄准射击', '机瞄开火', '枪口焰', '第一视角开枪'],
  },
  events: ['attack.shoot'],
  timing: 'once', duration: 0.42, extent: 1.65, extentMax: 2.35,
  kind: 'flame', objects: ['sight'], elemental: true,
  params: {
    radius: { default: 1.5, min: 1, max: 2.1, about: 'Reach of the flare around the sight in units.' },
    ports: { default: 5, min: 3, max: 8, about: 'Number of jets around the bore, rounded to a whole number.' },
    throat: { default: 0.3, min: 0.2, max: 0.37, about: 'Fraction of the radius filled by the central flame.' },
    burn: { default: 0.15, min: 0.1, max: 0.19, about: 'Seconds until the last tongue of flame collapses.' },
    count: { default: 13, min: 5, max: 27, about: 'Number of incandescent powder streaks.' },
    speed: { default: 10, min: 6, max: 13, about: 'Speed of escaping sparks in units per second.' },
    smoke: { default: 9, min: 4, max: 18, about: 'Number of smoke tufts drifting above the bore.' },
    sightSize: { default: 1.25, min: 0.85, max: 1.55, about: 'Scale of the front sight and top rail in units.' },
  },
  variants: {
    suppressed: { about: 'A tight, short flicker and a puff of escaping gas for a suppressed shot.', params: { radius: 1, burn: 0.1, ports: 3, count: 5, speed: 6, smoke: 14 }, volume: 0.4, shake: 0.25 },
    hotLoad: { about: 'A wide amber crown throws a dense shower of hot powder.', colors: ['#ffac2f', '#e24318', '#ffe78a'], params: { ports: 6, radius: 2, throat: 0.35, count: 24, speed: 9, burn: 0.18 } },
    blueSteel: { about: 'Four cold blue jets with a clean bore and little smoke.', colors: ['#56dbff', '#3148ac', '#c4ffff'], params: { ports: 4, throat: 0.21, burn: 0.13, smoke: 4, sightSize: 1.5 } },
  },
  build(fx) {
    const { radius, ports, throat, burn, count, speed, smoke, sightSize } = fx.p as Record<
      'radius' | 'ports' | 'throat' | 'burn' | 'count' | 'speed' | 'smoke' | 'sightSize', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity) * (calm ? 0.78 : 1);
    const phase = Math.PI / 2 + fx.rand.range(-0.24, 0.24);
    const soft = fx.look.edge > 0.2;
    const smokeSize = Math.sqrt(r / fx.look.chunk);

    fx.sprites({
      name: 'smoke', at: 0.034, emit: 0.058, count: smoke * fx.intensity, sprite: 'puff',
      from: { shape: 'ring', r: 0.14 * r, at: [0, 0.09 * r] }, life: [0.18, 0.29],
      speed: [0.85, calm ? 1.4 : 2.6], gravity: -5, drag: 3.4, rot: [0, 6.28], spin: [-2, 2],
      size: [0.12 * smokeSize, 0.23 * smokeSize], sizeOver: keys([0, 0.35], [0.38, 1.1], [0.67, 0.85], [1, 0]),
      alpha: soft ? 0.63 : 0.92, alphaOver: fade(0.14, 0.42),
      color: ['accent', 'primary', 'secondary', fx.recoloured('smoke') ? 'secondary' : 'dark'], glow: 0.13,
    });
    fx.shape(glow, {
      name: 'bloom', dur: burn, size: u => r * (0.82 + 0.17 * u), color: 'primary',
      alpha: keys([0, 0.4], [0.18, soft ? 0.84 : 0.25], [0.82, 0.07], [1, 0]), glow: 0.88,
    });
    // In this projection the long axial flame is a compact hot centre, not a side-on lance.
    fx.shape(boreFlare, {
      name: 'jets', dur: burn, size: keys([0, 0.58 * r], [0.19, r], [0.46, 0.93 * r], [0.76, 0.55 * r], [1, 0]),
      color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.42,
      p: { ports: Math.round(ports), throat, phase, flare: u => 1 - 0.55 * u * u },
    });
    fx.shape(boreFlare, {
      name: 'core', dur: burn * 0.8, size: keys([0, 0.34 * r], [0.26, 0.61 * r], [0.7, 0.38 * r], [1, 0]),
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.75,
      p: { ports: Math.round(ports), throat: throat + 0.06, phase: phase + 0.07, flare: 0.81 },
    });
    // Powder breaks through the perimeter of the axial flame, clear of the post.
    fx.sprites({
      name: 'powderSparks', sprite: 'spark', at: 0.014, emit: 0.032, count: count * fx.intensity,
      from: { shape: 'ring', r: throat * r * 0.85 }, spread: 0.13, life: [0.11, 0.22],
      speed: [speed * 0.46, speed * (calm ? 0.6 : 0.91)], drag: 6, gravity: 3,
      size: [0.031, 0.061], aspect: [1.9, 3.7], sizeOver: keys([0, 0.7], [0.2, 1], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'], alphaOver: fade(0.04, 0.56), glow: 0.86,
    });
    const settle = keys([0, 1], [0.55, 1], [0.79, 0.64], [1, 0]);
    fx.shape(sightHood, {
      name: 'sight', dur: 0.21, size: u => sightSize * (soft ? 1 : settle(u)),
      pos: u => [0, soft || calm ? 0 : 0.95 * sightSize * (settle(u) - 1)],
      color: 'accent', color2: 'secondary', color3: fx.recoloured('sight') ? 'secondary' : 'dark',
      p: { drop: calm ? 0 : keys([0, 0.06], [0.27, -0.055], [0.62, 0.04], [1, 0.08]) },
      alpha: soft ? keys([0, 1], [0.51, 1], [1, 0]) : 1, glow: 0,
    });
    fx.light({ name: 'bloom', dur: burn, color: 'primary', radius: 2.2 * r, intensity: u => (calm ? 1 : 2.5) * (1 - u) ** 2 });
    fx.feel({ shake: 0.15 });
    fx.sound('shoot', { volume: 0.86 });
  },
});
