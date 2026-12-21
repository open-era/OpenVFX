import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { filmPeel, filmTear, legSliver } from '../../shapes/leg-pierces-film.ts';
import { puddleRipple } from '../../shapes/puddle.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'radius' | 'tear' | 'dimple' | 'flaps' | 'curl' | 'droplets' | 'throw' | 'height' | 'ripple';

const DURATION = 1.6;
// Extra quad margin around the ripple rings so their soft outer glow never clips into a square.
const ROOM = 1.15;
// Sheet outer radius in uv units (matches the filmTear shape default).
const SHEET = 0.92;
// The leg: a slim shin and a stouter thigh, both solid columns of fx.mesh (radius is 0.22 of height).
const SHIN_H = 1.15;
const THIGH_H = 1.5;
const KNEE = 1.08;
const SHIN_R = 0.22 * SHIN_H;
const THIGH_R = 0.22 * THIGH_H;
const LEG_R = 0.30;

/** Smooth 0..1 ramp for timing curves. */
function smooth01(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, tear, dimple, flaps, curl, droplets, throw: throwSpeed, height, ripple } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * (calm ? 0.94 : 1);
  const phase = fx.rand.next();
  const tearAt = 0.2;
  const tearDur = 0.18;
  const nFlaps = Math.max(3, Math.round(flaps));
  const legUv = Math.min(0.32, LEG_R / R);
  const tearUv = Math.max(legUv + 0.12, tear * SHEET);
  // World radius of the torn opening on the surface.
  const rimR = tearUv * R;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  // ---- 1. The taut water film sheet lying on the surface, dimpling around the leg and tearing open.
  const filmDur = DURATION - 0.04;
  const retractStart = 1.06;
  const retractEnd = 1.44;
  const retractAt = (u: number): number => ease.in(Math.max(0, Math.min(1, (u * filmDur - retractStart) / (retractEnd - retractStart))));
  const filmOpen = (u: number): number => {
    const t = u * filmDur;
    const snapped = ease.outCubic(Math.max(0, Math.min(1, (t - tearAt) / tearDur)));
    const start = legUv * (1 - 0.06 * dimple);
    const open = start + (tearUv - start) * snapped;
    return open + (1.08 - open) * retractAt(u);
  };
  const filmOut = (u: number): number => SHEET * (1 - retractAt(u));
  const filmDimple = (u: number): number => {
    const t = u * filmDur;
    return dimple * smooth01(t / 0.15) * (1 - smooth01((t - tearAt) / (tearDur + 0.06)));
  };
  fx.shape(filmTear, {
    name: 'film', space: 'ground', dur: filmDur, pos: [0, 0], size: R,
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: keys([0, 1], [0.9, 1], [1, 0]),
    glow: 0.12,
    p: {
      open: filmOpen,
      out: filmOut,
      dimple: filmDimple,
      lobes: nFlaps,
      spread: calm ? 0.55 : 0.82,
      lip: 0.05 + 0.03 * Math.min(1, dimple),
      phase,
    },
  });

  // ---- 2. Ring ripples racing away across the surface from the tear.
  const reach = radius * 0.95 * ripple * k * (calm ? 0.78 : 1);
  const reachDur = 1.16;
  if (flat) {
    const w0 = (0.16 * Math.sqrt(chunk)) / ROOM;
    const minVisible = fx.look.theme.pixel > 0 ? 0.095 / ROOM : 0.045 / ROOM;
    fx.shape(puddleRipple, {
      name: 'ripples', space: 'ground', at: tearAt, dur: reachDur, pos: [0, 0], size: reach * ROOM,
      color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.14 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: keys([0, w0], [0.48, Math.max(minVisible, w0 * 0.5)], [0.8, minVisible], [0.94, 0]),
      },
    });
    const w1 = (0.14 * Math.sqrt(chunk)) / ROOM;
    const minEcho = fx.look.theme.pixel > 0 ? 0.105 / ROOM : 0.048 / ROOM;
    fx.shape(puddleRipple, {
      name: 'ripples', space: 'ground', at: tearAt + 0.14, dur: reachDur - 0.12, pos: [0, 0],
      size: reach * 0.62 * ROOM,
      color: 'secondary', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.14 / ROOM, 0.86 / ROOM, ease.outCubic),
        width: keys([0, w1], [0.5, Math.max(minEcho, w1 * 0.52)], [0.8, minEcho], [0.94, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ripples', space: 'ground', at: tearAt, dur: reachDur, pos: [0, 0], size: reach * ROOM,
      color: 'accent', color2: 'core', glow: 0.8,
      alpha: keys([0, 0], [0.07, 0.9], [0.32, 0.95], [0.72, 0.42], [1, 0]),
      p: {
        radius: ramp(0.14 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: ramp(0.13 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.75,
      },
    });
    fx.shape(ring, {
      name: 'ripples', space: 'ground', at: tearAt + 0.14, dur: reachDur - 0.12, pos: [0, 0],
      size: reach * 0.62 * ROOM,
      color: 'secondary', color2: 'core', glow: 0.7,
      alpha: keys([0, 0], [0.1, 0.85], [0.7, 0.38], [1, 0]),
      p: {
        radius: ramp(0.15 / ROOM, 0.86 / ROOM, ease.outCubic),
        width: ramp(0.12 / ROOM, 0.022 / ROOM, ease.out),
        bloom: 0.7,
      },
    });
  }

  // ---- 3. Torn tongues of film peeling back and curling over around the leg, attached at the torn edge.
  const tongueRim = Math.min(1.45, rimR);
  for (let i = 0; i < nFlaps; i += 1) {
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const a = phase * Math.PI * 2 + ((i + 0.5 + 0.4 * (r1 - 0.5)) * Math.PI * 2) / nFlaps;
    const outward = Math.cos(a);
    const back = Math.sin(a);
    const scale = Math.sqrt(R / 1.7);
    const hh = (0.84 + 0.3 * r2 + 0.16 * Math.max(0, back)) * (calm ? 0.94 : 1) * scale;
    const hw = hh * 1.08;
    const x = outward * tongueRim * (1.02 + 0.2 * r1);
    const posY = 0.95 * hh + 0.05 * Math.max(0, back) * hh;
    const lean = -outward * 0.24;
    const side = outward < 0 ? -1 : 1;
    const delay = 0.015 * i;
    const tongueDur = DURATION - 0.26 - delay;
    const show = (u: number): number => smooth01(u / 0.13) * smooth01((1 - u) / 0.24);
    const curlAt = (u: number): number => curl * (0.35 + 0.65 * ease.outCubic(Math.min(1, u * 1.8)));
    fx.shape(filmPeel, {
      name: 'peel', at: tearAt - 0.02 + delay, dur: tongueDur,
      pos: [x, posY], rot: lean,
      size: [(u: number) => hw * show(u), (u: number) => hh * show(u)],
      color: 'accent', color2: 'core', color3: 'secondary',
      glow: 0.12,
      p: { curl: curlAt, thick: 0.28 + 0.1 * r1, side, phase: r2 },
    });
  }

  // ---- 4. Droplets torn out of the film: a 3D fountain of drops around the leg, under real gravity.
  const dropCount = Math.max(6, Math.round(droplets * fx.intensity * (calm ? 0.55 : 1)));
  const coneR = Math.max(0.18, rimR * 0.85);
  const coneH = coneR * (0.25 + 0.5 * height);
  const speedScale = throwSpeed * Math.sqrt(R / 1.7) * k * (calm ? 0.72 : 1);
  const dScale = (0.72 + 0.28 * (R / 1.7)) / Math.pow(chunk, 0.2);
  fx.field({
    name: 'droplets', sprite: 'drop', count: dropCount, at: tearAt + 0.01, emit: 0.1,
    life: [0.42, 0.75],
    from3d: { shape: 'cone', at: [0, 0.06, 0], r: coneR, h: coneH },
    speed: [1.95 * speedScale, 3.3 * speedScale],
    gravity: 8.6 * (calm ? 0.75 : 1), drag: 0.55,
    size: [0.072 * dScale, 0.118 * dScale], aspect: [1.3, 1.85], rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.14, 1], [0.78, 0.86], [1, 0.1]),
    alphaOver: fade(0.04, 0.34),
    color: ['core', 'primary', 'accent', 'secondary'], glow: 0.85,
  });

  // ---- 5. The leg itself: a solid shin and thigh standing through the torn film (objects: leg).
  // It sinks back out of the tear at the end so the effect closes cleanly.
  const sink = (u: number): number => 1 - ease.in(Math.max(0, Math.min(1, (u - 0.86) / 0.125)));
  fx.mesh({
    name: 'leg', geometry: 'column', pos: [0, 0, 0], size: (u: number) => SHIN_H * sink(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.6, emissive: 0.06,
    fallback: {
      shape: legSliver,
      spec: {
        pos: (u: number) => [0, SHIN_H * 0.5 * sink(u)] as const,
        size: [(u: number) => SHIN_R * sink(u), (u: number) => SHIN_H * 0.5 * sink(u)],
        color: 'secondary', color2: 'primary', color3: 'accent',
        p: { aspect: SHIN_R / (SHIN_H * 0.5) },
      },
    },
  });
  fx.mesh({
    name: 'leg', geometry: 'column', pos: [0.05, 0.02, KNEE * sink(0)],
    size: (u: number) => THIGH_H * sink(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: 0.05,
    fallback: {
      shape: legSliver,
      spec: {
        pos: (u: number) => [0.05, KNEE * sink(u) + THIGH_H * 0.5 * sink(u)] as const,
        size: [(u: number) => THIGH_R * sink(u), (u: number) => THIGH_H * 0.5 * sink(u)],
        color: 'secondary', color2: 'primary', color3: 'accent',
        p: { aspect: THIGH_R / (THIGH_H * 0.5) },
      },
    },
  });

  // ---- Sound: the press, the film giving way, and the fall of drops.
  fx.sound('step', { at: 0.02, volume: 0.3, pitch: 0.72 });
  fx.sound('splash', { at: tearAt, volume: 0.62, pitch: calm ? 1 : 1.1 });
  fx.sound('drip', { at: tearAt + 0.17, volume: 0.2, pitch: 1.28 });
}

export default defineEffect({
  id: 'water.leg-pierces-film',
  title: 'Leg pierces water film',
  category: 'water',
  use: 'Play on a water surface where a leg or shin drives through a taut film, to show it dimple, tear open around the limb and peel back.',
  find: {
    en: ['leg pierces water film', 'shin breaks water film', 'water film tears around leg', 'foot punctures water skin', 'membrane rips at leg'],
    zh: ['腿刺穿水膜', '小腿破开水膜', '水膜在腿边撕裂', '脚踩破水面薄膜', '水面薄膜撕开'],
  },
  events: ['water.splash', 'footstep'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.7],
  extent: 2.6,
  extentMax: 3.8,
  kind: 'peel',
  objects: ['leg'],
  elemental: true,
  params: {
    radius: { default: 1.7, min: 1.15, max: 2.4, about: 'Half-size of the taut water film sheet around the leg.' },
    tear: { default: 0.52, min: 0.34, max: 0.7, about: 'How far across the film the ragged tear opens, as a share of the sheet radius.' },
    dimple: { default: 0.7, min: 0.25, max: 1, about: 'How deeply the film stretches around the leg before it gives way.' },
    flaps: { default: 5, min: 3, max: 7, about: 'Number of torn film tongues peeling up around the leg.' },
    curl: { default: 1, min: 0.35, max: 1.6, about: 'How far the peeled tongues curl over as they rise.' },
    droplets: { default: 46, min: 16, max: 84, about: 'Number of droplets thrown off the torn film.' },
    throw: { default: 1, min: 0.6, max: 1.3, about: 'How hard the droplets are flung out from the tear.' },
    height: { default: 1, min: 0.45, max: 1.5, about: 'How steeply the droplets leap from the surface.' },
    ripple: { default: 1, min: 0.5, max: 1.6, about: 'How far the ring ripples spread across the surface.' },
  },
  variants: {
    shallowDip: {
      about: 'A bare shin sinks just under the film, opening a narrow ragged hole with a few low droplets.',
      params: { radius: 1.25, tear: 0.42, dimple: 0.45, flaps: 3, curl: 0.65, droplets: 22, throw: 0.75, height: 0.7, ripple: 0.7 },
    },
    violentPlunge: {
      about: 'A heavy leg plunges through, ripping the film wide with tall curling tongues and a high fan of spray.',
      speed: 1.15,
      params: { radius: 2.1, tear: 0.66, dimple: 1, flaps: 7, curl: 1.35, droplets: 76, throw: 1.25, height: 1.3, ripple: 1.45 },
    },
    glassySkin: {
      about: 'A cold glassy skin cracks open into stiff pale tongues and a thin trickle of droplets.',
      colors: ['#bfe9ff', '#3f74a8', '#eaffff'],
      params: { radius: 1.55, tear: 0.52, dimple: 0.55, flaps: 6, curl: 1.5, droplets: 30, throw: 0.8, height: 0.55, ripple: 1.25 },
    },
    rainTick: {
      about: 'A quick light poke leaves small stiff tongues and wide slow rings in the film.',
      speed: 1.35,
      params: { radius: 1.4, tear: 0.46, dimple: 0.4, flaps: 4, curl: 0.55, droplets: 18, throw: 0.65, height: 0.55, ripple: 1.5 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
