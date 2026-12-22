import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { tankPool } from '../../shapes/water-tank-leg-cascade.ts';

type Control = 'raise' | 'girth' | 'stance' | 'streams' | 'flow' | 'width' | 'spray' | 'ripple';

// The tank is a turned solid standing on four lathe legs. All heights live in the solid profiles (pos height is 0)
// so the 2D projection keeps the true silhouettes, and the four legs on their circle give real depth in space.
const BODY_H = 0.96;
const RIM_H = 0.14;
const ROOF_H = 0.30;
const BASE_R = 0.78;
const RIM_RATIO = 1.083;
const TAU = 6.2831853;

function cascade(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { raise, girth, stance, streams, flow, width, spray, ripple } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const v = calm ? 0.45 : 1;
    const cycles = calm ? 1 : 2;
    const phase = fx.rand.next();
    const poolRx = 1.35 * ripple * k;
    const poolRy = 0.78 * ripple * k;
    const shut = { size: keys([0, 1], [0.22, 1], [0.78, 0]) };
    const drain = { size: keys([0, 1], [0.38, 0]) };

    // ---- the wet floor under the tank: one puddle with rings spreading from the four feet
    fx.shape(tankPool, {
      name: 'puddle', space: 'ground', dur: 2, pos: [0, 0], size: [poolRx, poolRy],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
      p: { phase: (u: number) => cycles * u, legX: (stance * k) / poolRx, legY: (stance * k) / poolRy, foam: calm ? 0.55 : 1 },
      close: { size: keys([0, 1], [0.24, 1], [0.78, 0]) },
    });

    // ---- four tapered legs on a circle around the tank axis
    const legLen = raise + 0.5 * stance + 0.02;
    const legR = 0.1 + 0.03 * stance;
    const legProfile: (readonly [number, number])[] = [
      [0, 0], [legR * 1.16, 0], [legR * 1.16, 0.055], [legR, 0.065],
      [legR * 0.82, legLen * 0.52], [legR * 0.9, legLen * 0.6], [legR, legLen], [0, legLen],
    ];
    fx.mesh({
      name: 'legs', geometry: { kind: 'lathe', profile: legProfile, segments: 12 },
      size: k, count: 4, radius: stance * k, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.04, close: shut, fallback: 'none',
    });

    // ---- the cascade down each leg, with its foot splash. The back leg is emitted before the tank so the tank
    // covers its upper stream in the flat view.
    const legOrder = [1, 0, 2, 3];
    const streamLegs = (legs: number[]) => {
      for (const i of legs) {
        const th = (i * Math.PI) / 2;
        const x = Math.cos(th) * stance * k;
        const z = -Math.sin(th) * stance * k;
        const footY = -z * 0.5;
        const topY = raise * k + footY;
        const w = width * k * fx.rand.range(0.88, 1.08);
        // Gravity chosen so the slowest drop just reaches the floor at the end of its life.
        const g = (8 * raise - 4.4) * k;
        const spread = 0.12 * w;
        fx.sprites({
          name: 'streams', sprite: 'streak', rate: flow * fx.intensity * v, life: [0.34, 0.5],
          from: { shape: 'box', w: spread, h: 0, at: [x, topY] },
          flight: { from3d: { shape: 'sphere', at: [x, raise * k, z], r: 0.075 * w } },
          dir: -Math.PI / 2, spread: 0.045, speed: [1.1 * k, 1.3 * k], gravity: g, drag: 0.15,
          size: [0.03 * w, 0.048 * w], sizeOver: keys([0, 0.5], [0.13, 1.12], [0.78, 0.94], [1, 0]),
          rot: 'velocity', aspect: [2.1, 3.1], velocityStretch: { amount: 0.12, max: 1.8 },
          color: ['core', 'primary', 'primary', 'accent'], glow: 0.06, close: drain,
        });
        fx.sprites({
          name: 'splash', sprite: 'drop', rate: spray * fx.intensity * v, life: [0.3, 0.5],
          from: { shape: 'disc', r: 0.1 * w, at: [x, footY] },
          flight: { from3d: { shape: 'sphere', at: [x, 0.045 * k, z], r: 0.1 * w } },
          dir: Math.PI / 2, spread: 1.15, speed: [0.45 * k, 1.2 * k], gravity: 5.5 * k, drag: 0.35,
          size: [0.036 * w, 0.066 * w], sizeOver: keys([0, 0], [0.14, 1], [0.72, 0.92], [1, 0]),
          rot: 'velocity', aspect: [1.05, 1.65],
          color: ['core', 'primary', 'accent'], glow: 0.07, close: drain,
        });
      }
    };
    streamLegs([legOrder[0]!]);

    // ---- the tank body: turned wall, rim band and shallow roof cone
    const radius = BASE_R * girth;
    const rimR = radius * RIM_RATIO;
    const tankProfile: (readonly [number, number])[] = [
      [0, raise], [radius, raise], [radius, raise + BODY_H], [rimR, raise + BODY_H],
      [rimR, raise + BODY_H + RIM_H], [radius * 0.96, raise + BODY_H + RIM_H],
      [radius * 0.54, raise + BODY_H + RIM_H + 0.22], [radius * 0.22, raise + BODY_H + RIM_H + 0.28],
      [0, raise + BODY_H + RIM_H + ROOF_H],
    ];
    fx.mesh({
      name: 'tank', geometry: { kind: 'lathe', profile: tankProfile, segments: 20 }, size: k,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.05, close: shut, fallback: 'none',
    });

    // ---- overflow sheets spilling over the rim and running down the tank wall
    const n = Math.max(2, Math.round(streams));
    for (let i = 0; i < n; i++) {
      const az = (n === 1 ? 0 : 2 * (i / (n - 1) - 0.5)) * 0.88 + fx.rand.range(-0.06, 0.06);
      const sinA = Math.sin(az), cosA = Math.cos(az);
      const w = width * k * (0.84 + 0.16 * fx.rand.next());
      const wob = 0.008 * width * k;
      const top = raise + BODY_H + RIM_H;
      const floorY = 0.05;
      const path = (s: number, u: number): [number, number, number] => {
        let r: number, h: number;
        if (s < 0.1) {
          const q = s / 0.1;
          r = rimR - 0.03 + 0.06 * q;
          h = top + 0.008 - (RIM_H + 0.008) * q * q;
        } else if (s < 0.4) {
          const q = (s - 0.1) / 0.3;
          r = radius + 0.035 + 0.01 * Math.sin(TAU * 2 * q + phase * TAU);
          h = raise + BODY_H - (BODY_H - 0.04) * q;
        } else {
          const q = (s - 0.4) / 0.6;
          r = radius + 0.045 - 0.02 * q;
          h = raise + 0.04 - (raise - floorY) * q;
        }
        const sway = Math.sin(TAU * (cycles * u - 1.25 * s) + phase * TAU) * wob;
        const x = r * sinA * k + sway;
        const z = Math.sqrt(Math.max(0.001, r * r * k * k - x * x)) * (cosA >= 0 ? 1 : -1);
        const hh = (h + 0.008 * Math.sin(TAU * (cycles * u - 2 * s)) * width) * k;
        return [x, hh, z];
      };
      fx.ribbon({
        name: 'overflow', dur: 2, path, segments: 26,
        width: (u: number) => w * 0.19 * (0.86 + 0.14 * Math.sin(TAU * (cycles * u + phase))),
        taper: (s: number) => 0.7 + 0.3 * Math.sin(Math.PI * s),
        color: ['core', 'primary', 'accent'], alpha: 1, glow: 0.08,
        close: { size: keys([0, 1], [0.05, 1], [0.28, 0]), alpha: keys([0, 1], [0.08, 1], [0.6, 0]) },
      });
    }

    streamLegs([legOrder[1]!, legOrder[2]!, legOrder[3]!]);

    fx.sound('water', { loop: true, volume: 0.3, pitch: 0.96 });
  };
}

