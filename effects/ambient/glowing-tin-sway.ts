import { clamp01, defineEffect, ease, fade, fall, keys, ramp, type Fx, type Vec2 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { tinCan } from '../../shapes/glowing-tin-sway.ts';

type Param = 'sway' | 'bob' | 'beats' | 'glow' | 'size' | 'drop' | 'glints' | 'motes' | 'ripple' | 'rise';

const UP = Math.PI / 2;
const PIVOT_Y = 2.5;

/** Shared builder for the normal and calm (reduced-motion) builds. */
function play(fx: Fx<Param>, calm: boolean): void {
  const { sway, bob, beats, glow: glowP, size, drop, glints, motes, ripple, rise } = fx.p;
  const n = Math.max(1, Math.round(beats));
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const softGlow = soft && !flat;
  const chunk = Math.sqrt(fx.look.chunk);
  const D = fx.duration;

  // Per-play variation so no two plays hang or swing quite the same.
  const side = fx.rand.sign();
  const restTilt = fx.rand.range(-0.055, 0.055);
  const sizeJit = fx.rand.range(0.97, 1.03);
  const t0 = 0.14 + fx.rand.range(-0.015, 0.015);
  const gleamPhase = fx.rand.range(-0.5, 0.5);

  const S = 0.8 * size * sizeJit * Math.sqrt(fx.intensity);
  const thetaMax = Math.max(0.05, sway);
  const calmSwing = calm ? 0.18 : 1;
  const calmBob = calm ? 0.3 : 1;
  const calmRise = calm ? 0.6 : 1;
  const bobAmp = bob * calmBob;

  // Footstep beats, spaced so the tin resonates with the walker's cadence.
  const spacing = n > 1 ? Math.min(0.56, Math.max(0.24, (D * 0.62 - t0) / (n - 1))) : 0.46;
  const beatsT: number[] = [];
  for (let i = 0; i < n; i += 1) beatsT.push(t0 + i * spacing);
  const lastBeat = beatsT[n - 1] ?? t0;
  const omega = Math.PI / spacing;
  const damp = 1.75;
  const settleStart = Math.max(lastBeat + 0.4 * spacing, D * 0.58);
  const settleEnd = D * 0.84;

  // Pendulum response to the alternating footstep impulses, normalised so the peak swing equals `sway`.
  const rawSwing = (t: number): number => {
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      const dt = t - (beatsT[i] as number);
      if (dt > 0) {
        const dir = (i % 2 === 0 ? 1 : -1) * side;
        sum += dir * Math.exp(-damp * dt) * Math.sin(omega * dt);
      }
    }
    return sum;
  };
  const settleEnv = (t: number): number => 1 - ease.smooth(clamp01((t - settleStart) / Math.max(0.05, settleEnd - settleStart)));
  let rawPeak = 0;
  for (let i = 0; i <= 240; i += 1) {
    const t = (i / 240) * D;
    rawPeak = Math.max(rawPeak, Math.abs(rawSwing(t) * settleEnv(t)));
  }
  const swingScale = (thetaMax * calmSwing) / Math.max(0.05, rawPeak);
  const thetaAt = (t: number): number => restTilt * calmSwing + rawSwing(t) * swingScale * settleEnv(t);

  // The tin also dips on each beat and springs back (bob), clamped to its own range.
  const bobAt = (t: number): number => {
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      const dt = t - (beatsT[i] as number);
      if (dt > 0) sum += Math.exp(-8.5 * dt) * Math.sin(15 * dt);
    }
    return Math.max(-0.22 * bobAmp, Math.min(bobAmp, sum * bobAmp * 2.3));
  };

  // Warm pulse that leaps on each footstep and cools between them.
  const pulseAt = (t: number): number => {
    let sum = 0;
    for (let i = 0; i < n; i += 1) {
      const dt = t - (beatsT[i] as number);
      if (dt > 0) sum += Math.exp(-5 * dt) * (1 - Math.exp(-30 * dt));
    }
    return clamp01(sum * 0.95);
  };

  // Smooth exit over the last part of the play.
  const exitAt = (t: number): number => 1 - ease.in(clamp01((t - D * 0.84) / (D * 0.13)));

  const cordAttach = 0.92 * S;
  const L = drop + cordAttach;
  const restY = PIVOT_Y - L;
  const tinAt = (t: number): { pos: Vec2; theta: number; pulse: number } => {
    const theta = thetaAt(t);
    return {
      pos: [L * Math.sin(theta), PIVOT_Y - L * Math.cos(theta) - bobAt(t)],
      theta,
      pulse: pulseAt(t),
    };
  };
  const sizeExit = (u: number): number => {
    const e = exitAt(u * D);
    return flat ? e : 1;
  };

  // ---- Glow: soft halo and ground pool on soft themes, a solid warm disc behind the tin on flat themes.
  if (softGlow) {
    fx.shape(glow, {
      name: 'glow',
      dur: D,
      pos: (u) => tinAt(u * D).pos,
      size: (u) => {
        const t = u * D;
        return 0.95 * S * (0.85 + 0.22 * glowP) * (0.84 + 0.26 * pulseAt(t)) * exitAt(t);
      },
      color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => {
        const t = u * D;
        return Math.min(1, (0.4 + 0.4 * pulseAt(t)) * (0.6 + 0.4 * Math.min(glowP, 1.7)) * exitAt(t));
      },
      p: { radius: 1, power: 2.2 },
    });
    fx.shape(glow, {
      name: 'glow', space: 'ground', dur: D,
      pos: (u) => [tinAt(u * D).pos[0] * 0.5, 0.02],
      size: (u) => {
        const t = u * D;
        return S * (1.0 + 0.18 * glowP) * (0.85 + 0.2 * pulseAt(t)) * exitAt(t);
      },
      color: 'accent', color2: 'primary', glow: 0.7,
      alpha: (u) => {
        const t = u * D;
        return Math.min(0.8, (0.3 + 0.26 * pulseAt(t)) * (0.55 + 0.45 * Math.min(glowP, 1.7)) * exitAt(t));
      },
      p: { radius: 1, power: 1.8 },
    });
  } else {
    fx.shape(disc, {
      name: 'glow',
      dur: D,
      pos: (u) => tinAt(u * D).pos,
      size: (u) => {
        const t = u * D;
        return S * (0.86 + 0.16 * glowP) * (0.88 + 0.16 * pulseAt(t)) * sizeExit(u);
      },
      color: 'accent', color2: 'core', glow: 0.6,
      alpha: (u) => (flat ? 1 : exitAt(u * D)),
      p: { radius: 0.82, hole: -0.1, bloom: 0.5 },
    });
  }

  // ---- Footsteps on the ground: an expanding ripple and a little dust at each alternating foot.
  const ringSize = 0.7 * ripple;
  const footOffset = 0.26 * (0.7 + 0.3 * ripple);
  for (let i = 0; i < n; i += 1) {
    const bt = beatsT[i] as number;
    const footX = (i % 2 === 0 ? -1 : 1) * footOffset;
    const ringDur = Math.min(0.62, Math.max(0.3, D - 0.14 - bt));
    fx.shape(ring, {
      name: 'steps', space: 'ground', at: bt, dur: ringDur,
      pos: [footX, 0.02],
      size: ringSize,
      color: 'primary', color2: 'core', glow: 0.75,
      alpha: flat
        ? keys([0, 0.8], [0.12, 1], [0.6, 1], [0.94, 0.04], [1, 0])
        : keys([0, 0.9], [0.35, 0.6], [1, 0]),
      p: {
        radius: calm ? ramp(0.34, 0.72, ease.out) : ramp(0.32, 0.88, ease.outCubic),
        width: calm ? ramp(0.14, 0.025, ease.out) : ramp(0.15, 0.02, ease.out),
        bloom: 0.65,
      },
    });
    fx.sprites({
      name: 'steps', sprite: 'puff', at: bt,
      count: Math.max(2, Math.round(4 * ripple * fx.intensity)),
      life: [0.34, 0.58],
      from: { shape: 'line', from: [footX - 0.16 * ripple, 0.05], to: [footX + 0.16 * ripple, 0.05] },
      dir: UP, spread: 2.3, speed: [0.3 * ripple, 0.85 * ripple], drag: 2.4, gravity: 1.7,
      size: [0.085 * ripple / chunk, 0.15 * ripple / chunk],
      sizeOver: keys([0, 0.55], [0.25, 1], [1, 0.15]), alphaOver: fade(0.12, 0.5),
      color: ['primary', 'secondary'], glow: 0.2,
    });
  }

  // ---- The hanging tin: its cord (a ribbon from the pivot to the handle) and the can itself.
  fx.ribbon({
    name: 'tin', dur: D,
    path: (s, u) => {
      const q = tinAt(u * D);
      const ax = q.pos[0] - cordAttach * Math.sin(q.theta);
      const ay = q.pos[1] + cordAttach * Math.cos(q.theta);
      return [ax * s, PIVOT_Y + (ay - PIVOT_Y) * s];
    },
    width: (u) => 0.055 * (S / 0.8) * exitAt(u * D),
    alpha: (u) => exitAt(u * D),
    taper: (s) => 0.82 + 0.18 * s,
    color: ['secondary', 'primary'], glow: 0.1, segments: 8,
  });
  fx.shape(tinCan, {
    name: 'tin', dur: D,
    pos: (u) => tinAt(u * D).pos,
    rot: (u) => tinAt(u * D).theta,
    size: [
      (u) => S * (1 + 0.045 * tinAt(u * D).pulse) * sizeExit(u),
      (u) => S * (1 - 0.09 * tinAt(u * D).pulse) * sizeExit(u),
    ],
    alpha: (u) => (flat ? 1 : exitAt(u * D)),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.16,
    p: {
      lit: (u) => {
        const t = u * D;
        return glowP * (0.72 + 0.5 * pulseAt(t));
      },
      flare: (u) => pulseAt(u * D),
      gleam: (u) => {
        const t = u * D;
        const rel = thetaAt(t) / (thetaMax * calmSwing + 0.06);
        const sweep = rel * 0.62 + 0.08 * Math.sin(t * 5 + gleamPhase);
        return Math.max(-0.72, Math.min(0.72, sweep));
      },
    },
  });
  fx.shape(ring, {
    name: 'tin', dur: D,
    pos: [0, PIVOT_Y + 0.01],
    size: (u) => 0.09 * sizeExit(u),
    alpha: (u) => (flat ? 1 : exitAt(u * D)),
    color: 'secondary', color2: 'primary', glow: 0.2,
    p: { radius: 0.58, width: 0.14, bloom: 0.3 },
  });

  // ---- Glints and rising motes thrown off the tin at each footstep.
  for (let i = 0; i < n; i += 1) {
    const bt = beatsT[i] as number;
    const q = tinAt(bt);
    fx.sprites({
      name: 'glints', sprite: 'spark', at: bt,
      count: Math.max(1, Math.round(glints * fx.intensity)),
      life: [0.3, 0.48],
      from: { shape: 'ring', r: 0.4 * S, at: q.pos },
      speed: [1.0 * (0.9 + 0.3 * S), 2.1 * (0.9 + 0.3 * S)],
      drag: 2.6, gravity: 2.4,
      size: [0.05 / chunk, 0.085 / chunk], aspect: [1.5, 2.4],
      sizeOver: fall(0.35), alphaOver: fall(0.38),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
    const perBeat = Math.max(1, Math.round(motes / n));
    const maxLife = Math.max(0.34, Math.min(1.05, D - 0.16 - bt));
    const minLife = Math.max(0.3, maxLife * 0.6);
    const wx = q.pos[0] + 0.1 * S * Math.sin(q.theta);
    const wy = q.pos[1] - 0.1 * S * Math.cos(q.theta);
    fx.sprites({
      name: 'motes', sprite: 'mote', at: bt,
      count: Math.max(1, Math.round(perBeat * fx.intensity)),
      life: [minLife, maxLife],
      from: { shape: 'box', w: 0.34 * S, h: 0.3 * S, at: [wx, wy] },
      dir: UP, spread: 1.25, speed: [0.22 * rise * calmRise, 0.5 * rise * calmRise],
      drag: 1.1, gravity: -1.0 * rise * calmRise,
      wobble: { amp: 0.045, freq: 2.2 },
      size: [0.06 / chunk, 0.1 / chunk],
      sizeOver: keys([0, 0.22], [0.2, 1], [0.72, 0.8], [1, 0]), alphaOver: fade(0.1, 0.3),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
    fx.sound('step', { at: bt, pitch: 0.96 + 0.035 * i, volume: 0.34 });
    fx.sound('tick', { at: bt + 0.012, pitch: 1.3 + 0.07 * i, volume: 0.2 * (0.6 + 0.4 * Math.min(glowP, 1.7)) });
  }

  // ---- Warm point light that breathes with the steps.
  fx.light({
    name: 'light', dur: D * 0.98,
    pos: [0, restY],
    color: 'accent',
    intensity: (u) => {
      const t = u * D;
      return glowP * (0.35 + 0.75 * pulseAt(t)) * exitAt(t);
    },
    radius: 2.1 * S * (0.8 + 0.25 * glowP),
  });
}

export default defineEffect({
  id: 'ambient.glowing-tin-sway',
  title: 'Glowing tin swaying to steps',
  category: 'ambient',
  kind: 'jolt',
  objects: ['tin'],
  use: 'Place at the hanging spot of a glowing tin lantern or can when footsteps pass beneath it and set it bobbing in rhythm.',
  find: {
    en: ['glowing tin swaying with footsteps', 'glowing tin bobbing to steps', 'hanging glowing tin can', 'tin lantern swinging to footsteps', 'swaying glowing tin', 'punched tin can glow'],
    zh: ['发光铁皮罐随脚步摇摆', '铁罐随脚步晃动', '发光锡罐摇摆', '铁皮灯笼随脚步摆动', '脚步中摇晃的发光罐'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 2.4,
  extent: 1.75,
  extentMax: 2.15,
  center: [0, 0.95],
  elemental: true,
  params: {
    sway: { default: 0.42, min: 0.12, max: 0.62, about: 'How far the tin swings to each side, in radians.' },
    bob: { default: 0.1, min: 0.05, max: 0.18, about: 'How far the tin dips down on each footstep, in units.' },
    beats: { default: 4, min: 1, max: 6, about: 'How many footstep beats shake the tin; rounded to a whole number.' },
    glow: { default: 1, min: 0.4, max: 1.7, about: 'Brightness and reach of the tin glow, halo and warm light.' },
    size: { default: 1, min: 0.74, max: 1.18, about: 'Size of the tin and its glow relative to the usual.' },
    drop: { default: 0.48, min: 0.22, max: 0.7, about: 'Length of the cord the tin hangs from, in units.' },
    glints: { default: 5, min: 2, max: 10, about: 'Glints that flash off the tin on each footstep; rounded.' },
    motes: { default: 12, min: 4, max: 28, about: 'Glowing motes that drift upward from the tin over the whole play.' },
    ripple: { default: 1, min: 0.5, max: 1.6, about: 'Reach of the ground ripple and dust each footstep makes, as a multiple of the usual.' },
    rise: { default: 1, min: 0.4, max: 1.7, about: 'How high and fast the motes drift upward.' },
  },
  variants: {
    brass: {
      about: 'A polished golden-brass tin with a wide bright halo and a shower of glints on every step.',
      colors: ['#ffb347', '#8a4a12', '#ffe9a8', '#fff8e0'],
      params: { glow: 1.25, glints: 8, sway: 0.5, motes: 16 },
    },
    mini: {
      about: 'A small pocket tin on a short cord, bobbing in quick little swings with tiny ripples and few glints.',
      colors: ['#7fe3ff', '#1e5f8f', '#d8fbff', '#f2ffff'],
      params: { size: 0.76, drop: 0.26, sway: 0.3, bob: 0.06, ripple: 0.75, glints: 3, motes: 8 },
    },
    heavy: {
      about: 'A large heavy tin on a long cord that swings slowly and deeply, kicking up wide ripples and thick dust.',
      colors: ['#9fd0ff', '#2a3f6e', '#e2f2ff', '#f6fbff'],
      speed: 0.88,
      params: { size: 1.15, drop: 0.66, sway: 0.6, bob: 0.16, ripple: 1.45, glints: 9, motes: 22, glow: 0.9 },
    },
    hush: {
      about: 'A pale violet tin that barely leans and glows softly to a gentle rhythm, with no glints at all.',
      colors: ['#c9b8ff', '#4a3a8a', '#efe6ff', '#faf6ff'],
      parts: { glints: { off: true } },
      params: { sway: 0.24, bob: 0.05, glow: 0.7, motes: 8, beats: 3 },
    },
    lantern: {
      about: 'A warm amber lantern whose wide ground glow and ripples sweep along in rhythm with every footstep.',
      colors: ['#ff8f3a', '#a63a12', '#ffdca6', '#fff4e2'],
      parts: { glints: { off: true }, motes: { colors: ['#ffd9a0', '#ffb45c', '#ff8f3a'] } },
      params: { size: 1.04, drop: 0.58, sway: 0.6, bob: 0.12, beats: 6, glow: 1.7, ripple: 1.6, motes: 14, rise: 1.3 },
    },
    porch: {
      about: 'A high golden porch lamp glowing warm and steady over broad amber ripples that light the steps below.',
      colors: ['#ffc56e', '#7a3a0b', '#fff0c8', '#fffdf4'],
      speed: 0.94,
      parts: { steps: { colors: ['#ffd98f', '#ffb35a', '#ff9c3c', '#ffe8b8'] }, motes: { colors: ['#ffd59c', '#ffb65e', '#ff9c3c'] } },
      params: { size: 1.05, drop: 0.68, sway: 0.22, bob: 0.06, beats: 5, glow: 1.7, ripple: 1.5, glints: 2, motes: 26, rise: 1.65 },
    },
  },
  build(fx) {
    play(fx as Fx<Param>, false);
  },
  reduced(fx) {
    play(fx as Fx<Param>, true);
  },
});
