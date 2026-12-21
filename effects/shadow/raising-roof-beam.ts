import { clamp01, defineEffect, ease, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lampHalo, postTimber, roofBeam, roofShadow, workLamp } from '../../shapes/raising-roof-beam.ts';

type Params =
  | 'span'
  | 'postHeight'
  | 'overhang'
  | 'thickness'
  | 'restGap'
  | 'shadowReach'
  | 'contract'
  | 'lampGlow'
  | 'riseTime'
  | 'dust';

// 2.4 s: the beam climbs and seats by 1.0 s, the lamp holds full, then everything closes out before the end.
const DURATION = 2.4;
const RISE_START = 0.12;
const FADE_START = 1.9;
const FADE_END = 2.3;

/** Smoothstep 0..1 over t. */
const smooth = (t: number): number => {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
};

/** Shared builder for the normal play and the calm reduced-motion one. */
function raiseFrame(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const span = p.span * k;
  const postH = p.postHeight * k;
  const overhang = p.overhang * k;
  const thick = p.thickness * k;
  const restGap = p.restGap * k;
  const tail = k * 0.06;
  const halfLen = span + overhang;
  const depth = 0.34 * k;
  const lampGlow = p.lampGlow;
  const riseDur = calm ? Math.min(1.42, Math.max(0.8, p.riseTime * 1.08)) : p.riseTime;
  const seatT = RISE_START + riseDur;
  const fadeStart = Math.max(FADE_START, seatT + 0.45);
  const fadeEnd = FADE_END;

  // Seeded offsets so every play has its own grain, shadow edge and sway.
  const grain = fx.rand.range(0.5, 9.5);
  const noise = fx.rand.range(0.5, 9.5);
  const phase = fx.rand.range(0, TAU);
  const swayPhase = fx.rand.range(0, TAU);
  const tiltAim = fx.rand.range(-0.02, 0.02);

  // The lamp brightens with the lift, holds, then dims as the play closes.
  const lampUp = (t: number): number => smooth((t - 0.08) / Math.max(0.25, seatT - 0.08));
  const lampSet = fadeStart - 0.28;
  const lampDown = (t: number): number => 1 - smooth((t - lampSet) / (fadeEnd - lampSet));
  const bright = (t: number): number => {
    const up = lampUp(t);
    const flicker = calm ? 0 : 0.032 * Math.sin(t * 41 + phase) * Math.sin(t * 17 + phase * 2);
    return clamp01((0.16 + 0.84 * up + flicker * up) * lampDown(t));
  };

  // Beam climb: fast out, slow settle, a small knock overshoot at the seat unless reduced motion.
  const climb = (t: number): number => {
    const v = clamp01((t - RISE_START) / riseDur);
    const e = ease.inOut(v);
    if (calm) return e;
    const d = t - seatT;
    return e + (d > 0 ? 0.03 * Math.sin(d * 22) * Math.exp(-d * 9) : 0);
  };
  const seatPulse = (t: number): number => {
    const d = t - seatT;
    if (d < 0) return 0;
    return (calm ? 0.5 : 1) * Math.exp(-(d * d) / (calm ? 0.07 : 0.02));
  };
  const endFade = (t: number): number => 1 - smooth((t - fadeStart) / (fadeEnd - fadeStart));

  // Beam geometry: the drawn timber's bottom sits on the posts when seated and above the ground at rest.
  const halfH = thick * 0.72;
  const restY = restGap + 0.432 * thick;
  const seatY = postH + 0.432 * thick;
  const travel = seatY - restY;
  const beamTilt = (t: number): number => {
    if (calm) return 0;
    const v = clamp01((t - RISE_START) / riseDur);
    return tiltAim * (1 - v) + 0.026 * (1 - v) * Math.sin(t * 6.5 + swayPhase);
  };

  // ---- 1. Cast shadow on the ground: its bar and legs slide in and shorten as the lamp brightens.
  const reachX0 = p.shadowReach * k;
  const reachZ0 = p.shadowReach * 0.42 * k;
  const postR = 0.22 * postH;
  const shadowPostR = 0.19 * postH + 0.02 * k;
  const beamD = 0.28 * thick + 0.025 * k;
  const zLo = Math.min(-shadowPostR, -beamD);
  const zHi = reachZ0 + Math.max(shadowPostR, beamD);
  const halfZ = 0.5 * (zHi - zLo);
  const oz = 0.5 * (zHi + zLo);
  const halfX = halfLen + 0.5 * reachX0;
  const ox = -0.5 * reachX0;
  const keepShadow = (t: number): number => 1 - p.contract * lampUp(t);
  fx.shape(roofShadow, {
    name: 'shadow',
    space: 'ground',
    pos: [ox, oz],
    size: [halfX, halfZ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    alpha: (u) => endFade(u * DURATION),
    p: {
      span,
      half: halfLen,
      reachX: (u) => reachX0 * keepShadow(u * DURATION),
      reachZ: (u) => reachZ0 * keepShadow(u * DURATION),
      postR: shadowPostR,
      beamD,
      noise,
      ox,
      oz,
    },
  });

  // ---- 2. Posts: two pairs standing still in depth, holding the frame while the beam climbs.
  const postFade = (u: number): number => endFade(u * DURATION);
  const postSpec = (x: number, z: number): void => {
    fx.mesh({
      name: 'posts',
      geometry: 'column',
      count: 1,
      pos: [x, z, 0],
      radius: 0,
      variation: 0,
      tilt: 0,
      rot: 0,
      size: (u) => postH * postFade(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.52,
      emissive: 0.04,
      fallback: {
        shape: postTimber,
        spec: {
          name: 'posts',
          pos: (u) => [x, postH * 0.5 * postFade(u) + z * 0.5],
          size: [(u) => postR * 1.3 * postFade(u), (u) => postH * 0.5 * postFade(u)],
          color: 'primary',
          color2: 'secondary',
          color3: 'accent',
          p: { grain, light: (u) => bright(u * DURATION) },
        },
      },
    });
  };

  // Back pair first, then beam, then the near pair so the beam reads between them in the flat view.
  postSpec(-span, depth);
  postSpec(span, depth);

  // ---- 3. The timber beam rising between the posts, landing on their tops as the lamp peaks.
  fx.shape(roofBeam, {
    name: 'beam',
    pos: (u) => [0, restY + travel * climb(u * DURATION)],
    size: [halfLen + tail, halfH],
    rot: (u) => beamTilt(u * DURATION),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.06,
    alpha: (u) => endFade(u * DURATION),
    p: {
      grain,
      light: (u) => bright(u * DURATION),
      seat: (u) => seatPulse(u * DURATION),
    },
  });

  postSpec(-span, -depth);
  postSpec(span, -depth);

  // ---- 4. The work lamp: a halo that swells with the light, the lantern body, and a short-lived light.
  const lampX = span + 0.55 * k;
  const lampY = postH + 0.52 * k;
  const haloMax = (0.28 + 0.36 * lampGlow) * k;
  const soft = fx.look.edge > 0.2;
  fx.shape(lampHalo, {
    name: 'lamp',
    pos: [lampX, lampY],
    size: (u) => haloMax * clamp01(bright(u * DURATION)),
    color: 'accent',
    color2: 'primary',
    glow: soft ? 0.6 : 0.06,
    p: { radius: 0.92 },
  });
  fx.shape(workLamp, {
    name: 'lamp',
    pos: [lampX, lampY],
    size: [0.40 * k, 0.46 * k],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.06,
    alpha: (u) => endFade(u * DURATION),
    p: { bright: (u) => clamp01(bright(u * DURATION)), grain },
  });
  fx.light({
    name: 'lamp',
    pos: [lampX, lampY],
    color: 'primary',
    intensity: (u) => (0.22 + 2.5 * lampGlow) * clamp01(bright(u * DURATION)),
    radius: postH * 2.6,
  });

  // ---- 5. Dust motes shaken loose where the beam seats, thrown out in three dimensions.
  const perSide = Math.max(1, Math.round((p.dust * fx.intensity) / 2));
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'dust',
      at: seatT,
      sprite: 'mote',
      count: perSide,
      from: { shape: 'point', at: [side * span, postH + 0.14 * k] },
      flight: { from3d: { shape: 'sphere', at: [side * span, postH + 0.08 * k, 0], r: 0.12 * k }, tilt: 0.35 },
      dir: Math.PI / 2,
      spread: 2.1,
      speed: [(calm ? 0.34 : 0.6) * k, (calm ? 0.78 : 1.4) * k],
      gravity: 2.2 * k,
      drag: 2.4,
      life: [0.42, 0.82],
      size: [0.055 * k * fx.rand.range(0.85, 1.15), 0.11 * k],
      sizeOver: (v) => 1 - v * v,
      color: ['core', 'accent', 'primary'],
      glow: 0.5,
      alphaOver: fall(0.45),
      spin: [-2, 2],
    });
  }

  fx.signal('raised', seatT);
  fx.sound('rise', { at: RISE_START, pitch: calm ? 0.82 : 0.92, volume: 0.55 });
  fx.sound('hit', { at: seatT, pitch: 0.66, volume: 0.48 });
}

