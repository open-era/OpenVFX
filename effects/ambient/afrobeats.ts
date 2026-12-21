import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/index.ts';
import { brassHornLeftMesh, brassHornRightMesh, brassSection } from '../../shapes/ambient-brass.ts';

/** One phrase and its answer. 2 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 2;
const RELEASE = 0.5;
/** Seconds into the period of the first stab. */
const FIRST = 0.12;
/** Half-size of each section's square, in units, and how far its bells stand ahead of its centre (the shape's own `mouth`). */
const ROOM = 2.8;
const MOUTH = 0.6;
/** Seconds a ribbon takes to leave the horn and to wind itself up again. */
const FLY = 0.42;
const FURL = 0.56;
/** How long a stab's light lasts: a short attack and a decay. */
const ATTACK = 0.025;
const DECAY = 0.13;
const STABS = 3;
const MAX_HORNS = 4;
const STAGE_HEIGHT = 1.8;
const STAGE_INSET = STAGE_HEIGHT * (2 - Math.sqrt(3));
const insetAt = (y: number): number => (STAGE_HEIGHT + y) * (2 - Math.sqrt(3));

/** How lit a horn is `t` seconds after its stab: 0 before, up in a flash, then dying away. */
function stab(t: number): number {
  if (t < 0) return 0;
  if (t < ATTACK) return t / ATTACK;
  return Math.exp(-(t - ATTACK) / DECAY);
}

/** Which horns a stab plays: the lowest, the highest, then all of them. */
function plays(k: number, i: number, n: number): boolean {
  return k === 0 ? i === 0 : k === 1 ? i === n - 1 : true;
}

/**
 * The route a ribbon takes, laid out once: it leaves the bell along its axis, swings across the room toward the
 * other section, then winds up into a curl that turns back toward the section it came from. Built by walking a
 * heading along the path, so the curl joins the leg without a corner, and stored by distance walked, so the ribbon
 * runs at an even pace whatever its length.
 */
function route(from: Vec3, heading: number, span: number, turn: number, curl: number, radius: number, swingZ: number): (s: number) => Vec3 {
  const xs: number[] = [from[0]];
  const ys: number[] = [from[1]];
  const along: number[] = [0];
  let x = from[0];
  let y = from[1];
  let total = 0;
  const walk = (a: number, ds: number): void => {
    x += Math.cos(a) * ds;
    y += Math.sin(a) * ds;
    total += ds;
    xs.push(x);
    ys.push(y);
    along.push(total);
  };
  // The leg: dips a little to the side the curl will turn from, and comes back to the bell's own heading.
  const legSteps = 20;
  const leg = span / 0.93;
  for (let i = 0; i < legSteps; i += 1) walk(heading + turn * 0.35 * Math.sin(((i + 0.5) / legSteps) * Math.PI), leg / legSteps);
  const last = heading;
  // The curl: turns steadily and tightens, so it winds up like a fiddlehead.
  const curlSteps = 36;
  const sweep = curl * Math.PI;
  for (let i = 0; i < curlSteps && sweep > 0; i += 1) {
    const c = (i + 0.5) / curlSteps;
    walk(last - turn * sweep * c, radius * (1 - 0.55 * c) * (sweep / curlSteps));
  }
  const z0 = from[2];
  return (s) => {
    const q = clamp01(s);
    const target = q * total;
    let lo = 0;
    let hi = along.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if ((along[mid] ?? 0) <= target) lo = mid;
      else hi = mid;
    }
    const a = along[lo] ?? 0;
    const b = along[hi] ?? a;
    const f = b > a ? (target - a) / (b - a) : 0;
    const z = z0 + swingZ * Math.sin(q * Math.PI * 1.15) + 0.25 * swingZ * Math.sin(q * Math.PI * 2.5);
    return [(xs[lo] ?? 0) + ((xs[hi] ?? 0) - (xs[lo] ?? 0)) * f, (ys[lo] ?? 0) + ((ys[hi] ?? 0) - (ys[lo] ?? 0)) * f, z];
  };
}

