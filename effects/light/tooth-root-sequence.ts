import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rootCluster, rootHalo, rootPool } from '../../shapes/tooth-root-sequence.ts';

type Control = 'count' | 'spacing' | 'height' | 'prongs' | 'splay' | 'arch' | 'sequence' | 'glow' | 'motes';

interface Tooth {
  x: number;
  depth: number;
  top: number;
  at: number;
  yaw: number;
  splay: number;
  lean: number;
  spreadFall: number;
}

interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  born: number;
  life: number;
  size: number;
  phase: number;
  wobble: number;
  grade: number;
}

interface MoteState {
  next: number;
  motes: Mote[];
}

const DURATION = 3.2;

function paint(fx: Fx<Control>): void {
  const { count, spacing, height, prongs, splay, arch, sequence, glow, motes } = fx.p;
  const n = Math.max(2, Math.round(count));
  const prongCount = Math.max(2, Math.round(prongs));
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const dur = fx.duration;
  const lead = 0.14;
  const seq = Math.max(0.2, sequence);
  const endStart = dur - 0.66;
  const endEnd = dur - 0.08;
  const rowSpan = spacing * k;
  const auraK = glow * k;

  const fadeOut = (t: number): number => 1 - ease.smooth(clamp01((t - endStart) / (endEnd - endStart)));
  const alive = (t: number, at: number): number => ease.smooth(clamp01((t - at) / 0.1)) * fadeOut(t);
  const flare = (t: number, at: number): number => {
    const rise = ease.outCubic(clamp01((t - at) / (calm ? 0.22 : 0.15)));
    const settle = (calm ? 0.72 : 0.55) + (calm ? 0.28 : 0.45) * Math.exp(-Math.max(0, t - at) / (calm ? 0.9 : 0.55));
    return rise * settle;
  };
  const grow = (t: number, at: number): number => ease.outCubic(clamp01((t - at) / (calm ? 0.34 : 0.24)));
  const expand = (t: number, at: number): number => ease.outCubic(clamp01((t - at) / 0.36));
  const erodeAt = (t: number): number => ease.smooth(clamp01((t - endStart - 0.14) / (endEnd - endStart - 0.14)));

  const teeth: Tooth[] = [];
  for (let i = 0; i < n; i++) {
    const side = n > 1 ? (2 * i) / (n - 1) - 1 : 0;
    const profile = 1 - 0.1 * side * side;
    const top = height * k * profile * (1 + fx.rand.range(-0.07, 0.07));
    const x = side * (n - 1) * 0.5 * rowSpan + fx.rand.range(-0.03, 0.03) * k;
    const depth = arch * k * side * side + fx.rand.range(-0.02, 0.02) * k;
    const at = lead + seq * i / Math.max(1, n - 1) + fx.rand.range(-0.02, 0.02);
    const yaw = fx.rand.range(-0.5, 0.5);
    const sp = splay * k * (1 + fx.rand.range(-0.1, 0.1));
    const lean = 0.75 * sp / Math.max(0.05, k);
    const tip = sp + top * Math.sin(lean);
    const spreadFall = Math.min(1.15, Math.max(0.2, tip / Math.max(0.05, top * 0.6)));
    teeth.push({ x, depth, top, at, yaw, splay: sp, lean, spreadFall });
  }

  // Ground pools: each lit cluster throws a widening pool of light on the floor beneath it.
  for (const tooth of teeth) {
    const { x, depth, at } = tooth;
    const T = (u: number): number => at + u * (dur - at);
    fx.shape(rootPool, {
      name: 'pool', space: 'ground', at, dur: dur - at,
      pos: [x, depth],
      size: (u) => auraK * 0.82 * (0.28 + 0.72 * expand(T(u), at)),
      alpha: (u) => alive(T(u), at) * (0.58 + 0.42 * flare(T(u), at)),
      color: 'secondary', color2: 'accent', color3: 'core', glow: soft ? 0.42 : 0.16,
      p: { core: 0.36, ring: 0.66, width: 0.14, glow: 1.04 },
    });
  }

  // Upright halos and lights: the radiance that ignites around each cluster as its turn comes.
  for (const tooth of teeth) {
    const { x, top, at } = tooth;
    const T = (u: number): number => at + u * (dur - at);
    const haloH = auraK * top * 0.68;
    fx.shape(rootHalo, {
      name: 'halo', at, dur: dur - at,
      pos: [x, top * 0.52],
      size: [haloH * 1.02, haloH],
      alpha: (u) => alive(T(u), at) * (0.44 + 0.56 * flare(T(u), at)),
      color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.62 : 0.22,
      p: { body: 0.62, glow: 0.95 },
    });
    fx.light({
      name: 'halo', at, dur: dur - at,
      color: 'accent', radius: auraK * 1.55,
      intensity: (u) => alive(T(u), at) * (flat ? 0.18 : 0.32) * (0.35 + 1.05 * flare(T(u), at)),
      pos: [x, top * 0.55],
    });
  }

  // Solid root clusters: tapered prongs spring down from the neck to the floor as each tooth lights.
  for (const tooth of teeth) {
    const { x, depth, top, at, yaw, splay: sp, lean, spreadFall } = tooth;
    const T = (u: number): number => at + u * (dur - at);
    fx.mesh({
      name: 'roots', geometry: 'spikes', at, dur: dur - at,
      count: prongCount, variation: 0.1,
      pos: [x, depth, top], radius: sp, tilt: Math.PI - lean, rot: yaw,
      size: (u) => top * Math.max(0.001, grow(T(u), at)),
      erode: (u) => erodeAt(T(u)),
      color: 'primary', color2: 'secondary', color3: 'core',
      emissive: soft ? 0.26 : 0.1, rim: 0.38,
      fallback: {
        shape: rootCluster,
        spec: {
          name: 'roots', at, dur: dur - at,
          pos: [x, top * 0.5],
          size: [top * 0.6, top * 0.62],
          alpha: (u) => alive(T(u), at),
          color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.3 : 0.1,
          p: { prongs: prongCount, spread: spreadFall, neck: 0.22 },
        },
      },
    });
  }

  // Motes: a small burst of glowing dust rises from each cluster at its turn, in depth behind and before it.
  const perTooth = Math.round(motes * fx.intensity);
  const moteSize = 0.052 * k;
  fx.sim<MoteState>({
    name: 'motes',
    init: (): MoteState => ({ next: 0, motes: [] }),
    step(state, dt, t, rng, io) {
      for (let idx = state.next; idx < teeth.length; idx++) {
        const tooth = teeth[idx]!;
        if (t >= tooth.at) {
          const per = Math.round(perTooth * io.density);
          if (!io.stopped && per > 0) {
            for (let j = 0; j < per; j++) {
              const ang = rng.range(0, TAU);
              const rad = Math.sqrt(rng.range(0, 1)) * (tooth.splay + tooth.top * 0.2);
              state.motes.push({
                x: tooth.x + Math.cos(ang) * rad,
                y: rng.range(0.08, 0.62) * tooth.top,
                z: -tooth.depth + Math.sin(ang) * rad,
                vx: rng.range(-0.14, 0.14) * k,
                vy: rng.range(0.34, 0.7) * k,
                vz: rng.range(-0.1, 0.1) * k,
                born: t + rng.range(0, 0.05),
                life: calm ? rng.range(0.8, 1.2) : rng.range(0.55, 0.95),
                size: moteSize * rng.range(0.7, 1.4),
                phase: rng.range(0, TAU),
                wobble: rng.range(0.7, 1.7),
                grade: rng.range(0, 1),
              });
            }
          }
          state.next = idx + 1;
        }
      }
      const g = io.gravity;
      const wind = io.wind;
      for (let i = state.motes.length - 1; i >= 0; i--) {
        const m = state.motes[i]!;
        m.vy += (-0.45 * g - 0.3) * dt;
        m.vx += (wind + Math.cos(m.phase + t * m.wobble * 2.1) * 0.24) * dt;
        m.vz += Math.sin(m.phase + t * m.wobble * 1.7) * 0.2 * dt;
        m.vx *= 1 - 0.35 * dt;
        m.vz *= 1 - 0.35 * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        if (m.y < 0.02) { m.y = 0.02; m.vy = Math.max(m.vy, 0.05); }
        if (t - m.born > m.life + 0.1) state.motes.splice(i, 1);
      }
    },
    draw(state, pen, t, io) {
      if (io.partOff('motes')) return;
      const out = 1 - ease.smooth(clamp01((t - endStart + 0.1) / (endEnd - endStart - 0.1)));
      for (const m of state.motes) {
        const age = t - m.born;
        const u = clamp01(age / m.life);
        const strength = age < 0 ? 0 : ease.outCubic(clamp01(age / 0.1)) * (1 - ease.smooth(clamp01((u - 0.5) / 0.5))) * out;
        const size = m.size * (1 - 0.3 * u) * (flat ? ease.smooth(strength) : 1);
        if (strength > 0.004 && size > 0.0005) {
          const color = m.grade < 0.42 ? 'core' : m.grade < 0.78 ? 'accent' : 'primary';
          pen.mark({
            x: m.x + Math.cos(m.phase + t * m.wobble * 2.1) * 0.06 * k,
            y: m.y,
            z: m.z,
            size,
            sprite: 'mote',
            color,
            alpha: flat ? (strength > 0.05 ? 1 : 0) : strength,
            rot: m.phase + t * m.wobble,
            aspect: 1,
            glow: soft ? 0.85 : 0.1,
          });
        }
      }
    },
  });

  for (let i = 0; i < teeth.length; i++) {
    const tooth = teeth[i]!;
    fx.sound('pop', { at: tooth.at + 0.05, pitch: 0.94 + 0.16 * i, volume: 0.16 });
    if (i === teeth.length - 1) fx.sound('chime', { at: tooth.at + 0.08, pitch: 1 + 0.05 * i, volume: 0.2 });
  }
}

