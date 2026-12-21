import { clamp01, defineEffect, ease, fade, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { armAxisUv, armRadiusUv, armSkin } from '../../shapes/cable-coil-arm.ts';

type Params = 'turns' | 'girth' | 'coilSpan' | 'cableWidth' | 'pulseSpeed' | 'sparks' | 'armBulk';

/** Depth of the arm as a share of its radius: how far the cable swings out in front and behind the skin. */
const DEPTH = 0.62;
/** Slope of the arm's centre line in the shape's uv (the shape tilts slightly down toward the hand). */
const SLOPE = -0.055 / 1.12;
/** Half-size of the square arm quad in effect units at armBulk 1 and intensity 1. */
const QUAD = 2.2;

const smooth = (q: number): number => q * q * (3 - 2 * q);

/**
 * One point of the cable around the forearm, in effect units.
 * `x` is the position along the arm in the arm shape's uv (-0.70 elbow to 0.42 wrist), `ang` the angle round the
 * forearm (0 at the top, PI/2 at the near side), `S` the quad half-size. The tangent of the arm's centre line is
 * (1, SLOPE) and its normal (-SLOPE, 1); depth slides the point along the tangent so the near side reads in front.
 */
function coilPoint(x: number, ang: number, bulge: number, S: number): Vec2 {
  // Each turn slants a little along the arm so the cable reads as a continuous winding rather than plain rings.
  const xs = x + 0.085 * Math.sin(ang);
  const r = armRadiusUv(xs) * bulge * 0.94;
  const ax = xs - SLOPE * r * Math.cos(ang) + r * DEPTH * Math.sin(ang);
  const ay = armAxisUv(xs) + r * Math.cos(ang) + SLOPE * r * DEPTH * Math.sin(ang);
  return [ax * S, ay * S];
}

function wrap(fx: Fx<Params>, calm: boolean): void {
  const { turns, girth, coilSpan, cableWidth, pulseSpeed, sparks, armBulk } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const own = (part: string): boolean => fx.recoloured(part, true);
  const count = Math.max(2, Math.round(turns));
  const phase = fx.rand.range(0, TAU);
  const S = QUAD * k * (0.9 + 0.1 * armBulk);

  // The turns run along the forearm (uv from the elbow -0.70 to the wrist 0.42), centred a little toward the wrist.
  const length = lerp(0.44, 1.0, clamp01(coilSpan - 0.5)) + 0.04 * clamp01(girth - 0.5);
  const mid = -0.10;
  const xStart = mid - length * 0.5;
  const xEnd = mid + length * 0.5;
  const halfW = cableWidth * 0.5 * S * (1.0 + 0.5 * clamp01(girth - 0.5)) * (pix ? 1.15 : flat ? 1.08 : 1);
  const settle = (u: number): number => ease.outCubic(clamp01(u / 0.38));
  // Everything draws in over the first fifth and is gone before the last frame, so nothing pops at the end.
  const out = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.66) / 0.2));
  const live = (u: number): number => clamp01(u / 0.08) * out(u);
  // The coil starts loose (wider than the arm) and cinches tight onto the skin as it winds.
  const hug = (u: number): number => 1 + (1 - settle(u)) * 0.30 + 0.045 * Math.sin(phase) * (1 - settle(u) * 0.7);
  const speed = calm ? 0 : pulseSpeed;

  // 1. The forearm prop.
  fx.shape(armSkin, {
    name: 'arm', dur: fx.duration, size: (u) => QUAD * k * (0.9 + 0.1 * armBulk) * (0.3 + 0.7 * ease.outCubic(clamp01(u / 0.1))) * (0.25 + 0.75 * out(u)),
    color: own('arm') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent', glow: 0,
  });

  const turnX = (i: number): number => (count === 1 ? mid : lerp(xStart, xEnd, i / (count - 1)));

  // 2. The cable: each turn is a far arc that fades into the arm's edge behind it, then a near arc laid over the
  //    arm from edge to edge, so the cable reads as wound round the limb. The pulse chases round the near arc.
  const segments = 12;
  for (let i = 0; i < count; i++) {
    const x = turnX(i);
    const backLabel = 'coilBack';
    fx.ribbon({
      name: backLabel, dur: fx.duration, alpha: out,
      path: (s, u): Vec2 => coilPoint(x, lerp(Math.PI * 0.92, TAU - Math.PI * 0.92 + Math.PI * 2, s), hug(u), S),
      head: (u) => ease.outCubic(clamp01(u / 0.22)),
      tail: 0,
      width: (u) => halfW * 0.72 * (0.72 + 0.28 * settle(u)) * (flat ? 0.92 : 1),
      taper: (q) => Math.sin(Math.PI * q) ** 0.55,
      color: own(backLabel) ? ['secondary', 'primary'] : ['secondary', 'secondary'],
      glow: soft ? 0.22 : 0,
      segments,
    });
    const frontLabel = 'coil';
    fx.ribbon({
      name: frontLabel, dur: fx.duration, alpha: out,
      path: (s, u): Vec2 => coilPoint(x, lerp(-0.02, Math.PI + 0.02, s), hug(u), S),
      head: (u) => ease.outCubic(clamp01(u / 0.2)),
      tail: 0,
      width: (u) => halfW * (0.70 + 0.30 * settle(u)) * (flat ? 0.94 : 1),
      taper: (q) => 0.78 + 0.22 * Math.sin(Math.PI * q),
      color: own(frontLabel) ? ['primary', 'accent'] : ['primary', 'secondary'],
      glow: soft ? 0.62 : 0,
      segments,
    });
  }

  // 3. The charge pulse: a bright bead chasing round the front of each turn, at the pulse speed.
  if (speed > 0.01) {
    const pulseLabel = 'pulse';
    for (let i = 0; i < count; i++) {
      const x = turnX(i);
      const off = (((i / count) + phase / TAU) % 1 + 1) % 1;
      fx.ribbon({
        name: pulseLabel, dur: fx.duration, alpha: out,
        path: (s, u): Vec2 => coilPoint(x, lerp(-0.02, Math.PI + 0.02, s), hug(u), S),
        head: (u) => clamp01(off + u * speed - 0.06),
        tail: (u) => clamp01(off + u * speed - 0.26),
        width: (u) => halfW * 0.40 * settle(u),
        taper: (q) => Math.sin(Math.PI * q) ** 0.7,
        color: own(pulseLabel) ? ['primary', 'accent'] : ['accent', 'core'],
        glow: soft ? 0.5 : 0.1,
        segments: 8,
      });
    }
  }

  // 4. Loose cable leads at both ends of the coil, trailing off the wrist and back toward the elbow.
  const tailLabel = 'tails';
  for (const dir of [-1, 1] as const) {
    fx.ribbon({
      name: tailLabel, dur: fx.duration, alpha: out,
      path: (s, u): Vec2 => {
        const x0 = dir < 0 ? xStart : xEnd;
        const len = (0.30 + 0.22 * clamp01(coilSpan - 0.5)) * S;
        const p0 = coilPoint(x0, dir < 0 ? 0.25 : Math.PI - 0.25, hug(u), S);
        const sway = calm ? 0 : 0.06 * S * Math.sin(TAU * (u * 1.5 + s * 1.2) + phase + dir);
        const lift = dir * s * len;
        const bend = lerp(0.30, -0.10, s) * dir * S * 0.42;
        return [p0[0] + lift, p0[1] + bend + sway * s];
      },
      head: (u) => ease.outCubic(clamp01((u - 0.04) / 0.40)),
      tail: 0,
      width: (u) => halfW * 0.88,
      taper: (q) => lerp(1.0, 0.42, q),
      color: own(tailLabel) ? ['primary', 'secondary'] : ['accent', 'secondary'],
      glow: soft ? 0.55 : 0,
      segments: 10,
    });
  }

  // 5. Charged glints popping off the turns as the coil tightens and holds.
  const glintsLabel = 'glints';
  fx.sprites({
    name: glintsLabel, dur: fx.duration * 0.8, loop: false,
    sprite: 'flare', rate: count * 2.4 * (calm ? 0.4 : 1),
    life: [0.26, 0.48],
    from: { shape: 'box', w: length * S * 0.86, h: 0.06 * S, at: [mid * S, (armAxisUv(mid) + 0.08) * S] },
    dir: Math.PI * 0.5, spread: 3.4, speed: [0.32 * S, 1.05 * S], gravity: 0, drag: 1.6,
    size: [0.035 * S, 0.07 * S],
    sizeOver: keys([0, 0.2], [0.24, 1], [0.7, 0.8], [1, 0]),
    rot: [-0.4, 0.4], spin: calm ? 0 : [-2.4, 2.4],
    alphaOver: fade(0.08, 0.4),
    color: own(glintsLabel) ? ['primary', 'core'] : onDark ? ['core', 'accent'] : ['accent', 'core'],
    glow: 1,
  });

  // 6. Sparks thrown off as the turns cinch tight.
  if (sparks > 0) {
    const sparksLabel = 'sparks';
    fx.sprites({
      name: sparksLabel, at: 0.06, emit: 0.34, dur: Math.min(fx.duration * 0.6, 0.72), loop: false,
      sprite: 'spark', count: Math.max(4, Math.round(sparks * 1.7)) * (calm ? 0.45 : 1),
      life: [0.2, 0.38],
      from: { shape: 'box', w: length * S * 0.8, h: 0.3 * S, at: [mid * S, armAxisUv(mid) * S] },
      spread: TAU, speed: [0.9 * S, 2.35 * S],
      gravity: 6.5, drag: 2.4,
      size: [0.034, 0.058],
      aspect: pix ? [1, 1.3] : soft ? [1.8, 3.2] : [1.2, 1.9],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.8], [0.2, 1], [0.7, 0.75], [1, 0]) : fall(0.3),
      alphaOver: pix ? undefined : fade(0.05, 0.4),
      color: own(sparksLabel) ? ['primary', 'secondary'] : onDark ? ['core', 'primary', 'secondary'] : ['primary', 'secondary', 'accent'],
      glow: 1,
    });
  }

  fx.light({
    name: 'coil', at: 0.06, dur: fx.duration, pos: [mid * S, armAxisUv(mid) * S], color: 'accent',
    intensity: keys([0, 0], [0.22, 0.9], [0.66, 0.6], [0.8, 0], [1, 0]), radius: S * (length + 0.6),
  });
  fx.sound('zap', { at: 0.08, volume: 0.4, pitch: 1.2 });
  fx.sound('hum', { at: 0.12, volume: 0.22, pitch: 0.92 });
}

