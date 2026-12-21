import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { orangeStick } from '../../shapes/orange-sticks.ts';

type Params =
  | 'count'
  | 'length'
  | 'thickness'
  | 'gap'
  | 'drop'
  | 'tilt'
  | 'stagger'
  | 'bounce'
  | 'droplets'
  | 'glints';

const duration = 1.7;
// Seconds each stick takes to drop, land and settle into its slot.
const ARRIVE = 0.42;
// Share of the arrival spent falling; the rest is the springy squash as it locks.
const DROP_LAND = 0.58;
const EXIT_DUR = 0.24;
const EXIT_STEP = 0.012;
// Everything is fully gone this long before the effect ends, so the stepped themes never hold a leftover frame.
const END_GAP = 0.06;

interface Stick {
  i: number;
  slot: number;
  x: number;
  t0: number;
  out: number;
  lean: number;
  halfL: number;
  halfW: number;
}

/** One builder shared by build() and reduced(), so the calm version cannot drift from the full one. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, length, thickness, gap, drop, tilt, stagger, bounce, droplets, glints } = fx.p as Record<Params, number>;
  const n = Math.max(2, Math.round(count));
  const pitch = thickness + gap;
  const rowW = n * thickness + (n - 1) * gap;
  const halfRow = rowW / 2;
  const halfLen = length / 2;
  const halfW = thickness / 2;
  // The calm version keeps the same silent order but barely lifts, tilts or squashes the sticks.
  const dropH = drop * (calm ? 0.16 : 1);
  const leanMax = tilt * (calm ? 0.12 : 1);
  const bounceK = bounce * (calm ? 0.2 : 1);
  const lock = (n - 1) * stagger + ARRIVE;
  // The row holds however long the timing leaves, then every stick flicks up and shrinks away before the end.
  const exitStart = duration - END_GAP - EXIT_DUR - (n - 1) * EXIT_STEP;
  const sweep = fx.rand.sign();
  const order = (i: number): number => (sweep > 0 ? i : n - 1 - i);

  const rowDepth = (x: number) => -0.28 * x;
  const sticks: Stick[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * pitch;
    const slot = order(i);
    const t0 = slot * stagger + (calm ? 0 : fx.rand.range(0, stagger * 0.18));
    const out = Math.abs(x) > 1e-6 ? Math.sign(x) : i % 2 === 0 ? 1 : -1;
    const lean = leanMax * fx.rand.range(0.55, 1.25) * out;
    const halfL = halfLen * fx.rand.range(0.95, 1.05);
    sticks.push({ i, slot, x, t0, out, lean, halfL, halfW });
  }

  // ---- 1. Underline: a crisp line sweeps across under the row as the last stick locks into place.
  const lineAt = Math.max(0, lock - 0.22);
  const lineDur = Math.min(duration - lineAt, 0.5);
  fx.ribbon({
    name: 'underline',
    at: lineAt,
    dur: lineDur,
    space: 'ground',
    segments: 2,
    path: (s): Vec2 => {
      const x = (-halfRow - thickness * 0.35) + (rowW + thickness * 0.7) * s;
      return [x, -rowDepth(x) - halfLen - 0.12];
    },
    head: (u) => ease.outCubic(clamp01(u / 0.55)),
    tail: () => 0,
    width: (u) => 0.085 * ease.out(clamp01(u / 0.12)) * (1 - ease.in(clamp01((u - 0.55) / 0.45))),
    taper: () => 1,
    color: ['secondary', 'primary', 'core'],
    alpha: () => 1,
    glow: 0.45,
  });

  // ---- 2. Sticks: each baton drops from above its slot, leans, straightens as it lands with a squashing
  // settle, glints once the row locks, then flicks up and shrinks away in order.
  const poses = sticks.map((st) => {
    return (t: number) => {
      const a = clamp01((t - st.t0) / ARRIVE);
      const descending = a < DROP_LAND;
      const r = descending ? a / DROP_LAND : 1;
      const q = descending ? 0 : (a - DROP_LAND) / (1 - DROP_LAND);
      const fallY = dropH * (1 - ease.in(r));
      // Springy landing: a quick dip below the slot while the bar squashes, easing back to rest.
      const spring = Math.sin(Math.PI * q) * (1 - q * 0.35);
      const dip = -bounceK * 0.42 * spring;
      const squash = bounceK * 0.5 * spring;
      const rot = st.lean * (1 - ease.outCubic(clamp01(a / 0.86)));
      const xNow = st.x + st.out * dropH * 0.22 * (1 - ease.in(r));
      let yNow = fallY + dip;
      let spin = rot;
      // Exit: stays put, then flicks upward while collapsing to nothing.
      const se = exitStart + st.slot * EXIT_STEP;
      const e = clamp01((t - se) / EXIT_DUR);
      const exitEase = ease.in(e);
      yNow += 0.16 * exitEase;
      spin += st.out * 0.24 * exitEase;
      const remain = t < st.t0 ? 0 : 1 - ease.inCubic(e);
      return {
        x: xNow,
        y: yNow,
        lift: fallY,
        rot: spin,
        hx: st.halfW * (1 + squash * 0.5) * remain,
        hy: st.halfL * (1 - squash) * remain,
        z: rowDepth(st.x) + st.out * (fallY * 0.7 + exitEase * halfW),
        shine: clamp01((t - lock - st.slot * 0.012) / 0.34),
        fade: (1 - e) ** 2,
      };
    };
  });

  // Lay the cut faces on the receding row. Ground Y points away, opposite flight Z.
  for (const st of sticks) {
    const pose = poses[st.i]!;
    fx.shape(orangeStick, {
      name: 'sticks', space: 'ground', dur: duration,
      pos: u => {
        const m = pose(u * duration);
        return [m.x, m.y - m.z];
      },
      size: [u => pose(u * duration).hx, u => pose(u * duration).hy],
      rot: u => pose(u * duration).rot,
      alpha: u => {
        const m = pose(u * duration);
        return m.fade * (1 - clamp01(m.lift / (0.35 * dropH)));
      },
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.04,
      p: { shine: u => pose(u * duration).shine },
    });
  }

  // While airborne, sample the length of each baton in space. Pitch it down toward
  // the detailed cut surface as it lands; in a planar host keep its full length.
  for (const st of sticks) {
    const pose = poses[st.i]!;
    for (const color of ['primary', 'core'] as const) {
      const face = color === 'core';
      fx.sprites({
        name: 'sticks', sprite: 'disc', count: face ? 1 : 12, life: duration,
        from: { shape: 'point' }, speed: 0, size: halfW, sizeOver: 1, alphaOver: 1,
        flight: { from3d: { shape: 'sphere', at: [0, 0, halfW], r: 0 } },
        color, glow: 0.04,
        each(p) {
          const m = pose(p.age);
          const airborne = clamp01(m.lift / (0.35 * dropH));
          const along = face ? 0.52 * m.hy : (2 * (p.i + 0.5) / p.n - 1) * Math.max(0, m.hy - m.hx * 0.6);
          const dy = along * Math.cos(m.rot);
          p.x += m.x - along * Math.sin(m.rot);
          if (p.z !== 0) {
            const pitch = ease.inOut(m.lift / dropH) * (calm ? 0.12 : Math.PI / 2);
            p.y += m.lift + (m.hy + dy) * Math.sin(pitch) + (face ? m.hx * 0.2 : 0);
            p.z = m.z - m.y - dy * Math.cos(pitch);
          } else p.y += m.y - m.z + dy;
          p.size = m.hx * (face ? 0.6 : 1.08);
          p.alpha *= airborne;
        },
      });
    }
  }

  // ---- 3. Juice: a little spray of droplets leaps from each cut face as its stick snaps home, then falls.
  for (const st of sticks) {
    const land = st.t0 + ARRIVE * DROP_LAND;
    const face = st.halfL * 0.52 - rowDepth(st.x);
    fx.sprites({
      name: 'juice',
      at: land,
      dur: 0.54,
      from: { shape: 'box', at: [st.x, face], w: st.halfW * 1.7, h: 0.12 },
      flight: { from3d: { shape: 'sphere', at: [st.x, st.halfW * 0.75, -face], r: st.halfW * 0.75 }, tilt: st.out * 0.42, dragZ: 0.65 },
      sprite: 'mote',
      count: Math.max(1, Math.round(droplets * fx.intensity)),
      emit: 0.05,
      life: [0.26, 0.46],
      dir: Math.PI / 2,
      spread: calm ? 1.05 : 2.05,
      speed: [0.6, 2.0],
      gravity: 4.6,
      drag: 0.5,
      size: [0.034, 0.062],
      sizeOver: fall(0.5),
      color: ['primary', 'core', 'secondary'],
      glow: 0.5,
    });
  }

  // ---- 4. Sparkles: a short glint shower runs along the whole row at the moment it locks.
  fx.sprites({
    name: 'sparkles',
    at: Math.max(0, lock - 0.06),
    dur: 0.64,
    from: { shape: 'point', at: [0, halfLen * 0.32] },
    flight: { from3d: { shape: 'sphere', at: [0, halfW, -halfLen * 0.32], r: halfW * 0.45 }, tilt: 0.4, dragZ: 1.1 },
    each(p) {
      const x = (2 * ((p.i * 0.618034 + 0.5) % 1) - 1) * (halfRow - halfW);
      p.x += x;
      if (p.z !== 0) p.z += rowDepth(x);
      else p.y -= rowDepth(x);
    },
    sprite: 'spark',
    count: Math.max(1, Math.round(glints * fx.intensity)),
    emit: 0.26,
    life: [0.22, 0.36],
    dir: Math.PI / 2,
    spread: 1.25,
    speed: [0.28, 0.95],
    gravity: 1.6,
    drag: 1.1,
    size: [0.05, 0.1],
    aspect: [1.8, 3.4],
    sizeOver: fall(0.35),
    color: ['core', 'primary', 'secondary'],
    glow: 0.85,
  });

  fx.feel({ at: lock, shake: 0.06 });
  fx.sound('pop', { at: 0.02, volume: 0.22, pitch: 0.85 });
  fx.sound('chime', { at: lock, volume: 0.3, pitch: 1.12 });
  fx.sound('sparkle', { at: lock + 0.1, volume: 0.24 });
}

export default defineEffect({
  id: 'nature.sliced-orange-sticks',
  title: 'Sliced orange sticks lining up',
  category: 'nature',
  use: 'Play when a row of sliced carrot or orange sticks drops into place and snaps into line, for a food pickup, ingredient reward or kitchen assembly cue.',
  find: {
    en: [
      'sliced orange sticks lining up',
      'carrot sticks lining up',
      'orange batons snap into a row',
      'sliced vegetable sticks line up',
      'batons assemble in a row',
    ],
    zh: ['切好的橙色条排成一排', '胡萝卜条排列', '橙条列队', '切条排齐', '蔬菜条成排'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration,
  extent: 2.35,
  extentMax: 4.3,
  center: [0, 0.1],
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 7, min: 4, max: 10, about: 'Number of sticks that line up in the row.' },
    length: { default: 1.22, min: 0.8, max: 1.7, about: 'Full length of each stick in units.' },
    thickness: { default: 0.32, min: 0.2, max: 0.42, about: 'Width of each stick in units.' },
    gap: { default: 0.13, min: 0.04, max: 0.22, about: 'Space between neighbouring sticks in units.' },
    drop: { default: 0.55, min: 0.2, max: 0.9, about: 'How high above its slot each stick starts falling in units.' },
    tilt: { default: 0.62, min: 0.15, max: 0.95, about: 'How far each stick leans while it falls, in radians.' },
    stagger: { default: 0.055, min: 0.02, max: 0.07, about: 'Delay in seconds between one stick landing and the next starting.' },
    bounce: { default: 0.14, min: 0.04, max: 0.26, about: 'Strength of the squash and dip as a stick locks into its slot.' },
    droplets: { default: 9, min: 3, max: 14, about: 'Juice droplets spat from each cut face as a stick lands.' },
    glints: { default: 14, min: 6, max: 28, about: 'Sparkles that shower along the row when it locks.' },
  },
  variants: {
    citrus: {
      about: 'Bright mandarin-orange sticks with pale cut ends in a longer row.',
      colors: ['#ff9a1f', '#d9541a', '#ffe08a'],
      params: { count: 9, length: 1.42, gap: 0.15 },
    },
    tidy: {
      about: 'A clean, dry row of sticks with no juice spatter or sparkles.',
      parts: { juice: { off: true }, sparkles: { off: true } },
      params: { bounce: 0.1 },
    },
    heavy: {
      about: 'A few tall thick sticks fall hard and land with a deep squash.',
      params: { count: 4, length: 1.68, thickness: 0.4, gap: 0.17, drop: 0.88, tilt: 0.9, bounce: 0.25, glints: 9 },
    },
    mini: {
      about: 'A short quick row of little sticks snaps into place in a hurry.',
      params: { count: 5, length: 0.82, thickness: 0.21, gap: 0.09, drop: 0.32, tilt: 0.35, stagger: 0.03, bounce: 0.08 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
