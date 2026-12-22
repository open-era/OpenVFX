import { bump, clamp01, defineEffect, ease, fall, ramp } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { captureLatches, captureLights, captureRim, probeNose } from '../../shapes/cosmic-capture.ts';

type Param =
  | 'ringGlow' | 'captureSpeed' | 'frost' | 'radius' | 'lights' | 'latches' | 'laps' | 'probeSize' | 'openness'
  | 'frostSize' | 'lightSize';

/** Seconds the whole play lasts. */
const DUR = 2;
/** Seconds the ring takes to open at the start. */
const OPEN = 0.22;
/** Seconds the ring and probe take to close up and go, at the end. */
const LEAVE = 0.4;
/** Seconds the probe takes to slide in at a capture speed of 1. */
const SLIDE = 0.85;
/** Seconds the latches take to clamp. */
const CLAMP = 0.16;
/** The ring's quad is this much bigger than the ring, so its glow is never cut off. */
const ROOM = 1.3;

/**
 * One builder for both versions. `calm` is the reduced-motion one: the lights fill in one by one instead of racing
 * round, the probe settles without a recoil and nothing shakes.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const sq = fx.p.openness;
  const Q = R * ROOM;
  const chunk = fx.look.chunk;
  const flat = fx.look.solid > 0;
  // Seconds the probe takes to slide in, and the moment the latches start to close.
  const ta = SLIDE / fx.p.captureSpeed;
  const tl = ta + CLAMP;
  const tc = DUR - LEAVE;
  const sec = (f: (t: number) => number): Curve => (u) => f(u * DUR);

  // ---- The probe's size, in units: its body half-height H, its nose, and the collar the latches close on. The tip
  // docks at C, which puts the collar at the ring's plane (x = 0).
  const H = fx.p.probeSize * R;
  const HQ = 1.35 * H;
  const NOSE = 1.5 * H;
  const C = NOSE + 0.55 * H;
  const LEN = C + 1.55 * R;
  const START = 1.75 * R;
  // The probe's quad is wider than the probe: its nose sits at 97% of the half-width and its tail ends at 94%.
  const HW = LEN / 1.91;
  // The ring and the probe both open from small at the start and close back to nothing at the end, together.
  const grow = (t: number): number => 0.3 + 0.7 * ease.outBack(clamp01(t / OPEN));
  const leave = (t: number): number => 1 - ease.in(clamp01((t - tc) / (LEAVE - 0.12)));
  const scale = (t: number): number => grow(t) * leave(t);

  // ---- The ring: a slanted rim with a gasket, lights round it and a seal pulse when the latches shut.
  const heat = (t: number): number => (t < tl - 0.04 ? 0 : Math.exp(-(t - tl + 0.04) / 0.2));
  const ringSize = sec((t) => Q * scale(t));
  const bloom = fx.p.ringGlow;
  const rimW = 0.1 * (0.8 + 0.2 * chunk);
  const rimGlow = Math.min(1, 0.3 + 0.35 * bloom);
  const rimP = { radius: 1 / ROOM, squash: sq, bloom };

  // Orient the capture port toward the approaching probe; keep ring, lights, latches and seal on its plane.
  const portFacing: [number, number, number] = [-0.5, 0, 0.866];
  const portPos = (d: number): [number, number, number] => [d * portFacing[0], d * portFacing[1], d * portFacing[2]];
  // The probe slides in on its own with flush upright thickness slices so it reads solid from side angles.
  const tip = (t: number): number => {
    const x = clamp01(t / ta);
    const slide = 0.45 * x + 0.55 * ease.out(x);
    const recoil = calm ? 0 : -0.05 * R * Math.sin(clamp01((t - tl + 0.05) / 0.22) * Math.PI) ** 2;
    return C - START * (1 - slide) + recoil;
  };
  const lampOn = (t: number): number => (t < tl ? (calm ? 0.6 : Math.floor(t * 7) % 2) : 1);
  const probeS = (t: number): number => (0.45 + 0.55 * ease.out(clamp01(t / 0.3))) * leave(t);
  for (const [zStep, pGlow] of [[-0.22, 0], [0, 0], [0.22, 0.2]] as const) {
    fx.shape(probeNose, {
      name: 'probe', dur: DUR, loop: false, facing: 'upright',
      size: [sec((t) => HW * probeS(t)), sec((t) => HQ * probeS(t))],
      pos: (u) => {
        const t = u * DUR;
        const s = probeS(t);
        return [tip(t) - 0.97 * HW * s, 0, zStep * H * s];
      },
      color: 'secondary', color2: 'primary', color3: 'accent', glow: pGlow,
      p: { h: 1 / 1.35, nose: NOSE / HQ, collar: C / HQ, lamp: sec(lampOn), bloom },
    });
  }

  // The ring itself, with the gasket in the second colour.
  fx.shape(captureRim, {
    name: 'ring', dur: DUR, loop: false, pos: portPos(0), facing: portFacing,
    size: ringSize, color: 'primary', color2: 'core', color3: 'secondary', glow: rimGlow,
    p: { ...rimP, width: rimW, heat: sec(heat) },
  });

  // The lights chase round the rim while the probe comes in, then all light together once it is held.
  const lap = calm ? 0 : fx.p.laps;
  const chase = (t: number): number => lap * ease.inOut(clamp01(t / ta));
  const lock = (t: number): number => {
    if (t < tl - 0.04) return calm ? 0.55 * clamp01(t / ta) : 0;
    return (0.82 + 0.18 * Math.cos((t - tl) * 9)) * (calm ? 1 : 1);
  };
  fx.shape(captureLights, {
    name: 'lights', dur: DUR, loop: false, pos: portPos(0.04 * R), facing: portFacing,
    size: ringSize, color: 'secondary', color2: 'core', color3: 'accent', glow: 0.8,
    p: {
      ...rimP, count: Math.round(fx.p.lights), dot: 0.055 * fx.p.lightSize * (0.85 + 0.15 * chunk), head: sec(chase),
      tail: calm ? 0.01 : 0.35, lock: sec(lock),
    },
  });

  // The latches clamp on the probe's body: the first thing the probe does once it has stopped.
  const grip = H / Q + 0.012;
  fx.shape(captureLatches, {
    name: 'latches', dur: DUR, loop: false, pos: portPos(0.07 * R), facing: portFacing,
    size: ringSize, color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      radius: 1 / ROOM, squash: sq, pairs: Math.round(fx.p.latches), jaw: 0.065 * (0.85 + 0.15 * chunk), grip,
      clamp: sec((t) => ease.outCubic(clamp01((t - ta) / CLAMP))), lock: sec((t) => (t >= tl ? 1 : 0)),
    },
  });

  // ---- The seal: a pulse that runs out from the rim as the latches shut. It thins away, so it leaves nothing grey.
  fx.shape(captureRim, {
    name: 'seal', at: ta + CLAMP * 0.5, dur: 0.3, loop: false, pos: portPos(0.02 * R), facing: portFacing,
    size: Q * 1.55 * k, color: 'core', color2: 'primary', color3: 'primary',
    glow: 0.6,
    p: {
      radius: ramp(0.62, 0.86, ease.outCubic), squash: sq, bloom: 0.6 * bloom, heat: 0,
      width: (u) => rimW * 0.45 * (1 - ease.out(u)),
    },
  });
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'seal', at: ta + CLAMP * 0.5, dur: 0.24, loop: false, size: R * 1.3 * k, color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => 0.4 * Math.min(1, bloom) * (1 - ease.out(u)), p: { power: 1.3 },
    });
  }
  fx.light({ name: 'seal', at: ta + CLAMP * 0.5, dur: 0.5, color: 'primary', radius: 3.5 * R, intensity: bump(0.25) });

  // ---- The frost: a puff from the seal that billows out, ice crystals that fly and glints that wink.
  const F = Math.round(fx.p.frost * k);
  const fs = fx.p.frostSize;
  const seal = { shape: 'line', from: [0, -0.78 * R], to: [0, 0.78 * R] } as const;
  if (F > 0) {
    fx.sprites({
      name: 'frost', at: tl, sprite: 'puff', count: Math.max(1, Math.round(F * 0.5)), emit: 0.05, life: [0.4, 0.7], from: seal,
      speed: [0.6 * R, 2 * R], drag: 2.6, size: [0.12 * fs, 0.24 * fs], sizeOver: ramp(0.6, 1.3, ease.outCubic), rot: [0, 6.28],
      color: ['core', 'accent', 'core'], alphaOver: (u) => 0.9 * (1 - ease.in(u)), glow: 0.35,
      depthOffset: (p) => (p.r[3] - 0.5) * (1.2 * R + 1.35 * R * ease.out(p.u)),
    });
    fx.sprites({
      name: 'frost', at: tl + 0.01, sprite: 'shard', count: Math.max(1, Math.round(F * 0.8)), emit: 0.04, life: [0.35, 0.65],
      from: seal, speed: [1.2 * R, 3.4 * R], drag: 3, size: [0.045 * fs, 0.085 * fs], aspect: [1.2, 2.2], rot: [0, 6.28],
      spin: calm ? 0 : [-6, 6], sizeOver: fall(0.35), alphaOver: fall(0.55), color: ['core', 'accent'], glow: 0.8,
      depthOffset: (p) => (p.r[3] - 0.5) * (1.3 * R + 1.6 * R * ease.out(p.u)),
    });
    fx.sprites({
      name: 'frost', at: tl + 0.04, sprite: 'flare', count: Math.max(1, Math.round(F * 0.22)), emit: 0.12, life: [0.25, 0.45],
      from: seal, speed: [0.2 * R, 0.9 * R], drag: 2.5, size: [0.07 * fs, 0.13 * fs], sizeOver: bump(0.3), color: ['core', 'accent'], glow: 1,
      depthOffset: (p) => (p.r[3] - 0.5) * (1.15 * R + 0.8 * R * ease.out(p.u)),
    });
  }

  // The whole thing as the latches take hold: the probe has stopped and the lights start to run.
  fx.sound('whoosh', { volume: 0.5, pitch: 1.1 });
  fx.sound('heavy', { at: ta + 0.02, volume: 0.6, pitch: 1.2 });
  if (F > 0) fx.sound('pop', { at: tl + 0.02, volume: 0.45, pitch: 1.6 });
  if (!calm) fx.feel({ at: ta + 0.02, shake: 0.14, zoom: 0.01 });
}

export default defineEffect({
  id: 'cosmic.space-stations',
  title: 'Space station capture',
  category: 'cosmic',
  kind: 'lamprow',
  use: 'A craft or probe docks with a station: play it on the station port. A glowing ring takes the probe, its lights chase round the rim, the latches clamp and a puff of frost bursts from the seal.',
  find: {
    en: ['space station', 'docking', 'capture ring', 'dock', 'docking port', 'latch', 'airlock', 'probe', 'berth', 'spacecraft dock', 'frost seal', 'habitat'],
    zh: ['空间站', '对接', '对接环', '捕获环', '锁定', '停靠', '气闸', '探测器', '太空', '霜'],
  },
  events: ['checkpoint', 'ui.confirm', 'level.complete'],
  timing: 'once',
  duration: DUR,
  extent: 2.6,
  center: [-0.8, 0],
  extentMax: 4.6,
  params: {
    ringGlow: { default: 1, min: 0.3, max: 2, about: 'How brightly the capture ring and its lights glow: 0.3 is a dull ring, 2 a blazing one.' },
    captureSpeed: { default: 1, min: 0.7, max: 1.8, about: 'How fast the probe slides in and the lights chase: 0.7 is a slow, careful approach, 1.8 a quick snap.' },
    frost: { default: 18, min: 0, max: 40, about: 'How much frost bursts from the seal when the latches shut; 0 for none.' },
    radius: { default: 0.9, min: 0.6, max: 1.6, about: 'Half-height of the capture ring in units: how big the port is.' },
    lights: { default: 12, min: 6, max: 16, about: 'How many lights run round the ring, rounded to a whole number.' },
    latches: { default: 2, min: 1, max: 3, about: 'Pairs of latches that clamp onto the probe, above and below it; rounded to a whole number.' },
    laps: { default: 2, min: 0.5, max: 4, about: 'How many times the chase of light goes round the rim while the probe comes in.' },
    probeSize: { default: 0.3, min: 0.2, max: 0.42, about: 'Half-height of the probe as a share of the ring: a thin probe or a fat freight module.' },
    openness: { default: 0.4, min: 0.3, max: 0.7, about: 'How far the ring is turned toward the viewer: 0.3 is almost edge-on, 0.7 an open oval.' },
    frostSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of the frost puffs, crystals and glints: 0.6 a fine mist, 1.8 big flakes.' },
    lightSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each rim light: 0.6 small beads, 1.6 big lamps (they never touch their neighbours).' },
  },
  variants: {
    frostbite: {
      about: 'An icy blue ring that seals with a huge cloud of frost, for a cryo dock or a cold-storage bay.',
      colors: ['#6fd8ff', '#2f6bff', '#eaffff'], params: { frost: 38, frostSize: 1.5, ringGlow: 1.4, lights: 10 },
    },
    freight: {
      about: 'A big, slow cargo capture: a wide ring, a fat probe, three heavy latches and a hard clunk.',
      params: { radius: 1.5, probeSize: 0.4, captureSpeed: 0.75, latches: 3, lights: 16, lightSize: 0.8, frost: 10 },
      shake: 1.8, pitch: 0.8,
    },
    rapid: {
      about: 'A quick snap-dock for a small craft: the lights race, the probe is in and held almost at once.',
      colors: ['#7dff9a', '#12b86a', '#f2fff0'], params: { captureSpeed: 1.8, laps: 3.5, lights: 8, frost: 6, radius: 0.7 },
    },
    alarm: {
      about: 'A warning capture: an amber and red ring with a long chase of lights, for a docking that is going wrong.',
      colors: { primary: '#ff9a1f', secondary: '#c2200f', accent: '#ffd23a', core: '#fff1c8' },
      params: { laps: 4, captureSpeed: 0.8, ringGlow: 1.7, frost: 0, openness: 0.55 },
      parts: { frost: { off: true } },
    },
    quiet: {
      about: 'A dim, plain port with no frost and no flare: a dock in the background that should not draw the eye.',
      params: { ringGlow: 0.4, frost: 0, lights: 8, lightSize: 0.7 },
      parts: { seal: { off: true }, frost: { off: true } }, volume: 0.5, shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
