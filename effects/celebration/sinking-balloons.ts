import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { tiedBalloon } from '../../shapes/sinking-balloons.ts';

/** Upright balloon card normal in effect axes: right, up, toward the viewer. */
function facing(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

export default defineEffect({
  id: 'celebration.sinking-balloons', title: 'Sinking balloon bouquet', category: 'celebration',
  use: 'Place midway down the path of a tied bunch of party balloons losing lift at the end of a celebration.',
  find: {
    en: ['bunch of balloons sinking down', 'descending balloon bouquet', 'party balloons losing lift', 'tied balloons drifting down', 'falling cluster of balloons'],
    zh: ['一束气球缓缓下沉', '成串气球往下飘', '失去浮力的气球', '一捆气球下降'],
  },
  events: ['level.complete'], timing: 'once', duration: 3.2, kind: 'flock', objects: [],
  extent: 3.25, extentMax: 4.25,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of balloons tied together in the bunch.' },
    radius: { default: 0.62, min: 0.47, max: 0.78, about: 'Size of each balloon and its share of the bouquet.' },
    drop: { default: 3.4, min: 1.8, max: 4.5, about: 'Vertical travel in units at normal gravity.' },
    spread: { default: 1.28, min: 1.03, max: 1.54, about: 'Sideways spacing of the balloon crowns in radii.' },
    strings: { default: 1.16, min: 0.7, max: 1.68, about: 'Length of the exposed strings above the bow in radii.' },
    sway: { default: 0.26, min: 0.04, max: 0.54, about: 'Width of the side to side drift during the descent.' },
    gloss: { default: 0.9, min: 0.2, max: 1, about: 'Strength of the curved reflections on the latex.' },
  },
  variants: {
    trio: { about: 'Three large candy coloured balloons on short strings for a small party.', colors: ['#ff5282', '#8655de', '#ffbb35'], params: { count: 3, radius: 0.75, strings: 0.72, spread: 1.5 } },
    cascade: { about: 'A heavy cluster of seven drops quickly on long trailing ties.', speed: 1.38, params: { count: 7, drop: 4.5, radius: 0.54, strings: 1.6, sway: 0.09 } },
    sleepy: { about: 'A matte pastel bunch rocks slowly through a short descent.', colors: ['#66c0cc', '#a488cb', '#ffc29a'], speed: 0.74, params: { gloss: 0.22, drop: 2, sway: 0.52, spread: 1.08 } },
  },
  build(fx) {
    const { count, radius, drop, spread, strings, sway, gloss } = fx.p as Record<'count' | 'radius' | 'drop' | 'spread' | 'strings' | 'sway' | 'gloss', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(3, Math.min(8, Math.round(count * k)));
    const calm = fx.reduced;
    const phase = TAU * fx.rand.next();
    const drift = sway * (calm ? 0.16 : 1);
    const descent = drop * fx.look.gravity * (calm ? 0.32 : 1);
    const wind = 1.5 * Math.tanh(fx.look.wind * 0.06);
    const scale = (u: number) => radius * k * ease.smooth(clamp01(u / 0.105)) * ease.smooth(clamp01((0.965 - u) / 0.195));
    // The strings and bow follow the same drag-limited fall as the entire crown.
    const x = (u: number) => k * (wind * u * u + drift * Math.sin(phase + 7.6 * u));
    const y = (u: number) => k * descent * (0.5 - (u - 0.11 * (1 - Math.exp(-u / 0.11))) / 0.89);
    const tieX = (u: number) => x(u) - scale(u) * (drift * Math.cos(phase + 7.6 * u) + 0.15 * wind);
    const tieY = (u: number) => y(u) - (0.94 + strings) * scale(u);
    const ribbonAlpha = (u: number) => ease.smooth(clamp01((0.95 - u) / 0.12));
    const roles = ['primary', 'secondary', 'accent'] as const;
    const back = Math.ceil(n / 2);
    // 3D-first: the bouquet is a bunch in space. Rear balloons sit behind the bow, front balloons in front,
    // each turned outward and pitched a little, and each rocks through a little depth of its own. The tie
    // knot sways in depth with the crown, so the strings fan from one point in space to the balloon knots.
    const tieZ = (u: number) => k * (0.12 + drift * 0.22 * Math.sin(phase + 7.6 * u + 0.4));
    const balloons = Array.from({ length: n }, (_, i) => {
      const rear = i < back;
      const row = rear ? back : n - back;
      const col = (rear ? i : i - back) - (row - 1) / 2;
      const side = col * spread;
      const height = (rear ? 1.45 : 0.15) - 0.38 * Math.abs(col) + 0.17 * (fx.rand.next() - 0.5);
      const size = (rear ? 0.97 : 1.05) + 0.09 * (fx.rand.next() - 0.5);
      const wave = TAU * fx.rand.next();
      const wobble = (u: number) => drift * Math.sin(wave + 10 * u);
      const bx = (u: number) => x(u) + scale(u) * (side + 0.26 * wobble(u));
      const by = (u: number) => y(u) + scale(u) * (height + 0.25 * drift * Math.cos(wave + 10 * u));
      const tilt = (u: number) => -0.19 * side + 0.28 * wobble(u);
      const colour = (rear ? i : i - back + 2) % 3;
      // Own depth lane per balloon: the rear row behind the tie, the front row ahead, the outer crowns
      // hugging nearer the centre; each crown also rocks through a little depth over the descent.
      const lane = (rear ? -0.46 : 0.40) - 0.10 * Math.abs(col);
      const bz = (u: number) => scale(u) * (lane + 0.16 * Math.sin(wave + 10 * u) + 0.12 * Math.sin(phase + 7.6 * u + 0.6));
      // Turn each crown outward by its column and lean the top back a touch, so the bunch reads as volume.
      const yaw = 0.18 + 0.24 * side;
      const pitch = 0.14 + 0.05 * Math.abs(col) * (rear ? -1 : 1);
      const face = facing(yaw, pitch);
      // The card's own in-plane axes, to carry its knot out to the right point in space.
      const h = Math.hypot(face[0], face[2]) || 1;
      const len = Math.hypot(h, face[1]) || 1;
      const c = face[2] / h;
      const sn = face[0] / h;
      const tp = face[1] / len;
      const rightZ = -sn;
      const upZ = -tp * c;
      const knotZ = (u: number) => {
        const r = scale(u) * size * 0.77;
        return bz(u) + r * (rightZ * Math.sin(tilt(u)) - upZ * Math.cos(tilt(u)));
      };
      fx.ribbon({
        alpha: ribbonAlpha,
        name: 'strings', color: ['primary', 'core', roles[colour]!], glow: 0,
        width: u => scale(u) * (fx.look.theme.pixel ? 0.14 : 0.095),
        path: (s, u) => {
          const r = scale(u) * size * 0.77;
          const knotX = bx(u) + r * Math.sin(tilt(u));
          const knotY = by(u) - r * Math.cos(tilt(u));
          return [tieX(u) * (1 - s) + knotX * s + scale(u) * Math.sin(Math.PI * s) * (0.09 * side + wobble(u) * 0.33),
            tieY(u) * (1 - s) + knotY * s,
            tieZ(u) * (1 - s) + knotZ(u) * s + scale(u) * Math.sin(Math.PI * s) * (0.07 * side + wobble(u) * 0.30)];
        },
      });
      return { bx, by, bz, face, size, tilt, colour, rear };
    });
    for (const { bx, by, bz, face, size, tilt, colour, rear } of balloons) {
      fx.shape(tiedBalloon, {
        name: rear ? 'crown' : 'front', pos: u => [bx(u), by(u), bz(u)], rot: tilt, size: u => scale(u) * size,
        facing: face,
        color: roles[colour]!, color2: roles[(colour + 1) % 3]!, color3: 'core', glow: 0,
        p: { gloss, gleam: u => tilt(u) * 0.19 },
      });
    }
    for (const sign of [-1, 1]) {
      fx.ribbon({
        alpha: ribbonAlpha,
        name: 'bow', color: ['secondary', 'accent', 'primary'], glow: 0,
        width: u => 0.16 * scale(u), taper: s => 0.8 + 0.35 * Math.sin(s * Math.PI),
        path: (s, u) => [tieX(u) + sign * scale(u) * 0.22 * (1 - Math.cos(TAU * s)),
          tieY(u) + scale(u) * (0.135 * Math.sin(TAU * s) + 0.08 * Math.sin(Math.PI * s)),
          tieZ(u) + scale(u) * (0.16 * Math.sin(TAU * s) + sign * 0.05 * (1 - Math.cos(TAU * s)))],
      });
      fx.ribbon({
        alpha: ribbonAlpha,
        name: 'bow', color: ['accent', 'secondary'], glow: 0, width: u => 0.17 * scale(u),
        taper: s => 0.8 + 0.52 * s,
        path: (s, u) => [tieX(u) + scale(u) * s * (sign * 0.24 + drift * Math.sin(phase + 12 * u + 6 * s)),
          tieY(u) - scale(u) * s * (0.57 + sign * 0.1),
          tieZ(u) + scale(u) * s * (sign * 0.16 - 0.10 + 0.08 * Math.sin(phase + 12 * u + 6 * s))],
      });
    }
    fx.sound('pop', { at: 0.14, volume: 0.24, pitch: 0.84 });
  },
});
