import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { beaconPost, beaconPrints } from '../../shapes/beacon-path.ts';

const DUR = 2.8;
const T0 = 0.18;
const PRINT_DUR = 1.15;
const PAD = 0.16;

export default defineEffect({
  id: 'footstep.beacon-path',
  title: 'Footsteps between brightening beacons',
  category: 'footstep',
  use: 'Play between two standing guide beacons when a walker strides across the gap and their glowing footsteps wake both beacons brighter with every step.',
  find: {
    en: ['glowing footsteps between brightening beacons', 'footprints wake two beacons', 'lit path between two lantern posts', 'glowing steps light beacons', 'guided stride between beacons'],
    zh: ['发光脚步点亮两座信标', '两座信标之间的发光脚印', '脚步走过灯塔变亮', '引路信标与发光足迹'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DUR,
  extent: 2.25,
  extentMax: 2.8,
  center: [0, 0.55],
  kind: 'glow',
  objects: ['beacon'],
  needs: ['light'],
  params: {
    gap: { default: 2.6, min: 2.2, max: 3.2, about: 'Distance between the two beacons.' },
    steps: { default: 6, min: 3, max: 8, about: 'Number of glowing footprints between them.' },
    stance: { default: 0.17, min: 0.06, max: 0.28, about: 'Sideways offset of each foot from the centre line.' },
    beaconSize: { default: 1, min: 0.8, max: 1.25, about: 'Scale of each beacon pillar and its lantern.' },
    printSize: { default: 0.28, min: 0.2, max: 0.36, about: 'Half-size of each glowing footprint.' },
    walkTime: { default: 1, min: 0.65, max: 1.35, about: 'Seconds the walk takes from the first print to the last.' },
    bright: { default: 0.75, min: 0.3, max: 1, about: 'How strongly each beacon brightens as the steps pass.' },
    motes: { default: 6, min: 2, max: 12, about: 'Glowing motes shaken loose by each footstep.' },
  },
  variants: {
    moonlit: {
      about: 'Cool silver-blue beacons swell slowly over pale prints for a quiet night crossing.',
      colors: ['#8fd8ff', '#31479a', '#b9f2ff', '#f4ffff'],
      speed: 0.8,
      params: { bright: 0.95, beaconSize: 1.12, printSize: 0.28, motes: 4, walkTime: 1.2 },
    },
    quickstep: {
      about: 'A quick patter of many small prints wakes the beacons in a heartbeat.',
      speed: 1.35,
      params: { steps: 8, gap: 3, walkTime: 0.7, printSize: 0.22, stance: 0.12, motes: 9, bright: 0.82 },
    },
    emberMarch: {
      about: 'Four heavy ember prints march between tall copper beacons burning at full blaze.',
      colors: ['#ff9a3c', '#8f2a1c', '#ffd166', '#fff2c9'],
      params: { steps: 4, gap: 2.2, stance: 0.24, printSize: 0.35, beaconSize: 1.18, bright: 1, motes: 10, walkTime: 1.15 },
    },
  },
  build(fx) {
    const { gap, steps, stance, beaconSize, printSize, walkTime, bright, motes } = fx.p;
    const count = Math.round(steps);
    const flat = fx.look.solid > 0;
    const k = Math.pow(fx.intensity, 0.3);
    const half = gap / 2;
    const span = gap * (1 - 2 * PAD);
    const interval = walkTime / Math.max(1, count - 1);
    const S = 0.9 * beaconSize * k;
    const baseY = 0.86 * S;

    const walk: { x: number; y: number; at: number }[] = [];
    for (let i = 0; i < count; i++) {
      const along = count > 1 ? i / (count - 1) : 0.5;
      const side = i % 2 === 0 ? -1 : 1;
      walk.push({
        x: -span / 2 + span * along,
        y: side * stance + fx.rand.range(-0.03, 0.03),
        at: T0 + i * interval,
      });
    }
    const lastAt = T0 + (count - 1) * interval;

    // Both beacons warm with every step that lands; each flares most as a step passes close to it.
    const lampAt = (bx: number, grain: number) => (u: number): { b: number; f: number } => {
      const t = u * DUR;
      const enter = ease.outCubic(clamp01(t / 0.16));
      let acc = 0;
      let pulse = 0;
      for (const s of walk) {
        const dt = t - s.at;
        if (dt > 0) {
          const prox = clamp01(1 - Math.abs(s.x - bx) / (gap * 0.9));
          const rise = ease.outCubic(clamp01(dt / 0.26));
          acc += (rise * (0.18 + 0.82 * prox * prox)) / count;
          const kick = Math.min(1, dt / 0.07) * Math.max(0, 1 - Math.max(0, dt - 0.07) / 0.55) ** 2;
          pulse += prox * kick;
        }
      }
      const exit = 1 - ease.smooth(clamp01((t - 2.08) / 0.6));
      const shimmer = 1 + 0.035 * Math.sin(t * 12.5 + grain);
      const b = Math.max(0, enter * exit * shimmer * (0.14 + bright * (0.9 * acc + 0.52 * clamp01(pulse))));
      const f = Math.max(0, Math.min(1, enter * exit * clamp01(pulse)));
      return { b, f };
    };

    const grainL = fx.rand.range(0, 6.28);
    const grainR = fx.rand.range(0, 6.28);
    const lampL = lampAt(-half, grainL);
    const lampR = lampAt(half, grainR);
    const simplify = (u: number) => 1 - ease.smooth(clamp01((u - 0.86) / 0.12));
    const beaconSizeCurve = flat ? [(u: number) => (half + S) * simplify(u), (u: number) => S * simplify(u)] as const : [(half + S), S] as const;
    const lit = (u: number) => Math.min(1, Math.max(lampL(u).b, lampR(u).b) * 2.5);
    const postAlpha = (u: number) => ease.outCubic(clamp01(u / 0.07)) * (1 - ease.smooth(clamp01((u - 0.84) / 0.13)));
    const beaconP = {
      center: half / S,
      brightL: (u: number) => lampL(u).b, brightR: (u: number) => lampR(u).b,
      flareL: (u: number) => lampL(u).f, flareR: (u: number) => lampR(u).f,
      grainL, grainR,
    };
    const beaconPos = [0, baseY] as const;

    fx.shape(beaconPost, {
      name: 'beaconLight', pos: beaconPos, dur: DUR, size: beaconSizeCurve,
      color: 'accent', color2: 'core', color3: 'primary', alpha: flat ? 1 : lit, glow: 0.55,
      p: { ...beaconP, layer: 1 },
    });
    fx.shape(beaconPost, {
      name: 'beacon', pos: beaconPos, dur: DUR, size: beaconSizeCurve,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: flat ? 1 : postAlpha, glow: 0,
      p: { ...beaconP, layer: 0 },
    });
    fx.shape(beaconPost, {
      name: 'beaconLight', pos: beaconPos, dur: DUR, size: beaconSizeCurve,
      color: 'core', color2: 'accent', color3: 'primary', alpha: flat ? 1 : lit, glow: 0.9,
      p: { ...beaconP, layer: 2 },
    });
    for (const side of [-1, 1]) {
      const lamp = side < 0 ? lampL : lampR;
      fx.light({
        name: 'beaconLight', pos: [side * half, baseY + 0.245 * S], dur: DUR, color: 'accent', radius: S * 1.8,
        intensity: (u: number) => lamp(u).b * 1.1,
      });
    }

    const printR = printSize * k;
    const HWp = span / 2 + 1.12 * printR;
    fx.shape(beaconPrints, {
      name: 'prints', pos: [0, 0], dur: DUR, size: [HWp, HWp], space: 'ground',
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.6,
      alpha: (u: number) => 1 - ease.smooth(clamp01((u - 0.93) / 0.06)),
      p: {
        count, span: span / 2 / HWp, stance: stance / HWp, rad: printR / HWp,
        uStart: T0 / DUR, uStep: interval / DUR, uLife: PRINT_DUR / DUR,
        halo: 0.85 + 0.35 * bright, solid: flat ? 1 : 0,
      },
    });

    for (let i = 0; i < walk.length; i++) {
      const s = walk[i] as { x: number; y: number; at: number };
      fx.sprites({
        name: 'sparks', at: s.at + 0.02, sprite: 'mote',
        count: Math.max(1, Math.round(motes * fx.intensity)), emit: 0.2,
        life: [0.4, 0.82],
        from: { shape: 'ring', at: [s.x, s.y], r: printR * 0.62 },
        speed: [0.24 * k, 0.7 * k], drag: 1.35, gravity: -0.5,
        size: [0.048 * k, 0.09 * k],
        sizeOver: keys([0, 0], [0.18, 1], [0.62, 0.74], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.9,
      });
      fx.sound('step', { at: s.at, volume: 0.22, pitch: 0.82 + 0.055 * i });
    }
    fx.sound('sparkle', { at: lastAt + 0.08, volume: 0.33, pitch: 1.16 });
  },
});
