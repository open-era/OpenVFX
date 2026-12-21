import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { glassReflection, glassWall } from '../../shapes/glass-inflation.ts';
import { disc, glow } from '../../shapes/basic.ts';

const duration = 1.6;
const phase = (u: number, start: number, end: number): number =>
  ease.smooth(Math.min(1, Math.max(0, (u - start) / (end - start))));

// Spherical glass walls turned around the up axis: [radius, height] bottom to top. The sphere rests on the
// floor at the effect origin, so its centre rises with its radius as the bead inflates.
const SPHERE_STEPS = 11;
const sphereProfile = (centre: number): readonly Vec2[] =>
  Array.from({ length: SPHERE_STEPS + 1 }, (_, i) => {
    const theta = (i / SPHERE_STEPS) * Math.PI;
    const radius = i === 0 || i === SPHERE_STEPS ? 0 : Math.sin(theta);
    return [radius, centre - Math.cos(theta)] as Vec2;
  });
const SPHERE_PROFILE = sphereProfile(1);
const INNER_PROFILE = sphereProfile(1.15);
const SPHERE = { kind: 'lathe' as const, profile: SPHERE_PROFILE, segments: 28 };
const INNER_SPHERE = { kind: 'lathe' as const, profile: INNER_PROFILE, segments: 28 };
// The painted wall's sphere edge sits at 0.91 of its quad half-size.
const EDGE = 0.91;