export default defineEffect({
  id: 'light.tooth-root-sequence',
  title: 'Tooth roots lighting in sequence',
  category: 'light',
  use: 'Center on a dental display or scan to light each cluster of tooth roots in turn from left to right.',
  find: {
    en: ['tooth roots lighting in sequence', 'dental roots glowing one by one', 'molar roots illuminating in order', 'teeth roots light chase', 'dental scan light up'],
    zh: ['牙根依次亮起', '牙齿根部逐个发光', '臼齿牙根点亮', '牙科扫描光', '牙根序列发光'],
  },
  events: ['ui.ready', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.78],
  extent: 2.85,
  extentMax: 4.6,
  kind: 'lamprow',
  objects: ['roots'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of tooth-root clusters in the row.' },
    spacing: { default: 1.18, min: 0.95, max: 1.45, about: 'Distance between neighbouring root clusters.' },
    height: { default: 1.42, min: 1.05, max: 1.7, about: 'Length of the tallest root in units.' },
    prongs: { default: 3, min: 2, max: 4, about: 'Tapered roots that make up each cluster.' },
    splay: { default: 0.24, min: 0.12, max: 0.4, about: 'How far the root tips spread from the cluster centre.' },
    arch: { default: 0.1, min: 0, max: 0.32, about: 'How far the outer teeth sweep back in depth; 0 keeps the row straight.' },
    sequence: { default: 1.35, min: 0.7, max: 2, about: 'Seconds from the first root cluster lighting to the last.' },
    glow: { default: 1, min: 0.65, max: 1.35, about: 'Reach of each root halo and its pool of light on the floor.' },
    motes: { default: 12, min: 0, max: 24, about: 'Motes rising from each lit cluster; 0 for none.' },
  },
  variants: {
    caninePair: {
      about: 'Two tall narrow fangs light up quickly in a cold pale blue glow.',
      colors: ['#dff4ff', '#7b9ccc', '#63e8ff'],
      params: { count: 2, spacing: 1.25, height: 1.68, prongs: 2, splay: 0.14, arch: 0.25, sequence: 0.72, glow: 0.9, motes: 14 },
    },
    molarTrio: {
      about: 'Three stout four-rooted molars warm up slowly in amber and gold.',
      colors: ['#ffe9b8', '#9a6b36', '#ffbb45'],
      params: { count: 3, height: 1.48, prongs: 4, splay: 0.34, arch: 0.3, sequence: 1.65, glow: 1.2, motes: 20 },
    },
    ivoryArch: {
      about: 'Five short roots on a deep arch cast wide pools of violet light one after another.',
      colors: ['#f4e6ff', '#8e6cc4', '#c79bff'],
      params: { count: 5, spacing: 1.08, height: 1.12, prongs: 3, splay: 0.26, arch: 0.32, sequence: 1.85, glow: 1.3, motes: 10 },
    },
    drySkull: {
      about: 'Three bare bone roots glow in warm lamplight with no floor pool beneath them.',
      colors: ['#f2efe6', '#8a8175', '#ffe2a8'],
      params: { count: 3, motes: 8, sequence: 1, glow: 0.95 },
      parts: { pool: { off: true } },
    },
  },
  build(fx) {
    paint(fx);
  },
});
