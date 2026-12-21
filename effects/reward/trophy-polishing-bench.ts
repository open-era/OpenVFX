import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { feltPad, trophyCup, trophyCupGeometry, trophyHandleLeftGeometry, trophyHandleRightGeometry, trophyPlinthGeometry } from '../../shapes/reward-trophy-polishing-bench.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'padSpeed'
  | 'swirlCount'
  | 'sheenGlow'
  | 'cupSize'
  | 'orbitRadius'
  | 'sparkles'
  | 'lint';

/** Two seconds: a whole number of frames at 15 fps (toon) and 12 fps (pixel), so stepped loops never stutter. */
const PERIOD = 2;
/** Opening lead-in duration before the standing polishing loop begins. */
const OPEN = 0.25;
/** Release duration after stop(): the felt pad lifts away and the sheen settles into an even glow. */
const RELEASE = 0.65;
const CUP_ROOM = 1.24;
const RING_ROOM = 1.24;
const UP = Math.PI / 2;

/** Closing size curve for the gilt cup: swells proudly as the sheen settles, then shrinks cleanly shut before release ends. */
function closeCup(e: number): number {
  if (e < 0.16) return 1 + 0.08 * ease.out(e / 0.16);
  if (e < 0.48) return 1.08 - 0.12 * ((e - 0.16) / 0.32);
  const x = Math.min(1, (e - 0.48) / 0.34);
  return 0.96 * (1 - ease.in(x));
}

