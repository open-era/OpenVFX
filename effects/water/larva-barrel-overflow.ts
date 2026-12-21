import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { caskWater, larvaSwarm, puddle, rainCask, runoff } from '../../shapes/larva-barrel-overflow.ts';

type Params = 'barrelSize' | 'spill' | 'sheet' | 'puddle' | 'larvae' | 'larvaSize' | 'wiggle' | 'rain' | 'dropSize' | 'foam';

/** Three seconds: a whole number of drawings at 12 and at 15 a second. */
const PERIOD = 3;
/** Layout of the cask shape in its own uv units. */
const RX = 0.8;
const RIM_Y = 0.76;
const RIM_TILT = 0.21;
const RIM_RY = RX * RIM_TILT;
const BASE_Y = 0.968;
const H_RATIO = 1.12;
/** Overflow sheet layout: half-width of its quad in barrel half-widths, spill start on each side. */
const SPILL_START = 0.35;
const SPILL_RIV = 0.4;
const BOT_Y = 0.05;
const GOLDEN = 2.39996323;

interface Spill {
  /** World x where the water leaves the rim and how far it arcs outward (negative streams left), in units. */
  startX: number;
  topY: number;
  out: number;
}

/** Shared builder: `calm` is the reduced-motion version, with a light drizzle and gentler wriggling. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const W = p.barrelSize * k;
  const H = W * H_RATIO;
  const posY = BASE_Y * H;
  const rimTop = posY + (RIM_Y + RIM_RY) * H;
  const waterY = posY + (RIM_Y - 0.01) * H;
  const waterRX = 0.72 * W;
  const waterRY = 0.11 * H;
  const P = p.puddle * k;
  const puddleX = 0.16;
  const puddleY = 0.16;
  const puddleH = P * 0.22;
  const ls = p.larvaSize * k;
  const spin = fx.rand.angle();
  const phaseA = fx.rand.angle();
  const phaseB = fx.rand.angle();
  const phaseC = fx.rand.angle();
  const grain = fx.rand.next();

  // ---- the overflow: a broad sheet over the front rim and a thinner rivulet over the left side
  const halfW = W;
  const mainRimY = (BASE_Y + RIM_Y - RIM_RY * Math.sqrt(Math.max(0, 1 - (SPILL_START / RX) ** 2))) * H;
  const main: Spill = { startX: SPILL_START * W, topY: mainRimY, out: p.spill * W };
  const rivRimY = (BASE_Y + RIM_Y - RIM_RY * Math.sqrt(Math.max(0, 1 - (SPILL_RIV / RX) ** 2))) * H;
  const riv: Spill = { startX: -SPILL_RIV * W, topY: rivRimY, out: -p.spill * 0.58 * W };
  const mainHalfH = (main.topY - BOT_Y) / 1.86;
  const mainMidY = BOT_Y + 0.94 * mainHalfH;
  const mainCX = main.startX + 0.55 * halfW;
  const rivHalfH = (riv.topY - BOT_Y) / 1.86;
  const rivMidY = BOT_Y + 0.94 * rivHalfH;
  const rivCX = riv.startX - 0.55 * halfW;
  const landMain: Vec2 = [main.startX + main.out, puddleY + 0.02];
  const landRiv: Vec2 = [riv.startX + riv.out, puddleY + 0.02];

  // ---- rain: a steady stream behind the barrel and a lighter one in front
  const rainRate = Math.max(1, Math.round(p.rain * fx.intensity * (calm ? 0.45 : 1)));
  const rainTop = rimTop + 0.8 * W;
  const rainLeft = puddleX - P * 1.08;
  const rainRight = puddleX + P * 1.08;
  const rainSize = p.dropSize * k;
  const addRain = (rate: number) => {
    fx.sprites({
      name: 'rain', sprite: 'drop', rate, life: 0.6,
      from: { shape: 'line', from: [rainLeft, rainTop], to: [rainRight, rainTop] },
      dir: -Math.PI / 2, spread: 0.06, speed: [0.2, 1.0], gravity: 13,
      size: [rainSize * 0.78, rainSize * 1.18], aspect: 2.6, rot: -Math.PI / 2,
      sizeOver: keys([0, 0.75], [0.12, 1], [0.84, 1], [1, 0]),
      color: ['core', 'primary'], glow: 0.35,
    });
  };

  // ---- sounds
  fx.sound('rain', { loop: true, volume: 0.38 });
  fx.sound('water', { loop: true, volume: 0.2, pitch: 0.85 });

  // 1. rain behind the barrel
  addRain(rainRate);

  // 2. the coopered wooden barrel
  fx.shape(rainCask, {
    name: 'barrel', dur: PERIOD, size: [W, H], pos: [0, posY],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { staves: 6, bow: 0.085, hoop: 0.065, tilt: RIM_TILT, grain, rim: 0.105 },
  });

  // 3. brimming water inside the open rim
  fx.shape(caskWater, {
    name: 'water', dur: PERIOD, size: [waterRX, waterRY], pos: [0, waterY],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.25,
    p: { phase: phaseA, ripple: 1, foam: p.foam * 0.9, bulge: 0.03 * (0.5 + 0.5 * p.foam) },
  });

  // 4. the overflowing water: broad sheet at front right, thinner rivulet at front left
  const spillStyle = { color: 'accent' as const, color2: 'secondary' as const, color3: 'core' as const, glow: 0.18 };
  fx.shape(runoff, {
    name: 'overflow', dur: PERIOD, size: [halfW, mainHalfH], pos: [mainCX, mainMidY],
    ...spillStyle, p: { arch: main.out / halfW, sheet: p.sheet, wave: 0.5, phase: phaseB },
  });
  fx.shape(runoff, {
    name: 'overflow', dur: PERIOD, size: [halfW, rivHalfH], pos: [rivCX, rivMidY],
    ...spillStyle, p: { arch: riv.out / halfW, sheet: p.sheet * 0.6, wave: 0.55, phase: phaseB + 1.7 },
  });

  // ---- how many larvae in each cluster
  const total = Math.max(6, Math.round(p.larvae * (calm ? 0.68 : 1) * fx.intensity));
  const rimCount = Math.min(2, Math.max(1, Math.round(total * 0.12)));
  const fallEach = Math.min(8, Math.max(1, Math.round(total * 0.16)));
  const puddleTotal = Math.max(2, Math.min(24, total - rimCount - fallEach * 2));
  const nPud = Math.min(3, puddleTotal);
  const pudCounts: number[] = [];
  for (let c = 0; c < nPud; c += 1) {
    pudCounts.push(Math.min(8, Math.floor(puddleTotal / nPud) + (c < puddleTotal % nPud ? 1 : 0)));
  }
  const wiggleV = p.wiggle * (calm ? 0.48 : 0.72);
  const flickV = Math.min(0.95, p.wiggle * 0.55 * (calm ? 0.45 : 1));
  const larvaStyle = { color: 'primary' as const, color2: 'core' as const, color3: 'secondary' as const, glow: 0.22 };

  // 5. larvae teeming on the brimming surface at the rim
  const rimSX = 0.42 * W + 1.3 * ls;
  const rimSY = 0.02 * H + 1.3 * ls;
  fx.shape(larvaSwarm, {
    name: 'larvae', dur: PERIOD, size: [rimSX, rimSY], pos: [0, waterY],
    ...larvaStyle,
    p: { count: rimCount, seed: fx.rand.next(), spread: 0.76, size: ls * 0.9, wiggle: wiggleV, flick: flickV, arch: 0, mode: 0, bloom: 1 },
  });

  // 6. the puddle spread at the foot of the barrel
  fx.shape(puddle, {
    name: 'puddle', dur: PERIOD, size: [P, puddleH], pos: [puddleX, puddleY],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.12,
    p: { phase: phaseC, ripple: 1, foam: p.foam * 0.9, lobes: 3 },
  });

  // 7. larvae wriggling in the puddle, in one to three overlapping clusters
  const pudSX = 0.68 * P + 1.3 * ls;
  const pudSY = 0.6 * puddleH + 1.3 * ls;
  for (let c = 0; c < nPud; c += 1) {
    fx.shape(larvaSwarm, {
      name: 'larvae', dur: PERIOD, size: [pudSX, pudSY], pos: [puddleX, puddleY],
      ...larvaStyle,
      p: { count: pudCounts[c] ?? 1, seed: fx.rand.next(), spread: 0.76, size: ls, wiggle: wiggleV, flick: flickV, arch: 0, mode: 0, bloom: 1 },
    });
  }

  // 8. larvae tumbling over the rim and down the overflowing sheet
  fx.shape(larvaSwarm, {
    name: 'larvae', dur: PERIOD, size: [halfW, mainHalfH], pos: [mainCX, mainMidY],
    ...larvaStyle,
    p: { count: fallEach, seed: fx.rand.next(), spread: 0.76, size: ls, wiggle: wiggleV, flick: flickV, arch: main.out / halfW, mode: 1, bloom: 1 },
  });
  fx.shape(larvaSwarm, {
    name: 'larvae', dur: PERIOD, size: [halfW, rivHalfH], pos: [rivCX, rivMidY],
    ...larvaStyle,
    p: { count: fallEach, seed: fx.rand.next(), spread: 0.76, size: ls, wiggle: wiggleV, flick: flickV, arch: riv.out / halfW, mode: 1, bloom: 1 },
  });

  // 9. spray kicked up where the overflow plunges into the puddle
  const sprayRate = Math.max(1, Math.round(rainRate * 0.6));
  const spray = (at: Vec2, rate: number, sizeMul: number) => {
    fx.sprites({
      name: 'spray', sprite: 'mote', rate, life: 0.5,
      from: { shape: 'point', at },
      dir: Math.PI / 2, spread: 1.15, speed: [0.8, 2.2], gravity: 8.5, drag: 2.2,
      size: [p.dropSize * k * 0.65 * sizeMul, p.dropSize * k * 1.15 * sizeMul],
      aspect: 1.5, rot: 'velocity',
      sizeOver: keys([0, 0.7], [0.18, 1], [0.8, 0.7], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.55,
    });
  };
  spray(landMain, sprayRate, 1);
  spray(landRiv, Math.max(1, Math.round(sprayRate * 0.45)), 0.85);

  // 10. rain in front of the barrel
  addRain(Math.max(1, Math.round(rainRate * 0.38)));
}

export default defineEffect({
  id: 'water.larva-barrel-overflow',
  title: 'Rain barrel overflowing with larvae',
  category: 'water',
  use: 'Place at the foot of a rain barrel in a wet yard or cellar when its brimming water spills over the staves teeming with wriggling larvae.',
  find: {
    en: [
      'rain barrel overflowing with larvae',
      'rain barrel overflowing',
      'overflowing water barrel',
      'barrel full of larvae',
      'wrigglers spilling from barrel',
      'larvae in rainwater barrel',
      'infested rain barrel',
      'mosquito larvae overflowing',
    ],
    zh: ['雨水桶溢满幼虫', '水桶溢出 孑孓', '溢水的木桶 虫子', '雨水桶 幼虫', '水溢出水桶', '蚊幼虫 水桶'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  attack: 0,
  center: [0.22, 1.35],
  extent: 1.75,
  extentMax: 2.3,
  kind: 'liquid',
  objects: ['barrel'],
  params: {
    barrelSize: { default: 0.92, min: 0.74, max: 1.12, about: 'Half-width of the barrel in units; the barrel grows taller and wider with it.' },
    spill: { default: 0.62, min: 0.4, max: 0.82, about: 'How far the overflow arcs out from the rim, in barrel half-widths.' },
    sheet: { default: 0.21, min: 0.14, max: 0.28, about: 'Breadth of the falling sheet of overflow water.' },
    puddle: { default: 1.2, min: 0.85, max: 1.55, about: 'Half-width of the puddle spreading on the ground.' },
    larvae: { default: 14, min: 6, max: 26, about: 'Number of wriggling larvae teeming at the rim, in the fall and in the puddle.' },
    larvaSize: { default: 0.22, min: 0.14, max: 0.32, about: 'Body length of each larva in units.' },
    wiggle: { default: 1, min: 0.35, max: 1.8, about: 'How strongly the larvae wriggle and flick their tails.' },
    rain: { default: 22, min: 8, max: 42, about: 'Raindrops falling per second around the barrel.' },
    dropSize: { default: 0.06, min: 0.04, max: 0.09, about: 'Half-width of each falling raindrop and splash bead.' },
    foam: { default: 0.8, min: 0.35, max: 1.2, about: 'How much lather gathers on the brimming surface, the overflow and the puddle.' },
  },
  variants: {
    monsoon: {
      about: 'A tropical downpour floods the barrel into a broad sheet while larvae churn in a wide frothy puddle.',
      colors: ['#2f8ad0', '#123c66', '#b6ecff', '#ffffff'],
      speed: 1.1,
      params: { rain: 40, sheet: 0.28, spill: 0.78, puddle: 1.5, larvae: 24, larvaSize: 0.26, wiggle: 1.4, foam: 1.05, dropSize: 0.075 },
    },
    stagnant: {
      about: 'A slow, murky trickle seethes with oversized larvae teeming at the scummy brim.',
      colors: ['#6f8f3a', '#2e4318', '#d8e882', '#f6ffc8'],
      speed: 0.75,
      params: { rain: 10, sheet: 0.18, spill: 0.48, puddle: 1.05, larvae: 24, larvaSize: 0.28, wiggle: 1.6, foam: 1.0, dropSize: 0.06 },
      parts: { rain: { opacity: 0.6 } },
    },
    clear: {
      about: 'Clean cold water rushes over a nearly empty barrel with only a few lazy larvae.',
      colors: ['#4aa8c8', '#1d5670', '#c8f4ff', '#ffffff'],
      speed: 0.9,
      params: { rain: 14, sheet: 0.24, spill: 0.55, puddle: 1.3, larvae: 6, larvaSize: 0.17, wiggle: 0.6, foam: 0.45, dropSize: 0.05 },
    },
    toxic: {
      about: 'A sickly acid green spill brims with a dense swarm of quick, thrashing larvae.',
      colors: ['#9cff3a', '#2f6b1f', '#f1ff8a', '#ffffff'],
      speed: 1.15,
      params: { rain: 26, sheet: 0.26, spill: 0.82, puddle: 1.45, larvae: 26, larvaSize: 0.25, wiggle: 1.8, foam: 1.15, dropSize: 0.08 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
