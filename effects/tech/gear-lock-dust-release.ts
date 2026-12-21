import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { dustPuff, dustRing, gearWheel } from '../../shapes/gear-lock.ts';

type Params = Record<
  'teeth' | 'gearSize' | 'turn' | 'jam' | 'count' | 'puff' | 'speed' | 'spread' | 'grit' | 'shock',
  number
>;

function draw(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const p = fx.p as Params;
    const k = Math.sqrt(fx.intensity);
    const power = calm ? 0.74 : 1;
    const dur = 1.72;
    const nBig = Math.max(4, Math.round(p.teeth));
    const nSmall = Math.max(4, Math.round(p.teeth * 0.75));
    const sizeBig = 0.84 * p.gearSize;
    const sizeSmall = sizeBig * (nSmall / nBig);
    const tipBig = 0.95 * sizeBig;
    const rootSmall = 0.72 * sizeSmall;
    const bigX = -tipBig;
    const smallX = bigX + tipBig + rootSmall;
    const release = p.jam + 0.12;
    const dustDur = Math.max(0.4, Math.min(1.06, dur - release - 0.04));
    const pitchBig = (Math.PI * 2) / nBig;
    const pitchSmall = (Math.PI * 2) / nSmall;
    const phase = fx.rand.range(-0.5, 0.5) * pitchBig;
    const lean = fx.rand.range(-0.22, 0.22);
    const spinBig0 = -0.5 * pitchBig + phase;
    const spinSmall0 = Math.PI - 4 * pitchSmall - phase * (nBig / nSmall);
    const turnBig = p.turn * (calm ? 0.42 : 1);
    const angle = (u: number): number => {
      const t = u * dur;
      if (t <= p.jam) {
        const x = t / p.jam;
        return -turnBig * (0.3 * x + 0.7 * x * x);
      }
      if (t <= release) {
        const x = (t - p.jam) / (release - p.jam);
        return -turnBig - 0.045 * turnBig * Math.sin(x * Math.PI);
      }
      const x = t - release;
      return -turnBig + 0.3 * turnBig * (1 - Math.exp(-x * 15));
    };
    const exit = (u: number) => (u < 0.8 ? 1 : 1 - ease.inOut((u - 0.8) / 0.2));
    const leanDir = Math.PI / 2 + lean;

    // 1. Two meshing toothed wheels lying on the floor: the pair drags together, locks, strains, then breaks free.
    const wheels = [
      { x: bigX, size: sizeBig, teeth: nBig, spin: (u: number) => spinBig0 + angle(u) },
      { x: smallX, size: sizeSmall, teeth: nSmall, spin: (u: number) => spinSmall0 - angle(u) * (nBig / nSmall) },
    ];
    for (const w of wheels) {
      fx.shape(gearWheel, {
        name: 'gears', space: 'ground', dur, pos: [w.x, 0],
        size: u => w.size * exit(u),
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        alpha: u => (u < 0.72 ? 1 : 1 - ease.inOut((u - 0.72) / 0.28)),
        p: { teeth: w.teeth, spin: w.spin, hub: 0.3, shine: 0.68 },
      });
    }

    // 2. A broken ring of dust pushed out along the floor from the joint.
    fx.shape(dustRing, {
      name: 'ring', space: 'ground', at: release, dur: 0.72,
      size: p.shock * k * 1.05, color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.35,
      alpha: keys([0, 0], [0.06, 0.95], [0.6, 0.65], [1, 0]),
      p: {
        radius: ramp(0.14, 0.86, ease.outCubic),
        width: keys([0, 0.3], [0.35, 0.15], [1, 0.03]),
        break: keys([0, 0.1], [0.55, 0.4], [1, 0.95]),
      },
    });

    // 3. The main billowing dust cloud, an upright procedural volume with a soft painted cloud fallback.
    const puffK = p.puff * k * power;
    fx.volume({
      name: 'dust', material: 'earth', fallback: dustPuff,
      at: release, dur: dustDur,
      pos: u => [Math.sin(lean) * 0.45 * ease.outCubic(u), 0.14 + 0.76 * ease.outCubic(u)],
      size: u => puffK * (0.5 + 1.15 * ease.outCubic(u)),
      thickness: 0.72, density: 1.15, turbulence: 1, flow: 0.5,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      alpha: keys([0, 0], [0.08, 0.96], [0.62, 0.86], [1, 0]),
      p: { age: u => u, drift: Math.sin(lean) * 0.35 },
    });

    // 4. Billowing dust puffs flung out in a 3D cone from between the teeth.
    const fan = p.spread;
    fx.field({
      name: 'dust', sprite: 'puff', at: release, emit: 0.14,
      count: Math.round(p.count * fx.intensity),
      life: [0.48, 0.8],
      from3d: { shape: 'cone', r: 0.075 * fan, h: 0.16, at: [0, 0.08, 0] },
      dir: leanDir,
      speed: [1.0 * k * power, p.speed * k * power],
      gravity: -0.45, drag: 1.9, dragZ: 1.9,
      flow: { strength: 0.2, scale: 0.6, scroll: 1.1, z: 0.22 },
      size: [puffK * 0.42, puffK * 0.92],
      sizeOver: keys([0, 0.14], [0.14, 0.62], [0.36, 1], [0.64, 0.95], [0.86, 0.72], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 0.92], [0.45, 0.82], [0.8, 0.45], [1, 0]),
      color: ['core', 'secondary', 'primary', 'accent'], glow: 0,
    });

    // 5. Fine dust grains and grit showered out of the release.
    fx.field({
      name: 'grit', sprite: 'mote', at: release, emit: 0.12,
      count: Math.round(p.grit * fx.intensity),
      life: [0.34, 0.72],
      from3d: { shape: 'cone', r: 0.06 * fan, h: 0.12, at: [0, 0.08, 0] },
      dir: leanDir,
      speed: [1.5 * k * power, (p.speed + 0.9) * k * power],
      gravity: 5.2, drag: 1.7,
      size: [0.034 * k, 0.07 * k],
      sizeOver: keys([0, 0.3], [0.15, 1], [0.7, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 0.95], [0.55, 0.85], [1, 0]),
      color: ['core', 'accent', 'secondary'], material: 'earth', glow: 0.12,
    });

    // 6. A few solid metal tooth flecks kicked out of the joint.
    fx.mesh({
      name: 'flecks', at: release, geometry: 'shards', dur: 0.72,
      count: Math.round(Math.max(3, p.grit * 0.36) * fx.intensity),
      pos: [0, 0.2, 0],
      size: u => 0.09 * k * (1 - u * u * u),
      variation: 0.5,
      speed: p.speed * 0.85 * power * k, lift: 2.8 * power * k,
      gravity: 8.5, drag: 1.2, spin: 10,
      color: 'core', color2: 'primary', color3: 'secondary',
      rim: 0.55, emissive: 0.2, fallback: 'none',
    });

    if (!calm) {
      fx.feel({ at: p.jam, shake: 0.045 });
      fx.feel({ at: release, shake: 0.12, hitstop: 16 });
    }
    fx.sound('click', { at: p.jam, pitch: 0.68, volume: 0.5 });
    fx.sound('hit', { at: release, pitch: 0.6, volume: 0.7 });
    fx.sound('whoosh', { at: release + 0.02, pitch: 0.82, volume: 0.35 });
  };
}