/** Shared builder for normal and reduced-motion versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  // Whole turns per 2 s period so the circling felt pad and buffing swirls join seamlessly at u = 0 and u = 1.
  const turns = calm ? 0 : Math.max(1, Math.round(fx.p.padSpeed));
  const swirls = Math.max(1, Math.min(4, Math.round(fx.p.swirlCount)));
  const sheen = fx.p.sheenGlow;
  const cupR = fx.p.cupSize;
  const orbitR = fx.p.orbitRadius * cupR;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) || fx.look.backdrop === 'light' ? 'primary' : 'core');

  const phase0 = fx.rand.angle();
  const cupQuad = cupR * CUP_ROOM * k;
  // Lift so the pedestal plinth stands flush on the floor (z = 0 in ground coordinates).
  const liftY = 0.74 * cupQuad;
  // Centre of the gilt cup's curved bowl in world units.
  const bowlY = liftY + 0.22 * cupR;
  const padSize = Math.max(0.29 * cupR, 0.26) * k;
  const breathe = pulse(1);
  // Convex front shell outside the 3D cup bowl so the felt pad and swirls sweep over it without clipping.
  const shellR = Math.max(0.76 * cupR, orbitR * 1.3);
  const frontZ = (x: number): number =>
    Math.sqrt(Math.max((0.32 * cupR) ** 2, shellR * shellR - Math.min((shellR * 0.92) ** 2, x * x)));

  const padPosAt = (ang: number): Vec3 => {
    const x = Math.cos(ang) * orbitR;
    return [x, bowlY + Math.sin(ang) * orbitR * 0.68, frontZ(x)];
  };
  // Opening angle arrives cleanly at phase0 with matching velocity so the hand-off at OPEN is invisible.
  const introAng = (u: number): number => phase0 + turns * TAU * (OPEN / PERIOD) * (u - 1);
  const loopAng = (u: number): number => phase0 + turns * TAU * u;

  // ---- 1. Gilt race cup trophy bowl (opening + standing + proud settling close)
  const cupCloseSize = flat ? (e: number) => (closeCup(e) < 0.26 ? 0 : closeCup(e)) : closeCup;
  const cupColor3 = own('cup') ? 'primary' : 'accent';
  const emitCup = (opening: boolean): void => {
    const timing = opening ? { loop: false as const, dur: OPEN } : { at: OPEN };
    const alpha = opening && !flat ? fade(0.18, 0) : undefined;
    const size = opening ? (u: number) => cupQuad * (0.25 + 0.75 * ease.outBack(u)) : cupQuad;
    const close = opening ? undefined : { size: cupCloseSize };
    fx.mesh({
      name: 'cup', ...timing, geometry: trophyPlinthGeometry, size,
      color: 'secondary', color2: 'secondary', color3: 'primary', alpha, rim: 0.35, emissive: 0.14, close, fallback: 'none',
    });
    fx.mesh({
      name: 'cup', ...timing, geometry: trophyHandleLeftGeometry, size,
      color: cupColor3, color2: 'secondary', color3: 'primary', alpha, rim: 0.55, emissive: 0.22, close, fallback: 'none',
    });
    fx.mesh({
      name: 'cup', ...timing, geometry: trophyHandleRightGeometry, size,
      color: cupColor3, color2: 'secondary', color3: 'primary', alpha, rim: 0.55, emissive: 0.22, close, fallback: 'none',
    });
    fx.mesh({
      name: 'cup', ...timing, geometry: trophyCupGeometry, size,
      color: 'primary', color2: 'secondary', color3: cupColor3, alpha, rim: 0.65, emissive: 0.26, close,
      fallback: {
        shape: trophyCup,
        spec: opening
          ? {
              name: 'cup', loop: false, dur: OPEN, pos: [0, liftY], size,
              color: 'primary', color2: 'secondary', color3: cupColor3, alpha: flat ? 1 : fade(0.18, 0), glow: 0.45,
              p: { sheen: sheen * 0.85, sweep: introAng, even: 0, bloom: 0.85 },
            }
          : {
              name: 'cup', at: OPEN, pos: [0, liftY], size: cupQuad,
              color: 'primary', color2: 'secondary', color3: cupColor3, glow: 0.5,
              p: { sheen: (u) => sheen * (0.9 + 0.22 * breathe(u)), sweep: loopAng, even: 0.15, bloom: 0.85 },
              close: { size: cupCloseSize, p: { sheen: ramp(1, 1.55), even: ramp(1, 5.5) } },
            },
      },
    });
  };
  emitCup(true);
  emitCup(false);

  // ---- 2. Polished sheen halo behind the buffing swirls & pad (keeps pad and swirls crisp in neon)
  const sheenQuad = cupR * (0.94 + 0.18 * Math.min(1.6, sheen)) * RING_ROOM * k;
  const sheenRingW = Math.max((0.11 * (flat ? chunk * 0.92 : 1)) / RING_ROOM, pix ? 0.13 / Math.max(0.45, sheenQuad) : 0);
  if (soft) {
    fx.shape(glow, {
      name: 'sheen',
      at: OPEN,
      pos: [0, bowlY, 0.66 * cupR],
      size: cupR * (0.88 + 0.24 * sheen) * k,
      color: own('sheen') ? 'primary' : 'accent',
      color2: hot('sheen'),
      alpha: (u) => Math.min(0.38, (0.14 + 0.11 * breathe(u)) * sheen),
      glow: 1,
      p: { power: 2.0 },
      close: { alpha: keys([0, 1], [0.22, 1.55], [0.8, 0]) },
    });
  } else {
    fx.shape(solidRing, {
      name: 'sheen',
      at: OPEN,
      pos: [0, bowlY, 0.72 * cupR],
      size: sheenQuad,
      color: own('sheen') ? 'primary' : 'accent',
      color2: 'primary',
      glow: 0,
      p: {
        radius: (u) => (0.32 + 0.56 * ease.out(u)) / RING_ROOM,
        width: keys([0, 0], [0.09, sheenRingW], [0.42, sheenRingW * 0.85], [0.58, 0]),
      },
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // ---- 3. Bright polishing swirl ribbons widening behind the circling felt pad (standing loop)
  const swirlW = Math.max((0.115 + 0.055 * Math.min(1.5, sheen)) * Math.sqrt(cupR) * (flat ? 1.15 : 1), pix ? 0.11 : 0);
  // Thin to zero width while solid, then drop alpha to 0 once width is gone so no zero-width strip stays emitted at release end.
  const closeSwirl = { size: keys([0, 1], [0.18, 1.28], [0.46, 0]), alpha: keys([0, 1], [0.46, 1], [0.48, 0]) };
  for (let i = 0; i < swirls; i += 1) {
    const offsetAng = (i * TAU) / swirls;
    const radialScale = 0.84 + 0.2 * i;
    const arcSpan = calm ? 1.9 : 2.5 + 0.25 * i;
    const isAccent = i % 2 === 1;
    const swirlColor: Role | readonly Role[] = own('swirl')
      ? ['secondary', 'primary', 'primary']
      : soft
        ? isAccent
          ? ['secondary', 'accent', hot('swirl')]
          : ['secondary', 'primary', hot('swirl')]
        : isAccent
          ? 'accent'
          : 'primary';

    fx.ribbon({
      name: 'swirl',
      at: OPEN,
      path: (s, u): Vec3 => {
        const headAng = loopAng(u) + offsetAng;
        const a = headAng - (1 - s) * arcSpan;
        // Widens gently along the pass as the pad buffs outward.
        const r = orbitR * radialScale * (0.78 + 0.38 * s + 0.08 * breathe(u));
        const x = Math.cos(a) * r;
        return [x, bowlY + Math.sin(a) * r * 0.68, frontZ(x) - 0.03 * cupR + 0.06 * cupR * s];
      },
      head: 1,
      tail: 0,
      width: (u) => swirlW * (0.85 + 0.22 * breathe(u)),
      taper: (s) => Math.sin(s * Math.PI * 0.92) * (0.35 + 0.65 * s),
      color: swirlColor,
      alpha: flat ? 1 : 0.95,
      glow: 0.95,
      segments: 24,
      close: closeSwirl,
    });
  }

  // ---- 4. Plush felt polishing pad circling over the gilt bowl, lifting away cleanly on stop()
  const padClose = { size: keys([0, 1], [0.15, 1.06], [0.38, 0]) };
  fx.shape(feltPad, {
    name: 'pad',
    loop: false,
    dur: OPEN,
    pos: (u) => padPosAt(introAng(u)),
    size: (u) => padSize * (0.2 + 0.8 * ease.outBack(u)),
    color: own('pad') ? 'primary' : 'secondary',
    color2: own('pad') ? 'secondary' : 'accent',
    color3: 'primary',
    alpha: flat ? 1 : fade(0.2, 0),
    glow: 0.55,
    p: { radius: 0.62, bloom: 0.75 },
  });
  fx.shape(feltPad, {
    name: 'pad',
    at: OPEN,
    pos: (u) => padPosAt(loopAng(u)),
    size: (u) => padSize * (0.95 + 0.08 * breathe(u)),
    color: own('pad') ? 'primary' : 'secondary',
    color2: own('pad') ? 'secondary' : 'accent',
    color3: 'primary',
    glow: 0.55,
    p: { radius: 0.62, bloom: 0.75 },
    close: padClose,
  });

  // Celebratory settling sheen ring & crisp specular star glint as the pad lifts away on stop().
  if (flat) {
    fx.shape(solidRing, {
      name: 'sheen',
      when: 'stop',
      dur: RELEASE * 0.68,
      pos: [0, bowlY, 0.76 * cupR],
      size: sheenQuad * 1.05,
      color: own('sheen') ? 'primary' : 'accent',
      color2: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.25 / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
        width: keys([0, sheenRingW * 1.15], [0.4, sheenRingW * 0.84], [0.58, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'sheen',
      when: 'stop',
      dur: RELEASE * 0.72,
      pos: [0, bowlY, 0.76 * cupR],
      size: sheenQuad * 1.05,
      color: own('sheen') ? 'primary' : 'accent',
      color2: hot('sheen'),
      alpha: keys([0, 0.92], [0.35, 0.75], [1, 0]),
      glow: 0.95,
      p: {
        radius: ramp(0.22 / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
        width: ramp(sheenRingW * 1.2, sheenRingW * 0.2, ease.out),
        bloom: 0.95,
      },
    });
  }
  fx.shape(burst, {
    name: 'sheen',
    when: 'stop',
    at: 0.04,
    dur: RELEASE * 0.52,
    pos: [-0.2 * cupR, bowlY + 0.16 * cupR, 0.8 * cupR],
    size: (u) => (0.35 + 0.22 * sheen) * k * keys([0, 0.2], [0.25, 1], [0.75, 0.85], [1, 0])(u),
    rot: 0.35,
    color: own('sheen') ? 'primary' : 'accent',
    color2: hot('sheen'),
    alpha: flat ? 1 : keys([0, 0.4], [0.25, 1], [0.75, 0.8], [1, 0]),
    glow: 1,
    p: { spikes: 4, sharp: 2.8, inner: 0.14, jitter: 0.05 },
  });

  // ---- 5. Gleaming polish star glints lifting buoyantly off the gilt bowl (longest life 1 s divides PERIOD = 2 s)
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const sparkleSize: [number, number] = soft ? [0.1, 0.18] : [0.075, 0.13];
  const sparkleSizeOver = pix
    ? keys([0, 0.4], [0.22, 1], [0.72, 0.8], [1, 0])
    : keys([0, 0.25], [0.22, 1], [0.75, 0.82], [1, 0.15]);
  const sparkleAlpha = pix ? undefined : fade(0.1, 0.35);

  fx.sprites({
    name: 'sparkles',
    sprite: 'flare',
    rate: fx.p.sparkles * n,
    life: [0.5, 1],
    from: { shape: 'ring', r: Math.max(0.25, orbitR * 1.05), at: [0, bowlY] },
    depthOffset: p => (p.r[3] - 0.5) * cupR * 1.6,
    dir: UP,
    spread: 1.5,
    speed: [0.35, 1.05],
    drag: 1.6,
    gravity: -1.15,
    wobble: calm ? undefined : { amp: 0.09, freq: 1.8 },
    size: sparkleSize,
    sizeOver: sparkleSizeOver,
    alphaOver: sparkleAlpha,
    color: own('sparkles')
      ? ['primary', 'secondary']
      : soft
        ? [hot('sparkles'), 'accent', 'secondary']
        : ['accent', 'primary'],
    glow: 0.95,
    close: shrinkOut,
  });
  fx.sprites({
    name: 'sparkles',
    when: 'stop',
    sprite: 'flare',
    count: Math.max(4, Math.round(fx.p.sparkles * 0.65)) * n,
    emit: 0.1,
    life: [0.22, 0.36],
    from: { shape: 'ring', r: cupR * 0.45, at: [0, bowlY] },
    depthOffset: p => (p.r[3] - 0.5) * cupR * 1.5,
    dir: UP,
    spread: 2.2,
    speed: [0.8, 2.2],
    drag: 2.2,
    gravity: -1.2,
    size: sparkleSize,
    sizeOver: keys([0, 0.4], [0.25, 1], [0.72, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.2),
    color: own('sparkles')
      ? ['primary', 'secondary']
      : soft
        ? [hot('sparkles'), 'accent', 'primary']
        : ['accent', 'primary'],
    glow: 1,
  });

  // ---- 6. Fine felt buffing dust & metallic shimmer motes rising softly off the pad (0 for none)
  if (fx.p.lint >= 1) {
    const lintSize: [number, number] = soft ? [0.055, 0.095] : [0.055, 0.085];
    fx.sprites({
      name: 'lint',
      sprite: 'mote',
      rate: fx.p.lint * n,
      life: [0.5, 1],
      from: { shape: 'disc', r: cupR * 0.62, at: [0, bowlY] },
      depthOffset: p => (p.r[3] - 0.5) * cupR * 1.6,
      dir: UP,
      spread: 2.2,
      speed: [0.25, 0.85],
      drag: 1.8,
      gravity: -0.95,
      wobble: calm ? undefined : { amp: 0.12, freq: 1.5 },
      size: lintSize,
      sizeOver: pix
        ? keys([0, 0.45], [0.2, 1], [0.72, 0.78], [1, 0])
        : keys([0, 0.3], [0.2, 1], [0.75, 0.8], [1, 0.15]),
      alphaOver: sparkleAlpha,
      color: own('lint') ? ['primary', 'secondary'] : ['secondary', 'primary'],
      glow: 0.75,
      close: shrinkOut,
    });
  }

  // ---- Warm workshop bench lamp bounce & polishing sounds
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, bowlY],
    color: 'primary',
    intensity: (u) => (0.75 + 0.3 * breathe(u)) * Math.min(1.5, sheen),
    radius: (2.2 + cupR * 1.4) * k,
    close: { alpha: keys([0, 1], [0.22, 1.35], [0.88, 0]) },
  });
  fx.sound('charge', { loop: true, volume: 0.32, pitch: 1.28 });
  fx.sound('sparkle', { when: 'stop', volume: 0.62, pitch: 1.2 });
}

export default defineEffect({
  id: 'reward.trophy-polishing-bench',
  title: 'Trophy Polishing Bench',
  category: 'reward',
  use: 'A plush felt pad circles steadily over the gilt bowl of a race cup trophy, leaving widening bright polishing swirls and lifting sparkles until stop() lifts the pad away in an even mirror glow. Place it at the trophy centre.',
  find: {
    en: [
      'trophy polish',
      'race cup',
      'gilt cup',
      'felt pad',
      'polish swirl',
      'award shine',
      'gold trophy',
      'buffing sheen',
    ],
    zh: ['奖杯抛光', '金杯打磨', '擦拭光泽', '奖杯闪耀', '绒布打蜡', '镀金光晕'],
  },
  events: ['buff.luck', 'charge.gather', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  center: [0, 1.45],
  extentMax: 4.15,
  elemental: true,
  source: 'trophy-polishing-bench/felt-pad-circle-gilt-cup',
  params: {
    padSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Circles the felt polishing pad makes per 2 s loop; rounded to a whole number so the loop closes seamlessly.',
    },
    swirlCount: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of bright polishing swirl trails widening behind the circling pad; rounded to a whole number.',
    },
    sheenGlow: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Strength and brightness of the polished metallic sheen blooming across the gilt cup bowl.',
    },
    cupSize: {
      default: 1.25,
      min: 0.75,
      max: 1.85,
      about: 'Half-height of the gilt race cup trophy being polished, in units.',
    },
    orbitRadius: {
      default: 0.46,
      min: 0.22,
      max: 0.72,
      about: 'Radius of the circular buffing motion the felt pad traces over the cup bowl, as a share of cup size.',
    },
    sparkles: {
      default: 12,
      min: 3,
      max: 28,
      about: 'Gleaming polish star glints lifting off the freshly buffed cup per second.',
    },
    lint: {
      default: 8,
      min: 0,
      max: 24,
      about: 'Fine felt buffing dust and metallic shimmer motes rising off the pad per second; 0 for none.',
    },
  },
  variants: {
    giltGold: {
      about: 'A classic burnished gold race cup under a warm bench lamp: rich amber gilt, bright cream polish swirls and plenty of gleaming star glints.',
      colors: ['#ffd24c', '#8f5212', '#fff7cc'],
      params: { sheenGlow: 1.35, swirlCount: 3, sparkles: 20 },
    },
    sterlingSilver: {
      about: 'A cool sterling-silver championship chalice buffed briskly: crisp ice-chrome metal, fast three-turn circles and razor-bright white-blue sheen.',
      colors: ['#dbeafe', '#475569', '#7dd3fc'],
      speed: 1.2,
      params: { padSpeed: 3, swirlCount: 2, sheenGlow: 1.45, orbitRadius: 0.52, lint: 4 },
    },
    bronzeHeirloom: {
      about: 'A heavy antique bronze trophy worked slowly by hand: deep copper-mahogany patina, wide single swirl pass and lingering buffing dust.',
      colors: ['#d97736', '#592512', '#fcd34d'],
      speed: 0.78,
      params: { padSpeed: 1, swirlCount: 1, cupSize: 1.55, sheenGlow: 0.75, lint: 20 },
    },
    gleamOnly: {
      about: 'Pure buffing swirls and mirror-shine glints over an already-drawn game trophy, with the built-in cup silhouette and lint hidden.',
      colors: ['#fde047', '#ca8a04', '#ffffff'],
      params: { swirlCount: 4, sheenGlow: 1.5, sparkles: 24, lint: 0 },
      parts: { cup: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
