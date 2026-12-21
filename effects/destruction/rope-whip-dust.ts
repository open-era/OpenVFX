import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Param =
  | 'span' | 'thickness' | 'tension' | 'whip' | 'recoil' | 'fray' | 'dust' | 'trail' | 'puffs' | 'grit' | 'settle';

/** Whole run, seconds. */
const DURATION = 1.5;
/** Seconds the loose end takes to whip from the break to the top of its swing. */
const SWING = 0.3;
/** Seconds after the swing the loose end takes to fall and hang from the anchor. */
const SETTLE = 0.36;
/** Straight down from the anchor, in radians around it. */
const HANG = Math.PI * 1.5;
/** Puff bursts spread along the swept arc. */
const PULSES = 5;

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number): number => {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
};

function make(fx: Fx<Param>, calm: boolean): void {
  const { span, thickness, tension, whip, recoil, fray, dust, trail, puffs, grit, settle } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dscale = dust * k;
  // A part given its own single colour paints that colour in place of the hot core.
  const hot = (part: string): Role => (fx.recoloured(part, true) ? 'primary' : 'core');
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const anchor: Vec2 = [-span, 0];

  // Seeded choices made once per play, so two plays of the same effect are never the same drawing.
  const phase = fx.rand.angle();
  const whipJitter = fx.rand.range(0.93, 1.07);
  const curlA = fx.rand.angle();
  const curlB = fx.rand.angle();

  const swing = calm ? SWING * 1.45 : SWING;
  const settleT = calm ? SETTLE * 1.3 : SETTLE;
  const motion = swing + settleT;
  const whipAngle = Math.min(HANG - 0.04, whip * (calm ? 0.55 : 1) * whipJitter);
  const emitSpan = Math.min(trail, motion - 0.03);
  const ropeDur = DURATION - 0.18;
  const frayDur = ropeDur - tension;

  // The loose end turns around the anchor: taut along +x until the break, then a fast circular whip
  // that slows at the top of the swing and folds down to hang straight from the anchor with a short sway.
  const swayAt = (t: number): number => {
    const tau = t - tension - motion;
    if (tau <= 0) return 0;
    return 0.16 * Math.sin(tau * TAU * 1.35) * Math.exp(-tau * 3.1);
  };
  const thetaAt = (t: number): number => {
    const tau = t - tension;
    if (tau <= 0) return 0;
    const a1 = Math.min(whipAngle, HANG);
    const p1 = ease.outCubic(clamp(tau / swing));
    const p2 = ease.inOut(clamp((tau - swing) / settleT));
    return a1 * p1 + (HANG - a1) * p2 + swayAt(t);
  };
  const radiusAt = (t: number): number => {
    const tau = t - tension;
    if (tau <= 0) return span;
    return span * (1 - recoil * Math.sin(Math.PI * clamp(tau / motion)));
  };
  const tip = (t: number): Vec2 => {
    const th = thetaAt(t);
    const r = radiusAt(t);
    return [anchor[0] + r * Math.cos(th), anchor[1] + r * Math.sin(th)];
  };
  const tangentAt = (t: number): Vec2 => {
    const a = tip(Math.max(tension, t - 0.025));
    const b = tip(Math.min(tension + motion, t + 0.025));
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };
  // A taut rope trembles before the break, then the wave of release dies away.
  const quiver = (t: number, s: number): number => {
    if (calm) return 0;
    const tau = t - tension;
    if (tau <= 0) {
      const strain = clamp(t / Math.max(tension, 0.001));
      return 0.075 * Math.sin(t * TAU * (19 + 4 * s) + s * 5) * strain * s;
    }
    return 0.06 * Math.sin(tau * TAU * 15 - s * 4) * Math.exp(-tau * 10) * s;
  };
  // Each point of the rope lags the tip a little, so the rope trails its own swing in a curl.
  const LAG = calm ? 0.1 : 0.16;
  const spine = (s: number, t: number): Vec2 => {
    const tau = t - LAG * (1 - s);
    const th = thetaAt(tau);
    const r = radiusAt(tau) * s;
    return [anchor[0] + r * Math.cos(th), anchor[1] + r * Math.sin(th) + quiver(t, s)];
  };
  const normalAt = (s: number, t: number): Vec2 => {
    const a = spine(Math.max(0, s - 0.03), t);
    const b = spine(Math.min(1, s + 0.03), t);
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  };
  const shut = (u: number): number => 1 - smooth((u - 0.72) / 0.28);

  // ---- 1. The rope: a dark twisted core with two crossing lays.
  const width = (u: number): number => thickness * shut(u);
  fx.ribbon({
    name: 'rope', dur: ropeDur, segments: 30, head: 1, tail: 0,
    path: (s, u) => spine(s, u * ropeDur),
    width, taper: () => 1, color: 'secondary', glow: 0,
  });
  const turns = Math.max(1, Math.round(span / (thickness * 2.3)));
  for (const lay of [-1, 1]) {
    fx.ribbon({
      name: 'rope', dur: ropeDur, segments: 62, head: 1, tail: 0,
      path: (s, u) => {
        const t = u * ropeDur;
        const [x, y] = spine(s, t);
        const [nx, ny] = normalAt(s, t);
        const off = lay * 0.22 * thickness * Math.sin(TAU * turns * s + phase);
        return [x + nx * off, y + ny * off];
      },
      width: u => 0.49 * width(u),
      taper: s => 0.66 + 0.34 * lay * Math.cos(TAU * turns * s + phase),
      color: lay > 0 ? 'primary' : 'accent', glow: 0,
    });
  }

  // ---- 2. Torn fibres at the snapped end, streaming back along its motion.
  for (let i = -1; i <= 1; i++) {
    const splay = i * 0.42 + fx.rand.range(-0.14, 0.14);
    const curl = i === 0 ? curlA : curlB + i * 0.8;
    const length = fray * (i === 0 ? 1 : 0.62 + 0.32 * fx.rand.next());
    fx.ribbon({
      name: 'fray', at: tension, dur: frayDur, segments: 9, head: 1, tail: 0,
      path: (s, u) => {
        const t = tension + u * frayDur;
        const [tx, ty] = tip(t);
        const [tgx, tgy] = tangentAt(t);
        const nx = -tgy;
        const ny = tgx;
        const wig = Math.sin(4.4 * s + curl + (calm ? 2 : 13) * (t - tension));
        const along = length * s * (1 + 0.12 * wig);
        const across = i * thickness * 0.2 * (0.6 + 0.6 * s) + length * s * (splay + 0.42 * wig);
        return [tx + tgx * along + nx * across, ty + tgy * along + ny * across];
      },
      width: u => 0.42 * thickness * k * smooth(clamp(u * 9)) * shut(u),
      taper: s => 1 - 0.72 * s,
      color: i === 0 ? 'primary' : i > 0 ? 'accent' : 'secondary', glow: 0,
    });
  }

  // ---- 3. Billowing puffs shaken off along the sweep, forming the trailing dust wake.
  for (let i = 0; i < PULSES; i++) {
    const at = tension + emitSpan * ((i + 0.5) / PULSES);
    const [px, py] = tip(at);
    const [tgx, tgy] = tangentAt(at);
    const t0 = tension + emitSpan * (i / PULSES);
    const t1 = tension + emitSpan * ((i + 1) / PULSES);
    const th0 = thetaAt(t0);
    const th1 = Math.max(th0 + 0.02, thetaAt(t1));
    const arcR = (radiusAt(t0) + radiusAt(t1)) * 0.5;
    const dir = Math.atan2(tgy, tgx) + fx.rand.range(-0.25, 0.25);
    const count = Math.max(1, Math.round((puffs * fx.intensity) / PULSES));
    fx.sprites({
      name: 'dustTrail', sprite: 'puff', at, count, emit: 0.05,
      from: { shape: 'arc', r: arcR, a0: th0, a1: th1, at: anchor },
      dir, spread: 1.25, speed: [0.35 * dscale, 1.35 * dscale],
      drag: 1.55, gravity: settle * 0.3,
      life: [0.42, 0.6],
      size: [(pix ? 0.22 : soft ? 0.24 : 0.2) * dscale, (pix ? 0.4 : soft ? 0.5 : 0.4) * dscale],
      sizeOver: keys([0, 0.35], [0.16, 1], [0.62, 0.95], [1, 0]),
      aspect: [0.82, 1.16], rot: [0, TAU], spin: [-1.1, 1.1],
      wobble: calm ? undefined : { amp: 0.08, freq: 1.4 },
      alpha: flat ? 1 : 0.85,
      alphaOver: keys([0, 0.9], [0.18, 1], [0.55, 0.78], [1, 0]),
      color: [hot('dustTrail'), 'accent', 'primary', 'secondary'], glow: soft ? 0.5 : 0.06,
    });
  }

  // ---- 4. Coarse grit flung from the break, falling under its own weight.
  const g0 = tip(tension);
  const g1 = tip(tension + 0.03);
  const gdir = Math.atan2(g1[1] - g0[1], g1[0] - g0[0]);
  fx.sprites({
    name: 'grit', sprite: 'shard', at: tension, count: Math.max(1, Math.round(grit * fx.intensity)),
    from: { shape: 'disc', r: 0.1 * dscale, at: [0, 0] },
    dir: gdir, spread: 1.55, speed: [1.3, 4.1], drag: 2.2, gravity: settle,
    life: [0.34, 0.56], size: [0.032 * k, 0.068 * k], aspect: [1.35, 2.4],
    rot: [0, TAU], spin: [-10, 10],
    sizeOver: keys([0, 0.7], [0.12, 1], [0.6, 0.86], [1, 0]),
    color: [hot('grit'), 'accent', 'secondary'], glow: 0.1,
  });

  // ---- 5. The crack at the break: a brief flash, a small puff and a point light.
  fx.shape(burst, {
    name: 'snap', at: tension, dur: 0.22, size: ramp(0.34 * k, 1.15 * k, ease.outExpo), rot: phase,
    color: 'primary', color2: hot('snap'), alpha: fall(0.12), glow: 0.9,
    p: { spikes: 7, sharp: 2.2, inner: ramp(0.26, 0.08), jitter: 0.5 },
  });
  fx.sprites({
    name: 'snap', sprite: 'puff', at: tension, count: Math.max(1, Math.round(6 * fx.intensity)),
    from: { shape: 'disc', r: 0.09 * dscale }, speed: [0.5, 1.8], drag: 2.6,
    gravity: settle * 0.25, life: [0.3, 0.46], size: [0.15 * dscale, 0.3 * dscale],
    sizeOver: keys([0, 0.3], [0.16, 1], [0.56, 0.84], [1, 0]),
    aspect: [0.82, 1.16], rot: [0, TAU], spin: [-1.4, 1.4], alpha: flat ? 1 : 0.8,
    alphaOver: keys([0, 0.72], [0.16, 1], [0.58, 0.82], [1, 0]),
    color: ['primary', 'secondary', 'accent'], glow: soft ? 0.3 : 0.06,
  });
  fx.light({ name: 'snap', at: tension, dur: 0.22, color: 'primary', intensity: fall(0), radius: 2.6 * k });
  fx.signal('snap', tension);
  if (!calm) fx.feel({ at: tension, shake: 0.14 });
  fx.sound('pop', { at: tension, pitch: 1.25, volume: 0.6 });
  fx.sound('whoosh', { at: tension + 0.03, pitch: 1.12, volume: 0.42 });
}

