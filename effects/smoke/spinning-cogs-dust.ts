import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { dustCog } from '../../shapes/dust-cog.ts';

function build(fx: Fx) {
  const { radius, angle, turns, spoke, hub, count, speed, spread, puff, grain } = fx.p as Record<
    'radius' | 'angle' | 'turns' | 'spoke' | 'hub' | 'count' | 'speed' | 'spread' | 'puff' | 'grain', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(-Math.PI, Math.PI);
  const power = Math.sqrt(fx.intensity);
  const scale = radius * power;
  const spin = (u: number) => phase + turns * 2 * Math.PI * (calm ? 0.085 : 1) * (u + 0.35 * u * u * (1 - u));
  const engage = keys([0, 0.32], [0.09, 1], [0.76, 1], [0.89, 0.74], [0.975, 0], [1, 0]);

  // Keep the pitch circles tangent at the origin; a tooth on the driver meets a gap on the pinion.
  for (const driver of [true, false]) {
    const wheel = scale * (driver ? 1 : 2 / 3);
    const arm = wheel * (driver ? -1 : 1);
    fx.shape(dustCog, {
      name: driver ? 'driver' : 'pinion',
      pos: u => [arm * Math.cos(angle) * engage(u), arm * Math.sin(angle) * engage(u)],
      size: u => wheel * engage(u) / 0.78,
      color: driver ? 'primary' : 'accent', color2: 'secondary', color3: driver ? 'accent' : 'core',
      p: { teeth: driver ? 12 : 8, spoke, hub,
        angle: u => angle + (driver ? spin(u) : Math.PI / 8 - 1.5 * spin(u)) },
    });
  }

  // Each bite vents powder along the common tangent. Coarser grit escapes the other side.
  for (const at of [0.14, 0.57, 1.03]) {
    const jet = angle + Math.PI / 2 + fx.rand.range(-0.23, 0.23);
    const kick = speed * (calm ? 0.46 : 1) * fx.rand.range(0.86, 1.06);
    const size = puff * power * (flat ? 0.86 : 1.78);
    fx.field({
      name: 'dust', at, sprite: 'puff', count: count * fx.intensity, emit: 0.1, life: [0.44, 0.76],
      from3d: { shape: 'sphere', at: [0, 0.055, 0.085], r: scale * 0.085 },
      dir: jet, spread, tilt: 0.24, speed: [kick * 0.7, kick], drag: 2.45, gravity: -1.05,
      flow: { strength: 0.19, scale: 0.36, scroll: 1.2, z: 0.27 },
      size: [size * 0.52, size], sizeOver: keys([0, 0.19], [0.32, 0.92], [0.58, 1.18], [1, 0]),
      color: ['secondary', 'accent', 'core'], alphaOver: keys([0, 0.6], [0.16, 0.92], [0.48, 0.68], [1, 0]),
      spin: [-2.7, 2.7], glow: 0,
    });
    for (const up of [true, false]) {
      fx.field({
        name: 'grit', at: at + 0.025, sprite: 'mote', count: count * fx.intensity * (up ? 1.5 : 0.85),
        emit: 0.14, life: [0.31, 0.69], from3d: { shape: 'sphere', at: [0, 0, 0.04], r: scale * 0.11 },
        dir: jet + (up ? 0 : Math.PI), tilt: up ? -0.18 : 0.45, spread: spread * 1.36,
        speed: [0.6 * kick, (up ? 1.28 : 0.78) * kick], drag: 2.65, gravity: 3.6,
        size: [grain * 0.46, grain * (flat ? 0.88 : 1.4)], sizeOver: keys([0, 0.24], [0.19, 1], [0.51, 0.84], [1, 0]),
        color: ['core', 'primary', 'secondary'], glow: 0.12,
      });
    }
    fx.sound('hit', { at, volume: 0.22 });
  }
}

export default defineEffect({
  id: 'smoke.spinning-cogs-dust', category: 'smoke', title: 'Spinning cogs puffing dust',
  use: 'Place at the point where two gears mesh as a dusty mechanism starts turning.',
  find: {
    en: ['spinning cogs puffing dust', 'dusty gears turning', 'gearbox spitting grit', 'clockwork gears kicking up powder', 'meshing cogwheels'],
    zh: ['齿轮旋转扬尘', '齿轮啮合喷出灰尘', '齿轮箱喷尘', '转动的齿轮', '机械传动扬灰'],
  },
  events: ['hit.light'], timing: 'once', duration: 2, extent: 1.94, extentMax: 2.61, center: [-0.26, 0.12],
  kind: 'vapour', objects: ['driver', 'pinion'],
  params: {
    radius: { default: 0.94, min: 0.65, max: 1.17, about: 'Pitch radius of the larger gear.' },
    angle: { default: 0.35, min: -0.35, max: 0.75, about: 'Inclination of the line through both axles in radians.' },
    turns: { default: 1.2, min: 0.48, max: 1.9, about: 'Revolutions of the drive wheel before it stops.' },
    spoke: { default: 0.077, min: 0.052, max: 0.12, about: 'Half thickness of the cast spokes relative to wheel size.' },
    hub: { default: 0.265, min: 0.21, max: 0.35, about: 'Radius of the raised bearing around each axle hole.' },
    count: { default: 11, min: 5, max: 21, about: 'Powder clumps released with each bite of the gears.' },
    speed: { default: 4.5, min: 2.8, max: 5.6, about: 'Speed of the dust leaving the teeth in units per second.' },
    spread: { default: 1.05, min: 0.5, max: 1.85, about: 'Opening angle of the dust fan in radians.' },
    puff: { default: 0.24, min: 0.14, max: 0.35, about: 'Radius of each clump of powder.' },
    grain: { default: 0.045, min: 0.03, max: 0.075, about: 'Size of individual grit particles.' },
  },
  variants: {
    brass: { about: 'Slow brass clockwork shakes loose a few specks of dust.', colors: ['#e3a43f', '#764228', '#ffe4a0'], params: { turns: 0.55, count: 6, spoke: 0.055, puff: 0.15, angle: 0.65 } },
    mill: { about: 'Heavy mill gears churn up a thick spread of flour.', colors: ['#af7b58', '#674442', '#f5dfba'], params: { spoke: 0.115, hub: 0.33, puff: 0.34, spread: 1.75, count: 18, angle: -0.18 } },
    overdrive: { about: 'A fast compact drive spits a narrow jet of grit.', speed: 1.28, params: { radius: 0.73, turns: 1.84, speed: 5.5, spread: 0.56, grain: 0.072, puff: 0.17 } },
  },
  build, reduced: build,
});