export default defineEffect({
  id: 'tech.cable-coil-arm',
  title: 'Glowing cable coiling around arm',
  category: 'tech',
  kind: 'cord',
  objects: ['arm'],
  use: 'Centre on a forearm as a glowing cable winds round it in charged turns; turn off the arm to lay the coil over existing limb art.',
  find: {
    en: ['glowing cable coiling around arm', 'glowing wire wrapping forearm', 'energy cable winding round arm', 'charged coil on wrist', 'luminous cord spiral on arm'],
    zh: ['发光电缆缠绕手臂', '电线绕臂', '能量线缆缠住前臂', '发光线圈环臂', '手臂上的发光螺旋线'],
  },
  events: ['pickup.item', 'charge.release', 'shield.hit'],
  timing: 'once',
  duration: 1.6,
  extent: 2.3,
  extentMax: 3.2,
  elemental: true,
  params: {
    turns: { default: 6, min: 3, max: 10, about: 'Number of cable turns wound along the forearm; rounded to a whole number.' },
    girth: { default: 0.72, min: 0.5, max: 1, about: 'Thickness of the cable: a thin lead at 0.5 to a heavy power cable at 1.' },
    coilSpan: { default: 0.62, min: 0.5, max: 1, about: 'Share of the forearm length the coil covers, from a band near the wrist to elbow to wrist.' },
    cableWidth: { default: 0.115, min: 0.06, max: 0.18, about: 'Width of the cable band in effect units.' },
    pulseSpeed: { default: 1.1, min: 0.35, max: 2, about: 'Whole charge pulses that chase round the coil per play: 0.35 is a slow glow, 2 a quick chase.' },
    sparks: { default: 8, min: 0, max: 18, about: 'Sparks thrown off as the turns cinch tight; 0 for none.' },
    armBulk: { default: 1, min: 0.85, max: 1.2, about: 'Scale of the arm and its wrapped coil together.' },
  },
  variants: {
    thinCharge: { about: 'A slim bright wire with many tight turns and fast pulses for a light contact charge.', colors: ['#4fe3ff', '#1d3f9c', '#ff5db1', '#fff6e6'], params: { turns: 9, girth: 0.5, cableWidth: 0.07, pulseSpeed: 1.9, sparks: 14 } },
    heavyPower: { about: 'A thick slow power cable in four heavy orange turns with a broad glow.', colors: ['#ffa23a', '#8a2f1d', '#ffd35c', '#fff1c9'], params: { turns: 4, girth: 1, cableWidth: 0.175, pulseSpeed: 0.5, coilSpan: 0.55, sparks: 4 }, speed: 0.82 },
    bareCoil: { about: 'The glowing cable turns alone, without the arm drawn, to wrap over a character sprite.', parts: { arm: { off: true } }, params: { coilSpan: 0.72, turns: 7, pulseSpeed: 1.45 }, colors: ['#7dff6a', '#126b4a', '#e8ff7a', '#f6ffe6'] },
  },
  build(fx) { wrap(fx, false); },
  reduced(fx) { wrap(fx, true); },
});
