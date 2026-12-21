import { defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'cuts' | 'area' | 'window' | 'length' | 'width' | 'linger' | 'scatter' | 'sparks' | 'finale' | 'burstSize';

// The longest the flurry may run (the `window` parameter's top), and the time after it that the last cut, its
// burst and the sparks it throws take to be gone. The effect's length covers both, so every take ends empty.
const WINDOW_MAX = 0.68;
const TAIL = 0.27;
// The share of a cut's life it takes to draw itself across (~0.03 s of the default 0.13 s).
const DRAW = 0.24;
// Most spark pops the overlaps may make in one flurry, so a dense flurry stays a flurry rather than a spark storm.
const POPS = 9;

interface Cut { a: Vec3; b: Vec3; t: number; bend: number; bendZ: number }

/** Where two cuts cross in projection, returning the midpoint depth between them, or null. */
function cross(p: Cut, q: Cut): Vec3 | null {
  const rx = p.b[0] - p.a[0];
  const ry = p.b[1] - p.a[1];
  const sx = q.b[0] - q.a[0];
  const sy = q.b[1] - q.a[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-6) return null;
  const qx = q.a[0] - p.a[0];
  const qy = q.a[1] - p.a[1];
  const t = (qx * sy - qy * sx) / den;
  const u = (qx * ry - qy * rx) / den;
  // Only well inside both cuts: their pointed ends are too thin to count as a clash.
  if (t < 0.12 || t > 0.88 || u < 0.12 || u > 0.88) return null;
  const pz = lerp(p.a[2], p.b[2], t) + Math.sin(Math.PI * t) * p.bendZ;
  const qz = lerp(q.a[2], q.b[2], u) + Math.sin(Math.PI * u) * q.bendZ;
  return [p.a[0] + rx * t, p.a[1] + ry * t, 0.5 * (pz + qz)];
}

/** Both versions share one builder; `calm` is the reduced-motion one: half the cuts, at the same steady pace. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    cuts: rawCuts,
    area,
    window: span,
    length: len,
    width: rawWidth,
    linger: life,
    scatter,
    sparks: rawSparks,
    finale,
    burstSize,
  } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const all = Math.round(rawCuts);
  const n = calm ? Math.max(4, Math.ceil(all / 2)) : all;
  // The spot the flurry lands on, in front of the attacker: far enough ahead that the cuts never cover them.
  const cx = 0.45 + 0.75 * area;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  // Flat themes draw marks bigger; a hairline cut would break into single blocks there.
  const thick = rawWidth * (flat ? Math.max(1, 0.85 * fx.look.chunk) : 1.15);
  // Flat themes have no see-through paint, so sprites leave by shrinking cleanly instead of fading into grey ghosts.
  const sparkSizeOver = flat ? keys([0, 1], [0.55, 0.85], [1, 0]) : fall(0.3);
  const sparkAlphaOver = flat ? 1 : fall(0.45);
  // One slant the whole flurry leans round, so a low scatter rakes the spot with near-parallel cuts.
  const lean = fx.rand.range(0.42, 0.82) * fx.rand.sign();

  // The ordinary cuts, all but the last, sweeping across a 3D volume at a steady beat over the window.
  const cuts: Cut[] = [];
  const beat = span / Math.max(1, n - 1);
  for (let i = 0; i < n - 1; i += 1) {
    const r = area * 0.72 * Math.sqrt(fx.rand.next());
    const a = fx.rand.angle();
    const mx = cx + Math.cos(a) * r;
    const my = Math.sin(a) * r * 0.85;
    const mz = (fx.rand.next() - 0.5) * area * 1.25;
    // Alternate bias across the lean so cuts criss-cross naturally when scatter is high.
    const crossBias = (i % 2 === 0 ? 1 : -1) * 0.28 * Math.PI * scatter;
    const ang = lean + crossBias + (fx.rand.next() - 0.5) * 0.75 * Math.PI * scatter;
    const half = 0.5 * len * fx.rand.range(0.85, 1.15);
    const dx = Math.cos(ang) * half;
    const dy = Math.sin(ang) * half;
    const pitch = (fx.rand.next() - 0.5) * 1.15 * scatter + (i % 2 === 0 ? 0.34 : -0.34);
    const dz = Math.sin(pitch) * half * 0.92;
    const bend = (fx.rand.next() - 0.5) * 0.08 * len;
    const bendZ = (fx.rand.next() - 0.5) * 0.44 * len + (i % 2 === 0 ? 0.16 : -0.16) * len;
    // Every other cut is swung back the other way, as a blade going to and fro.
    const flip = i % 2 === 1;
    cuts.push({
      a: flip ? [mx + dx, my + dy, mz + dz] : [mx - dx, my - dy, mz - dz],
      b: flip ? [mx - dx, my - dy, mz - dz] : [mx + dx, my + dy, mz + dz],
      t: i * beat,
      bend,
      bendZ,
    });
  }
  // The last cut: longer, through the middle of the spot, sweeping forward in depth across the lean.
  const fang = -lean + (fx.rand.next() - 0.5) * 0.35;
  const fh = 0.5 * len * finale;
  const fz = fh * 0.58;
  const last: Cut = {
    a: [cx - Math.cos(fang) * fh, -Math.sin(fang) * fh, -fz],
    b: [cx + Math.cos(fang) * fh, Math.sin(fang) * fh, fz],
    t: span,
    bend: 0.06 * len * fx.rand.sign(),
    bendZ: 0.24 * len * fx.rand.sign(),
  };

  // A slight 3D bow gives each slash blade whip across depth while keeping its crisp projected line.
  const line = (c: Cut) => (s: number): Vec3 => {
    const dx = c.b[0] - c.a[0];
    const dy = c.b[1] - c.a[1];
    const d = Math.hypot(dx, dy) || 1;
    const arc = Math.sin(Math.PI * s) * c.bend;
    const arcZ = Math.sin(Math.PI * s) * c.bendZ;
    return [
      lerp(c.a[0], c.b[0], s) - (dy / d) * arc,
      lerp(c.a[1], c.b[1], s) + (dx / d) * arc,
      lerp(c.a[2], c.b[2], s) + arcZ,
    ];
  };
  const cutLife = calm ? Math.min(0.2, life * 1.25) : life;
  const head = (u: number): number => (u >= DRAW ? 1 : ease.outCubic(u / DRAW));
  const tail = (u: number): number => (u <= DRAW + 0.14 ? 0 : ease.in((u - DRAW - 0.14) / (1 - DRAW - 0.14)));
  const tip = (q: number): number => Math.sin(Math.PI * q) ** 0.65;
  const cutGlow = flat ? 0 : 1;

  // ---- The cuts: each a crisp coloured band with a hot line down its middle, snapping across in ~0.03 s, then
  // whipping shut into its tip. Even cuts lean into secondary and odd cuts into accent so all roles carry real weight.
  cuts.forEach((c, i) => {
    const outer: readonly Role[] = i % 2 === 0 ? ['primary', 'secondary', 'secondary'] : ['primary', 'accent', 'accent'];
    const w = thick * (i % 3 === 2 ? 0.85 : 1.05);
    fx.ribbon({
      name: 'cuts', at: c.t, dur: cutLife, path: line(c), head, tail, width: keys([0, w], [0.55, w], [1, w * 0.25]), taper: tip,
      color: outer, glow: cutGlow * 0.9, segments: 10,
    });
    fx.ribbon({
      name: 'cuts', at: c.t, dur: cutLife, path: line(c), head, tail, width: keys([0, w * 0.42], [0.55, w * 0.42], [1, 0]), taper: tip,
      color: 'core', glow: cutGlow, segments: 10,
    });
    if (!calm) fx.sound('slash', { at: c.t, volume: 0.3, pitch: 1.15 + 0.25 * ((i * 7) % 5) / 4 });
  });
  if (calm) fx.sound('slash', { at: 0, volume: 0.45, pitch: 1.15 });

  // ---- The last cut: longer, wider and brighter, sweeping through the spot into the burst.
  const fl = Math.min(0.24, life * 1.45);
  const fw = thick * 1.65;
  const fHead = (u: number): number => (u >= 0.22 ? 1 : ease.outCubic(u / 0.22));
  const fTail = (u: number): number => (u <= 0.38 ? 0 : ease.in((u - 0.38) / 0.62));
  fx.ribbon({
    name: 'finalCut', at: last.t, dur: fl, path: line(last), head: fHead, tail: fTail,
    width: keys([0, fw], [0.5, fw], [1, fw * 0.25]), taper: tip, color: ['secondary', 'primary', 'accent'], glow: cutGlow * 0.95, segments: 16,
  });
  fx.ribbon({
    name: 'finalCut', at: last.t, dur: fl, path: line(last), head: fHead, tail: fTail,
    width: keys([0, fw * 0.46], [0.5, fw * 0.46], [1, 0]), taper: tip, color: 'core', glow: cutGlow, segments: 16,
  });
  fx.sound('slash', { at: last.t, volume: 0.8, pitch: 0.85 });

  // ---- Sparks where cuts clash: each new cut that crosses one still on screen, or one just gone, pops there.
  const shown = [...cuts, last];
  const popAt = (at: Vec3, when: number, idx: number): void => {
    const sparkColor: readonly Role[] = idx % 2 === 0 ? ['core', 'accent', 'primary'] : ['core', 'secondary', 'primary'];
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: when, count: rawSparks * fx.intensity, life: [0.1, 0.2],
      from: { shape: 'point', at: [at[0], at[1]] },
      depthOffset: (p) => at[2] + (p.r[3] - 0.5) * 1.7 * p.u,
      speed: [2.4, 5.5], drag: 5.5, gravity: 7,
      size: [0.05, 0.08], aspect: [2.4, 3.8], sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
      color: sparkColor, glow: 1,
    });
    // A pinpoint flash at the clash; pixel art would draw it as one big block, so it is left to the sparks there.
    if (!pix) {
      fx.sprites({
        name: 'sparks', sprite: 'flare', at: when, count: Math.min(1, rawSparks), life: 0.08,
        from: { shape: 'point', at: [at[0], at[1]] },
        depthOffset: at[2],
        speed: 0, size: (0.045 + 0.005 * rawSparks) / (flat ? fx.look.chunk : 1),
        sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver, color: ['core', 'accent'], glow: 1,
      });
    }
  };
  let pops = 0;
  for (let j = 1; j < shown.length && pops < POPS; j += 1) {
    const cj = shown[j];
    let matched = false;
    for (let i = j - 1; i >= 0 && pops < POPS && !matched && cj; i -= 1) {
      const ci = shown[i];
      if (ci && cj.t - ci.t <= Math.max(cutLife * 2.5, beat * 3.5)) {
        const hit = cross(ci, cj);
        if (hit) {
          popAt(hit, cj.t + cutLife * DRAW, pops);
          pops += 1;
          matched = true;
        }
      }
    }
  }
  // When nearly parallel cuts (low scatter) never intersect, pop a clash spark where the finishing cut crosses the spot.
  if (pops === 0 && rawSparks > 0) {
    popAt([cx, 0, 0], last.t + fl * 0.14, 0);
  }

  // ---- The burst the last cut ends in: a snapping starburst at its point, a tilted ring and a 3D spray all round.
  const bt = last.t + fl * 0.22;
  const bp: Vec3 = last.b;
  const bs = burstSize * k;
  const ringNormal: Vec3 = [Math.sin(fang) * 0.48, -Math.cos(fang) * 0.48, 0.74];
  if (soft) {
    fx.shape(glow, {
      name: 'burst', at: bt, dur: 0.14, pos: bp, facing: 'camera', size: bs * 1.15, color: 'secondary', color2: 'core', glow: 1,
      alpha: ramp(0.75, 0, ease.out),
    });
  }
  fx.shape(burst, {
    name: 'burst', at: bt, dur: 0.17, pos: bp, facing: 'upright', rot: fang, color: 'accent', color2: 'core', glow: flat ? 0 : 0.9,
    size: (u) => bs * (u < 0.3 ? 0.35 + 0.65 * ease.outExpo(u / 0.3) : 1 - ease.in((u - 0.3) / 0.7)),
    p: { spikes: 8, sharp: 2.2, inner: ramp(0.3, 0.12), jitter: 0.5 },
  });
  if (flat) {
    fx.shape(solidRing, {
      name: 'burst', at: bt + 0.015, dur: 0.19, pos: bp, facing: ringNormal, size: bs * 1.25, color: 'primary', color2: 'secondary', glow: 0,
      p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'burst', at: bt + 0.015, dur: 0.17, pos: bp, facing: ringNormal, size: bs * 1.25, color: 'primary', color2: 'secondary', glow: 0.8,
      alpha: fall(0, ease.out), p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.14, 0.02, ease.out) },
    });
  }
  fx.sprites({
    name: 'burst', sprite: 'spark', at: bt, count: 10 * fx.intensity, life: [0.12, 0.21],
    from: { shape: 'point', at: [bp[0], bp[1]] },
    depthOffset: (p) => bp[2] + (p.r[3] - 0.5) * 1.9 * p.u,
    speed: [2.8 * bs, 6.2 * bs], drag: 5.5, gravity: 6, size: [0.05, 0.085], aspect: [2.4, 4.2],
    sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver, color: ['core', 'primary', 'secondary'], glow: 1,
  });
  fx.light({ name: 'light', at: 0, dur: span, pos: [cx, 0], color: 'primary', intensity: 0.45, radius: 2.2 });
  fx.light({ name: 'light', at: bt, dur: 0.2, pos: [bp[0], bp[1]], color: 'accent', intensity: fall(0), radius: 3 });
  fx.feel({ at: bt, shake: 0.14, hitstop: 30 });
  fx.sound('hit', { at: bt, volume: 0.7 });
}

export default defineEffect({
  id: 'slash.flurry',
  title: 'Blade flurry',
  kind: 'trail',
  category: 'slash',
  objects: [],
  use: 'A fighter unleashes a storm of quick cuts on one spot. Play it on the attacker facing the target; the cuts land in front and the last one bursts.',
  find: {
    en: ['blade flurry', 'flurry of cuts', 'rapid slashes', 'multi slash', 'sword combo', 'thousand cuts', 'blade storm', 'quick cuts'],
    zh: ['连斩', '乱斩', '剑刃风暴', '快速斩击', '多段斩', '千刀'],
  },
  events: ['attack.slash', 'attack.melee'],
  timing: 'once',
  duration: WINDOW_MAX + TAIL,
  extent: 1.8,
  center: [1.15, 0],
  extentMax: 3.4,
  elemental: true,
  params: {
    cuts: { default: 12, min: 8, max: 18, about: 'How many cuts land, the last one included; rounded to a whole number.' },
    area: { default: 0.9, min: 0.5, max: 1.6, about: 'Radius in units of the spot the cuts land on; it sits further ahead as it grows.' },
    window: { default: 0.56, min: 0.34, max: WINDOW_MAX, about: 'Seconds from the first cut to the last; the cuts keep a steady beat over it.' },
    length: { default: 1.05, min: 0.6, max: 1.45, about: 'Length of each ordinary cut in units.' },
    width: { default: 0.085, min: 0.05, max: 0.16, about: 'Thickness of each cut in units: 0.05 a hair-fine nick, 0.16 a heavy gash.' },
    linger: { default: 0.13, min: 0.1, max: 0.18, about: 'Seconds each cut stays on screen; it draws across in the first quarter of that.' },
    scatter: { default: 1, min: 0.15, max: 1, about: 'How freely the cuts are angled: 1 every way, 0.15 nearly parallel rakes.' },
    sparks: { default: 5, min: 0, max: 14, about: 'Sparks popped where two cuts cross; 0 for none.' },
    finale: { default: 1.85, min: 1.3, max: 2.4, about: 'How much longer the last cut is than the others.' },
    burstSize: { default: 0.7, min: 0.4, max: 1.1, about: 'Radius in units of the burst the last cut ends in.' },
  },
  variants: {
    storm: {
      about: 'A blade storm: many heavy cuts packed into a wide area, throwing showers of sparks and a big final burst.',
      params: { cuts: 17, area: 1.3, width: 0.13, sparks: 10, burstSize: 1.0 },
    },
    rapier: {
      about: 'A fencer\'s rapid thrusts: crisp blue-white parallel cuts raked in a tight spot, with no clash sparks.',
      colors: ['#4d88ff', '#1e3fd6', '#e6f0ff'], params: { cuts: 16, width: 0.085, length: 1.05, scatter: 0.2, area: 0.75, linger: 0.16, finale: 2.3 },
      parts: { sparks: { off: true } },
    },
    frenzy: {
      about: 'A beast\'s frenzy: ragged red claw cuts raked in quick time, each lingering, with a heavy hit at the end.',
      colors: ['#ff3b2f', '#7a0a14', '#ffb03a'], speed: 1.35, params: { linger: 0.16, width: 0.12, cuts: 15 }, shake: 1.6,
    },
    ghost: {
      about: 'A phantom flurry: vivid violet spectral cuts that linger in a dense web, with no burst at the end.',
      colors: ['#9b6bff', '#5b2ae6', '#e8d9ff'], params: { cuts: 16, width: 0.12, length: 1.25, linger: 0.18, sparks: 6 },
      parts: { burst: { off: true } },
    },
    harvest: {
      about: 'A steel blade scatters golden grains with each crossing cut.',
      colors: ['#315575', '#5286a0', '#779da8', '#e9f8ff'], glow: 0, speed: 0.82,
      params: { cuts: 8, area: 0.72, window: 0.56, length: 1.35, width: 0.125, linger: 0.17, scatter: 0.75, sparks: 12, finale: 1.65 },
      parts: { sparks: { colors: ['#eeb956', '#d39832', '#ffdb84', '#f6cd73'], size: 0.76 }, burst: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
