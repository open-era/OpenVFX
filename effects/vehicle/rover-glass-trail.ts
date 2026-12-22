import { defineEffect } from '../../core/index.ts';
import { fusedTrack, glassStar, surveyRover } from '../../shapes/rover-glass-trail.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'vehicle.rover-glass-trail',
  title: 'Rover leaving a glass trail',
  category: 'vehicle',
  use: 'Play at the midpoint of a rover crossing to leave a polished strip of glass behind its wheels.',
  find: {
    en: ['rover leaving glass trail', 'lunar rover glass tracks', 'buggy vitrifying sand', 'crystal tire trail', 'glass road behind wheels'],
    zh: ['月球车留下玻璃轨迹', '探测车玻璃车辙', '沙地熔成玻璃', '水晶轮迹'],
  },
  events: ['dash'],
  timing: 'once', duration: 2.4, extent: 3.25, extentMax: 4.1, center: [0, 0.45],
  kind: 'trail', objects: ['rover'], elemental: true,
  params: {
    distance: { default: 4.3, min: 3, max: 5.5, about: 'Length of the glass left by the rear wheel.' },
    chassis: { default: 0.96, min: 0.72, max: 1.18, about: 'Size of the rover and its wheels.' },
    mast: { default: 0.38, min: 0.23, max: 0.52, about: 'Height of the stereo camera above the deck.' },
    depth: { default: 0.32, min: 0.19, max: 0.47, about: 'Thickness of the glass below the polished surface.' },
    facets: { default: 7, min: 3, max: 13, about: 'Number of prism cuts along the lower edge.' },
    crossing: { default: 0.73, min: 0.58, max: 0.81, about: 'Share of the play spent driving across the ground.' },
    glints: { default: 5, min: 2, max: 8, about: 'Number of glints caught on the cooling glass.' },
    sparkle: { default: 0.28, min: 0.17, max: 0.42, about: 'Reach of the cross-shaped reflections.' },
  },
  variants: {
    scout: { about: 'A small fast scout leaves a thin, finely cut blue track.', speed: 1.22, params: { chassis: 0.74, facets: 12, depth: 0.2, crossing: 0.62 }, colors: ['#51dffc', '#2365aa', '#ffd25d'] },
    obsidian: { about: 'A heavy mining vehicle fuses a thick bed of volcanic glass.', speed: 0.83, colors: ['#ee6f3d', '#44265d', '#ffcc64'], params: { chassis: 1.16, depth: 0.46, facets: 4, glints: 3 } },
    diamond: { about: 'A long cut crystal path catches a dense sequence of highlights.', params: { distance: 5.4, glints: 8, sparkle: 0.4, mast: 0.51 }, colors: ['#5edccd', '#4748aa', '#eeadff'] },
  },
  build(fx) {
    const { distance, chassis, mast, depth, facets, crossing, glints, sparkle } = fx.p as Record<
      'distance' | 'chassis' | 'mast' | 'depth' | 'facets' | 'crossing' | 'glints' | 'sparkle', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, 1);
    const start = -distance / 2 - 0.605 * chassis;
    const power = Math.sqrt(fx.intensity);
    const progress = (u: number) => {
      const t = Math.min(1, u / crossing);
      return calm ? 0.68 + 0.22 * smooth(t) : 0.75 * t + 0.25 * smooth(t);
    };
    const retreat = (u: number) => smooth((u - crossing) / (0.96 - crossing));
    const remaining = (u: number) => progress(u) * (1 - retreat(u));
    const slab = (u: number) => depth * (1 - smooth((u - 0.76) / 0.2)) * smooth(u / 0.08);
    const body = (u: number) => chassis * smooth(0.32 + u / 0.085) * (1 - smooth((u - crossing) / 0.14));
    const contact = (u: number) => start + distance * progress(u);
    const trackZ = 0.25 * chassis;
    const bodyZ = (u: number) => 0.25 * body(u);
    const glassX = (u: number) => contact(u) - distance * remaining(u) / 2;
    const glassHalf = (u: number) => 1.16 * distance * remaining(u) / 2;
    const trackParams = { count: facets, span: remaining, offset: (u: number) => progress(u) - remaining(u), phase, sweep: (u: number) => (calm ? 0 : 0.46 * u) };
    // Twin faceted glass tracks under the left and right wheels, bridged by a flat glass strip on the floor.
    fx.shape(fusedTrack, {
      name: 'glass', dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent',
      facing: 'floor',
      pos: u => [glassX(u), -0.02, 0],
      size: [glassHalf, u => trackZ * (remaining(u) > 0.01 ? 1.16 : 0)],
      p: trackParams,
    });
    for (const side of [-1, 1] as const) {
      fx.shape(fusedTrack, {
        name: 'glass', dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent',
        facing: 'upright',
        pos: u => [glassX(u), -0.75 * slab(u), side * trackZ],
        size: [glassHalf, slab],
        p: trackParams,
      });
    }
    // Twin rover wheel/chassis sides bridged by a deck beam; only the near side carries the single camera mast and aerial.
    const roverX = (u: number) => contact(u) + 0.605 * body(u);
    const roverParams = { mast, phase, roll: (u: number) => distance * progress(u) / (0.248 * chassis) };
    fx.ribbon({
      name: 'rover', dur: fx.duration * (crossing + 0.14), segments: 6,
      path: (s, u) => {
        const uu = u * (crossing + 0.14);
        return [roverX(uu) + (s - 0.5) * 1.48 * body(uu), 0.65 * body(uu), 0];
      },
      taper: () => 1,
      width: u => 0.36 * body(u * (crossing + 0.14)),
      alpha: u => (body(u * (crossing + 0.14)) > 0.01 ? Math.min(1, body(u * (crossing + 0.14)) / chassis) : 0),
      color: 'secondary', glow: 0,
    });
    for (const side of [-1, 1] as const) {
      fx.shape(surveyRover, {
        name: 'rover', dur: fx.duration, color: 'primary', color2: 'secondary', color3: 'accent',
        facing: 'upright',
        size: body, pos: u => [roverX(u), 0.65 * body(u), side * bodyZ(u)],
        p: { ...roverParams, far: side < 0 ? 1 : 0 },
      });
    }
    fx.shape(glassStar, {
      name: 'fusion', dur: fx.duration, color: 'accent', color2: 'core', glow: 0.46,
      size: u => body(u) * power * (calm ? 0.2 : 0.35 + 0.06 * Math.cos(28 * u + phase)),
      pos: u => [contact(u) - 0.13 * body(u), 0.025, bodyZ(u)], rot: -0.42,
    });
    const n = Math.max(2, Math.round(glints * power));
    for (let i = 0; i < n; i++) {
      const along = (i + fx.rand.range(0.24, 0.76)) / n;
      const radius = sparkle * fx.rand.range(0.75, 1.22) * (calm ? 0.66 : 1);
      const at = (calm ? 0.22 : 0.12) + along * (calm ? 0.3 : crossing * 0.79);
      const zSide = i % 2 ? 1 : -1;
      fx.shape(glassStar, {
        name: 'glints', at: at * fx.duration, dur: fx.duration * (calm ? 0.32 : 0.19),
        pos: [start + along * distance, -depth * fx.rand.range(0.05, 0.47), zSide * trackZ * 1.05],
        size: u => radius * Math.sin(Math.PI * u) ** 2, rot: fx.rand.range(-0.28, 0.28),
        color: 'accent', color2: 'core', glow: 0.32,
      });
    }
    fx.sound('hit', { at: 0.1, pitch: 0.74, volume: 0.17 });
    fx.sound('hit', { at: crossing * fx.duration, pitch: 1.65, volume: 0.14 });
  },
});
