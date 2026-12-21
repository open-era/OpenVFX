import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { woodDisc, chisel } from '../../shapes/wood-disc.ts';

type Controls = 'radius' | 'spin' | 'curls' | 'curl' | 'chips' | 'fling' | 'dust';

const TAU = Math.PI * 2;
const A_CUT = -0.22;          // world angle of the chisel bite on the rim
const UV_R = 0.88;            // face radius in the disc shape's quad
const UV_CUT = 0.075;         // shaved flat depth in the same units
const SHAVED = (UV_R - UV_CUT) / UV_R;
const CURL_LIFE = 2 / 3;      // divides the 2 s period
const CHIP_LIFE: readonly [number, number] = [0.38, 2 / 3];
const DUST_LIFE: readonly [number, number] = [1 / 3, 2 / 3];

/** Shrinks a standing or flying layer shut before the release ends, so flat themes leave no ghost. */
const shut = (u: number): number => Math.max(0, 1 - u * 1.8);
const stripWidth = keys([0, 0], [0.09, 1], [0.62, 0.92], [1, 0]);
const chipFade = keys([0, 1], [0.72, 1], [1, 0]);
const dustFade = keys([0, 0.85], [0.55, 1], [1, 0]);

function assemble(fx: Fx<Controls>, calm: boolean): void {
  const { radius, spin, curls, curl, chips, fling, dust } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const Sd = R / UV_R;
  const phase = fx.rand.angle();
  const grain = fx.rand.next();
  const spinRate = spin * (calm ? 0.28 : 1);
  const flingSpeed = fling * k * (calm ? 0.55 : 1);

  // Where the chisel bites the shaved flat of the rim.
  const rim = R * SHAVED;
  const cx = Math.cos(A_CUT) * rim;
  const cy = Math.sin(A_CUT) * rim;

  // Fine sawdust sprays in a cone out from the bite, with depth.
  const dustRate = Math.max(4, Math.round(dust * fx.intensity * (calm ? 0.5 : 1)));
  fx.field({
    name: 'dust', sprite: 'mote', rate: dustRate, life: DUST_LIFE,
    from: { shape: 'disc', r: 0.1 * R, at: [cx, cy] },
    from3d: { shape: 'cone', r: 0.52 * R, h: 0.48 * R, at: [cx, cy, 0] },
    dir: A_CUT + 0.86, spread: 1.25, tilt: 0.36,
    speed: [flingSpeed * 0.45, flingSpeed * 1.35],
    gravity: 2.0, gravityZ: -0.8, drag: 1.5, dragZ: 1.3,
    flow: { strength: 0.3, scale: 0.6, scroll: 1.1, z: 0.22 },
    size: [0.065 * R, 0.125 * R], sizeOver: (u) => 1 - 0.3 * u,
    alphaOver: dustFade, color: ['core', 'accent', 'primary'],
    glow: 0.32, close: { size: shut },
  });

  // The turned wooden disc itself, its grain turning about the arbor.
  fx.shape(woodDisc, {
    name: 'disc', size: Sd,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { spin: spinRate, phase, squash: 0.9, cut: UV_CUT, hole: 0.1, seed: grain },
    glow: 0.03,
    close: { size: shut },
  });

  // Curled shavings peel off the bite in a spiral, turning as they fly and falling away.
  const curlN = Math.max(2, Math.round(curls * fx.intensity * (calm ? 0.6 : 1)));
  const curlW = 0.105 * R;
  const curlBase = 0.5 * R * curl;
  for (let i = 0; i < curlN; i++) {
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const r3 = fx.rand.next();
    const r4 = fx.rand.next();
    const at = (i / curlN) * CURL_LIFE;
    const dirA = A_CUT + 1.08 + (r1 - 0.5) * 0.8;
    const v = flingSpeed * (0.8 + 0.45 * r2);
    const g = 4.6;
    const turn = 0.8 + 0.45 * r3;
    const a0 = r4 * TAU;
    const w = (4.2 + 0.35 * spin) * (r2 > 0.5 ? 1 : -1) * (calm ? 0.45 : 1);
    const drift = (r3 - 0.5) * 0.55 * R;
    const rad = curlBase * (0.8 + 0.4 * r2);
    fx.ribbon({
      name: 'curls', at, dur: CURL_LIFE, loop: true, close: { size: shut, alpha: shut },
      path: (s, u) => {
        const t = u * CURL_LIFE;
        const px = cx + Math.cos(dirA) * v * t + drift * u;
        const py = cy + Math.sin(dirA) * v * t - 0.5 * g * t * t;
        const rr = rad * (0.5 + 0.72 * s);
        const a = a0 + s * turn * TAU + w * t;
        return [px + Math.cos(a) * rr, py + Math.sin(a) * rr * 0.85];
      },
      width: (u) => curlW * stripWidth(u),
      taper: (s) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, s))), 0.5),
      color: ['primary', 'primary', 'accent'], glow: 0.16,
    });
  }

  // Chips and torn shavings in the spray, tumbling out with real gravity and depth.
  const chipRate = Math.max(2, Math.round(chips * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'chips', sprite: 'shard', rate: chipRate, life: CHIP_LIFE,
    from: { shape: 'disc', r: 0.09 * R, at: [cx, cy] },
    flight: { from3d: { shape: 'sphere', at: [cx, cy, 0], r: 0.11 * R }, tilt: 0.24, dragZ: 1.1 },
    dir: A_CUT + 0.9, spread: 1.6,
    speed: [flingSpeed * 0.8, flingSpeed * 1.55],
    gravity: 6.0, drag: 1.0,
    size: [0.07 * R, 0.145 * R], aspect: [1.35, 2.3],
    rot: [0, TAU], spin: [-9, 9],
    sizeOver: (u) => 1 - 0.25 * u * u, alphaOver: chipFade,
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.28,
    close: { size: shut },
  });

  // The skew chisel held against the rim, its handle trailing off to the right.
  const blade = 0.64 * R;
  const tilt = -0.13;
  const tipX = -0.92;
  fx.shape(chisel, {
    name: 'chisel', pos: [cx - blade * tipX * Math.cos(tilt), cy - blade * tipX * Math.sin(tilt)],
    rot: tilt, size: blade,
    color: 'accent', color2: 'secondary', color3: 'core',
    p: { edge: 0.5, seed: grain },
    glow: 0.05,
    close: { size: shut },
  });

  fx.sound('hum', { loop: true, volume: calm ? 0.26 : 0.32, pitch: 0.86 });
  fx.sound('hiss', { loop: true, volume: calm ? 0.16 : 0.2, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.wood-disc-shaving',
  title: 'Spinning wood disc shaved',
  category: 'ambient',
  use: 'Place on a wood lathe or workshop bench as its faceplate disc spins and a skew chisel peels curls, chips and sawdust off the rim.',
  find: {
    en: ['spinning wood disc being shaved', 'lathe faceplate turning', 'chisel peeling wood curls', 'wood shavings flying off a spinning disc', 'woodturning shavings'],
    zh: ['旋转木盘被刨削', '木车床旋削', '车刀刨木卷', '飞溅的木刨花', '木盘车削'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: 2,
  release: 0.5,
  extent: 2.15,
  extentMax: 3.1,
  center: [0.55, 0.05],
  kind: 'spray',
  objects: ['disc', 'chisel'],
  params: {
    radius: { default: 0.95, min: 0.7, max: 1.3, about: 'Radius of the wooden disc face in world units.' },
    spin: { default: 4.2, min: 2.2, max: 7.5, about: 'How fast the disc turns, in radians per second.' },
    curls: { default: 5, min: 2, max: 7, about: 'How many curled shavings peel off the rim per second.' },
    curl: { default: 0.5, min: 0.25, max: 0.9, about: 'Size of each curled shaving.' },
    chips: { default: 14, min: 4, max: 22, about: 'Chips torn loose per second in the spray.' },
    fling: { default: 2.4, min: 1.6, max: 3.3, about: 'How fast the shavings, chips and dust are flung from the bite.' },
    dust: { default: 52, min: 12, max: 80, about: 'Fine sawdust motes given off per second.' },
  },
  variants: {
    handPlane: { about: 'A slow, gentle hand shave with small tight curls and few chips.', speed: 0.8, params: { radius: 0.85, spin: 2.6, curls: 3, curl: 0.38, chips: 5, fling: 2, dust: 14 } },
    bigCurls: { about: 'Thick, wide shavings roll off in long spirals while the chips stay light.', params: { curl: 0.88, curls: 7, chips: 6, fling: 2.3, dust: 16, spin: 3.4 } },
    fastLathe: { about: 'A lathe run at full speed, flinging a heavy fan of chips and dust.', speed: 1.35, params: { spin: 7.4, fling: 3.3, chips: 22, dust: 58, curls: 7 } },
    sawdust: { about: 'A dusty cut with a thick cloud of sawdust and only thin curls.', params: { dust: 76, chips: 20, curls: 2, curl: 0.3, spin: 3.2, fling: 2.1 } },
  },
  build(fx) {
    assemble(fx, false);
  },
  reduced(fx) {
    assemble(fx, true);
  },
});