export default defineEffect({
  id: 'water.tank-leg-cascade',
  title: 'Water cascading down tank legs',
  category: 'water',
  use: 'Place at the foot of a raised storage tank while it overflows, sending water down its legs into puddles below.',
  find: {
    en: ['water cascading down tank legs', 'overflowing water tank', 'tank leg spill', 'water tower runoff', 'storage tank leaking down legs'],
    zh: ['水沿储罐支腿流下', '储水罐溢水', '水箱支腿流水', '水塔漏水', '罐体支腿瀑布'],
  },
  events: ['weather.rain'],
  kind: 'liquid', objects: ['tank', 'legs'], elemental: true,
  timing: 'loop', duration: 2, attack: 0, release: 0.55,
  center: [0, 0.86], extent: 1.7, extentMax: 2.1,
  params: {
    raise: { default: 1.12, min: 0.82, max: 1.5, about: 'Height of the tank floor above the ground on its legs.' },
    girth: { default: 1, min: 0.82, max: 1.2, about: 'Width of the tank body relative to its standard radius.' },
    stance: { default: 0.44, min: 0.34, max: 0.56, about: 'Distance of each leg from the tank axis.' },
    streams: { default: 3, min: 2, max: 5, about: 'Number of overflow sheets spilling over the tank rim.' },
    flow: { default: 34, min: 16, max: 52, about: 'Water streaks falling down each leg every second.' },
    width: { default: 1, min: 0.72, max: 1.32, about: 'Thickness of the falling water strands and overflow sheets.' },
    spray: { default: 18, min: 6, max: 30, about: 'Droplets thrown up where each cascade hits the ground.' },
    ripple: { default: 1, min: 0.6, max: 1.45, about: 'Size of the wet puddle and its spreading rings.' },
  },
  variants: {
    trickle: { about: 'Only two thin threads spill over a low tank with scant splash.', params: { streams: 2, flow: 18, width: 0.74, spray: 6, raise: 0.86 } },
    flood: { about: 'A heavy overflow pours five thick strands into a broad foaming puddle.', params: { streams: 5, flow: 50, width: 1.3, spray: 28, ripple: 1.4, girth: 1.15 } },
    tallTower: { about: 'A slim silo stands high on long legs above a small puddle.', params: { raise: 1.48, girth: 0.84, stance: 0.38, ripple: 0.78, flow: 40 } },
    patina: { about: 'A verdigris copper tank runs with pale green water in thicker strands.', colors: ['#57c9a8', '#175458', '#e8fff6'], params: { width: 1.14, flow: 42, spray: 20, raise: 1.2 } },
  },
  build: cascade(false), reduced: cascade(true),
});
