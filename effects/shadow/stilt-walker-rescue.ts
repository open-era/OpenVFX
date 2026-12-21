import { defineEffect } from '../../core/index.ts';
import type { Role, Vec2, Vec3 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';

const duration = 2.6;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function smooth(a: number, b: number, u: number) {
  const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function offset(p: Vec3, x: number, y: number, z = 0): Vec3 {
  return [p[0] + x, p[1] + y, p[2] + z];
}
function between(a: Vec3, b: Vec3, t: number): Vec3 {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}
// The stage is viewed a little from the wings. Ribbons take projected points.
function project(p: Vec3): Vec2 { return [p[0] + p[2] * 0.31, p[1] + p[2] * 0.13]; }

export default defineEffect({
  id: 'shadow.stilt-walker-rescue', title: 'Stilt walker rescue', category: 'shadow',
  use: 'Place on the stage floor between the stilts and the spotter when a circus act almost ends in a fall.',
  find: {
    en: ['toppling performer on stilts rescued', 'stilt walker loses balance', 'circus spotter catches falling acrobat', 'saved before hitting the ground'],
    zh: ['高跷演员失去平衡被接住', '踩高跷险些摔倒', '杂技演员获救', '马戏团保护员救场'],
  },
  events: ['hit.heavy', 'victory'], timing: 'once', duration, center: [0, 2.05], extent: 2.5, extentMax: 2.9,
  kind: 'shadow', objects: ['walker', 'stilts', 'spotter'],
  params: {
    height: { default: 1.52, min: 1.2, max: 1.82, about: 'Length of the poles below the footrests.' },
    stance: { default: 0.56, min: 0.36, max: 0.78, about: 'Distance between the planted stilt tips.' },
    lean: { default: 0.96, min: 0.86, max: 1.06, about: 'Angle in radians at which the spotter takes the weight.' },
    catchTime: { default: 0.48, min: 0.4, max: 0.56, about: 'Fraction of the act before the catch.' },
    costume: { default: 1, min: 0.75, max: 1.3, about: 'Fullness of the performers’ sleeves and tunics.' },
    plume: { default: 0.36, min: 0.16, max: 0.55, about: 'Length of the pointed festival cap.' },
    count: { default: 16, min: 6, max: 34, about: 'Number of bright flecks released at the catch.' },
  },
  variants: {
    highWire: { about: 'Long poles tip through a deep arc in slow motion.', speed: 0.78, params: { height: 1.82, lean: 1.06, stance: 0.42, catchTime: 0.55 } },
    rehearsal: { about: 'Short training stilts and a quick save with just a few flecks.', speed: 1.2, params: { height: 1.2, stance: 0.76, plume: 0.16, count: 6, catchTime: 0.41 } },
    carnival: { about: 'A full costume, long cap and a shower of confetti mark the save.', hue: 105, params: { costume: 1.28, plume: 0.55, count: 34 } },
  },
  build(fx) {
    const { height, stance, lean, catchTime, costume, plume, count } = fx.p as Record<
      'height' | 'stance' | 'lean' | 'catchTime' | 'costume' | 'plume' | 'count', number>;
    const calm = fx.reduced === true;
    const phase = fx.rand.range(-0.45, 0.45);
    const cant = fx.rand.range(0.06, 0.18);
    const size = (u: number) => smooth(0, 0.085, u) * (1 - smooth(0.845, 0.975, u));
    const foot: Vec3 = [-1.02, 0, 0.1];
    const pivot = (u: number) => {
      const t = u / catchTime;
      const rock = Math.sin(11 * t + phase) * (1 - smooth(0.45, 0.93, t));
      const returnUp = smooth(catchTime + 0.135, 0.84, u);
      const pitch = smooth(0.37, 1, t) ** 2 * (1 - returnUp);
      const dip = smooth(catchTime, catchTime + 0.036, u) * (1 - smooth(catchTime + 0.036, catchTime + 0.13, u));
      const fall = calm ? 0.63 + 0.37 * pitch : pitch;
      const angle = lean * fall + (calm ? 0 : 0.105 * rock + 0.072 * dip);
      const chest = angle + 0.49 * fall + (calm ? 0 : 0.19 * rock);
      const axis = (a: number, d: number): Vec3 => [Math.sin(a) * d * Math.cos(cant), Math.cos(a) * d, Math.sin(a) * d * Math.sin(cant)];
      const along = (base: Vec3, a: number, d: number) => offset(base, ...axis(a, d));
      // The forward ferrule sticks; the other pole kicks clear and trails behind.
      const rear = offset(foot, -stance - 0.28 * fall, 0.45 * fall, -0.32);
      const shoe = along(foot, angle, height);
      const backShoe = along(rear, angle + 0.07 * fall, height);
      const hip = along(between(shoe, backShoe, 0.5), angle, 0.83);
      const neck = along(hip, chest, 0.67);
      const head = along(neck, chest - 0.16 * fall, 0.29);
      const reach = smooth(0.49, 0.97, t) * (1 - smooth(catchTime + 0.12, catchTime + 0.23, u));
      const brace = calm ? 0.64 + 0.36 * reach : reach;
      const step = calm ? 1 : smooth(0.36, 0.94, t);
      const base = mix(1.75, 1.33 + (height - 1.52) * 0.76, step);
      const crouch = 0.23 + 0.9 * (lean - 0.96) - 0.24 * (height - 1.52);
      const pelvis: Vec3 = [base, 0.78 - crouch * brace - 0.12 * dip, -0.15];
      const shoulder = offset(pelvis, -0.25 * brace, 0.5 - 0.08 * brace, 0.05);
      const left = offset(hip, 0, -0.07, -0.1);
      const right = offset(neck, -0.07, -0.09, 0.07);
      const grip = (side: number) => {
        const target = side < 0 ? left : right;
        const ready = offset(shoulder, -0.4 + side * 0.16, 0.12 + side * 0.22, side * 0.18);
        const reachPoint: Vec3 = [Math.max(shoulder[0] - 0.78, target[0]), Math.min(shoulder[1] + 0.63, target[1]), target[2]];
        const hold = smooth(0.9, 1, t) * (1 - smooth(catchTime + 0.125, catchTime + 0.19, u));
        return between(ready, between(reachPoint, target, hold), brace);
      };
      const arm = (side: number) => along(neck, side * (1.83 - 1.02 * fall) + (calm ? 0 : 0.42 * rock), 0.65);
      return { rear, shoe, backShoe, hip, neck, head, pelvis, shoulder, base, step,
        cap: along(head, chest - 0.32, 0.18 + plume), brim: along(head, chest - 0.32, 0.14),
        backHand: offset(arm(-1), -0.36 * fall, 0, -0.24), frontHand: offset(arm(1), 0.24 * fall, -0.43 * fall, 0.2),
        left: grip(-1), right: grip(1), face: offset(shoulder, 0.18 * brace, 0.245, -0.09) };
    };
    type Pose = ReturnType<typeof pivot>;
    type Joint = (p: Pose) => Vec3;
    let last = -1;
    let frame = pivot(0);
    const pose = (u: number) => {
      if (last !== u) { last = u; frame = pivot(u); }
      return frame;
    };
    const point = (p: Vec3, u: number): Vec2 => {
      const [x, y] = project(p);
      return [x * size(u), y * size(u)];
    };
    const band = (name: string, color: Role, a: Joint, b: Joint, width: number, end = 1) => {
      fx.ribbon({ name, color, width: u => width * size(u), alpha: u => 1 - smooth(0.88, 0.97, u), glow: 0, segments: 3,
        taper: s => mix(1, end, s), path: (s, u) => {
          const p = pose(u);
          return point(between(a(p), b(p), s), u);
        } });
    };
    const button = (name: string, color: Role, at: Joint, radius: number) => {
      fx.shape(disc, { name, color, pos: u => point(at(pose(u)), u), size: u => 1.36 * radius * size(u),
        alpha: size, p: { radius: 0.7, hole: -0.1 }, glow: 0 });
    };
    for (const side of [-1, 1]) {
      fx.shape(disc, { name: 'shadows', space: 'ground', color: 'secondary', glow: 0,
        pos: u => [(side < 0 ? foot[0] - stance / 2 : pose(u).base) * size(u), 0],
        size: [u => (side < 0 ? stance + 0.42 : 0.98) * size(u), u => 0.2 * size(u)],
        alpha: size, p: { radius: 0.7, hole: -0.1 } });
    }
    for (const side of [-1, 1]) {
      const ankle: Joint = p => [p.base + side * (0.27 + 0.32 * p.step), 0.055, side * 0.18];
      const knee: Joint = p => offset(between(p.pelvis, ankle(p), 0.52), -0.13, 0.07, side * 0.08);
      band('spotter', 'secondary', p => p.pelvis, knee, 0.23 * costume, 0.7);
      band('spotter', 'accent', knee, ankle, 0.15, 0.74);
      band('spotter', 'primary', ankle, p => offset(ankle(p), -0.21, 0), 0.13);
    }
    band('spotter', 'accent', p => offset(p.pelvis, 0, -0.07), p => p.shoulder, 0.32 * costume, 1.32);
    button('spotter', 'accent', p => p.face, 0.212);
    band('spotter', 'core', p => offset(p.face, -0.18, 0.07), p => offset(p.face, 0.17, 0.14), 0.07);
    for (const back of [true, false]) {
      const toe: Joint = p => back ? p.rear : foot;
      const boot: Joint = p => back ? p.backShoe : p.shoe;
      band('stilts', back ? 'secondary' : 'primary', toe, p => between(toe(p), boot(p), 1.14), 0.091, 1.25);
      for (const start of [0.03, 0.46, 0.84]) {
        band('stilts', 'core', p => between(toe(p), boot(p), start), p => between(toe(p), boot(p), start + 0.075), 0.117);
      }
      band('stilts', 'accent', p => offset(boot(p), -0.1, 0), p => offset(boot(p), 0.26, 0), 0.105);
      band('walker', back ? 'secondary' : 'primary', boot, p => p.hip, 0.15 * costume, 1.52);
    }
    band('walker', 'primary', p => between(p.hip, p.neck, -0.12), p => p.neck, 0.48 * costume, 0.74);
    band('walker', 'accent', p => between(p.hip, p.neck, 0.12), p => between(p.hip, p.neck, 0.28), 0.47 * costume);
    for (const back of [true, false]) {
      const hand: Joint = p => back ? p.backHand : p.frontHand;
      band('walker', back ? 'secondary' : 'primary', p => p.neck, hand, 0.166 * costume, 0.56);
      button('walker', 'core', hand, 0.09);
    }
    button('walker', 'primary', p => p.head, 0.237);
    band('walker', 'accent', p => p.brim, p => p.cap, 0.39, 0.07);
    button('walker', 'core', p => p.cap, 0.08);
    for (const side of [-1, 1]) {
      const grip: Joint = p => side < 0 ? p.left : p.right;
      const elbow: Joint = p => offset(between(p.shoulder, grip(p), 0.53), side * 0.21, -0.09, side * 0.2);
      band('spotter', 'accent', p => p.shoulder, elbow, 0.17 * costume, 0.86);
      band('spotter', 'secondary', elbow, grip, 0.134, 0.81);
      button('spotter', 'core', grip, 0.105);
    }
    const contact = pivot(catchTime).left;
    const at = duration * catchTime;
    fx.field({ name: 'flecks', at, from3d: { shape: 'sphere', at: offset(contact, -0.12, 0.08), r: 0.21 },
      sprite: 'shard', count: Math.round(count * fx.intensity), life: [0.28, 0.54],
      dir: 2.25, spread: 1.85, tilt: -0.23,
      speed: calm ? [0.5, 1.35] : [2.3, 3.9], drag: 1.8, gravity: 2.7, spin: [-9, 9],
      color: ['core', 'accent', 'primary'], size: [0.053, 0.087], sizeOver: u => 1 - u * u, glow: 0.32 });
    fx.signal('caught', at);
    fx.sound('whoosh', { at: at - 0.37, volume: 0.32, pitch: 0.88 });
    fx.sound('hit', { at, volume: 0.39, pitch: 0.72 });
    fx.feel({ at, shake: 0.07 });
  },
});
