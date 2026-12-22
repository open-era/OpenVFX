import { clamp01, defineEffect, ease, materialPaint, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role, SimIo, Sprite } from '../../core/index.ts';
import {
  CHAIN_A, CHAIN_B, chainGeometry, chainOuter, chainPerimeter, chainPoint, chainRing,
  frostCaps, frostField, stonesGeometry, stonesRing,
} from '../../shapes/frost-chain-lock.ts';

type Params = 'radius' | 'links' | 'spin' | 'jumps' | 'thickness' | 'frostReach' | 'stones' | 'crystals';

/** Whole play: a chain loop whirls on the floor until flashes jump between it and the ring of stones, arrest it, rime the links and frost the floor. */
const D = 2.0;
const T_FIRST = 0.10;
const SPACING = 0.17;
const HOLD_END = 1.45;
const LOCK_DT = 0.09;
const ARC_DUR = 0.28;
const FLARE_DUR = 0.22;

interface Spark {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  t0: number; life: number; size: number;
  color: Role; aspect: number; sprite: Sprite; glow: number;
}

interface Glint {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  t0: number; life: number; size: number;
  color: Role; sprite: Sprite; phase: number;
}

function pickColor(rng: RngLike): Role {
  const r = rng.next();
  return r < 0.42 ? 'core' : r < 0.78 ? 'primary' : 'accent';
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, links, spin, jumps, thickness, frostReach, stones, crystals } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const linksN = Math.max(6, Math.min(10, Math.round(links / 2) * 2));
  const jumpsN = Math.max(2, Math.min(4, Math.round(jumps)));
  const stonesN = Math.max(5, Math.min(9, Math.round(stones)));
  const omega = spin * (calm ? 0.42 : 1);
  const soft = fx.look.edge > 0.2;
  const tLast = T_FIRST + (jumpsN - 1) * SPACING;
  const tLock = tLast + LOCK_DT;
  const tFrostFull = Math.min(HOLD_END - 0.08, tLock + 0.36);

  // Seeded choices for this play: the loop's starting angle, the stones' ring offset and which links the bolts select.
  const spinPhase = fx.rand.angle();
  const stonePhase = fx.rand.angle();
  const startLink = Math.floor(fx.rand.next() * linksN);
  const linkStep = 1 + Math.floor(fx.rand.next() * 2);
  const stoneRnd: number[] = [];
  for (let i = 0; i < stonesN * 3; i++) stoneRnd.push(fx.rand.next());
  const arcRand: number[][] = [];
  for (let j = 0; j < jumpsN; j++) arcRand.push([fx.rand.next(), fx.rand.next(), fx.rand.next(), fx.rand.next()]);

  const perimeter = chainPerimeter();
  const pitch = perimeter / linksN;
  const outer = chainOuter(linksN);
  const stoneSize = 0.23 * (0.8 + 0.2 * radius);
  const ringR = radius * 1.15 + 0.42;
  const S_st = ringR + stoneSize * 2.2 + 0.06;
  const S_ch = radius * outer * 1.26 + 0.05;
  const S_fr = frostReach * 1.29;
  const pScale = radius / S_ch;

  // The chain spins at full speed until the first strike, steps down with each hit and comes to rest at the last.
  const spinAt = (t: number): number => {
    let sec = Math.min(Math.max(t, 0), T_FIRST);
    for (let j = 0; j < jumpsN - 1; j++) {
      const s0 = T_FIRST + j * SPACING;
      const s1 = s0 + SPACING;
      if (t > s0) sec += (Math.min(t, s1) - s0) * (1 - (j + 1) / jumpsN);
    }
    if (t > tLast) {
      const u = clamp01((Math.min(t, tLock) - tLast) / LOCK_DT);
      sec += LOCK_DT * (1 / jumpsN) * (u - u * u + u * u * u / 3);
    }
    return spinPhase + omega * sec;
  };
  const rimeAt = (t: number): number => clamp01((t - T_FIRST) / Math.max(0.08, tLock + 0.26 - T_FIRST));
  const collapseAt = (t: number): number => 1 - ease.in(clamp01((t - HOLD_END) / Math.max(0.08, D - 0.10 - HOLD_END)));
  const frostStoneAt = (t: number): number => ease.inOut(clamp01((t - (T_FIRST + 0.08)) / Math.max(0.12, tFrostFull - T_FIRST - 0.08)));
  const frostCapAt = (t: number): number => ease.inOut(clamp01((t - (T_FIRST + 0.16)) / Math.max(0.12, tFrostFull - T_FIRST - 0.16)));
  const frostReachAt = (t: number): number => 0.76 * ease.inOut(clamp01((t - T_FIRST) / Math.max(0.10, tFrostFull - T_FIRST)));
  const rimeErodeAt = (t: number): number => {
    const cover = 0.8 * rimeAt(t);
    const gone = ease.in(clamp01((t - HOLD_END) / Math.max(0.06, D - 0.10 - HOLD_END)));
    return (1 - cover) + cover * gone;
  };

  // Targets the bolts jump between: stone, chain link, stone, chain link ...
  const targetTimes: number[] = [];
  const targets: [number, number, number][] = [];
  for (let m = 0; m <= jumpsN; m++) {
    const arr = m === 0 ? T_FIRST : T_FIRST + (m - 1) * SPACING + 0.05;
    targetTimes.push(arr);
    if (m % 2 === 0) {
      const si = (m / 2) % stonesN;
      const ang = stonePhase + (si / stonesN) * TAU;
      targets.push([Math.cos(ang) * ringR, Math.sin(ang) * ringR, stoneSize * 0.82]);
    } else {
      const li = (startLink + ((m - 1) / 2) * linkStep) % linksN;
      const fr = chainPoint((li + 0.5) * pitch, radius, spinAt(arr));
      targets.push([fr.x, fr.y, 0.22 * radius + 0.04]);
    }
  }

  // ---- 1. Frost creeping over the floor from under the chain, drawn under everything.
  fx.shape(frostField, {
    name: 'frost', dur: D, space: 'ground', pos: [0, 0, 0.015], size: (u: number) => S_fr * collapseAt(u * D),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.22,
    p: { reach: (u: number) => frostReachAt(u * D), arms: 6, front: 0.04 },
  });

  // ---- 2. The ring of stones on the floor: a solid batch in three dimensions with a matching flat fallback.
  fx.mesh({
    name: 'stones', dur: D, geometry: stonesGeometry(stonesN, ringR, stonePhase, stoneSize, stoneRnd),
    size: (u: number) => collapseAt(u * D),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.06,
    fallback: {
      shape: stonesRing,
      spec: {
        name: 'stones', dur: D, space: 'ground', pos: [0, 0, 0], size: (u: number) => S_st * collapseAt(u * D),
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.25,
        p: {
          ring: ringR / S_st, stone: stoneSize / S_st, count: stonesN, phase: stonePhase,
          frost: (u: number) => frostStoneAt(u * D),
        },
      },
    },
  });

  // ---- 3. Ice blossoms growing on the stone tops as the frost catches them.
  fx.shape(frostCaps, {
    name: 'frost', dur: D, space: 'ground', pos: [0, 0, stoneSize * 0.95], size: (u: number) => S_st * collapseAt(u * D),
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.55,
    p: { ring: ringR / S_st, stone: stoneSize / S_st, count: stonesN, phase: stonePhase, grow: (u: number) => frostCapAt(u * D) },
  });

  // ---- 4. The whirling chain loop: interlocked solid links on the floor, plus the rime sleeve that coats them.
  const chainScale = (u: number): number => radius * collapseAt(u * D);
  fx.mesh({
    name: 'links', dur: D, geometry: chainGeometry(linksN, false), size: chainScale,
    rot: (u: number) => spinAt(u * D),
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.08,
    fallback: {
      shape: chainRing,
      spec: {
        name: 'links', dur: D, space: 'ground', pos: [0, 0, 0], size: (u: number) => S_ch * collapseAt(u * D),
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.35,
        p: {
          scale: pScale, a: CHAIN_A, b: CHAIN_B, links: linksN,
          spin: (u: number) => spinAt(u * D), rime: 0, base: 1, tube: 0.125, lhalf: 0.58,
        },
      },
    },
  });
  fx.mesh({
    name: 'links', dur: D, geometry: chainGeometry(linksN, true), size: chainScale,
    rot: (u: number) => spinAt(u * D), erode: (u: number) => rimeErodeAt(u * D),
    color: 'core', color2: 'primary', color3: 'accent', rim: 0.85, emissive: 0.18,
    fallback: {
      shape: chainRing,
      spec: {
        name: 'links', dur: D, space: 'ground', pos: [0, 0, 0], size: (u: number) => S_ch * collapseAt(u * D),
        color: 'core', color2: 'primary', color3: 'accent', glow: 0.65,
        p: {
          scale: pScale, a: CHAIN_A, b: CHAIN_B, links: linksN,
          spin: (u: number) => spinAt(u * D), rime: (u: number) => rimeAt(u * D), base: 0, tube: 0.125, lhalf: 0.58,
        },
      },
    },
  });

  // ---- 5. Lightning arcs jumping between the stones and links, each a jagged band in space with real height.
  const wArc = thickness * (1 + 0.4 * (fx.look.chunk - 1)) * (0.9 + 0.2 * k);
  for (let j = 0; j < jumpsN; j++) {
    const a = targets[j]!;
    const b = targets[j + 1]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const ph = arcRand[j]!;
    const jag = (0.16 * radius + 0.45 * thickness) * (0.8 + 0.4 * ph[0]!);
    const arch = (0.34 + 0.16 * ph[1]!) * radius + 0.12 * len;
    const side = ph[2]! > 0.5 ? 1 : -1;
    const t0 = T_FIRST + j * SPACING;
    fx.ribbon({
      name: 'bolts', at: t0, dur: ARC_DUR, space: 'ground', segments: 18,
      path: (s: number): [number, number, number] => {
        const env = Math.sin(Math.PI * s);
        const lateral = side * jag * env * (Math.sin(s * 11 + ph[0]! * 6.283) * 0.65 + Math.sin(s * 23 + ph[1]! * 6.283 + 0.7) * 0.35);
        const along = s + 0.05 * env * Math.sin(s * 17 + ph[2]! * 6.283);
        const h = a[2] + (b[2] - a[2]) * s + arch * env * (0.62 + 0.38 * Math.sin(s * 8.7 + ph[3]! * 6.283));
        return [a[0] + dx * along + nx * lateral, a[1] + dy * along + ny * lateral, Math.max(0.04, h)];
      },
      head: (u: number) => Math.min(1, u * 3.4),
      width: (u: number) => wArc * Math.min(1, u * 8 + 0.2) * Math.pow(Math.max(0, 1 - Math.max(0, u - 0.45) / 0.55), 0.65) * (0.82 + 0.18 * Math.sin(u * 9 + j)),
      taper: (s: number) => 0.35 + 0.65 * s,
      color: materialPaint('lightning'), glow: 0.95, alpha: 1,
    });
  }

  // ---- 6. Flashes at every point the sparks land on: a soft halo, a bright star and a cold pool on the floor.
  fx.sim<null>({
    name: 'flash', space: 'ground',
    init: () => null,
    step: () => {},
    draw(_s: null, pen: Pen, t: number) {
      for (let m = 0; m < targets.length; m++) {
        const p = targets[m]!;
        const arr = targetTimes[m]!;
        const age = t - arr;
        if (age >= 0 && age < FLARE_DUR) {
          const u = age / FLARE_DUR;
          const swell = Math.sin(Math.PI * Math.pow(u, 0.55));
          if (swell > 0.002) {
            const halo = (0.34 + 0.12 * radius) * swell * (0.8 + 0.3 * k);
            const mark: Sprite = soft ? 'glow' : 'disc';
            const wide = soft ? 1.45 : 0.78;
            const pool = soft ? 1.2 : 0.62;
            pen.mark({ x: p[0], y: p[1], z: p[2] + 0.02, size: halo * wide, sprite: mark, color: 'primary', glow: 1 });
            pen.mark({ x: p[0], y: p[1], z: p[2] + 0.03, size: halo, sprite: 'flare', color: 'core', rot: arr * 5 + u * 1.2, glow: 1 });
            if (!calm) pen.mark({ x: p[0], y: p[1], z: 0.025, size: halo * pool, sprite: mark, color: 'accent', glow: 1 });
          }
        }
      }
    },
  });

  // ---- 7. Sparks flung off each strike and ice shards bursting off the chain when the frost lets go.
  const perStrike = Math.max(3, Math.round((calm ? 4 : 6) * fx.intensity));
  const shards = Math.max(5, Math.round((calm ? 8 : 14) * fx.intensity));
  fx.sim<Spark[]>({
    name: 'sparks', space: 'ground',
    init(rng: RngLike): Spark[] {
      const list: Spark[] = [];
      for (let m = 0; m < targets.length; m++) {
        const p = targets[m]!;
        const arr = targetTimes[m]!;
        for (let i = 0; i < perStrike; i++) {
          const a = rng.angle();
          const sp = rng.range(0.55, 1.75) * (0.7 + 0.3 * radius);
          list.push({
            x: p[0] + rng.range(-0.07, 0.07), y: p[1] + rng.range(-0.07, 0.07), z: p[2] + rng.range(-0.04, 0.08),
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rng.range(0.35, 1.35),
            t0: arr + rng.range(0, 0.03), life: rng.range(0.2, 0.4),
            size: rng.range(0.035, 0.072), color: pickColor(rng), aspect: rng.range(1.8, 3.2), sprite: 'spark', glow: 0.95,
          });
        }
      }
      const lockSpin = spinAt(HOLD_END);
      for (let i = 0; i < shards; i++) {
        const fr = chainPoint(rng.next() * perimeter, radius, lockSpin);
        const a = Math.atan2(fr.y, fr.x) + rng.range(-0.8, 0.8);
        const sp = rng.range(0.55, 1.65) * (0.75 + 0.3 * radius);
        list.push({
          x: fr.x + rng.range(-0.06, 0.06), y: fr.y + rng.range(-0.06, 0.06), z: rng.range(0.06, 0.32) * radius,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rng.range(0.5, 1.7),
          t0: HOLD_END + rng.range(0, 0.05), life: rng.range(0.26, 0.4),
          size: rng.range(0.04, 0.078), color: pickColor(rng), aspect: rng.range(1.9, 2.8), sprite: 'shard', glow: 0.8,
        });
      }
      return list;
    },
    step: () => {},
    draw(state: Spark[], pen: Pen, t: number, io: SimIo) {
      const g = 6.5 * (0.65 + 0.35 * radius);
      const gv = Math.max(0.0001, g * io.gravity);
      for (const s of state) {
        const age = t - s.t0;
        if (age >= 0 && age < s.life) {
          const u = age / s.life;
          const size = s.size * Math.sin(Math.PI * Math.pow(u, 0.6));
          if (size > 0.001) {
            const dz = Math.max(0, s.z - 0.03);
            const land = io.gravity > 0.0001 ? (s.vz + Math.sqrt(Math.max(0, s.vz * s.vz + 2 * gv * dz))) / gv : 1e9;
            const slide = Math.min(age, land);
            const landed = age > land;
            let z = s.z + s.vz * age - 0.5 * gv * age * age;
            if (z < 0.03) z = 0.03;
            const x = s.x + s.vx * slide + 0.5 * io.wind * age * age;
            const y = s.y + s.vy * slide;
            const vx = (landed ? 0 : s.vx) + io.wind * age;
            const vy = landed ? 0 : s.vy;
            pen.mark({ x, y, z, size, sprite: s.sprite, color: s.color, aspect: s.aspect, rot: Math.atan2(vy, vx + 1e-4), glow: s.glow });
          }
        }
      }
    },
  });

  // ---- 8. Rime glints sparkling over the freezing links and stones.
  fx.sim<Glint[]>({
    name: 'rime', space: 'ground',
    init(rng: RngLike): Glint[] {
      const list: Glint[] = [];
      const count = Math.max(6, Math.round(crystals * fx.intensity));
      const freezeSpan = Math.max(0.1, tFrostFull - T_FIRST);
      const holdSpan = Math.max(0.05, HOLD_END - 0.06 - tFrostFull);
      for (let i = 0; i < count; i++) {
        const born = rng.next() < 0.62 ? T_FIRST + rng.next() * freezeSpan : tFrostFull + rng.next() * holdSpan;
        let x: number, y: number, z: number;
        if (rng.next() < 0.58) {
          const fr = chainPoint(rng.next() * perimeter, radius, spinAt(born));
          x = fr.x + rng.range(-0.09, 0.09);
          y = fr.y + rng.range(-0.09, 0.09);
          z = rng.range(0.08, 0.36) * radius + 0.04;
        } else {
          const si = Math.floor(rng.next() * stonesN);
          const ang = stonePhase + (si / stonesN) * TAU;
          x = Math.cos(ang) * ringR + rng.range(-0.09, 0.09);
          y = Math.sin(ang) * ringR + rng.range(-0.09, 0.09);
          z = stoneSize * rng.range(0.85, 1.45);
        }
        list.push({
          x, y, z, vx: rng.range(-0.16, 0.16), vy: rng.range(-0.16, 0.16), vz: rng.range(0.02, 0.16),
          t0: born, life: rng.range(0.26, 0.48), size: rng.range(0.032, 0.072),
          color: pickColor(rng), sprite: rng.next() < 0.68 ? 'star' : 'mote', phase: rng.range(0, TAU),
        });
      }
      return list;
    },
    step: () => {},
    draw(state: Glint[], pen: Pen, t: number, io: SimIo) {
      const gv = Math.max(0.0001, 3.2 * io.gravity);
      for (const s of state) {
        const age = t - s.t0;
        if (age >= 0 && age < s.life) {
          const u = age / s.life;
          const size = s.size * Math.sin(Math.PI * Math.pow(u, 0.65)) * (0.82 + 0.18 * Math.sin(age * 17 + s.phase));
          if (size > 0.001) {
            const dz = Math.max(0, s.z - 0.03);
            const land = io.gravity > 0.0001 ? (s.vz + Math.sqrt(Math.max(0, s.vz * s.vz + 2 * gv * dz))) / gv : 1e9;
            const slide = Math.min(age, land);
            let z = s.z + s.vz * age - 0.5 * gv * age * age;
            if (z < 0.03) z = 0.03;
            const x = s.x + s.vx * slide + 0.5 * io.wind * age * age;
            const y = s.y + s.vy * slide;
            pen.mark({ x, y, z, size, sprite: s.sprite, color: s.color, rot: s.phase + age * 1.6, glow: 0.95 });
          }
        }
      }
    },
  });

  // ---- 9. Cold light: pulses with every strike at the last target, with a steady glow while the chain is frozen.
  fx.light({
    name: 'flash', space: 'ground', color: 'core', radius: 3.4 * radius, pos: targets[targets.length - 1]!,
    intensity: (u: number) => {
      const t = u * D;
      let v = 0;
      for (const arr of targetTimes) {
        const dt = t - arr - 0.015;
        if (dt > -0.06) v += Math.exp(-(dt * dt) / (2 * 0.055 * 0.055)) * 2.2;
      }
      const cold = clamp01((t - T_FIRST) / Math.max(0.08, tLock - T_FIRST)) * (1 - clamp01((t - HOLD_END) / Math.max(0.08, D - HOLD_END)));
      return v + cold * 0.4;
    },
  });

  fx.feel({ at: T_FIRST, shake: 0.15 });
  fx.feel({ at: tLast, shake: 0.24 });
  for (let j = 0; j < jumpsN; j++) {
    fx.sound('zap', { at: T_FIRST + j * SPACING, pitch: 1.2 - 0.08 * j, volume: 0.78 });
  }
  fx.sound('shimmer', { at: tLast, pitch: 1.1, volume: 0.6 });
  fx.sound('sparkle', { at: tFrostFull, pitch: 1.2, volume: 0.55 });
  fx.sound('hiss', { at: HOLD_END, pitch: 1.35, volume: 0.65 });
}

