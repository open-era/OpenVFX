import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { pinwheelField, pinwheelHub } from '../../shapes/projectile-pinwheel.ts';

type Params = 'arms' | 'spin' | 'twist' | 'gap' | 'speed' | 'reach' | 'size' | 'tail' | 'every' | 'lag' | 'hub' | 'sparks';

/** One loop. 2 s is a whole number of frames at 12 fps (pixel) and 15 fps (toon); the field itself runs on the layer's clock, so it has no seam. */
const PERIOD = 2;
// Seconds the firing takes to wind down after stop(): the bullets nearest the hub go first, as if it had stopped firing.
const RELEASE = 0.9;
// The quad reaches this far past the farthest bullet so a bullet's glow is never cut off by its edge.
const MARGIN = 0.3;

/**
 * The pinwheel, shared by the normal and the calm (reduced-motion) version. The calm one turns, flies and fires more
 * slowly, so the idea (a turning ring with a hole in it) stays and the motion does not.
 */
function pinwheel(fx: Fx<Params>, calm: boolean): void {
  const slow = calm ? 0.5 : 1;
  const arms = Math.round(fx.p.arms);
  const every = Math.max(2, Math.round(fx.p.every));
  const gap = fx.p.gap / slow;
  const speed = fx.p.speed * slow;
  const spin = fx.p.spin * slow;
  const twist = fx.p.twist;
  const hub = fx.p.hub;
  // Flat themes draw small marks bigger; a bullet's head follows so it keeps its weight there.
  const chunky = (r: number): number => r * (1 + (fx.look.chunk - 1) * clamp01((0.8 - r) / 0.5));
  const head = chunky(fx.p.size);
  const start = 1.3 * hub;
  const reach = Math.max(fx.p.reach, start + 1.5);
  const field = {
    arms, spin, twist, gap, speed, start, reach, head, tail: fx.p.tail, every, lag: fx.p.lag, live: 1,
  };
  const winds = { live: keys([0, 1], [0.85, 0]) };
  const quad = reach + MARGIN;
  const soft = fx.look.edge > 0.2;

  // The hub's glow: a soft light over the turret, in soft themes only (flat themes have no soft light).
  if (soft) {
    fx.shape(glow, {
      name: 'glow', size: 2.6 * hub + 0.6, color: 'accent', color2: 'primary', glow: 1, alpha: 0.22, p: { power: 1.8 },
      close: { alpha: keys([0, 1], [0.7, 1], [1, 0]) },
    });
  }
  fx.light({ name: 'glow', pos: [0, 0], color: 'primary', intensity: 0.7, radius: 2.4 * hub + 2.5 });

  // The bullets' curved tails, drawn first so every head sits on top of them.
  fx.shape(pinwheelField, {
    name: 'tails', size: quad, color: 'secondary', color2: 'primary', glow: 0.8, p: { ...field, mode: 0, draw: 2 }, close: { p: winds, size: keys([0, 1], [0.9, 1], [1, 0]) },
  });
  // The ordinary bullets.
  fx.shape(pinwheelField, {
    name: 'bullets', size: quad, color: 'primary', color2: 'core', glow: 1, p: { ...field, mode: 0, draw: 1 }, close: { p: winds, size: keys([0, 1], [0.9, 1], [1, 0]) },
  });
  // The dropouts: every n-th bullet fired lags behind the spiral, shrinks and goes out, leaving a gap in its arm.
  fx.shape(pinwheelField, {
    name: 'strays', size: quad, color: 'accent', color2: 'core', glow: 0.9, p: { ...field, mode: 1, draw: 3 }, close: { p: winds, size: keys([0, 1], [0.9, 1], [1, 0]) },
  });
  // The turret that fires them; its barrels turn exactly as fast as the rings are twisted, so each bullet leaves a barrel's tip.
  fx.shape(pinwheelHub, {
    name: 'hub', size: 1.6 * hub, color: 'accent', color2: 'core', color3: 'primary', glow: 0.9, p: { arms, rate: twist / gap },
    close: { size: keys([0, 1], [0.7, 1], [1, 0]) },
  });
  // Muzzle sparks: a little spray off the barrels at each shot. They are for show, so the game's wind may blow them.
  fx.sprites({
    name: 'muzzle', sprite: 'spark', rate: (fx.p.sparks * arms * fx.intensity) / gap, life: [0.1, 0.2],
    from: { shape: 'ring', r: start }, speed: [1.5, 3.5], drag: 4, size: [0.05, 0.09], aspect: [2.5, 4.5], sizeOver: keys([0, 1], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.sound('shoot', { loop: true, volume: 0.4 });
}

export default defineEffect({
  id: 'projectile.bullet-hell',
  title: 'Bullet hell pinwheel',
  category: 'projectile',
  kind: 'orbit',
  objects: [],
  use: 'A boss or turret that fires a turning ring of bullets with curved tails, with every few bullets dropping out to leave a gap. Play it on the shooter, stop it when the pattern ends.',
  find: {
    en: ['bullet hell', 'pinwheel', 'bullet pattern', 'danmaku', 'spiral shot', 'boss attack', 'shoot em up', 'shmup', 'rotating bullets', 'arcade shooter'],
    zh: ['弹幕', '风车弹', '螺旋弹幕', '子弹地狱', '旋转弹幕', '街机射击'],
  },
  events: ['attack.shoot', 'projectile.fire'],
  source: 'bullet-hell/pinwheel-volley',
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.1,
  extent: 4.8,
  // At the longest reach the field is the widest part; the hub and its sparks stay inside it.
  extentMax: 9.3,
  params: {
    arms: { default: 6, min: 3, max: 12, about: 'Bullets in each ring, which is also the number of arms of the pinwheel. Rounded to a whole number.' },
    spin: { default: 1.2, min: -4, max: 4, about: 'How fast each ring turns as it flies, in radians a second: it is what curves the bullets and their tails. 0 flies them straight, negative turns the other way.' },
    twist: { default: 0.35, min: -1, max: 1, about: 'How far each new ring is turned from the one before, in radians: it sets how the arms wind. 0 stacks the rings in straight spokes.' },
    gap: { default: 0.25, min: 0.15, max: 0.5, about: 'Seconds between one ring and the next (the shot gap): lower is denser.' },
    speed: { default: 3.2, min: 1.5, max: 5.5, about: 'How fast the bullets fly out, in units a second.' },
    reach: { default: 4.5, min: 3, max: 9, about: 'How far from the turret the bullets fly before they vanish, in units.' },
    size: { default: 0.2, min: 0.1, max: 0.45, about: 'Radius of each bullet, in units.' },
    tail: { default: 0.45, min: 0.1, max: 1, about: 'Length of each bullet\'s curved tail, in seconds of its flight (at most five shot gaps).' },
    every: { default: 4, min: 2, max: 8, about: 'Every this-many-th bullet fired lags and drops out of the spiral, leaving a gap. 2 drops every other one. Rounded to a whole number.' },
    lag: { default: 0.7, min: 0.2, max: 0.95, about: 'How hard a dropout slows as it flies: low barely falls behind, high stalls and dies close to the turret.' },
    hub: { default: 0.62, min: 0.3, max: 1, about: 'Size of the turret, in units; the bullets leave from its barrels.' },
    sparks: { default: 1, min: 0.3, max: 3, about: 'How thick the muzzle sparks are at each shot, as a share of the usual amount.' },
  },
  variants: {
    spiral: {
      about: 'A tight, fast twist: three arms with long curling tails, for a spiral that reads as a drill.',
      params: { arms: 3, spin: 2.8, twist: 0.5, tail: 0.85, speed: 2.8, size: 0.26 },
    },
    nova: {
      about: 'Flat expanding rings of twelve with no twist, wide apart, for a clean ring the player slips through.',
      colors: ['#ff4d6d', '#ffb347', '#fff1a8', '#ffffff'],
      params: { arms: 12, spin: 0, twist: 0, gap: 0.5, tail: 0.2, every: 6, speed: 2.6 },
    },
    swarm: {
      about: 'A fast dense hail of small bullets with short tails, nearly a wall of fire.',
      colors: ['#7cf8ff', '#3b7bff', '#c8fff6'],
      params: { arms: 9, gap: 0.15, speed: 4.6, size: 0.13, tail: 0.3, every: 7, spin: 1.8, reach: 6 },
    },
    toxic: {
      about: 'Slow green globs with long wet tails and a thick spit of sparks at the turret.',
      colors: ['#8dff3a', '#2f9f2a', '#e6ff9a'],
      params: { arms: 5, speed: 1.9, size: 0.34, tail: 0.9, gap: 0.35, sparks: 2.2, lag: 0.9 },
      sounds: { shoot: 'pop' },
    },
  },
  build(fx) {
    pinwheel(fx, false);
  },
  reduced(fx) {
    pinwheel(fx, true);
  },
});