export default defineEffect({
  id: 'destruction.rope-whip-dust',
  title: 'Snapped rope trailing dust',
  category: 'destruction',
  use: 'Place at the break of a taut rope as its load gives way, so the freed length whips back overhead and drags a long wake of dust.',
  find: {
    en: ['snapped rope trailing dust', 'rope whip dust trail', 'broken cord sheds dust', 'loose rope end whips dust', 'snapped line drags a dust wake'],
    zh: ['绳索断裂拖尘', '绳子甩动扬尘', '断绳尘尾', '麻绳崩断拖出灰尘'],
  },
  events: ['hit.heavy', 'break.wood'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  extentMax: 2.6,
  center: [-1.2, -0.35],
  kind: 'cord',
  objects: ['rope', 'fray'],
  params: {
    span: { default: 1.25, min: 0.85, max: 1.8, about: 'Length of the loose rope from anchor to break in units.' },
    thickness: { default: 0.2, min: 0.12, max: 0.3, about: 'Width of the twisted rope.' },
    tension: { default: 0.14, min: 0.07, max: 0.24, about: 'Seconds the rope strains and trembles before it breaks.' },
    whip: { default: 2.5, min: 1.2, max: 3.4, about: 'How far round the anchor the loose end swings before it drops, in radians.' },
    recoil: { default: 0.3, min: 0.12, max: 0.45, about: 'Share of its reach the loose end pulls in at the fastest part of the swing.' },
    fray: { default: 0.28, min: 0.12, max: 0.5, about: 'Length of the longest torn fibre at the snapped end.' },
    dust: { default: 0.85, min: 0.45, max: 1.25, about: 'Scale of the dust wake and its billowing puffs.' },
    trail: { default: 0.42, min: 0.22, max: 0.6, about: 'Seconds after the break that dust keeps shaking off the rope.' },
    puffs: { default: 30, min: 10, max: 50, about: 'Number of dust puffs torn off along the wake.' },
    grit: { default: 18, min: 6, max: 36, about: 'Number of coarse grit bits flung from the break.' },
    settle: { default: 4.5, min: 2, max: 7, about: 'How heavily the grit and dust settle downward.' },
  },
  variants: {
    hawser: {
      about: 'A thick heavy hawser strains slower, swings hard overhead and sheds a broad dense cloud.',
      colors: ['#d9a05c', '#7b4426', '#ffe0a1'], speed: 0.85,
      params: { span: 1.5, thickness: 0.3, tension: 0.22, whip: 3, recoil: 0.4, fray: 0.42, dust: 1.2, trail: 0.56, puffs: 44, grit: 34, settle: 5.5 },
    },
    lashing: {
      about: 'A thin dry lashing cracks quickly with a small low arc and only a sparse fine dust streak.',
      colors: ['#8ad8f0', '#3f6488', '#e9fbff'], speed: 1.2,
      params: { span: 1, thickness: 0.12, tension: 0.08, whip: 1.7, recoil: 0.16, fray: 0.18, dust: 0.55, trail: 0.26, puffs: 12, grit: 8, settle: 4 },
    },
    dune: {
      about: 'A long slow whip in warm sand tones that drags a thick lingering dust cloud heavy in the air.',
      colors: ['#e6b96a', '#8d5a2e', '#ffe8b0'], speed: 0.78,
      params: { span: 1.7, thickness: 0.24, tension: 0.2, whip: 3.2, recoil: 0.4, fray: 0.34, dust: 1.25, trail: 0.6, puffs: 48, grit: 28, settle: 3.2 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