export default defineEffect({
  id: 'lightning.frost-chain-lock',
  title: 'Frost-Locked Chain',
  category: 'lightning',
  use: 'Play on the floor where a whirling metal chain is caught by blue lightning flashes that lock every link and spread frost across the stones around it.',
  find: {
    en: ['blue flashes freezing moving chain', 'lightning freezes a spinning chain', 'frost covers stones around a chain', 'chain locked by electric flashes', 'frozen chain lightning'],
    zh: ['蓝色闪光冻结移动锁链', '闪电冻结旋转铁链', '寒霜覆盖石头', '电流冰封锁链', '闪电锁定锁链'],
  },
  events: ['spell.lightning', 'strike.lightning', 'spell.cast'],
  timing: 'once',
  duration: D,
  extent: 2.4,
  center: [0, 0.15],
  extentMax: 3.4,
  kind: 'branch',
  objects: ['links', 'stones'],
  params: {
    radius: { default: 1, min: 0.75, max: 1.3, about: 'Radius of the chain loop and how far the stone ring sits around it.' },
    links: { default: 8, min: 6, max: 10, about: 'Number of interlocked links around the loop; rounded to an even number.' },
    spin: { default: 6, min: 2.5, max: 9, about: 'How fast the chain whirls, in radians per second, before the flashes arrest it.' },
    jumps: { default: 3, min: 2, max: 4, about: 'How many lightning hops jump between the stones and the chain links; rounded to a whole number.' },
    thickness: { default: 0.26, min: 0.14, max: 0.42, about: 'Width of each lightning arc in units.' },
    frostReach: { default: 1.9, min: 1.4, max: 2.5, about: 'How far the frost spreads across the floor, in units.' },
    stones: { default: 7, min: 5, max: 9, about: 'Number of stones ringed around the chain; rounded to a whole number.' },
    crystals: { default: 26, min: 10, max: 44, about: 'How many ice glints sparkle off the freezing links and stones.' },
  },
  variants: {
    glacier: {
      about: 'A cold blue overload: four long jumps rime a fast chain in a wide ring of blue frost.',
      colors: ['#6fe3ff', '#2b5cff', '#f2fbff'],
      params: { spin: 7.5, jumps: 4, frostReach: 2.2, thickness: 0.3 },
    },
    shiver: {
      about: 'A small quick twin flash that locks a short chain loop for a light hit or minor stun.',
      params: { radius: 0.8, links: 6, jumps: 2, frostReach: 1.5, crystals: 12, spin: 4 },
    },
    deepFreeze: {
      about: 'A slow wide freeze: four thin arcs and frost that reaches far past nine stones.',
      params: { spin: 3, jumps: 4, frostReach: 2.45, thickness: 0.17, stones: 9 },
    },
    overload: {
      about: 'A hot wild surge: fast thick golden bolts chain across a big ring of nine stones.',
      colors: ['#ffe36b', '#ff7a1a', '#fffbe6'],
      params: { jumps: 4, thickness: 0.37, spin: 8.5, radius: 1.15, stones: 9 },
      pitch: 0.86,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
