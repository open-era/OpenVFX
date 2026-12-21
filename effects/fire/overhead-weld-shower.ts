import { defineEffect, fall, keys } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'fire.overhead-weld-shower',
  title: 'Overhead welding sparks',
  category: 'fire',
  use: 'Place at a weld on the underside of a beam to rain hot metal down through the space below.',
  find: {
    en: ['overhead welding sparks raining down', 'weld spark shower', 'falling molten spatter', 'sparks from ceiling', 'arc welding overhead'],
    zh: ['仰焊火花雨', '头顶焊接火花落下', '电焊火花飞溅', '天花板掉火星', '熔渣下落'],
  },
  events: ['hit.light'], elemental: true, kind: 'spray', objects: [],
  timing: 'once', duration: 2.08, center: [0, -2.72], extent: 3.65, extentMax: 5.2,
  params: {
    count: { default: 96, min: 42, max: 158, about: 'Number of hot streaks ejected over the pass.' },
    spread: { default: 2.65, min: 1.05, max: 3.85, about: 'Sideways ejection speed in units per second before gravity turns the sparks.' },
    drop: { default: 5.9, min: 4.2, max: 7.3, about: 'Fall in units for the longest lived sparks under normal gravity.' },
    thickness: { default: 0.052, min: 0.037, max: 0.074, about: 'Half width of the bright streaks in units.' },
    streak: { default: 0.42, min: 0.15, max: 0.68, about: 'How much the hot threads lengthen as they accelerate.' },
    arc: { default: 0.58, min: 0.34, max: 0.82, about: 'Radius of the welding flare at the joint.' },
    pass: { default: 0.88, min: 0.56, max: 1, about: 'Seconds the arc spits fresh metal before the final drops coast free.' },
    beads: { default: 32, min: 12, max: 62, about: 'Number of heavier rounded drops mixed into the rain.' },
  },
  variants: {
    tack: { about: 'A quick narrow tack weld that sheds a few fat beads.', speed: 1.24, params: { count: 46, pass: 0.56, spread: 1.12, thickness: 0.069, arc: 0.39 } },
    cuttingTorch: { about: 'A broad fan of long orange sparks from a torch cutting through plate.', colors: ['#ff982d', '#c94011', '#ffe17d', '#fffcea'], params: { spread: 3.75, streak: 0.61, count: 146, drop: 7, beads: 47 } },
    coldArc: { about: 'A blue arc leaves a dense shower of cobalt filings in slow motion.', speed: 0.73, colors: ['#328edc', '#324fb5', '#62c9fa', '#e5fbff'], params: { arc: 0.8, streak: 0.33, thickness: 0.058, drop: 4.9, beads: 38, count: 125 } },
  },
  build(fx) {
    const { count, spread, drop, thickness, streak, arc, pass, beads } = fx.p as Record<
      'count' | 'spread' | 'drop' | 'thickness' | 'streak' | 'arc' | 'pass' | 'beads', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const gravity = 2 * drop * (calm ? 0.64 : 1);
    const reach = spread * (calm ? 0.62 : 1);
    const phase = fx.rand.angle();
    // Smooth inked marks lose a larger share of their fill than gridded ones.
    const inkWeight = fx.look.theme.pixel > 0 ? 1 : 1.33;
    const gauge = thickness * (fx.look.solid > 0 ? inkWeight : 1 + 0.86 * fx.look.edge) * (calm ? 1.56 : 1);
    const cool = fall(0.74);
    const seamFade = fall(0.7);
    const quietArc = fall(0.65);
    const heat = keys([0, 0.52], [0.06, 1], [0.29, 0.66], [0.43, 0.95], [0.69, 0.68], [0.82, 0.9], [1, 0]);

    // A short bead of hot metal sits against the underside of the joint.
    fx.ribbon({
      name: 'seam', dur: pass + 0.41, path: s => [(s - 0.5) * 2.3 * arc * k, 0],
      width: u => arc * 0.26 * k * seamFade(u), taper: s => Math.sin(Math.PI * s),
      color: ['secondary', 'primary', 'core', 'primary', 'secondary'], glow: 0.68,
    });
    fx.shape(disc, {
      name: 'seam', dur: pass + 0.18, size: u => arc * k * 0.48 * cool(u),
      color: 'primary', color2: 'core', glow: 0.84, p: { radius: 0.7, hole: -0.1 },
    });

    // Separate spits of spatter leave gaps between groups in the curtain. Launch
    // across the seam, not down it: the arc turns into a vertical streak in flight.
    const groups = [0, 0.16, 0.35, 0.49, 0.72, 0.83];
    for (const [i, start] of groups.entries()) {
      const offset = arc * 0.16 * Math.sin(phase + i * 2.4);
      const fine = i % 3 !== 1;
      const width = gauge * (fine ? 0.72 : 1);
      for (const dir of [0, Math.PI]) {
        fx.sprites({
          name: 'streaks', at: start * pass, emit: 0.16 * pass, count: fx.intensity * count / (2 * groups.length),
          from: { shape: 'point', at: [offset, -0.04 * arc] }, sprite: 'spark', life: [0.78, 1],
          dir, spread: 0.33, speed: [0.08 * reach, reach], gravity,
          size: [0.72 * width, 1.23 * width], aspect: [1.1, 1.65],
          velocityStretch: { amount: streak * (fine ? 1.52 : 1), max: fine ? 8 : 6 },
          sizeOver: fall(0.8), alphaOver: fall(0.85),
          color: fine ? ['core', 'accent', 'primary', 'secondary', 'secondary'] : ['core', 'accent', 'primary', 'primary', 'secondary'],
          glow: 0.87,
        });
      }
    }
    fx.sprites({
      name: 'beads', at: 0.035, emit: pass * 0.96, count: beads * fx.intensity,
      sprite: 'mote', life: [0.76, 1], from: { shape: 'disc', r: arc * 0.12 },
      dir: 0, spread: Math.PI * 2, speed: [0.08 * reach, 0.42 * reach], gravity: gravity * 0.89,
      size: [gauge, 1.9 * gauge], sizeOver: fall(0.72), color: ['accent', 'primary', 'secondary', 'secondary'], glow: 0.68,
    });
    fx.shape(burst, {
      name: 'arc', dur: pass + 0.08, size: u => arc * k * (calm ? quietArc(u) * 0.64 : heat(u)),
      rot: phase, color: 'accent', color2: 'core', glow: 0.95,
      p: { spikes: 9, sharp: 2.9, inner: 0.19, jitter: 0.5 },
    });
    fx.feel({ shake: 0.045 });
    fx.sound('hit', { volume: 0.24, pitch: 1.6 });
    fx.sound('hit', { at: 0.35 * pass, volume: 0.15, pitch: 1.8 });
    fx.sound('hit', { at: 0.72 * pass, volume: 0.19, pitch: 1.48 });
  },
});
