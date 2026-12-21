import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Role, Vec2 } from '../../core/index.ts';
import { pitCar, pitCarFlatMesh, pitSignal, pitWheels } from '../../shapes/vehicle-pit.ts';

const DURATION = 2.4;
/** Half-size of the car's square, in units: the car is about 1.7 units wide with its wheels and 3.5 long. */
const CAR = 2.2;
/** Where the wheels sit, in units from the car's centre. */
const HX = 1.28;
const HY = 1.05;
/** Wheel radius at wheelSize 1, in units. */
const RW = 0.5;
/** Seconds into the stop the guns start on the first corner, and the time the old wheels take to fly clear. */
const UNBOLT = 0.35;
const FLIGHT = 0.45;
/** Seconds the new wheels start arriving, and how long each takes to slam onto its hub. */
const FRESH = 0.85;
const SLAM = 0.3;
/** Corner order of the shape: front left, front right, rear left, rear right: the way each corner's wheel leaves. */
const CORNERS: readonly Vec2[] = [[-1, 1], [1, 1], [-1, -1], [1, -1]];

export default defineEffect({
  id: 'vehicle.motorsport',
  title: 'Five second change',
  category: 'vehicle',
  kind: 'orbit',
  use: 'A race car is serviced in the pits: wheel guns whine, the old wheels spin off in a blur and four fresh ones snap on before the signal turns green. Play it on the car, seen from above with its nose up.',
  find: {
    en: ['pit stop', 'tyre change', 'tire change', 'wheel change', 'motorsport', 'race car', 'pit lane', 'wheel gun', 'racing', 'formula', 'garage'],
    zh: ['进站', '换胎', '赛车', '轮胎', '维修站', '赛道', '风动扳手'],
  },
  events: ['checkpoint', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 3.7,
  extentMax: 5.3,
  params: {
    wheelCount: { default: 4, min: 2, max: 4, about: 'Wheels changed: 2 is the front pair only, 4 all four. Rounded to a whole number.' },
    gunSpeed: { default: 1, min: 0.5, max: 2, about: 'How fast the wheel guns spin the nuts and the wheels, as a share of the usual speed.' },
    lugSpacing: { default: 0.5, min: 0.3, max: 0.75, about: 'How far the five wheel nuts sit from the hub, as a share of the wheel\'s radius.' },
    wheelSize: { default: 1, min: 0.7, max: 1.4, about: 'Size of the wheels, as a share of the usual size.' },
    flyOff: { default: 1.4, min: 0.6, max: 3, about: 'How far the old wheels spin away from the car before they are gone, in units.' },
    stagger: { default: 0.07, min: 0, max: 0.15, about: 'Seconds between one corner and the next: 0 changes all four wheels at once.' },
    blur: { default: 0.8, min: 0, max: 1, about: 'How much of the spinning is smeared: 0 shows every nut and spoke, 1 only a streak.' },
    sparks: { default: 10, min: 0, max: 24, about: 'Sparks thrown by each gun, at the start and the end of the job; 0 for none.' },
    lift: { default: 0.06, min: 0, max: 0.14, about: 'How far the jacks lift the car: it grows by this share while it is up; 0 keeps it down.' },
    signalSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the signal light over the car, as a share of the usual size.' },
  },
  variants: {
    rain: {
      about: 'A wet-weather stop: a blue livery, long smeared wheels thrown far out and a light spray of sparks.',
      colors: ['#3aa0ff', '#0a3a8a', '#9fe6ff', '#eaf8ff'], params: { blur: 1, flyOff: 2.4, sparks: 4, gunSpeed: 1.4 },
    },
    slow: {
      about: 'The stop in slow motion: lazy guns, a long gap between corners and every nut and spoke in plain sight.',
      params: { gunSpeed: 0.5, stagger: 0.15, blur: 0.1, flyOff: 1 }, speed: 0.75,
    },
    frontOnly: {
      about: 'Only the front pair is changed: two wheels, a quick job and a small lift.',
      params: { wheelCount: 2, lift: 0.03, stagger: 0.03, sparks: 8 },
    },
    blazing: {
      about: 'A frantic red-hot stop: huge showers of sparks, wheels flung far and nothing staggered.',
      colors: ['#ff3a1c', '#8a0f00', '#ffa21c', '#fff2c8'], params: { sparks: 24, gunSpeed: 2, flyOff: 3, stagger: 0, wheelSize: 1.2 },
    },
  },
  source: 'motorsport/five-second-change',
  build(fx) {
    const { gunSpeed, lugSpacing, flyOff, stagger, lift, wheelCount, wheelSize, blur: blurAmt, sparks: sparkAmt, signalSize } = fx.p as Record<
      'gunSpeed' | 'lugSpacing' | 'flyOff' | 'stagger' | 'lift' | 'wheelCount' | 'wheelSize' | 'blur' | 'sparks' | 'signalSize',
      number
    >;
    const count = Math.max(2, Math.min(4, Math.round(wheelCount)));
    const rw = RW * wheelSize;
    const wheelsQuad = CAR + flyOff;
    const uv = (units: number): number => units / wheelsQuad;
    const flat = fx.look.solid > 0;
    const light: Role = fx.look.backdrop === 'light' ? 'primary' : 'core';
    const own = (part: string, plain: Role, given: Role): Role => (fx.recoloured(part) ? given : plain);
    const sparkLift = fx.rand.range(0.55, 0.95);

    // ---- the timeline, in seconds
    const unbolt = (k: number): number => UNBOLT + k * stagger;
    const slam = (k: number): number => FRESH + k * stagger;
    const lastOff = unbolt(count - 1) + FLIGHT;
    const lastOn = slam(count - 1) + SLAM;
    const T = (u: number): number => u * DURATION;
    // The car rises on its jacks, stays up for the job and drops back.
    const up = (u: number): number => ease.outCubic(clamp01((T(u) - 0.05) / 0.25)) * (1 - ease.in(clamp01((T(u) - (lastOn + 0.35)) / 0.2)));
    // Flat styles shrink away at the very end instead of fading (a fade is a grey ghost in toon and a checker in pixel).
    const shrink = (u: number): number => (flat ? 1 - ease.in(clamp01((T(u) - 2.05) / 0.24)) : 1);
    const carSize = (u: number): number => CAR * (1 + lift * up(u)) * shrink(u);
    const wheelsSize = (u: number): number => wheelsQuad * (1 + lift * up(u)) * shrink(u);
    const gone = flat ? keys([0, 1], [0.99, 1], [1, 0]) : keys([0, 1], [0.86, 1], [1, 0]);

    // ---- the car: sculpted 3D fuselage resting on the pit lane floor + layered ground livery and wings
    // Mesh goes first so the 2D GL2 painter keeps the crisp livery stripe and cockpit on top.
    fx.mesh({
      name: 'car',
      geometry: pitCarFlatMesh,
      pos: [0, 0.04 * CAR, 0],
      size: (u) => carSize(u) * 1.44,
      color: own('car', 'primary', 'primary'),
      color2: 'secondary',
      color3: own('car', 'accent', 'accent'),
      rim: 0.45,
      emissive: 0.16,
      alpha: gone,
      fallback: 'none',
    });
    fx.shape(pitCar, {
      name: 'car',
      space: 'ground',
      pos: [0, 0, 0.02],
      size: carSize,
      color: own('car', 'primary', 'primary'),
      color2: own('car', 'accent', 'accent'),
      color3: 'secondary',
      glow: 0.15,
      alpha: gone,
      p: {},
    });
    fx.shape(pitCar, {
      name: 'car',
      space: 'ground',
      pos: [0, 0, 0.12],
      size: carSize,
      color: own('car', 'primary', 'primary'),
      color2: own('car', 'accent', 'accent'),
      color3: 'secondary',
      glow: 0.12,
      alpha: gone,
      p: {},
    });

    // ---- the old wheels: tightly stacked ground wheel layers giving chunky tyre thickness on the hubs and in flight
    const spin = (t: number, from: number, dur: number, revs: number): number => TAU * revs * ease.out(clamp01((t - from) / dur));
    const off = (k: number) => (u: number): number => ease.in(clamp01((T(u) - unbolt(k) - 0.12) / (FLIGHT - 0.12)));
    const common = { count, hx: uv(HX), hy: uv(HY), lug: lugSpacing, far: uv(flyOff) };
    const shrinkOld = (u: number): number => uv(rw) * (1 - ease.in(clamp01((T(u) - lastOff + 0.18) / 0.18)));
    const oldP = {
      ...common, rw: shrinkOld, o0: off(0), o1: off(1), o2: off(2), o3: off(3),
      rot: (u: number) => spin(T(u), UNBOLT, 0.7, 6 * gunSpeed), trail: 0.7,
      blur: (u: number) => blurAmt * ease.out(clamp01((T(u) - UNBOLT) / 0.2)),
    };
    for (const [z, glow] of [[0.03, 0.22], [0.11, 0.34], [0.19, 0.5]] as const) {
      fx.shape(pitWheels, { name: 'oldWheels', space: 'ground', pos: [0, 0, z], size: wheelsSize, color: 'secondary', color2: light, color3: 'accent', glow, alpha: gone, p: oldP });
    }

    // ---- the fresh wheels: tightly stacked ground wheel layers hovering in, slamming onto the hubs and tightening
    const far = flyOff * 0.9;
    const arrive = (k: number) => (u: number): number => {
      const t = T(u);
      if (t < slam(k)) return 1;
      return 1 - clamp01((t - slam(k)) / SLAM) ** 2.2;
    };
    const freshP = {
      ...common, far: uv(far), rw: (u: number) => uv(rw) * ease.out(clamp01((T(u) - FRESH + 0.2) / 0.12)), o0: arrive(0), o1: arrive(1), o2: arrive(2), o3: arrive(3),
      rot: (u: number) => spin(T(u), FRESH, lastOn - FRESH + 0.45, 3 * gunSpeed),
      blur: (u: number) => blurAmt * (1 - ease.out(clamp01((T(u) - lastOn + 0.1) / 0.4))),
      trail: (u: number) => (T(u) < FRESH ? 0 : 0.6 * (1 - clamp01((T(u) - lastOn + 0.1) / 0.1))),
    };
    for (const [z, glow] of [[0.03, 0.22], [0.11, 0.34], [0.19, 0.5]] as const) {
      fx.shape(pitWheels, { name: 'freshWheels', space: 'ground', pos: [0, 0, z], size: wheelsSize, color: 'secondary', color2: light, color3: 'accent', glow, alpha: gone, p: freshP });
    }

    // ---- the guns: sparks arcing up off the pit floor from the wheel hubs when nuts loosen and tighten
    const pix = fx.look.theme.pixel > 0;
    const gunSpan = Math.max(0.22, (count - 1) * stagger + 0.22);
    const sparkTotal = Math.round(sparkAmt * fx.intensity) * count;
    if (sparkTotal > 0) {
      for (const at of [unbolt(0) - 0.02, slam(0) + SLAM - 0.04]) {
        fx.sprites({
          name: 'sparks', space: 'ground', at, dur: DURATION, loop: false, sprite: 'spark', count: sparkTotal, emit: gunSpan, life: [0.15, 0.4],
          from: { shape: 'ring', r: 0.18, at: [0, 0] }, spread: TAU, speed: [2.2, 6], drag: 3, size: [0.05, 0.09], aspect: [2, 4],
          depthOffset: (p) => Math.max(0.06, 0.18 + sparkLift * Math.sin(Math.PI * p.u) + (p.r[3] - 0.5) * 0.4 * p.u),
          each: (p) => {
            const c = CORNERS[Math.floor(p.r[0] * count) % count]!;
            p.x += c[0] * HX;
            p.y += c[1] * HY;
          },
          sizeOver: pix ? keys([0, 1], [0.8, 1], [1, 0]) : keys([0, 1], [1, 0.2]), alphaOver: pix ? undefined : keys([0, 1], [0.6, 0.8], [1, 0]),
          color: ['core', own('sparks', 'gold', 'primary'), 'accent'], glow: 1,
        });
      }
    }

    // ---- the signal hovering over the car's nose: unlit backing box beneath the glowing red/amber/green lamps
    const lamp = (from: number, to: number) => (u: number): number => (T(u) >= from && T(u) < to ? 1 : 0);
    const greenAt = lastOn + 0.5;
    fx.shape(pitSignal, {
      name: 'signal', space: 'ground', pos: [0, 2.75, 0.62], size: (u) => 0.85 * signalSize * shrink(u),
      color: own('signal', 'bad', 'secondary'), color2: own('signal', 'gold', 'accent'), color3: own('signal', 'good', 'primary'), glow: 0.2, alpha: gone,
      p: { l0: 0, l1: 0, l2: 0 },
    });
    fx.shape(pitSignal, {
      name: 'signal', space: 'ground', pos: [0, 2.75, 0.74], size: (u) => 0.85 * signalSize * shrink(u),
      color: own('signal', 'bad', 'secondary'), color2: own('signal', 'gold', 'accent'), color3: own('signal', 'good', 'primary'), glow: 0.8, alpha: gone,
      p: { l0: lamp(0.1, lastOn + 0.1), l1: lamp(lastOn - 0.05, greenAt - 0.1), l2: lamp(greenAt, 2.3) },
    });

    fx.light({ name: 'light', pos: [0, 0], color: 'primary', intensity: keys([0, 0], [0.25, 0.8], [0.85, 0.8], [1, 0]), radius: 3.5 });

    fx.sound('whoosh', { volume: 0.4 });
    fx.sound('zap', { at: UNBOLT, volume: 0.6, pitch: 1.2 });
    fx.sound('zap', { at: FRESH + SLAM - 0.04, volume: 0.6, pitch: 1.4 });
    fx.sound('pop', { at: FRESH + SLAM, volume: 0.5 });
    fx.sound('sparkle', { at: greenAt, volume: 0.5 });
    fx.feel({ at: FRESH + SLAM, shake: 0.08 });
  },
});