export default defineEffect({
  id: 'shield.glass-inflation',
  title: 'Clear glass sphere inflating',
  category: 'shield',
  use: 'Play at the centre of a new barrier as a bead of clear glass swells around its occupant.',
  find: {
    en: ['clear glass sphere inflating', 'transparent orb swelling', 'blown glass bubble', 'expanding glass shell'],
    zh: ['透明玻璃球膨胀', '吹制玻璃泡', '玻璃护罩扩张', '透明球体变大'],
  },
  events: ['spell.cast'],
  // The glass sphere rests on the floor and rises as it inflates; the framing is centred on the settled sphere.
  timing: 'once', duration, extent: 1.6, extentMax: 4.1, center: [0, 1.3],
  kind: 'bubbles', objects: [], elemental: true,
  params: {
    radius: { default: 1.24, min: 0.7, max: 1.88, about: 'Radius in units when the glass has settled.' },
    inflate: { default: 0.94, min: 0.5, max: 1.12, about: 'Seconds for a bead to reach its widest point.' },
    thickness: { default: 0.053, min: 0.031, max: 0.085, about: 'Thickness of the glass wall relative to its size.' },
    arc: { default: 0.34, min: 0.17, max: 0.45, about: 'Span of the curved window reflected in the glass.' },
    breadth: { default: 0.077, min: 0.042, max: 0.109, about: 'Width of the highlights on the blown surface.' },
    angle: { default: 0.66, min: -1.15, max: 1.25, about: 'Direction of the window from vertical in radians.' },
    rebound: { default: 0.056, min: 0, max: 0.115, about: 'Extra radius at full breath; 0 for no overshoot.' },
  },
  variants: {
    bead: { about: 'A small quick bead of glass with a tight reflection.', params: { radius: 0.76, inflate: 0.56, arc: 0.2 }, speed: 1.3 },
    crystal: { about: 'A thick crystal globe with a wide reflection on the right.', params: { thickness: 0.082, angle: -0.85, arc: 0.42, breadth: 0.1 } },
    gossamer: { about: 'A large thin shell that fills slowly without bouncing.', params: { radius: 1.68, inflate: 1.1, thickness: 0.034, rebound: 0 }, speed: 0.83 },
  },
  build(fx) {
    const { radius, inflate, thickness, arc, breadth, angle, rebound } = fx.p as
      Record<'radius' | 'inflate' | 'thickness' | 'arc' | 'breadth' | 'angle' | 'rebound', number>;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced;
    const key = angle + (fx.rand.next() - 0.5) * 0.32;
    const end = inflate / duration;
    const blown = (u: number) => phase(u, 0, end);
    const release = (u: number) => phase(u, 0.74, 0.955);
    const size = (u: number) => {
      const start = calm ? 0.54 : 0.105;
      const spring = calm ? 0 : rebound * (1 - phase(u, end, end + 0.115));
      const growth = start + (1 + spring - start) * blown(u);
      return radius * Math.sqrt(fx.intensity) / 0.91 * growth * (1 - phase(u, 0.91, 0.975));
    };
    const rot = (u: number) => key + (calm ? 0 : 0.23 * (1 - blown(u)));
    const highlight = (u: number) => size(u) * (1 - phase(u, 0.887, 0.9));
    const alpha = (u: number) => flat ? 1 : 1 - release(u);

    // The sphere's radius, which is also the height of its centre above the floor it rests on.
    const wallR = (u: number) => EDGE * size(u);
    // Curves shared by the 2D painted glass and the 3D glass sphere.
    const wallThick = (u: number) => thickness * (1.4 - 0.4 * blown(u));
    const windowArc = (u: number) => arc * (0.54 + 0.46 * blown(u)) * (1 - phase(u, 0.8, 0.95)) + 0.001;
    const windowDist = (u: number) => 0.56 + 0.069 * blown(u);
    const windowBreadth = (u: number) => breadth * (1 - release(u)) + 0.001;
    const causticArc = (u: number) => 1.34 * arc * (1 - phase(u, 0.76, 0.93)) + 0.001;
    const causticDist = (u: number) => 0.69 + 0.054 * blown(u);
    const causticBreadth = (u: number) => breadth * (0.24 + 0.55 * phase(u, 0.13, end)) * (1 - release(u)) + 0.001;

    if (flat) {
      // Flat art styles: the painted glass reads best as a plain face-on clear shell.
      const centre = (u: number): Vec2 => [0, wallR(u)];
      fx.shape(glassWall, {
        name: 'wall', dur: duration, size, alpha, color: 'primary', color2: 'secondary', color3: 'core',
        pos: centre, rot: u => rot(u) - 0.644, glow: 0.08,
        p: { flat: 1, thickness: wallThick, loss: release },
      });
      fx.shape(glassReflection, {
        name: 'caustic', dur: duration, size: highlight, alpha, pos: centre, rot: u => rot(u) + Math.PI + 0.17,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.17,
        p: { flat: 1, pane: 0, distance: causticDist, arc: causticArc, breadth: causticBreadth },
      });
      fx.shape(glassReflection, {
        name: 'window', dur: duration, size: highlight, alpha, pos: centre, rot,
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.24,
        p: { flat: 1, pane: 1, distance: windowDist, arc: windowArc, breadth: windowBreadth },
      });
    } else {
      // Soft styles: a solid blown-glass sphere resting on the floor. Outer shell with a bright grazing lip,
      // and the inner return surface seen through the glass at the wall's thickness.
      const innerR = (u: number): number => Math.max(0.18, EDGE - 1.848 * wallThick(u)) * size(u);
      // A soft secondary glow inside the shell lights the glass from within.
      fx.shape(glow, {
        name: 'wall', dur: duration, color: 'secondary', color2: 'secondary', alpha: u => 0.1 * alpha(u), glow: 0.08,
        pos: (u): [number, number, number] => [0, wallR(u), 0],
        size: u => wallR(u) * 1.16, p: { radius: 0.9, power: 2 },
      });
      fx.mesh({
        name: 'wall', dur: duration, geometry: SPHERE, size: wallR,
        color: 'primary', color2: 'secondary', color3: 'core',
        alpha: u => 0.11 * alpha(u), rim: 5.5, emissive: 0.2,
        fallback: {
          shape: glassWall,
          spec: {
            name: 'wall', dur: duration, size, alpha, color: 'primary', color2: 'secondary', color3: 'core',
            pos: u => [0, wallR(u)], rot: u => rot(u) - 0.644, glow: 0.08,
            p: { flat: 0, thickness: wallThick, loss: release },
          },
        },
      });
      fx.mesh({
        name: 'wall', dur: duration, geometry: INNER_SPHERE, size: innerR,
        color: 'secondary', color2: 'primary', color3: 'secondary',
        alpha: u => 0.06 * alpha(u), rim: 3, emissive: 0.05, fallback: 'none',
      });

      // Reflections lie on the front surface of the sphere: an arc at fixed polar distance from the view axis,
      // turned around it by `rot`, so the camera turning reveals the real curved glass.
      const bandPath = (s: number, u: number, dist: number, span: number, turn: number, sz: number): [number, number, number] => {
        const t = (2 * s - 1) * span;
        const yUv = Math.sqrt(Math.max(0, dist * dist - t * t));
        const c = Math.cos(turn), sn = Math.sin(turn);
        const zUv = Math.sqrt(Math.max(0, EDGE * EDGE - dist * dist));
        const lift = 1.012;
        const cy = wallR(u);
        return [lift * (t * c - yUv * sn) * sz, cy + lift * (t * sn + yUv * c) * sz, lift * zUv * sz];
      };
      const bandTaper = (s: number): number => Math.sqrt(Math.max(0, 1 - (2 * s - 1) * (2 * s - 1)));
      fx.ribbon({
        name: 'caustic', dur: duration, segments: 28,
        path: (s, u) => bandPath(s, u, causticDist(u), causticArc(u), rot(u) + Math.PI + 0.17, highlight(u)),
        width: u => 2 * causticBreadth(u) * highlight(u),
        taper: bandTaper, color: ['secondary', 'accent', 'primary'], alpha, glow: 0.14,
      });
      fx.ribbon({
        name: 'window', dur: duration, segments: 28,
        path: (s, u) => bandPath(s, u, windowDist(u), windowArc(u), rot(u), highlight(u)),
        width: u => 2 * windowBreadth(u) * highlight(u),
        taper: bandTaper, color: ['primary', 'core', 'primary'], alpha, glow: 0.16,
      });
      // The small detached pane beside the window, anchored on the glass in 3D.
      fx.shape(disc, {
        name: 'window', dur: duration, color: 'primary', color2: 'core', color3: 'core', glow: 0.15,
        pos: (u): [number, number, number] => {
          const sz = highlight(u);
          const span = windowArc(u), dist = windowDist(u), turn = rot(u);
          const px = span + 0.075;
          const py = Math.sqrt(Math.max(0.01, dist * dist - span * span)) - 0.06;
          const c = Math.cos(turn), sn = Math.sin(turn);
          const zUv = Math.sqrt(Math.max(0, EDGE * EDGE - px * px - py * py));
          const lift = 1.012;
          return [lift * (px * c - py * sn) * sz, wallR(u) + lift * (px * sn + py * c) * sz, lift * zUv * sz];
        },
        size: u => 0.98 * windowBreadth(u) * highlight(u),
        alpha, p: { radius: 0.6, hole: -0.12, bloom: 0.35 },
      });
    }
    fx.sound('shield', { volume: 0.48 });
    fx.sound('pop', { at: inflate, volume: 0.19 });
  },
});
