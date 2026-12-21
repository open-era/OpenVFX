import { defineEffect, keys, type Role, type ShapeSpec, type Vec2 } from '../../core/index.ts';
import { copperCatch, copperFlecks, copperRound } from '../../shapes/copper-disc-flash.ts';

const flight = 0.96;
const apex = flight / 2;
// Flat hosts draw an upright solid with its height foreshortened by cos 30° (0.866). Dividing the arc's height by
// that factor keeps the coin's flat 2D centre exactly on the drawn disc's path, while the solid arcs in real space.
const FLAT_RISE = 1 / Math.sqrt(0.75);
// The thrown disc in local units, as the painted shader draws it: outer radius 0.83 of the shape size, a rolled
// lip, a recessed inner ring and a plain centre face.
const DISC_R = 0.83;
const CENTRE_R = 0.5;
const MID_INNER = 0.495;
const CENTRE_DEPTH = 0.26;
const MID_DEPTH = 0.28;
const LIP_DEPTH = 0.32;
const ROUND = 28;

/** Closed round outline of `n` points for an extruded solid. */
function circleOutline(n: number, r: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** A flat ring as a simple outline: outer arc, a hairline slit, then the inner arc back. */
function ringOutline(outer: number, inner: number, n: number): Vec2[] {
  const gap = 0.012;
  const a0 = -Math.PI / 2 + gap / 2;
  const sweep = Math.PI * 2 - gap;
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([Math.cos(a) * outer, Math.sin(a) * outer]);
  }
  for (let i = n; i >= 0; i -= 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([Math.cos(a) * inner, Math.sin(a) * inner]);
  }
  return pts;
}

const CENTRE_SOLID = { kind: 'extrude' as const, outline: circleOutline(ROUND, CENTRE_R), depth: CENTRE_DEPTH, bevel: 0.02 };

function toss(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, height, flips, rim, reach, sparkCount, glintTime } = fx.p as Record<'radius' | 'height' | 'flips' | 'rim' | 'reach' | 'sparkCount' | 'glintTime', number>;
  const k = Math.sqrt(fx.intensity);
  const travel = calm ? 0.1 : 1;
  const top = calm ? height * 0.72 : height;
  const tilt = fx.rand.range(-0.28, 0.28);
  const y = (u: number) => top - height * travel * (2 * u - 1) ** 2;
  const turn = (u: number) => (u - 0.5) * 2 * Math.PI * flips * travel;
  const roll = (u: number) => tilt + (u - 0.5) * 0.54 * travel;
  const open = keys([0, 0], [0.1, 0.9], [0.21, 1], [0.76, 1], [0.91, 0.55], [1, 0]);
  const size = (u: number) => radius * k * open(u);
  const warm = !fx.recoloured('disc');
  const lit: Role = warm ? 'gold' : 'primary';
  const shade: Role = warm ? 'bad' : 'secondary';
  const glint: Role = warm ? 'core' : 'accent';
  const polish = (u: number) => Math.max(0, 1 - Math.abs(u - 0.5) * flight * 2 / glintTime);

  // The drawn copper disc, still the Canvas 2D picture: the same card, flip, lip and travelling shine as before.
  const painted: ShapeSpec = {
    dur: flight, pos: (u: number): [number, number] => [0, y(u)], size, rot: roll,
    color: lit, color2: shade, color3: glint, glow: 0,
    p: { turn, lip: rim, polish },
  };

  // The copper disc is a solid coin: a plain centre face, a recessed inner ring and a raised rolled lip round it,
  // the lip width set by the rim parameter. Its axis starts in the depth plane facing the viewer and spins about the
  // vertical axis as it arcs, rolling in its own plane, so it reads as a real coin in space at every angle.
  const grav = fx.look.gravity;
  const rise = FLAT_RISE * (grav === 0 ? top : calm ? 0.62 * height : 0);
  const lift = grav === 0 ? 0 : (FLAT_RISE * 4 * height * travel) / flight;
  const gravity = grav === 0 ? 0 : (FLAT_RISE * 8 * height * travel) / (flight * flight * grav);
  const lipInner = Math.max(0.05, DISC_R - rim);
  const lipSolid = { kind: 'extrude' as const, outline: ringOutline(DISC_R, lipInner, ROUND), depth: LIP_DEPTH };
  const midSolid = { kind: 'extrude' as const, outline: ringOutline(Math.min(DISC_R, lipInner + 0.02), MID_INNER, ROUND), depth: MID_DEPTH };
  const coin = {
    name: 'disc', dur: flight, pos: [0, 0, rise] as [number, number, number], size, rot: turn, tilt: roll,
    lift, gravity, variation: 0,
    fallback: { shape: copperRound, spec: painted },
  };
  // Drawn widest first: in flat hosts the centre covers the inner edge of the mid ring and the mid ring covers the
  // inner edge of the lip, while in three.js the solid steps depth-test against each other.
  // A wider lip catches more rim light and glows a little more along its rolled edge.
  fx.mesh({ ...coin, geometry: lipSolid, color: shade, color2: lit, color3: glint, rim: 0.55 + 0.9 * rim, emissive: 0.1 + 0.7 * rim });
  fx.mesh({ ...coin, geometry: midSolid, color: glint, color2: lit, color3: glint, rim: 0.62, emissive: 0.26 });
  fx.mesh({ ...coin, geometry: CENTRE_SOLID, color: lit, color2: shade, color3: glint, rim: 0.68, emissive: 0.22 });

  // The catch rides the upper-left lip; it peaks just as the face opens flat. It stands on the coin's face plane,
  // a little in front of the solid, so the flat view keeps its exact x/y and the spatial view places it on the lip.
  const a = tilt + 2.36;
  const x = radius * k * 0.72 * Math.cos(a);
  const high = top + radius * k * 0.72 * Math.sin(a);
  const gleam = keys([0, 0], [0.23, 0.35], [0.4, 1], [0.57, 0.72], [0.79, 0.24], [1, 0]);
  const faceZ = 0.23 * radius * k;
  fx.shape(copperCatch, {
    name: 'flash', at: apex - glintTime * 0.4, dur: glintTime,
    pos: (u: number): [number, number, number] => {
      const t = 0.5 + (u - 0.4) * glintTime / flight;
      const angle = tilt + (t - 0.5) * 0.54 * travel;
      const localX = -0.51 * radius * k;
      const localY = radius * k * (0.51 * Math.abs(Math.cos(turn(t))) + 0.105 * Math.abs(Math.sin(turn(t))));
      return [localX * Math.cos(angle) - localY * Math.sin(angle), y(t) + localX * Math.sin(angle) + localY * Math.cos(angle), faceZ];
    },
    size: u => reach * k * gleam(u) * (calm ? 0.56 : 1), rot: u => tilt + 0.12 + u * 0.28 * travel,
    color: 'core', color2: 'primary', glow: 0.75, p: { weight: 0.32 },
    facing: 'upright',
  });
  const count = Math.ceil(sparkCount * k * (calm ? 0.4 : 1));
  const fleckZ = 0.25 * radius * k;
  for (let first = 0; first < count; first += 6) {
    fx.shape(copperFlecks, {
      name: 'flecks', at: apex - 0.02, dur: 0.37, pos: (): [number, number, number] => [x, high, fleckZ],
      size: k * (calm ? 0.54 : 1), p: { first, total: count, angle: a },
      color: fx.recoloured('flecks') ? 'accent' : 'gold', color2: 'core', glow: 0.65,
      facing: 'upright',
    });
  }
  fx.signal('apex', apex);
  fx.sound('coin', { at: apex });
}

