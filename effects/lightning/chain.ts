import { bump, defineEffect, ease, fade, fall, keys, materialShape, ramp } from '../../core/index.ts';
import { sparkStreaks } from '../../blocks/impact.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chainBolt } from '../../shapes/chain-bolt.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'hops' | 'hopDelay' | 'forks' | 'reach' | 'zigzag' | 'thickness' | 'jagged' | 'sparks';

// Total clip length: at default hops=4 and hopDelay=0.07 s, all hops connect by 0.24 s, the whole chain flickers
// together once around 0.36 s and fades cleanly by 0.58 s (matching the brief's 0.6 s fade); 0.68 s also accommodates
// max hops=6 at hopDelay=0.085 s without clipping.
const DURATION = 0.68;

/** Both versions share one builder; `calm` is the reduced-motion one: steady hops without crackle, flicker or shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const hops = Math.round(fx.p.hops);
  const hopDelay = fx.p.hopDelay;
  const forks = Math.round(fx.p.forks);
  const reach = fx.p.reach;
  const zigzag = fx.p.zigzag;
  const baseThick = fx.p.thickness;
  const jag = fx.p.jagged;
  const sparkCount = fx.p.sparks;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  // ---- Build zigzag hop points from origin [0, 0] to target (or along +x when no target is passed).
  const hasTarget = fx.target !== null;
  const endTarget: Vec2 = fx.target ?? [reach, 0];
  const dist = Math.max(0.6, Math.hypot(endTarget[0], endTarget[1]));
  const ax = endTarget[0] / dist;
  const ay = endTarget[1] / dist;
  const px = -ay;
  const py = ax;
  const side0 = fx.rand.sign();

  const pts: Vec2[] = [[0, 0]];
  const ptsZ: number[] = [0];
  const sideZ0 = fx.rand.sign();
  for (let i = 1; i <= hops; i += 1) {
    if (i === hops && hasTarget) {
      pts.push(endTarget);
      ptsZ.push(0);
    } else {
      const side = side0 * (i % 2 === 1 ? 1 : -1);
      const frac = i === hops ? 1 : (i + fx.rand.range(-0.12, 0.12)) / hops;
      const lateral = side * zigzag * (i === hops ? 0.32 : fx.rand.range(0.75, 1.12));
      pts.push([ax * dist * frac + px * lateral, ay * dist * frac + py * lateral]);
      const sideZ = sideZ0 * (i % 2 === 0 ? 1 : -1);
      ptsZ.push(i === hops ? 0 : sideZ * zigzag * fx.rand.range(0.45, 0.85));
    }
  }

  // Timeline: hops launch every hopDelay; once all hops have landed, the entire chain flickers together once and fades.
  const lastLaunch = (hops - 1) * hopDelay;
  const tFlicker = Math.min(DURATION - 0.19, lastLaunch + 0.15);
  const tChainEnd = Math.min(DURATION - 0.04, Math.max(0.56, tFlicker + 0.2));

  // Pre-roll per-hop seeds so ordering layers by kind (shapes first, then batched sprites) stays deterministic.
  const hopSeeds: number[] = [];
  for (let i = 0; i < hops; i += 1) hopSeeds.push(fx.rand.next());

  // ---- 1. Chain lightning bolt segments (each hop leaps from pts[i] -> pts[i+1], a little dimmer per hop).
  for (let i = 0; i < hops; i += 1) {
    const a = pts[i] ?? [0, 0];
    const b = pts[i + 1] ?? [reach, 0];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const segLen = Math.max(0.25, Math.hypot(dx, dy));
    const halfLen = segLen * 0.5;
    const mid: Vec2 = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
    const ang = Math.atan2(dy, dx);

    const tStart = i * hopDelay;
    const dur = Math.max(0.18, tChainEnd - tStart);
    const falloff = Math.pow(0.87, i);
    const hopW = baseThick * falloff * (1 + 0.22 * (chunk - 1)) * Math.min(1.3, k);
    const hopJag = jag * (0.85 + 0.25 * (segLen / Math.max(1.2, dist / hops)));

    const uOf = (sec: number): number => Math.max(0, Math.min(1, (sec - tStart) / dur));
    const uSnap = uOf(tStart + 0.024);
    const uHold = uOf(tStart + 0.068); // holds bright for ~2 frames before jumping on
    const uDip = uOf(tStart + 0.12);
    const uF1 = uOf(tFlicker - 0.025);
    const uFPeak = uOf(tFlicker + 0.015);
    const uFDown = uOf(tFlicker + 0.075);
    const dipMul = flat ? 0.62 : 0.52;
    const preFlickerMul = flat ? 0.54 : 0.45;
    const vanishU = flat ? uOf(tFlicker + 0.115) : 1;

    const widthCurve = calm
      ? keys([0, hopW * 0.72], [uSnap, hopW], [uFPeak, hopW * 0.85], [vanishU * 0.85, hopW * 0.35], [vanishU, 0])
      : keys(
          [0, hopW * 0.78], [uSnap, hopW], [uHold, hopW * 0.96], [uDip, hopW * dipMul],
          [uF1, hopW * preFlickerMul], [uFPeak, hopW * 0.96], [uFDown, hopW * 0.5], [vanishU, 0],
        );

    const glowCurve = calm
      ? keys([0, 0.5 * falloff], [uSnap, 0.85 * falloff], [0.8, 0.35 * falloff], [1, 0])
      : keys(
          [0, 0.7 * falloff], [uSnap, 1.15 * falloff], [uHold, 1.0 * falloff], [uDip, 0.42 * falloff],
          [uF1, 0.32 * falloff], [uFPeak, 1.08 * falloff], [uFDown, 0.38 * falloff], [1, 0],
        );

    const forkCurve = calm
      ? keys([0, 0.85], [0.65, 0.72], [1, 0])
      : keys([0, 0.95], [uHold, 1], [uDip, 0.52], [uF1, 0.4], [uFPeak, 0.92], [uFDown, 0.25], [vanishU, 0]);

    const coolCurve = keys([0, 0], [uHold, 0.08], [uF1, 0.42], [uFPeak, 0.08], [uFDown, 0.55], [1, 1]);
    // Flat themes keep alpha 1 until width crosses below cutoff at vanishU, avoiding grey bands or checkerboards.
    const alphaCurve = flat
      ? (u: number): number => (u < vanishU ? 1 : 0)
      : keys([0, 0.9], [uSnap, 1], [uDip, 0.82 * falloff + 0.15], [uFPeak, 0.96 * falloff + 0.04], [0.86, 0.42], [1, 0]);

    const quadW = halfLen + Math.max(0.55, hopJag * 1.2);
    const quadH = Math.max(0.85, hopJag * 2.1 + segLen * 0.46);
    const az = ptsZ[i] ?? 0;
    const bz = ptsZ[i + 1] ?? 0;
    const midZ = (az + bz) * 0.5;

    fx.shape(chainBolt, {
      name: 'bolts', at: tStart, dur, pos: [mid[0], mid[1], midZ], size: [quadW, quadH], rot: ang,
      ...materialShape('lightning'), glow: 0.92, alpha: alphaCurve,
      p: {
        halfLen,
        width: widthCurve,
        jag: hopJag,
        forks,
        crackle: calm ? 0 : 18 + 6 * fx.look.jitter,
        reach: calm ? 1 : (u) => Math.min(1, u / Math.max(uSnap, 0.02)),
        glow: glowCurve,
        forkFade: forkCurve,
        cool: coolCurve,
        seed: hopSeeds[i] ?? 0.5,
        flat: flat ? 1 : 0,
      },
    });
  }

  // ---- 1b. 3D ribbon arcs weaving in depth between each struck hop so the chain reads volumetrically from side angles.
  const hash1 = (v: number): number => {
    const h = Math.sin(v * 127.1 + 31.7) * 43758.5453;
    return (h - Math.floor(h)) * 2 - 1;
  };
  for (let i = 0; i < hops; i += 1) {
    const a = pts[i] ?? [0, 0];
    const b = pts[i + 1] ?? [reach, 0];
    const az = ptsZ[i] ?? 0;
    const bz = ptsZ[i + 1] ?? 0;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const segLen = Math.max(0.25, Math.hypot(dx, dy));
    const nx = -dy / segLen;
    const ny = dx / segLen;
    const tStart = i * hopDelay;
    const dur = Math.max(0.18, tChainEnd - tStart);
    const falloff = Math.pow(0.87, i);
    const hopW = baseThick * falloff * (soft ? 0.58 : 0.72) * Math.min(1.25, k);
    const hopJag = jag * (0.85 + 0.25 * (segLen / Math.max(1.2, dist / hops)));
    const seed = hopSeeds[i] ?? 0.5;
    const uSnap = Math.min(1, 0.024 / dur);
    const vanishU = flat ? Math.min(1, (tFlicker + 0.115 - tStart) / dur) : 1;

    fx.ribbon({
      name: 'bolts', at: tStart, dur, segments: 10,
      path: (s, u): [number, number, number] => {
        const env = Math.sin(Math.PI * s);
        const step = calm ? 0 : Math.floor(u * 6);
        const idx = Math.round(s * 8);
        const ky = hash1(idx * 3.7 + seed * 91 + step * 13.1) * hopJag * 0.45 * env;
        const kz = hash1(idx * 5.3 + seed * 57 + step * 19.7 + 7) * hopJag * 1.15 * env;
        return [a[0] + dx * s + nx * ky, a[1] + dy * s + ny * ky, az + (bz - az) * s + kz];
      },
      head: calm ? 1 : (u) => Math.min(1, u / Math.max(uSnap, 0.02)),
      width: (u) => (u >= vanishU ? 0 : hopW * (1 - 0.5 * ease.in(u / Math.max(0.1, vanishU)))),
      taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * s),
      color: ['core', 'primary', 'core'],
      alpha: flat ? (u) => (u < vanishU ? 1 : 0) : keys([0, 0.8], [uSnap, 0.9], [0.85, 0.4], [1, 0]),
      glow: soft ? 0.92 : 0.2,
    });
  }

  // ---- 2. Small impact ring at every struck point (drawn before batched sprite layers).
  for (let i = 0; i < hops; i += 1) {
    const b = pts[i + 1] ?? [reach, 0];
    const bz = ptsZ[i + 1] ?? 0;
    const tHit = i * hopDelay + 0.018;
    const hitDur = Math.min(0.24, Math.max(0.14, DURATION - tHit - 0.03));
    const falloff = Math.pow(0.87, i);
    const ringR = (0.48 + 0.14 * falloff) * k;

    if (flat) {
      fx.shape(solidRing, {
        name: 'rings', at: tHit, dur: hitDur, pos: [b[0], b[1], bz], size: ringR * 1.25,
        color: 'accent', color2: 'core', glow: 0,
        p: { radius: ramp(0.18, 0.86, ease.outCubic), width: ramp(0.22, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'rings', at: tHit, dur: hitDur, pos: [b[0], b[1], bz], size: ringR * 1.35,
        color: 'accent', color2: 'core', glow: 0.9, alpha: fall(0.25, ease.out),
        p: { radius: ramp(0.16, 0.84, ease.outCubic), width: ramp(0.15, 0.03, ease.out) },
      });
    }
  }

  // ---- 3. All sprite layers consecutively so they batch cleanly into a single draw call (stays well under 16 draw items).
  // Impact node flashes (themed flare star + soft glow on glowing themes) at the origin and every struck target.
  if (soft) {
    fx.sprites({
      name: 'nodes', at: 0, sprite: 'glow', count: 1, life: 0.16, from: { shape: 'point', at: [0, 0] },
      speed: 0, size: 0.65 * k, sizeOver: ramp(0.75, 1.1, ease.out), alphaOver: ramp(0.85, 0, ease.out),
      color: ['core', 'accent'], glow: 1,
    });
  }
  fx.sprites({
    name: 'nodes', at: 0, sprite: 'flare', count: 1, life: 0.12, from: { shape: 'point', at: [0, 0] },
    speed: 0, size: 0.36 * k, sizeOver: keys([0, 0.6], [0.25, 1.15], [1, 0]), alphaOver: fall(0.4),
    rot: fx.rand.angle(), spin: calm ? 0 : 4, color: ['core', 'accent'], glow: 0.95,
  });

  for (let i = 0; i < hops; i += 1) {
    const b = pts[i + 1] ?? [reach, 0];
    const tStart = i * hopDelay;
    const tHit = tStart + 0.018;
    const hitDur = Math.min(0.22, Math.max(0.14, DURATION - tHit - 0.03));
    const falloff = Math.pow(0.87, i);

    if (soft) {
      fx.sprites({
        name: 'nodes', at: tHit, sprite: 'glow', count: 1, life: hitDur, from: { shape: 'point', at: b },
        speed: 0, size: (0.62 + 0.18 * falloff) * k, sizeOver: ramp(0.75, 1.1, ease.out),
        alphaOver: ramp(0.78 * falloff, 0, ease.out), color: ['core', 'accent'], glow: 1,
      });
    }
    fx.sprites({
      name: 'nodes', at: tHit, sprite: 'flare', count: 1, life: 0.12, from: { shape: 'point', at: b },
      speed: 0, size: (0.28 + 0.12 * falloff) * k, sizeOver: keys([0, 0.55], [0.25, 1.15], [1, 0]), alphaOver: fall(0.4),
      rot: fx.rand.angle(), spin: calm ? 0 : (i % 2 === 0 ? 4 : -4), color: ['core', 'accent'], glow: 0.95,
    });

    // Crisp sparks bursting outward at each struck point and arcing downward under real gravity.
    if (sparkCount > 0) {
      const spLifeMax = Math.min(0.28, Math.max(0.15, DURATION - tHit - 0.05));
      const a = pts[i]!;
      sparkStreaks(fx, '', {
        at: tHit, duration: spLifeMax + 0.02, pos: b, count: Math.max(2, Math.round(sparkCount * falloff)),
        dir: Math.atan2(b[1] - a[1], b[0] - a[0]), spread: 5.6,
        speed: 6.5, gravity: 8.5, width: 0.065, material: 'lightning',
      });
    }

    // Lingering electric motes drifting off each struck point in 3D space.
    const bz = ptsZ[i + 1] ?? 0;
    const mLifeMax = Math.min(0.32, Math.max(0.17, DURATION - tHit - 0.04));
    fx.sprites({
      name: 'motes', at: tHit + 0.01, sprite: 'mote', count: Math.max(2, Math.round(4.5 * falloff)) * k,
      emit: 0.03, life: [mLifeMax * 0.55, mLifeMax], from: { shape: 'disc', r: 0.22, at: b },
      speed: [0.35, 1.15], drag: 3.0, gravity: -1.2,
      size: [0.046, 0.076], sizeOver: bump(0.28), alphaOver: fade(0.08, 0.35),
      color: ['core', 'primary', 'secondary'], glow: 0.9,
      depthOffset: (p) => bz + (p.r[3] - 0.5) * 0.9 * (0.3 + 0.7 * p.u),
    });

    // Timed electric zap per hop, subtly rising in pitch along the relay.
    fx.sound('zap', { at: tStart, pitch: 0.96 + i * 0.09, volume: 0.72 * falloff });
  }

  // ---- Unified chain flicker light, thunder crackle and camera feel.
  const midChain: Vec2 = [endTarget[0] * 0.5, endTarget[1] * 0.5];
  fx.light({
    name: 'light', at: 0, dur: tChainEnd, pos: midChain, color: 'primary',
    intensity: (u) => {
      const t = u * tChainEnd;
      const fPulse = calm ? 0 : Math.exp(-(((t - tFlicker) / 0.045) ** 2)) * 1.1;
      const base = Math.max(0, 1 - t / tChainEnd) * 1.25;
      return (base + fPulse) * k;
    },
    radius: dist * 0.85 + 2.5,
  });

  // Keep thunder sound in reduced motion as well (reduced-keeps-sound).
  fx.sound('thunder', { at: tFlicker, pitch: 1.3, volume: calm ? 0.35 : 0.45 });
  if (!calm) {
    fx.feel({ at: 0, shake: 0.14, hitstop: 28, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'lightning.chain',
  title: 'Chain lightning',
  category: 'lightning',
  kind: 'branch',
  objects: [],
  use: 'A jagged bolt leaps sideways from target to target with spark bursts and small rings at every point; play at the caster and pass target (or omit for +x).',
  find: {
    en: ['chain lightning', 'forked lightning', 'arc lightning', 'electric chain', 'lightning spell', 'jumping bolt', 'shock chain', 'spark coil'],
    zh: ['连锁闪电', '闪电链', '跳跃电弧', '雷电术', '连环雷', '电击链'],
  },
  events: ['spell.lightning', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.4,
  center: [2.4, 0],
  // At reach 7.2, zigzag 1.5, jagged 0.5 and sparks 22, the final target & sparks reach x ~ 8.3 (5.9 from center x = 2.4).
  extentMax: 6.1,
  elemental: true,
  params: {
    hops: { default: 4, min: 2, max: 6, about: 'Number of targets the bolt leaps across in sequence; rounded to a whole number.' },
    hopDelay: { default: 0.07, min: 0.03, max: 0.085, about: 'Seconds between one point being struck and the bolt jumping to the next.' },
    forks: { default: 2, min: 0, max: 3, about: 'Short branching side forks sprouting off each hop; rounded to a whole number.' },
    reach: { default: 4.8, min: 2.4, max: 7.2, about: 'Default span along +x when the game passes no target, in units.' },
    zigzag: { default: 0.85, min: 0.2, max: 1.5, about: 'Sideways zigzag offset of intermediate target points, in units.' },
    thickness: { default: 0.125, min: 0.055, max: 0.22, about: 'Width of the main bolt channel on the first hop, in units.' },
    jagged: { default: 0.26, min: 0.08, max: 0.5, about: 'How sharply each hop kinks sideways along its span, in units.' },
    sparks: { default: 10, min: 0, max: 22, about: 'Electric sparks bursting off each struck target point; 0 for none.' },
  },
  variants: {
    storm: {
      about: 'A heavy storm cascade: six wide-zigzagging, thick forked bolts throwing big spark showers across a long span.',
      colors: ['#56d8ff', '#274bff', '#ffffff'],
      params: { hops: 6, reach: 6.4, zigzag: 1.35, thickness: 0.18, forks: 3, sparks: 18 },
      shake: 1.6, pitch: 0.85,
    },
    snap: {
      about: 'A quick two-hop shock: short, fast, clean golden bolts with no side forks and tight zigzag for a rapid stun.',
      colors: ['#ffe047', '#ff8c1a', '#fffbe6'],
      params: { hops: 2, hopDelay: 0.04, forks: 0, reach: 3.0, zigzag: 0.45, thickness: 0.13 },
      speed: 1.2, pitch: 1.3,
    },
    arcane: {
      about: 'A violet arcane relay: crisp magenta-purple bolts hopping smoothly with bright target rings and no loose sparks.',
      colors: ['#c75cff', '#5c14a8', '#f5d9ff'],
      params: { hops: 5, zigzag: 1.0, jagged: 0.15, forks: 1, sparks: 0 },
      parts: { sparks: { off: true } },
      pitch: 1.15,
    },
    overload: {
      about: 'A wild crimson surge: heavily kinked, slow-stepping red-orange bolts bursting with dense sparks at every point.',
      colors: ['#ff3d4e', '#8c0f1d', '#ffd68a'],
      params: { hops: 4, hopDelay: 0.08, jagged: 0.46, thickness: 0.17, forks: 3, sparks: 20 },
      shake: 1.5, pitch: 0.78,
    },
    frost: {
      about: 'A crackling cryo chain: pale icy blue bolts with diamond motes and crisp target rings leaping rapidly across five points.',
      colors: ['#7ae8ff', '#2678c9', '#eefbff'],
      params: { hops: 5, hopDelay: 0.05, zigzag: 0.75, thickness: 0.09, forks: 2 },
      shapes: { mote: 'diamond' },
      pitch: 1.35,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