export default defineEffect({
  id: 'shadow.raising-roof-beam',
  title: 'Raising roof beam',
  category: 'shadow',
  use: 'Place at the foot of a timber roof frame when the beam is hoisted between the standing posts and a work lamp brightens, pulling its cast shadow in.',
  find: {
    en: ['raising roof beam shrinking shadow', 'roof beam rises while shadow shrinks', 'timber beam hoisted between posts', 'lamp brightens cast shadow contracts', 'roof frame lifting beam shadow'],
    zh: ['屋顶梁升起影子缩小', '抬梁升起影子收窄', '木梁吊装影子收缩', '屋架立柱升梁'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.15,
  center: [0, 1.1],
  kind: 'shadow',
  objects: ['posts', 'beam'],
  params: {
    span: { default: 0.86, min: 0.68, max: 1.1, about: 'Half the spacing between the two post pairs in units.' },
    postHeight: { default: 1.42, min: 1.05, max: 1.75, about: 'Height of the standing posts in units.' },
    overhang: { default: 0.32, min: 0.15, max: 0.45, about: 'How far the ends of the beam reach past each post.' },
    thickness: { default: 0.34, min: 0.26, max: 0.46, about: 'Depth of the timber beam in units.' },
    restGap: { default: 0.14, min: 0.05, max: 0.42, about: 'Gap under the beam bottom before it starts to climb.' },
    shadowReach: { default: 1.05, min: 0.65, max: 1.5, about: 'Reach of the cast shadow on the ground while the lamp is dim.' },
    contract: { default: 0.58, min: 0.25, max: 0.85, about: 'Fraction the cast shadow shortens as the lamp brightens.' },
    lampGlow: { default: 1, min: 0.6, max: 1.45, about: 'Size and strength of the lamp halo and its light.' },
    riseTime: { default: 0.9, min: 0.55, max: 1.3, about: 'Seconds the beam takes to climb to the post tops.' },
    dust: { default: 14, min: 4, max: 26, about: 'Number of motes shaken loose when the beam seats; 0 for none.' },
  },
  variants: {
    barnRaising: {
      about: 'Tall posts and a long heavy beam hauled up slowly under a strong work lamp.',
      params: { postHeight: 1.7, riseTime: 1.24, overhang: 0.42, lampGlow: 1.32, thickness: 0.4 },
    },
    quickHoist: {
      about: 'A snappy lift with a short dim shadow and only a few settling motes.',
      params: { riseTime: 0.56, shadowReach: 0.72, contract: 0.34, dust: 5, restGap: 0.26 },
    },
    lowShed: {
      about: 'A low wide shed frame with a heavy beam and a long shadow that shrinks almost away.',
      params: { postHeight: 1.06, span: 1.08, overhang: 0.44, thickness: 0.44, shadowReach: 1.45, contract: 0.82, lampGlow: 0.68 },
    },
    moonlit: {
      about: 'A cold blue night build where a tall lamp sucks the cast shadow in tight.',
      colors: ['#9ccfff', '#31427a', '#e9f6ff', '#ffffff'],
      params: { lampGlow: 1.4, contract: 0.8, shadowReach: 1.3, riseTime: 1.1 },
    },
  },
  build(fx) {
    raiseFrame(fx, false);
  },
  reduced(fx) {
    raiseFrame(fx, true);
  },
});