export default defineEffect({
  id: 'pickup.copper-disc-flash',
  title: 'Copper disc flash',
  category: 'pickup',
  use: 'Play at a coin toss or pickup point to flip a copper disc and flash its rim at the top of the arc.',
  find: {
    en: ['copper disc flash apex', 'tossed copper coin glint', 'flipping penny catches the light', 'metal token sparkle at peak'],
    zh: ['铜片在最高点闪光', '抛铜币', '硬币翻转反光', '金属圆片闪亮'],
  },
  events: ['pickup.coin'],
  timing: 'once', duration: 1.04,
  center: [0, 1.05], extent: 1.8, extentMax: 2.55,
  kind: 'glints', objects: ['disc'],
  params: {
    radius: { default: 0.62, min: 0.4, max: 0.83, about: 'Size of the turning metal blank.' },
    height: { default: 1.55, min: 0.85, max: 2.05, about: 'Height of the apex above the toss point.' },
    flips: { default: 1.3, min: 0.55, max: 2.1, about: 'Number of turns over the flight, always face-on at the peak.' },
    rim: { default: 0.15, min: 0.08, max: 0.29, about: 'Width of the raised lip around the recessed face.' },
    reach: { default: 0.88, min: 0.48, max: 1.16, about: 'Length of the four reflected rays.' },
    glintTime: { default: 0.32, min: 0.2, max: 0.46, about: 'Seconds the rim catches the light.' },
    sparkCount: { default: 9, min: 3, max: 18, about: 'Number of bright flecks shed from the lip.' },
  },
  variants: {
    penny: { about: 'A small quick flip with only a few sparks for loose change.', scale: 0.72, speed: 1.35, params: { sparkCount: 4, rim: 0.1, reach: 0.58 } },
    silver: { about: 'A broad silver medal turns slowly and holds the reflection.', colors: ['#b2d3eb', '#405977', '#e4fbff'], params: { radius: 0.79, flips: 0.64, glintTime: 0.45 } },
    jackpot: { about: 'A high double flip throws a long star and a shower of gilded sparks.', colors: ['#ffb325', '#ad4414', '#fff29d'], params: { height: 1.96, flips: 2, reach: 1.1, sparkCount: 18 } },
  },
  build(fx) { toss(fx, false); },
  reduced(fx) { toss(fx, true); },
});