export default defineEffect({
  id: 'tech.gear-lock-dust-release',
  title: 'Locking gears dust puff',
  category: 'tech',
  use: 'Place at a meshing gear pair as its teeth lock and kick free, blowing a puff of dust from the joint.',
  find: {
    en: ['locking gears release dust puff', 'meshing gear teeth dust', 'gear lock releases dust cloud', 'jammed gears cough dust', 'cog teeth lock dust puff'],
    zh: ['齿轮咬合锁死扬尘', '齿轮锁定释放灰尘', '啮合齿轮喷出尘雾', '机械齿轮卡死冒灰'],
  },
  events: ['charge.release', 'hit.heavy'],
  timing: 'once',
  duration: 1.72,
  extent: 2.1,
  extentMax: 2.5,
  center: [-0.15, 0.55],
  kind: 'vapour',
  objects: ['gears'],
  params: {
    teeth: { default: 12, min: 8, max: 16, about: 'Teeth on the larger gear; the smaller gear carries three quarters as many.' },
    gearSize: { default: 1, min: 0.8, max: 1.15, about: 'Scale of both meshing gear wheels.' },
    turn: { default: 1.4, min: 0.5, max: 2.4, about: 'Radians the larger gear turns before its teeth lock.' },
    jam: { default: 0.46, min: 0.3, max: 0.62, about: 'Seconds until the teeth lock and the gear strains.' },
    count: { default: 18, min: 8, max: 32, about: 'Number of billowing dust puffs released at the break-free moment.' },
    puff: { default: 0.62, min: 0.42, max: 0.8, about: 'Half size of the dust cloud and its puffs.' },
    speed: { default: 3.2, min: 1.6, max: 3.6, about: 'Speed the dust and grit fan out from between the teeth.' },
    spread: { default: 1.5, min: 0.6, max: 2.6, about: 'Width of the dust plume rising from the joint.' },
    grit: { default: 22, min: 8, max: 40, about: 'Number of loose dust grains and metal tooth flecks.' },
    shock: { default: 1.1, min: 0.7, max: 1.7, about: 'Radius of the ground ring pushed out by the release.' },
  },
  variants: {
    heavyIron: {
      about: 'A heavy oiled iron pair turns further and coughs out a broad, slow rust-brown cloud of dust.',
      colors: ['#6d7a86', '#2c343d', '#c98a52', '#eef4fb'],
      speed: 0.86,
      params: { teeth: 16, gearSize: 1.12, turn: 2.1, count: 26, puff: 0.76, speed: 3.2, spread: 1.9, grit: 34, shock: 1.45 },
    },
    quickSnap: {
      about: 'A small brass catch jams early and snaps free in a tight, fast puff with only a few grains.',
      colors: ['#f0b55a', '#7a4520', '#ffe0a3', '#fff8e6'],
      scale: 0.8, speed: 1.3,
      params: { teeth: 9, gearSize: 0.88, turn: 0.75, jam: 0.3, count: 11, puff: 0.42, speed: 1.9, spread: 0.95, grit: 12, shock: 0.8 },
    },
    rustBurst: {
      about: 'A worn pair breaks loose and throws a wide, thick red rust cloud with plenty of grit.',
      colors: ['#c57b41', '#6b3a22', '#f0b77a', '#fff0d6'],
      speed: 0.9,
      params: { count: 30, puff: 0.8, speed: 3.4, spread: 2.4, grit: 38, shock: 1.55 },
    },
    bareJoint: {
      about: 'Dust bursts from an unseen joint with no gears in view, for a mechanism the game already draws.',
      parts: { gears: { off: true } },
      params: { count: 20, puff: 0.66, speed: 2.8, spread: 1.7, shock: 1.2 },
    },
  },
  build: draw(false),
  reduced: draw(true),
});
