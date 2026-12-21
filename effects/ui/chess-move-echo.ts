import { defineEffect } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { PAWN_SOLID, echoBoard, echoPawn } from '../../shapes/chess-move-echo.ts';

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

// The drawn lift during a slide is 4·rise·s·(1−s) with s = smooth((t − first) / slide), a smooth bump.
// A ground mesh's height moves only by launch `lift`, acceleration `gravity` and `drag`, so the slide is
// carried by three ballistic pieces whose curves follow the bump to about a percent of its height (well
// under a pixel in the 2D view). Each piece starts where the previous ends; fitted for a 0.45 s slide.
const ARC_REF = 0.45;
const ARC_SEGMENTS = [
  { a0: 0, a1: 0.30, d: 19.75, v: 0, g: 152.2207 },
  { a0: 0.30, a1: 0.76, d: 2.35, v: 7.430523, g: -76.30222 },
  { a0: 0.76, a1: 1, d: 0, v: -8.120973, g: 65.28352 },
] as const;

export default defineEffect({
  id: 'ui.chess-move-echo',
  title: 'Chess move echo',
  category: 'ui',
  use: 'Center on the middle square of a pawn opening to replay its two-square advance with a delayed outline.',
  find: {
    en: ['delayed echo of chess move', 'pawn move afterimage', 'ghost chess piece replay', 'chessboard double step'],
    zh: ['国际象棋走棋回声', '棋子移动残影', '兵走两格', '走棋延迟重放'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.6, extent: 1.86, extentMax: 2.52, center: [0, 0.44],
  kind: 'echo', objects: ['board', 'pawn'],
  params: {
    square: { default: 1, min: 0.78, max: 1.32, about: 'Width of each square and half the travel distance.' },
    size: { default: 0.76, min: 0.57, max: 0.86, about: 'Half-height of the pawn in square widths.' },
    lag: { default: 0.48, min: 0.3, max: 0.63, about: 'Seconds before the hollow pawn repeats the move.' },
    slide: { default: 0.45, min: 0.32, max: 0.55, about: 'Time in seconds for each advance.' },
    arc: { default: 0.24, min: 0.06, max: 0.43, about: 'Height of the lifted move above the board in squares.' },
    rim: { default: 0.112, min: 0.085, max: 0.16, about: 'Thickness of the echo outline relative to the pawn.' },
    depth: { default: 0.34, min: 0.22, max: 0.5, about: 'Apparent depth of the checkerboard rows.' },
    marks: { default: 4, min: 2, max: 7, about: 'Number of bright dashes along the replay path.' },
  },
  variants: {
    blitz: { about: 'A fast low slide with a close, heavy echo for blitz play.', speed: 1.38, params: { lag: 0.31, arc: 0.08, rim: 0.15, marks: 2 } },
    study: { about: 'A deliberate high lift with a late fine outline for studying a move.', speed: 0.8, params: { lag: 0.62, slide: 0.54, arc: 0.41, marks: 7, depth: 0.46 } },
    overlay: { about: 'Only the ghost move and landing cues for a board that already shows its own pawn.', parts: { board: { off: true }, pawn: { off: true } }, params: { rim: 0.145, size: 0.84 } },
  },
  build(fx) {
    const { square, size, lag, slide, arc, rim, depth, marks } = fx.p as Record<'square' | 'size' | 'lag' | 'slide' | 'arc' | 'rim' | 'depth' | 'marks', number>;
    const tile = square * Math.sqrt(fx.intensity);
    const h = tile * size;
    const glint = fx.rand.range(-0.165, -0.054);
    const first = 0.14;
    const last = first + lag + slide;
    const end = 1.53;
    const flat = fx.look.solid > 0;
    const rise = fx.reduced ? 0 : tile * arc;
    const startX = fx.reduced ? 0 : -tile;
    const travel = tile - startX;
    const open = (t: number) => smooth(t / 0.11) * smooth((end - t) / 0.21);
    const boardSize = (u: number) => 1.8 * tile * open(u * end);

    // The checkerboard lies flat on the floor in space; its 2D look is unchanged.
    fx.shape(echoBoard, {
      name: 'board', dur: end, pos: [0, -0.05 * tile * depth], space: 'ground',
      size: [boardSize, u => depth * boardSize(u)], color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, alpha: flat ? 1 : 0.76,
    });

    // The dashes light in order on the first pass and retract under the echo; they lie on the board plane.
    const count = Math.round(marks);
    for (let i = 0; i < count; i++) {
      const s = (i + 0.5) / count;
      const x = startX + s * travel;
      const width = travel * 0.65 / count;
      const y = -tile * depth * 0.21;
      const weight = tile * fx.rand.range(0.048, 0.088);
      fx.ribbon({
        name: 'route', at: first + s * slide, dur: lag + 0.12, space: 'ground',
        path: (k: number): [number, number, number] => [x + width * (k - 0.5), y, 0.012],
        width: u => weight * smooth(u * 6) * smooth((1 - u) * 4),
        color: ['accent', 'core'], glow: 0.48,
      });
    }

    // Pawn motion in play time t. A ground mesh's height can only be driven by launch, gravity and drag,
    // so the stand phases and the three ballistic pieces of the slide hand the solid pawn over exactly.
    const pawnDur = end - 0.045;
    const land = first + slide;
    const sAt = (t: number) => smooth((t - first) / slide);
    const liftAt = (t: number) => rise * 4 * sAt(t) * (1 - sAt(t));
    const xAt = (t: number) => (startX + travel * sAt(t)) * open(t);
    const pawnSize = (t: number) => h * smooth(t / 0.105) * smooth((pawnDur - t) / 0.21);
    const standOn = (t: number) => (t < first || t > land ? 1 : 0);
    const SQUASH = Math.sqrt(0.75);
    const lookGravity = fx.look.gravity;
    const lookWind = fx.look.wind;
    const ratio = ARC_REF / slide;
    // The same drawn pawn as the 2D fallback: the exact original position, size and look on hosts without solids.
    const pawnFallback = (at: number, dur: number, moving: boolean) => ({
      shape: echoPawn,
      spec: {
        name: 'pawn', at, dur,
        pos: (u: number): [number, number] => {
          const t = at + u * dur;
          return [xAt(t), 0.857 * (moving ? h : pawnSize(t)) + liftAt(t)];
        },
        size: (u: number) => (moving ? h : pawnSize(at + u * dur) * standOn(at + u * dur)),
        color: 'primary' as const, color2: 'secondary' as const, color3: 'core' as const,
        p: { gleam: glint, rim, hollow: 0 }, glow: 0.06,
      },
    });

    for (const echo of [false, true]) {
      const at = echo ? lag : 0;
      const landAt = first + at + slide;
      const dur = echo ? last + 0.13 - at : pawnDur;
      const progress = (u: number) => smooth((u * dur - first) / slide);
      const height = (u: number) => h * smooth(u * dur / 0.105) * smooth((1 - u) * dur / (echo ? 0.115 : 0.21));
      const pulse = Math.min(0.32, end - landAt + 0.035);
      const footing = (u: number) => tile * open(landAt - 0.035 + u * pulse);
      fx.shape(ring, {
        name: 'landing', at: landAt - 0.035, dur: pulse, space: 'ground',
        pos: (u: number): [number, number, number] => [footing(u), 0, 0.02], color: echo ? 'accent' : 'core', color2: 'primary',
        size: [u => footing(u) * 0.95, u => footing(u) * depth * 1.02], glow: 0.36,
        p: { radius: u => 0.345 + 0.4 * (1 - (1 - u) ** 3), width: u => 0.14 * (1 - u) },
        alpha: u => 1 - u * u,
      });
      if (echo) {
        // The hollow afterimage stands as an upright plate in the pawn's plane of travel at depth zero:
        // its drawn outline is exact in 2D and it turns with the scene in 3D rather than facing the camera.
        fx.shape(echoPawn, {
          name: 'echo', at, dur,
          pos: (u: number): [number, number, number] => {
            const s = progress(u);
            const boardScale = open(at + u * dur);
            return [(startX + travel * s) * boardScale, 0.857 * height(u) + rise * 4 * s * (1 - s), 0];
          },
          facing: 'upright',
          size: height, color: 'accent', color2: 'secondary', color3: 'core',
          p: { gleam: glint, rim, hollow: 1 }, glow: 0.52,
          alpha: !flat ? 0.83 : 1,
        });
      } else {
        // Standing solid pawn: on the start square while the board opens, on the landing square after the move.
        fx.mesh({
          name: 'pawn', at: 0, dur: pawnDur, geometry: PAWN_SOLID,
          pos: [0, 0, 0], radius: (u: number) => xAt(u * pawnDur),
          size: (u: number) => pawnSize(u * pawnDur) * standOn(u * pawnDur),
          color: 'primary', color2: 'secondary', color3: 'core', rim: 0.45, emissive: 0.06,
          fallback: pawnFallback(0, pawnDur, false),
        });
        // The move: solid lathe pieces carrying the pawn through its slide and lifted arc.
        for (const seg of ARC_SEGMENTS) {
          const segAt = first + seg.a0 * slide;
          const segDur = (seg.a1 - seg.a0) * slide;
          const base = 4 * smooth(seg.a0) * (1 - smooth(seg.a0));
          const dSpec = seg.d * ratio;
          const v3 = (rise / SQUASH) * seg.v * ratio;
          const g3 = (rise / SQUASH) * seg.g * ratio * ratio;
          const oz = (rise / SQUASH) * base;
          const ballistic = lookGravity !== 0;
          const windOn = ballistic && (v3 !== 0 || g3 !== 0) ? lookWind : 0;
          fx.mesh({
            name: 'pawn', at: segAt, dur: segDur, geometry: PAWN_SOLID,
            pos: [0, 0, ballistic ? oz : 0],
            radius: (u: number) => {
              const t = segAt + u * segDur;
              const x = xAt(t);
              if (!ballistic) {
                // With gravity switched off (a top-down game) the arc rides the flat view's depth axis:
                // half of world depth projects to screen height, so the drawn lift stays exact.
                return Math.hypot(x, 2 * liftAt(t));
              }
              const age = u * segDur;
              const accel = dSpec > 0.0001 ? (age - (1 - Math.exp(-dSpec * age)) / dSpec) / dSpec : age * age * 0.5;
              return x - windOn * accel;
            },
            rot: (u: number) => {
              if (ballistic) return 0;
              const t = segAt + u * segDur;
              return Math.atan2(2 * liftAt(t), xAt(t));
            },
            lift: ballistic ? v3 : 0,
            gravity: ballistic ? -g3 / lookGravity : 0,
            drag: ballistic ? dSpec : 0,
            size: h,
            color: 'primary', color2: 'secondary', color3: 'core', rim: 0.45, emissive: 0.06,
            fallback: pawnFallback(segAt, segDur, true),
          });
        }
      }
      fx.sound('hit', { at: landAt, volume: echo ? 0.16 : 0.37, pitch: echo ? 1.84 : 1.48 });
    }
  },
});
