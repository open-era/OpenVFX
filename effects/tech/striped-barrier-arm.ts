import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { barrierHub, barrierPost, barrierRing, stripedArm } from '../../shapes/striped-barrier.ts';

type Params =
  | 'armLength'
  | 'armWidth'
  | 'stripes'
  | 'postHeight'
  | 'startAngle'
  | 'dropTime'
  | 'rebound'
  | 'bounceTime'
  | 'dust'
  | 'sparks';

/** Total play length in seconds (once). */
const DURATION = 2;
/** Short hold at the cocked pose before the arm starts to fall. */
const LEAD = 0.06;
/** Seconds over which the arm, hub and post shrink away cleanly at the end of the play. */
const COLLAPSE = 0.24;
/** Short quiet tail after everything has collapsed, so no sliver is left on the last stepped frame. */
const TAIL = 0.05;
/** Latest moment the settled pose can hold before the collapse begins. */
const END_FREE = DURATION - COLLAPSE - TAIL;

/**
 * Shared builder for the normal and reduced-motion versions. The calm version lowers the arm smoothly in one slow
 * sweep with no rebound, no sparks and softer dust, keeping the same parts and sounds.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const power = fx.intensity;
  const k = Math.sqrt(power);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const L = p.armLength;
  const W = p.armWidth;
  const H = p.postHeight;
  const stripes = Math.max(1, Math.round(p.stripes));
  const startAngle = p.startAngle;
  const rebound = p.rebound;
  const bounceTime = p.bounceTime;
  const dust = p.dust;
  const sparks = p.sparks;

  // Quad half-sizes: each shape's drawn form sits inside its quad with a margin for the ink outline.
  const armHw = (L * 0.5) / 0.96;
  const armHh = (W * 0.5) / 0.84;
  const armAspect = armHw / armHh;
  // Hub radius follows the arm's thickness so the pivot always wraps the boom.
  const hubR = Math.max(0.24, W * 0.98);
  const hubQuad = hubR / 0.86;
  // The post column mesh has radius 0.22 x its height; the fallback shape matches that width.
  const postR = 0.22 * H;
  const postHalfH = H / (2 * 0.94);
  const postHalfW = postR / 0.78;
  const postAspect = postHalfW / postHalfH;

  // ---- Timing: swing down, latch impact, damped rebound, then a clean collapse ----
  const swingTime = calm ? p.dropTime * 1.6 : p.dropTime;
  const tHit = LEAD + swingTime;
  const bounceWindow = Math.max(0.16, Math.min(5.4 * bounceTime, END_FREE - 0.02 - tHit));
  const bounceW = Math.PI / (2 * bounceTime);
  const bounceDamp = 0.8 / bounceTime;
  const bounceAmp = 0.19 * rebound * Math.min(1, startAngle / 0.7);

  const angleAt = (t: number): number => {
    if (t <= LEAD) return startAngle;
    if (t < tHit) {
      const u = (t - LEAD) / swingTime;
      return startAngle * (1 - (calm ? ease.inOut(u) : u * u));
    }
    if (calm || bounceAmp <= 1e-4) return 0;
    const dt = t - tHit;
    if (dt >= bounceWindow) return 0;
    const env = Math.exp(-bounceDamp * (dt - bounceTime)) * clamp01((bounceWindow - dt) / 0.14);
    return bounceAmp * env * Math.abs(Math.sin(bounceW * dt));
  };
  const endScale = (t: number): number => clamp01((DURATION - TAIL - t) / COLLAPSE);
  // Horizontal half-reach of the boom for its floor shadow, following the arm's angle.
  const shadowHalf = (u: number): number => {
    const t = u * DURATION;
    return Math.max(0.1, L * 0.5 * Math.cos(angleAt(t))) * endScale(t);
  };

  // ---- 1. Floor shadow under the boom: an elongated ellipse in ground space that sweeps out as the arm lowers ----
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    dur: DURATION,
    pos: u => [0.04 + shadowHalf(u), 0] as const,
    size: [shadowHalf, u => 0.26 * endScale(u * DURATION)] as const,
    color: 'dark',
    color2: 'dark',
    alpha: flat ? 1 : 0.4,
    glow: 0,
    p: { radius: 0.88, hole: -0.1, bloom: 0 },
  });

  // ---- 2. Post foot collar on the floor and the upright housing (mesh column, with a shape fallback for 2D hosts) ----
  fx.shape(ring, {
    name: 'post',
    space: 'ground',
    dur: DURATION,
    pos: [0, 0],
    size: u => (0.38 + 0.08 * H) * endScale(u * DURATION) * k,
    color: 'secondary',
    color2: 'accent',
    glow: soft ? 0.3 : 0.08,
    p: { radius: 0.66, width: 0.15, bloom: soft ? 0.3 : 0 },
  });
  fx.mesh({
    name: 'post',
    geometry: 'column',
    dur: DURATION,
    pos: [0, 0, 0],
    size: u => H * endScale(u * DURATION),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.55,
    emissive: 0.12,
    alpha: 1,
    fallback: {
      shape: barrierPost,
      spec: {
        pos: u => [0, 0.5 * H * endScale(u * DURATION)] as const,
        size: [u => postHalfW * endScale(u * DURATION), u => postHalfH * endScale(u * DURATION)] as const,
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        glow: soft ? 0.2 : 0.05,
        p: { aspect: postAspect, panel: 0.5 },
      },
    },
  });

  // ---- 3. The striped boom: swings about the hinge from its cocked angle down to the closed pose and rebounds ----
  fx.shape(stripedArm, {
    name: 'arm',
    dur: DURATION,
    pos: u => {
      const t = u * DURATION;
      const th = angleAt(t);
      const c = endScale(t);
      return [Math.cos(th) * L * 0.5 * c, H * c + Math.sin(th) * L * 0.5 * c] as const;
    },
    rot: u => angleAt(u * DURATION),
    size: [u => armHw * endScale(u * DURATION), u => armHh * endScale(u * DURATION)] as const,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.08,
    p: { aspect: armAspect, stripes, slant: 0.32, tip: 0.14 },
  });

  // ---- 4. Pivot hub on the post's top, drawn over the boom's root and turning with it ----
  fx.shape(barrierHub, {
    name: 'post',
    dur: DURATION,
    pos: u => [0, H * endScale(u * DURATION)] as const,
    rot: u => angleAt(u * DURATION),
    size: u => hubQuad * endScale(u * DURATION),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.08,
    p: { hub: 0.86, collar: 0.58, bolt: 0.22 },
  });

  // ---- 5. Swing smear: a comet arc along the boom's tip path, collapsing into the latch at impact ----
  const swooshDur = tHit + 0.16;
  const maxTail = startAngle * 0.55;
  fx.ribbon({
    name: 'swoosh',
    dur: swooshDur,
    path: (s, u) => {
      const t = u * swooshDur;
      const th = t < tHit ? angleAt(t) : 0;
      const span = Math.min(startAngle - th, maxTail);
      const keep = t < tHit ? 1 : clamp01(1 - (t - tHit) / 0.16);
      const tail = th + span * keep;
      const a = tail + (th - tail) * s;
      const rArc = L * (0.9 + 0.06 * s);
      return [Math.cos(a) * rArc, H + Math.sin(a) * rArc] as const;
    },
    width: u => {
      const t = u * swooshDur;
      const keep = t < tHit ? 1 : clamp01((swooshDur - t) / 0.16);
      return W * (calm ? 0.5 : 0.75) * keep;
    },
    taper: s => 0.18 + 0.82 * Math.sqrt(s),
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? 1 : 0.88,
    glow: soft ? 0.8 : 0.15,
    segments: 36,
  });

  // ---- 6. Dust puffs kicked up at the latch and loosened at the hinge bearing, emitted as 3D puffs ----
  if (dust >= 1) {
    const latchCount = Math.round(dust * 0.7 * power);
    if (latchCount > 0) {
      fx.field({
        name: 'dust',
        sprite: 'puff',
        at: tHit,
        count: latchCount,
        life: [0.45, 0.8],
        from3d: { shape: 'box', w: W * 1.1, h: W * 0.55, d: W * 1.2, at: [L * 0.94, H, 0] },
        dir: 0.05,
        spread: 1.5,
        speed: [0.3 * k, 1.1 * k],
        gravity: 1.1,
        drag: 2.4,
        size: [0.08 * k, 0.16 * k],
        sizeOver: u => 0.7 + 1.3 * u,
        alphaOver: fade(0.14, 0.78),
        rot: [0, 6.28],
        spin: [-1.2, 1.2],
        color: ['accent', 'secondary'],
        glow: soft ? 0.28 : 0.06,
      });
    }
    const hingeCount = Math.round(dust * 0.35 * power);
    if (hingeCount > 0) {
      fx.field({
        name: 'dust',
        sprite: 'puff',
        at: LEAD + swingTime * 0.18,
        count: hingeCount,
        life: [0.35, 0.6],
        from3d: { shape: 'sphere', r: 0.07, at: [0.06, H + 0.02, 0] },
        dir: 0.6,
        spread: 1.7,
        speed: [0.25 * k, 0.85 * k],
        gravity: 0.9,
        drag: 2.6,
        size: [0.06 * k, 0.12 * k],
        sizeOver: u => 0.7 + 1.2 * u,
        alphaOver: fade(0.16, 0.76),
        rot: [0, 6.28],
        spin: [-1, 1],
        color: ['secondary', 'accent'],
        glow: soft ? 0.22 : 0.05,
      });
    }
  }

  // ---- 7. Latch sparks: a short spray thrown off the tip when the arm hits its stop ----
  if (!calm && sparks >= 1) {
    fx.field({
      name: 'sparks',
      sprite: 'spark',
      at: tHit,
      count: Math.round(sparks * power),
      life: [0.16, 0.34],
      from3d: { shape: 'sphere', r: 0.06, at: [L * 0.95, H, 0] },
      dir: 0.25,
      spread: 2.2,
      speed: [1.4 * k, 3.6 * k],
      gravity: 6,
      drag: 1.8,
      size: [0.045 * k, 0.075 * k],
      aspect: [2, 3.6],
      sizeOver: fall(0.35),
      rot: 'velocity',
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 8. Latch contact: an expanding ground ring on the floor under the tip, with a brief local light ----
  const ringDur = Math.max(0.28, Math.min(0.5, END_FREE - tHit - 0.04));
  fx.shape(barrierRing, {
    name: 'contact',
    at: tHit,
    dur: ringDur,
    space: 'ground',
    pos: [L * 0.96, 0],
    size: (0.62 + 0.14 * k) * (calm ? 0.7 : 1),
    color: 'accent',
    color2: 'primary',
    glow: soft ? 0.65 : 0.1,
    alpha: flat ? 1 : keys([0, 0.85], [0.4, 1], [1, 0]),
    p: {
      radius: ramp(0.16, 0.78, ease.outCubic),
      width: keys([0, 0.18], [0.45, 0.11], [1, 0]),
      bloom: 0.5,
    },
  });
  if (!calm) {
    fx.light({ name: 'contact', at: tHit, dur: 0.24, pos: [L * 0.9, H], color: 'accent', intensity: u => 0.7 * (1 - u) * (1 - u), radius: 2.4 });
    fx.feel({ at: tHit, shake: 0.08 });
  }

  // ---- 9. Sounds: the swing and the latch click ----
  fx.sound('whoosh', { at: LEAD, volume: 0.5, pitch: 1.15 });
  fx.sound('click', { at: tHit, volume: 0.8, pitch: calm ? 0.9 : 1 });
}

export default defineEffect({
  id: 'tech.striped-barrier-arm',
  title: 'Striped barrier arm',
  category: 'tech',
  use: 'A checkpoint or parking barrier boom drops on its hinge and settles with a gentle bounce as a lane, gate or road closes.',
  find: {
    en: ['striped barrier arm', 'striped barrier arm bouncing gently', 'barrier arm bounce', 'gate arm swings down', 'striped barrier swinging shut', 'parking barrier boom', 'boom gate arm'],
    zh: ['条纹道闸臂', '道闸杆落下', '栏杆臂回弹', '条纹栏杆', '道闸起落杆'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  center: [1.25, 1.15],
  extentMax: 3.45,
  kind: 'jolt',
  objects: ['post', 'arm'],
  params: {
    armLength: { default: 2.2, min: 1.4, max: 3.1, about: 'Length of the striped boom from hinge to tip, in units.' },
    armWidth: { default: 0.3, min: 0.2, max: 0.44, about: 'Thickness of the striped boom, in units.' },
    stripes: { default: 5, min: 3, max: 8, about: 'How many diagonal warning stripes run along the boom.' },
    postHeight: { default: 1.05, min: 0.75, max: 1.35, about: 'Height of the hinge post above the ground, in units.' },
    startAngle: { default: 0.95, min: 0.4, max: 1.45, about: 'How high the boom is held when the play starts, in radians above the closed position.' },
    dropTime: { default: 0.42, min: 0.22, max: 0.85, about: 'Seconds the boom takes to fall to the closed position.' },
    rebound: { default: 1, min: 0, max: 2, about: 'How strongly the boom rebounds off the latch before settling; 0 settles flat with no rebound.' },
    bounceTime: { default: 0.18, min: 0.1, max: 0.3, about: 'Seconds each rebound takes, setting how quick or slow the rocking feels.' },
    dust: { default: 12, min: 0, max: 26, about: 'How many dust puffs kick up at the latch and hinge; 0 for none.' },
    sparks: { default: 8, min: 0, max: 20, about: 'How many sparks fly off the latch at impact; 0 for none.' },
  },
  variants: {
    swingShut: {
      about: 'A firm fast swing shut: the boom drops quickly to block the way and snaps into its latch with only a small rebound and a heavy puff of dust and sparks.',
      params: { dropTime: 0.26, startAngle: 1.15, rebound: 0.45, bounceTime: 0.12, dust: 20, sparks: 18, stripes: 6 },
    },
    lazy: {
      about: 'A slow lazy settle: the long boom drifts down over most of a second and rocks through soft drawn-out rebounds with barely any dust.',
      params: { dropTime: 0.78, startAngle: 0.78, armLength: 2.0, rebound: 1.6, bounceTime: 0.26, dust: 4, sparks: 2 },
    },
    short: {
      about: 'A stubby gate arm: short, thick and broad-striped, with a quick tight bounce and fewer dust puffs.',
      params: { armLength: 1.5, armWidth: 0.42, stripes: 3, startAngle: 0.72, dropTime: 0.32, bounceTime: 0.14, dust: 8, sparks: 6 },
    },
    tall: {
      about: 'A tall checkpoint barrier: a high post and a long many-striped boom that settles slowly with a heavier rebound and more dust.',
      params: { armLength: 2.85, postHeight: 1.28, stripes: 7, dropTime: 0.56, rebound: 1.3, bounceTime: 0.22, dust: 16, sparks: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
