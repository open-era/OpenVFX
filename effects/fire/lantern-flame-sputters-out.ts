import { clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { sputterFlame } from '../../shapes/lantern-flame-sputters-out.ts';

type Params = 'lanternSize' | 'flameHeight' | 'sputter' | 'gutter' | 'sparks' | 'smoke' | 'glow' | 'draft';

const DURATION = 2.8;
/** Seconds of steady burn before the flame starts to gutter. */
const HOLD = 0.45;
const UP = Math.PI / 2;

// The lantern is a turned fuel bowl and vented cap standing on the ground; three bowed wire guards and a bail
// swing over the flame in space. Profiles are [radius, height] in lantern units, bottom to top.
const BASE_PROFILE: readonly Vec2[] = [
  [0.26, 0], [0.29, 0.025], [0.29, 0.07], [0.23, 0.13], [0.17, 0.18], [0.155, 0.24], [0.14, 0.30],
];
const CAP_PROFILE: readonly Vec2[] = [
  [0.12, 0], [0.20, 0.005], [0.25, 0.045], [0.215, 0.10], [0.14, 0.15], [0.075, 0.20],
  [0.065, 0.26], [0.075, 0.30], [0.03, 0.33],
];

/** Shared builder for the full and the calm (reduced-motion) play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { lanternSize, flameHeight, sputter, gutter, sparks, smoke, glow: glowReach, draft } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = lanternSize * k;
  const flat = fx.look.solid > 0;
  const dieT = HOLD + gutter;
  const wickY = 0.31 * S;
  const capY = 0.72 * S;
  const topY = 1.05 * S;
  const flameHalf = 0.235 * S * flameHeight;

  // Seeded phases give every play its own flutter and its own turn of the wire cage.
  const ph0 = fx.rand.next() * TAU;
  const ph1 = fx.rand.next() * TAU;
  const ph2 = fx.rand.next() * TAU;
  const ph3 = fx.rand.next() * TAU;
  const turn = fx.rand.next() * TAU;

  const flick = (t: number): number =>
    0.56 * Math.sin(TAU * 2.9 * t + ph0) + 0.28 * Math.sin(TAU * 5.1 * t + ph1) + 0.16 * Math.sin(TAU * 8.3 * t + ph2);

  // Flame envelope 0..1: a steady burn, then deepening gutters until it dies at dieT.
  const envAt = (t: number): number => {
    if (t <= 0 || t >= dieT) return 0;
    const f = flick(t) * (calm ? 0.35 : 1);
    if (t <= HOLD) return 0.93 + 0.07 * f;
    const s = clamp01((t - HOLD) / gutter);
    const shrink = 1 - ease.inCubic(s);
    const depth = sputter * (0.4 + 0.6 * s);
    const dip = Math.pow(clamp01((f - 0.02) / 0.86), 1.4);
    const flare = Math.pow(clamp01((-f - 0.15) / 0.8), 1.2);
    const gut = Math.max(0.02, 1 - depth * 1.05 * dip) * (1 + 0.3 * depth * flare);
    return clamp01(shrink * gut);
  };

  // The wick ember burns under the flame, flares as the flame dips and cools for half a second after it dies.
  const emberAt = (t: number): number => {
    if (t < dieT) return 0.42 + 0.58 * (1 - envAt(t));
    return Math.pow(clamp01(1 - (t - dieT) / 0.55), 1.5);
  };

  // The lantern prop itself fades out cleanly (or shrinks, in a flat theme) at the very end of the play.
  const endFade = (u: number): number => 1 - ease.smooth(clamp01((u * DURATION - (DURATION - 0.38)) / 0.30));

  // ---- 1. The standing lantern: turned fuel bowl, vented cap, three bowed wire guards and a bail handle.
  fx.mesh({
    name: 'lantern', dur: DURATION, geometry: { kind: 'lathe', profile: BASE_PROFILE, segments: 14 },
    size: S, pos: [0, 0, 0], rot: turn,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.5, emissive: 0.08, alpha: endFade, fallback: 'none',
  });
  fx.mesh({
    name: 'lantern', dur: DURATION, geometry: { kind: 'lathe', profile: CAP_PROFILE, segments: 14 },
    size: S, pos: [0, 0, capY], rot: turn,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.1, alpha: endFade, fallback: 'none',
  });
  for (let i = 0; i < 3; i++) {
    const az = turn + TAU * i / 3;
    const ca = Math.cos(az), sa = Math.sin(az);
    fx.ribbon({
      name: 'lantern', dur: DURATION, segments: 10,
      path: (s): Vec3 => {
        const r = (0.255 - 0.02 * s + 0.095 * Math.sin(Math.PI * s)) * S;
        return [ca * r, (0.27 + 0.45 * s) * S, sa * r];
      },
      width: 0.034 * S, alpha: endFade,
      taper: s => 0.88 + 0.12 * Math.sin(Math.PI * s), color: i % 2 ? 'secondary' : 'primary', glow: 0.18,
    });
  }
  {
    const ha = turn + 0.55;
    const hca = Math.cos(ha), hsa = Math.sin(ha);
    fx.ribbon({
      name: 'lantern', dur: DURATION, segments: 12,
      path: (s): Vec3 => {
        const x = 0.115 * S * Math.cos(Math.PI * (1 - s));
        return [hca * x, (0.98 + 0.24 * Math.sin(Math.PI * s)) * S, hsa * x];
      },
      width: 0.032 * S, alpha: endFade,
      taper: s => 0.82 + 0.18 * Math.sin(Math.PI * s), color: 'secondary', glow: 0.2,
    });
  }

  // ---- 2. Warm light: a pool on the floor under the lantern and a soft halo about its heart, behind the flame.
  const poolDur = Math.min(DURATION - 0.28, dieT + 0.5);
  const poolFade = (t: number): number => 1 - ease.smooth(clamp01((t - (dieT + 0.02)) / 0.42));
  if (flat) {
    // Flat themes have no see-through paint: draw the pool and halo solid and shrink them away at the end.
    fx.shape(disc, {
      name: 'glow', space: 'ground', pos: [0, 0, 0.012], at: 0, dur: poolDur,
      size: u => {
        const t = u * poolDur;
        const e = t < dieT ? envAt(t) : 0;
        return 0.95 * S * glowReach * (0.68 + 0.32 * e);
      },
      color: 'secondary', color2: 'accent',
      alpha: u => {
        const t = u * poolDur;
        const e = t < dieT ? envAt(t) : 0;
        return (0.5 + 0.5 * Math.min(1, e * 1.15)) * poolFade(t);
      },
      glow: 0.2,
      p: { radius: 0.86, hole: -0.1, bloom: 0 },
    });
    fx.shape(disc, {
      name: 'glow', at: 0, dur: dieT,
      pos: [0, wickY + 0.76 * flameHalf, 0],
      size: u => 0.44 * S * (0.6 + 0.4 * envAt(u * dieT)),
      color: 'secondary', color2: 'primary', alpha: u => envAt(u * dieT), glow: 0.3,
      p: { radius: 0.86, hole: -0.1, bloom: 0 },
    });
  } else {
    fx.shape(glow, {
      name: 'glow', space: 'ground', pos: [0, 0, 0.012], at: 0, dur: poolDur,
      size: u => {
        const t = u * poolDur;
        const e = t < dieT ? envAt(t) : 0;
        return 0.95 * S * glowReach * (0.62 + 0.38 * e) * (0.35 + 0.65 * poolFade(t));
      },
      color: 'secondary', color2: 'accent',
      alpha: u => {
        const t = u * poolDur;
        const e = t < dieT ? envAt(t) : 0;
        return (0.5 + 0.5 * e) * poolFade(t);
      },
      glow: 0.35, p: { radius: 1, power: 1.7 },
    });
    fx.shape(glow, {
      name: 'glow', at: 0, dur: dieT,
      pos: [0, wickY + 0.76 * flameHalf, 0],
      size: u => 0.62 * S * (0.55 + 0.45 * envAt(u * dieT)),
      color: 'secondary', color2: 'primary',
      alpha: u => 0.52 * Math.pow(envAt(u * dieT), 1.3),
      glow: 0.55, p: { radius: 1, power: 2 },
    });
  }
  fx.light({
    name: 'glow', at: 0, dur: dieT,
    pos: [0, wickY + 0.15 * S, 0],
    color: 'primary', radius: 1.8 * S * glowReach,
    intensity: u => 0.35 + 0.9 * envAt(u * dieT),
  });

  // ---- 3. The flame itself: a spatial fire volume whose fallback is the upright wick flame.
  const fDur = dieT;
  fx.volume({
    name: 'flame', material: 'fire', fallback: sputterFlame, at: 0, dur: fDur,
    pos: (u): Vec3 => [0, wickY + 0.76 * flameHalf * envAt(u * fDur), 0],
    size: [u => 0.19 * S * (0.25 + 0.75 * envAt(u * fDur)), u => flameHalf * envAt(u * fDur)],
    thickness: 0.72,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.85,
    alpha: u => clamp01(envAt(u * fDur) * 1.6),
    density: 1,
    turbulence: 0.7 + 0.5 * sputter,
    flow: 0.5 + 0.35 * sputter,
    p: {
      width: u => 0.24 + 0.18 * envAt(u * fDur),
      sway: u => (0.25 + 0.75 * draft) * (1 + 0.35 * (1 - envAt(u * fDur))) * (calm ? 0.45 : 1),
      lean: u => draft * 0.24 * Math.sin(TAU * 0.8 * (u * fDur) + ph3) * ((u * fDur) > HOLD ? 1 : 0.35) * (calm ? 0.4 : 1),
    },
  });

  // ---- 4. The glowing wick ember at the base of the flame.
  const emberDur = dieT + 0.55;
  fx.shape(disc, {
    name: 'wick', at: 0, dur: emberDur,
    pos: [0, wickY + 0.015 * S, 0],
    size: u => 0.06 * S * (0.55 + 0.75 * emberAt(u * emberDur)),
    color: 'secondary', color2: 'core',
    alpha: u => clamp01(emberAt(u * emberDur) * 1.15),
    glow: 0.9,
    p: { radius: 0.62, hole: -0.1, bloom: 0.9 },
  });

  // ---- 5. Sparks spat from the wick as the flame gutters, sprayed into space and falling under gravity.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: HOLD, emit: gutter + 0.05,
    count: Math.max(1, Math.round(sparks * fx.intensity)),
    life: [0.4, 0.7], from: { shape: 'point', at: [0, wickY + 0.04] },
    flight: { from3d: { shape: 'sphere', at: [0, wickY + 0.04, 0], r: 0.035 }, tilt: 0.5, dragZ: 0.9, flowZ: 0.1 },
    dir: UP, spread: 1.4, speed: [1.0, 2.7], gravity: 2.0, drag: 0.7,
    size: [0.04, 0.08], aspect: [2.2, 3.8], sizeOver: fall(0.12, ease.out),
    material: 'embers', color: ['core', 'accent', 'primary', 'secondary'], glow: 0.9, velocityStretch: 0.4,
  });

  // ---- 6. A thin plume of smoke rising through the chimney vent as the flame gutters and dies.
  const smokeAt = Math.max(0.2, dieT - 0.38);
  fx.sprites({
    name: 'smoke', sprite: 'puff', at: smokeAt, emit: 0.55,
    count: Math.max(1, Math.round(smoke * fx.intensity)),
    life: [0.45, 0.68], from: { shape: 'point', at: [0, topY] },
    flight: { from3d: { shape: 'sphere', at: [0, topY, 0], r: 0.05 }, tilt: 0.22, dragZ: 0.9, flowZ: 0.16 },
    dir: UP, spread: 0.5, speed: [0.55, 1.15], gravity: -0.85, drag: 0.9,
    size: [0.055 * S, 0.105 * S], sizeOver: u => 0.65 + 1.8 * u,
    alphaOver: fade(0.1, 0.42),
    material: 'smoke', color: ['secondary', 'primary', 'accent', 'core'], glow: 0,
  });

  // ---- 7. Sounds: the steady hiss of the wick, its sputtering, and the last soft pop as it goes out.
  fx.sound('fire', { at: 0, volume: 0.22, pitch: 1.08 });
  fx.sound('hiss', { at: HOLD + 0.08, volume: 0.22, pitch: 0.92 });
  fx.sound('hiss', { at: HOLD + gutter * 0.62, volume: 0.16, pitch: 1.05 });
  fx.sound('pop', { at: dieT - 0.04, volume: 0.2, pitch: 0.86 });
}

export default defineEffect({
  id: 'fire.lantern-flame-sputters-out',
  title: 'Lantern flame sputtering out',
  category: 'fire',
  use: 'Play at the base of a single standing lantern when its flame gutters, spits and dies, leaving a wisp of smoke.',
  find: {
    en: ['lantern flame sputtering out', 'single lantern going dark', 'old lamp wick gutters and dies', 'isolated lamp flickers out', 'small lantern snuffed out'],
    zh: ['提灯火焰忽明忽暗熄灭', '灯笼里的火苗燃尽', '孤灯忽闪熄灭', '油灯灯芯挣扎熄灭'],
  },
  events: ['game.over'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.85],
  extent: 1.5,
  extentMax: 2.0,
  kind: 'flame',
  objects: ['lantern'],
  elemental: true,
  params: {
    lanternSize: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the lantern prop and everything it holds.' },
    flameHeight: { default: 1, min: 0.65, max: 1.35, about: 'Height of the flame inside the lantern.' },
    sputter: { default: 0.7, min: 0.25, max: 1, about: 'How deeply and often the flame gutters before it goes out.' },
    gutter: { default: 1.05, min: 0.6, max: 1.25, about: 'Seconds the flame sputters before it dies.' },
    sparks: { default: 12, min: 4, max: 24, about: 'How many sparks are spat out as the flame gutters.' },
    smoke: { default: 8, min: 3, max: 16, about: 'How many puffs of smoke rise from the chimney.' },
    glow: { default: 1, min: 0.6, max: 1.4, about: 'Reach of the warm light cast on the ground.' },
    draft: { default: 0.4, min: 0.1, max: 0.8, about: 'How far a draft leans and wavers the flame.' },
  },
  variants: {
    briefSnuff: { about: 'A quick snuff-out with little smoke and only a few sparks.', params: { gutter: 0.6, sputter: 0.5, flameHeight: 0.8, sparks: 4, smoke: 3, draft: 0.2 }, speed: 1.1 },
    gusty: { about: 'A strong draft whips the flame sideways and throws a spray of sparks.', params: { draft: 0.8, sputter: 0.95, sparks: 20, flameHeight: 1.15 }, wind: 4 },
    smoky: { about: 'A dim, slow gutting that leaves a thick plume of smoke.', params: { smoke: 16, glow: 0.7, flameHeight: 0.8, gutter: 1.15, sparks: 5 }, speed: 0.9 },
    bigHearth: { about: 'A tall lantern burning bright before a long, deep sputter.', params: { lanternSize: 1.25, flameHeight: 1.35, glow: 1.4, gutter: 1.25, sputter: 0.8 }, speed: 0.95 },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
