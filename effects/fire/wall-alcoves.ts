import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { alcoveFlame, alcoveSpill, alcoveWall } from '../../shapes/wall-alcoves.ts';

const duration = 3.6;

export default defineEffect({
  id: 'fire.wall-alcoves',
  title: 'Wall alcoves ignite in sequence',
  category: 'fire',
  use: 'Place at sill height midway along a dungeon wall when solving a puzzle lights its recessed fires one by one.',
  find: {
    en: ['wall alcoves ignite in sequence', 'arched stone niches light up one by one', 'dungeon wall fires kindle in order', 'flames in recessed arches', 'temple fire puzzle'],
    zh: ['墙壁凹龛依次点燃', '石墙壁龛逐个亮起', '地牢拱龛火焰', '神殿火焰机关'],
  },
  events: ['checkpoint'],
  timing: 'once', duration, center: [0, 0.68], extent: 3.2, extentMax: 4.48,
  kind: 'lamprow', objects: ['masonry'], elemental: true,
  params: {
    bays: { default: 3, min: 2, max: 4, about: 'Number of separate recesses cut into the wall.' },
    spacing: { default: 1.85, min: 1.52, max: 2.04, about: 'Centre-to-centre distance between fires.' },
    height: { default: 1.42, min: 1.18, max: 1.68, about: 'Half-height of the stone wall and arches.' },
    opening: { default: 0.32, min: 0.26, max: 0.37, about: 'Radius of each arch as a fraction of the bay width.' },
    sweep: { default: 1.58, min: 0.78, max: 2.1, about: 'Seconds between the first and last ignition.' },
    flame: { default: 0.82, min: 0.55, max: 0.97, about: 'Height of the fire relative to the recess.' },
    sparks: { default: 9, min: 3, max: 18, about: 'Embers thrown out of each arch as the fire catches.' },
    spill: { default: 0.78, min: 0.42, max: 1, about: 'Spread of the reflection on each stone sill.' },
  },
  variants: {
    crypt: { about: 'Cold blue flames race in from the right through four narrow vaults.', mirror: true,
      colors: ['#44cbff', '#454394', '#9cfff4'], params: { bays: 4, opening: 0.27, sweep: 0.94, sparks: 14 } },
    sanctuary: { about: 'A pair of broad arches holds low golden flames for a quiet shrine.',
      colors: ['#ff9c32', '#875041', '#ffdf81'], params: { bays: 2, flame: 0.57, opening: 0.37, sparks: 3, sweep: 1.92 } },
    furnace: { about: 'Tall red fires snap to life in a dense shower of sparks.',
      colors: ['#ff4923', '#762144', '#ffb733'], params: { height: 1.65, flame: 0.96, sparks: 18, sweep: 0.8, spill: 1 } },
  },
  build(fx) {
    const { bays, spacing, height, opening, sweep, flame, sparks, spill } = fx.p as Record<
      'bays' | 'spacing' | 'height' | 'opening' | 'sweep' | 'flame' | 'sparks' | 'spill', number>;
    const n = Math.round(bays);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const wall = (u: number) => ease.outCubic(clamp01(u*duration/0.25))*ease.smooth(clamp01((3.49-u*duration)/0.39));
    const cooling = (t: number) => ease.smooth(clamp01((3.15-t)/0.32));
    fx.shape(alcoveWall, {
      name: 'masonry', dur: duration, pos: u => [0, height*0.46*wall(u)],
      size: [u => 1.25*spacing*(n/2+0.19)*wall(u), u => 1.25*height*wall(u)],
      alpha: u => ease.smooth(clamp01((3.41-u*duration)/0.31)),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { bays: n, opening, sweep, time: u => u*duration, heat: u => k*cooling(u*duration), grain: fx.rand.next()*11 },
    });
    for (let i = 0; i < n; i++) {
      const x = (i-(n-1)/2)*spacing;
      const at = 0.26+sweep*i/(n-1);
      const dur = 3.17-at;
      const phase = TAU*fx.rand.next();
      const radius = opening*spacing;
      const h = height*flame*(0.47+0.06*fx.rand.next());
      const catchFire = (u: number) => ease.outCubic(clamp01(u*dur/(calm ? 0.36 : 0.21)))*cooling(at+u*dur);
      const burn = (u: number) => catchFire(u)*(calm ? 1 : 1+0.06*Math.sin(15*u*dur+phase)+0.3*Math.exp(-6*u*dur));
      const rise = (u: number) => h*burn(u);
      fx.shape(alcoveSpill, {
        name: 'reflection', space: 'ground', at, dur, pos: [x, 0],
        size: [u => radius*1.25*burn(u), u => radius*0.34*burn(u)],
        color: 'core', color2: 'primary', glow: 0.46, p: { reach: spill },
      });
      fx.volume({
        name: 'flames', at, dur, fallback: alcoveFlame, material: 'fire',
        pos: u => [x, 0.89*rise(u)], size: [u => radius*0.91*catchFire(u), rise],
        color: 'core', color2: 'primary', color3: 'secondary', glow: 0.36,
        thickness: 0.62, density: 1.25*k, turbulence: calm ? 0.08 : 0.42, flow: calm ? 0.32 : 1.65,
        p: { phase: u => phase+u*dur*(calm ? 0.85 : 6.9) },
      });
      fx.field({
        name: 'embers', at: at+0.06, count: Math.round(sparks*fx.intensity), emit: 0.14,
        sprite: 'spark', from3d: { shape: 'box', at: [x, h*0.97, 0], w: radius*0.66, h: 0.14, d: radius*0.5 },
        dir: Math.PI/2, spread: 1.23, tilt: 0.18, speed: [1.08, 2.1], drag: 1.1, gravity: -2.6,
        life: [0.31, 0.62], size: [0.045, 0.087], sizeOver: u => 1-u*u, glow: 0.81,
        color: ['core', 'accent', 'primary'], flow: { strength: 0.21, z: 0.22, scale: 0.7 },
      });
      fx.light({ name: 'flames', at, dur, pos: [x, h*0.51], color: 'primary', radius: spacing*0.82, intensity: u => k*burn(u) });
      fx.sound('charge', { at, volume: 0.16, pitch: 0.77+0.12*i });
    }
  },
});