export default defineEffect({
  id: 'ambient.afrobeats',
  title: 'Call and answer brass',
  category: 'ambient',
  kind: 'lamprow',
  objects: ['callers', 'answerers'],
  use: 'A dark room where two brass sections trade a short phrase. Play it in the middle of the room, under the music; set handle.set("energy", n) live to follow how hard the band is playing.',
  find: {
    en: ['afrobeats', 'afrobeat', 'amapiano', 'horn section', 'brass stabs', 'call and answer', 'call and response', 'trumpets', 'band', 'music ambience', 'party', 'club', 'nightclub'],
    zh: ['非洲节拍', '铜管', '号角', '问答', '乐队', '舞厅', '夜店', '音乐氛围'],
  },
  events: ['ambient.fireflies'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 5.2,
  center: [0, STAGE_HEIGHT],
  extentMax: 6,
  params: {
    hornSpacing: { default: 0.75, min: 0.5, max: 0.9, about: 'Distance between the horns of a section, in units: close together is one tight bank of bells, far apart a row.' },
    answerDelay: { default: 0.3, min: 0.12, max: 0.6, about: 'Seconds between each stab and the reply from the other section.' },
    bellAngle: { default: 22, min: -10, max: 40, about: 'How far the bells tilt up toward the room, in degrees; negative tilts them down.' },
    hornCount: { default: 3, min: 2, max: 4, about: 'Horns in each section. Rounded to a whole number.' },
    distance: { default: 2.4, min: 1.6, max: 3.2, about: 'How far each section stands from the middle of the room, in units.' },
    stabGap: { default: 0.24, min: 0.14, max: 0.33, about: 'Seconds between the three stabs of the phrase: the tempo of the line.' },
    reach: { default: 0.7, min: 0.3, max: 1, about: 'How far each answering ribbon travels across the room before it curls, as a share of the way to the other section.' },
    curl: { default: 1.25, min: 0, max: 1.75, about: 'How far the ribbon winds up before it turns back, in half turns: 0 leaves a plain swoosh with no curl.' },
    curlSize: { default: 0.5, min: 0.2, max: 0.9, about: 'Radius where the ribbon\'s curl begins, in units: small is a tight hook, large a wide loop.' },
    ribbonWidth: { default: 1, min: 0.5, max: 2, about: 'Width of the answering ribbons, as a share of the usual width.' },
    sparks: { default: 14, min: 4, max: 36, about: 'Sparks thrown from the bells by each stab.' },
    flare: { default: 1.3, min: 0.6, max: 1.8, about: 'How far the cone of light from a lit bell reaches, in units.' },
  },
  variants: {
    courtFlashes: {
      about: 'A blue flash lights one side of the court and an orange flash answers on the other.',
      colors: ['#0086ff', '#ffc157', '#ff4800', '#423952'],
      params: { distance: 2.65, stabGap: 0.14, answerDelay: 0.12, bellAngle: 0, hornSpacing: 0.5, hornCount: 2, sparks: 22, reach: 0.3, curl: 0, ribbonWidth: 0.8 }, speed: 1.8,
      parts: { callers: { off: true }, answerers: { off: true }, sparks: { size: 2 } },
    },
    golden: {
      about: 'Warm old-school brass: honey gold and amber light with a pale lemon heart.',
      colors: ['#ffb21f', '#e8600a', '#ffd966', '#fff2b8'],
    },
    midnight: {
      about: 'A club after midnight: cold cyan and magenta light with a bright yellow flash.',
      colors: ['#34e5ff', '#ff2fd6', '#8a5cff', '#fff58a'], params: { flare: 1.6, bellAngle: 32 },
    },
    bigBand: {
      about: 'Four horns a side, bells tilted high, wide ribbons that curl far and a lot of sparks.',
      params: { hornCount: 4, hornSpacing: 0.8, bellAngle: 34, reach: 0.95, curl: 1.6, curlSize: 0.8, ribbonWidth: 1.5, sparks: 28 },
    },
    duet: {
      about: 'Two horns a side, level bells and a quick reply: a plain trade with a small curl.',
      params: { hornCount: 2, hornSpacing: 0.8, bellAngle: 0, answerDelay: 0.16, curl: 0.7, curlSize: 0.3, sparks: 8 },
    },
    smooth: {
      about: 'A slow, silky line: no sparks, only the horns, their light and long unhurried ribbons.',
      params: { stabGap: 0.33, answerDelay: 0.5, curl: 1.75, ribbonWidth: 1.4 }, parts: { sparks: { off: true } }, speed: 0.85,
    },
  },
  source: 'afrobeats/call-and-answer-brass',
  build(fx) {
    const { hornSpacing, answerDelay, distance, stabGap, reach, curl, curlSize, ribbonWidth, flare, hornCount, bellAngle, sparks: sparkParam } = fx.p as Record<'hornSpacing' | 'answerDelay' | 'bellAngle' | 'hornCount' | 'distance' | 'stabGap' | 'reach' | 'curl' | 'curlSize' | 'ribbonWidth' | 'sparks' | 'flare', number>;
    const n = Math.max(2, Math.min(MAX_HORNS, Math.round(hornCount)));
    const tilt = (bellAngle * Math.PI) / 180;
    const chunk = fx.look.chunk;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const hornY = (i: number): number => (i - (n - 1) / 2) * hornSpacing;
    const phaseZ = (fx.rand.next() - 0.5) * 0.25;

    // The stabs of the call, and of the answer: the same line, a reply later.
    const call: number[] = [];
    const answer: number[] = [];
    for (let k = 0; k < STABS; k += 1) {
      call.push(FIRST + k * stabGap);
      answer.push(FIRST + k * stabGap + answerDelay);
    }
    // How hard the band is playing, set live by the game: 1 is the usual, more throws light further.
    const energy = (): number => 0.4 + 0.6 * Math.max(0, Math.min(1.5, fx.input('energy', 1)));
    const lit = (times: readonly number[], i: number) => (u: number): number => {
      let v = 0;
      for (let k = 0; k < STABS; k += 1) if (plays(k, i, n)) v = Math.max(v, stab(u * PERIOD - (times[k] ?? 0)));
      return Math.min(1, v * energy());
    };
    const wholeSection = (times: readonly number[]) => (u: number): number => {
      let v = 0;
      for (let i = 0; i < n; i += 1) v = Math.max(v, lit(times, i)(u));
      return v;
    };
    const shut = flat
      ? { p: { shrink: keys([0, 1], [0.6, 0]) }, alpha: keys([0, 1], [0.6, 1], [0.64, 0]) }
      : { alpha: keys([0, 1], [0.8, 0]), p: { shrink: keys([0, 1], [0.7, 0]) } };

    // ---- the two sections: solid 3D hollow flared brass horns with glowing cones and bell lips on the centre plane
    const section = (name: string, side: 1 | -1, times: readonly number[], paint: Role): void => {
      const mouthX = -side * distance + side * MOUTH;
      const geometry = side > 0 ? brassHornRightMesh : brassHornLeftMesh;
      for (let i = 0; i < n; i += 1) {
        const y = hornY(i);
        const hLit = lit(times, i);
        fx.mesh({
          name,
          pos: [mouthX, insetAt(y), STAGE_HEIGHT + y],
          rot: 0,
          tilt: side > 0 ? -tilt : tilt,
          variation: 0,
          size: (u) => 1 + 0.08 * hLit(u),
          color: paint,
          color2: 'secondary',
          color3: 'core',
          alpha: flat ? 1 : (u) => 0.78 + 0.22 * hLit(u),
          rim: 0.72,
          emissive: flat ? 0.14 : 0.28,
          geometry,
          fallback: 'none',
          close: flat
            ? { size: keys([0, 1], [0.6, 0]) }
            : { size: keys([0, 1], [0.7, 0]), alpha: keys([0, 1], [0.8, 0]) },
        });
      }
      fx.shape(brassSection, {
        name, pos: [-side * distance, STAGE_HEIGHT, -STAGE_INSET], facing: 'upright', size: ROOM, color: paint, color2: 'core', color3: 'secondary', glow: 0.7, close: shut,
        p: {
          face: side, tilt, count: n, spacing: hornSpacing, bell: 0.3, reach: flare,
          l0: lit(times, 0), l1: lit(times, 1), l2: lit(times, 2), l3: lit(times, 3),
        },
      });
    };
    section('callers', 1, call, 'primary');
    section('answerers', -1, answer, 'accent');

    // ---- sparks thrown from the bells of both sections with 3D depthOffset (safe in 2D WebGL2 and fanned in 3D)
    const burst = (name: string, side: 1 | -1, times: readonly number[], paint: Role): void => {
      const mouthX = -side * distance + side * MOUTH;
      const emit = Math.max(0.04, 2 * stabGap + 0.04);
      const count = Math.round(sparkParam * 3.7 * fx.intensity);
      fx.sprites({
        name, at: times[0] ?? 0, dur: PERIOD, sprite: 'spark', count, emit, life: [0.22, 0.5],
        from: { shape: 'line', from: [mouthX, STAGE_HEIGHT + hornY(0)], to: [mouthX, STAGE_HEIGHT + hornY(n - 1)] },
        depthOffset: (p) => -STAGE_INSET + (p.r[3]! - 0.5) * 1.6 * (0.15 + p.u),
        dir: side > 0 ? tilt : Math.PI - tilt, spread: 0.7, speed: [2.6, 7.5], drag: 3.2, gravity: 2.2,
        size: [0.07, 0.13], aspect: [2, 4], sizeOver: flat || pix ? keys([0, 1], [0.8, 1], [1, 0]) : keys([0, 1], [1, 0.2]),
        alphaOver: flat || pix ? undefined : keys([0, 1], [0.6, 0.8], [1, 0]), color: ['core', paint, paint], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
      });
    };
    burst('sparks', 1, call, 'primary');
    burst('sparks', -1, answer, 'accent');

    // ---- the answers: each one a 3D ribbon that leaves a bell, swings in depth across the room and curls back
    // toward the section that played it. The three stabs take turns at curling up/down and forward/back.
    for (let k = 0; k < STABS; k += 1) {
      const at = answer[k] ?? 0;
      const y = k === 0 ? hornY(0) : k === 1 ? hornY(n - 1) : 0;
      const turn = k === 1 ? -1 : 1;
      const big = k === STABS - 1 ? 1.35 : 1;
      const span = reach * (2 * distance - 2 * MOUTH);
      const start: Vec3 = [distance - MOUTH, STAGE_HEIGHT + y, -insetAt(y)];
      const swingZ = (k === 0 ? 1.35 : k === 1 ? -1.35 : 1.05) * reach + phaseZ;
      const path = route(start, Math.PI - tilt, span, turn, curl, curlSize * big, swingZ);
      const width = 0.3 * ribbonWidth * big * chunk ** 0.5;
      fx.ribbon({
        name: 'ribbon', at, dur: PERIOD, segments: 48,
        // The path never changes over time; the head runs out along it and the tail follows it in.
        path: (s) => path(s),
        head: (u) => ease.outCubic(clamp01((u * PERIOD) / FLY)),
        tail: (u) => ease.inOut(clamp01((u * PERIOD - 0.1) / (FURL - 0.1))),
        width: (u) => width * keys([0, 0], [0.05, 1], [FURL / PERIOD, 1], [(FURL + 0.04) / PERIOD, 0], [1, 0])(u) * (0.75 + 0.25 * energy()),
        alpha: keys([0, 1], [FURL / PERIOD, 1], [(FURL + 0.04) / PERIOD, 0], [1, 0]),
        color: ['core', 'accent', 'secondary'], glow: 1,
        close: flat
          ? { size: keys([0, 1], [0.6, 0]), alpha: keys([0, 1], [0.58, 1], [0.62, 0]) }
          : { size: keys([0, 1], [0.6, 0]), alpha: keys([0, 1], [0.7, 0]) },
      });
    }

    // ---- the light each section throws on the room, flaring with its stabs
    fx.light({ name: 'light', pos: [-distance, STAGE_HEIGHT], color: 'primary', intensity: (u) => 1.6 * wholeSection(call)(u), radius: 3.2, close: { alpha: keys([0, 1], [0.8, 0]) } });
    fx.light({ name: 'light', pos: [distance, STAGE_HEIGHT], color: 'accent', intensity: (u) => 1.6 * wholeSection(answer)(u), radius: 3.2, close: { alpha: keys([0, 1], [0.8, 0]) } });

    fx.sound('sweep', { volume: 0.4 });
  },
});
