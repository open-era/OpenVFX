import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { buttonIcon } from '../../shapes/ui-button-icon.ts';

type P = 'count' | 'size' | 'spread' | 'tumble' | 'zigzag' | 'stagger' | 'sparks' | 'dust';

interface Pose {
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
}

const GROUND = -1.25;
const BW = 0.72;
const BH = 0.40;
const PILE_X = -0.32;
const PILE_WINDOW = 0.85;
const DROP_DUR = 0.28;
const DROP_LIFT = 0.95;

/**
 * Shared builder for normal and reduced-motion playback. The pile is kinematic and pure in time, seeded by
 * `fx.rand`; `calm` keeps the same pile-then-topple story with gentle drops, no tumble spins or hop and less scatter.
 */
function make(fx: Fx<P>, calm: boolean): void {
  const pv = fx.p as Readonly<Record<P, number>>;
  const count = pv.count;
  const size = pv.size;
  const spread = pv.spread;
  const tumble = pv.tumble;
  const zigzag = pv.zigzag;
  const stagger = pv.stagger;
  const sparks = pv.sparks;
  const dust = pv.dust;

  const D = fx.duration;
  const k = fx.intensity;
  const kS = Math.sqrt(k);
  const soft = fx.look.edge > 0.2;
  const n = Math.max(1, Math.min(9, Math.round(count)));

  const bw = BW * size;
  const bh = BH * size;
  const hw = bw * 0.86;
  const hh = bh * 0.84;
  const stepY = 2 * hh * 0.80;
  const y0 = GROUND + hh;
  const zigAmp = 0.34 * zigzag;
  const lift = DROP_LIFT * Math.sqrt(size) * (calm ? 0.5 : 1);
  const slotY = (i: number): number => y0 + i * stepY;

  // Seeded icon order, so every play shows the six icons in a different arrangement.
  const order = [0, 1, 2, 3, 4, 5];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = fx.rand.int(i + 1);
    const a = order[i] ?? 0;
    const b = order[j] ?? 0;
    order[i] = b;
    order[j] = a;
  }
  const rnd: number[][] = [];
  for (let i = 0; i < n; i += 1) {
    rnd.push([fx.rand.next(), fx.rand.next(), fx.rand.next(), fx.rand.next(), fx.rand.next(), fx.rand.next(), fx.rand.next()]);
  }
  const rv = (i: number, j: number): number => rnd[i]?.[j] ?? 0.5;

  // Timeline: drops pile up, the tower teeters, topples, settles, then the buttons pop away.
  const dropDur = DROP_DUR;
  const interval = (PILE_WINDOW * stagger) / Math.max(1, n - 1);
  const dropStart = (i: number): number => 0.04 + i * interval;
  const dropLand = (i: number): number => dropStart(i) + dropDur;
  const lastDropLand = dropLand(n - 1);
  const tTeeter = lastDropLand + (calm ? 0.14 : 0.09);
  const teeterDur = calm ? 0.24 : 0.16;
  const tTopple = tTeeter + teeterDur;
  const startStagger = calm ? 0.03 : 0.022;
  const airDur = (i: number): number => (calm ? 0.55 + 0.035 * i : 0.45 + 0.045 * i);
  const toppleStart = (i: number): number => tTopple + (n - 1 - i) * startStagger;
  const landTime = (i: number): number => toppleStart(i) + airDur(i);
  const settleDur = calm ? 0.12 : 0.34;
  let lastLand = 0;
  let lastAir = 0;
  for (let i = 0; i < n; i += 1) {
    lastAir = Math.max(lastAir, landTime(i));
    lastLand = Math.max(lastLand, landTime(i) + settleDur);
  }
  const exitEnd = D - 0.22;
  const tExitStart = Math.min(lastLand + 0.1, exitEnd - 0.2);
  const exitSpan = Math.max(0.16, exitEnd - tExitStart);
  const exitDur = Math.min(0.30, exitSpan * 0.65);
  const exitStaggerTotal = Math.max(0, exitSpan - exitDur);
  const exitStart = (i: number): number => tExitStart + (n > 1 ? (i / (n - 1)) * exitStaggerTotal : 0);
  const exitVis = (i: number, t: number): number => {
    const q = clamp01((t - exitStart(i)) / exitDur);
    return t >= exitStart(i) ? clamp01(1 - q * 1.55) : 1;
  };

  // Seeded stacking slots, topple targets and resting angles.
  const slotXs: number[] = [];
  const slotRots: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const alt = i % 2 === 0 ? -1 : 1;
    slotXs.push(PILE_X + alt * zigAmp * 0.5 + (rv(i, 0) - 0.5) * 0.10 * size);
    slotRots.push(alt * 0.045 * zigzag + (rv(i, 1) - 0.5) * 0.05);
  }
  const span = (0.75 + 0.57 * (n - 1)) * spread;
  const landBaseX = PILE_X + hw + 0.18 + (calm ? 0.08 : 0);
  const landXs: number[] = [];
  const landRots: number[] = [];
  const slides: number[] = [];
  const dropSpins: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const frac = n > 1 ? i / (n - 1) : 0.5;
    const angle = (rv(i, 2) - 0.5) * 1.25 * (calm ? 0.45 : 1);
    const flips = calm ? 0 : (0.6 + 0.35 * frac + 0.55 * rv(i, 4)) * tumble;
    landRots.push(angle - TAU * flips);
    landXs.push(landBaseX + frac * span + (rv(i, 3) - 0.5) * 0.26 * spread * (calm ? 0.5 : 1));
    slides.push((0.04 + 0.11 * rv(i, 5)) * spread * (calm ? 0.25 : 1));
    dropSpins.push((rv(i, 6) - 0.5) * 0.55 * (calm ? 0.2 : 1));
  }

  // Lean of the stack during the teeter, pivoting near the bottom edge.
  const pivotX = PILE_X + hw * 0.55;
  const leanMax = calm ? 0.10 : 0.23;
  const leanAt = (t: number): number => leanMax * ease.in(clamp01((t - tTeeter) / teeterDur));
  const pilePose = (i: number, t: number): readonly [number, number, number] => {
    const sx = slotXs[i] ?? PILE_X;
    const sy = slotY(i);
    const sr = slotRots[i] ?? 0;
    const lean = leanAt(t);
    if (!(lean > 0)) return [sx, sy, sr];
    const dx = sx - pivotX;
    const dy = sy - GROUND;
    const c = Math.cos(-lean);
    const s = Math.sin(-lean);
    return [pivotX + dx * c - dy * s, GROUND + dx * s + dy * c, sr - lean];
  };

  const squash = (t: number, t0: number, amp: number): readonly [number, number] => {
    const q = (t - t0) / 0.16;
    if (!(q > 0 && q < 1)) return [1, 1];
    const w = Math.sin(Math.PI * q);
    return [1 + 0.065 * amp * w, 1 - 0.11 * amp * w];
  };

  const stateAt = (i: number, t: number): Pose => {
    const ds = dropStart(i);
    const dl = ds + dropDur;
    const ts = toppleStart(i);
    const tl = landTime(i);
    const es = exitStart(i);
    const eq = clamp01((t - es) / exitDur);
    const exitMul = t >= es ? 1 + 0.10 * Math.sin(Math.PI * eq) - 0.32 * eq : 1;
    const slotX = slotXs[i] ?? PILE_X;
    const slotR = slotRots[i] ?? 0;
    const landX = landXs[i] ?? landBaseX;
    const endRot = landRots[i] ?? 0;
    const slide = slides[i] ?? 0;
    const dSpin = dropSpins[i] ?? 0;
    const restY = (rot: number): number => GROUND + hw * Math.abs(Math.sin(rot)) + hh * Math.abs(Math.cos(rot)) + 0.006;

    if (t < dl) {
      const q = clamp01((t - ds) / dropDur);
      const pop = ease.outCubic(clamp01((t - ds) / 0.08));
      const sq = squash(t, dl, calm ? 0.35 : 0.8);
      return {
        x: slotX, y: slotY(i) + lift * (1 - q * q), rot: slotR + dSpin * (1 - q),
        sx: pop * exitMul * sq[0], sy: pop * exitMul * sq[1],
      };
    }
    if (t < ts) {
      const pp = pilePose(i, t);
      const sq = squash(t, dl, calm ? 0.35 : 0.8);
      return { x: pp[0], y: pp[1], rot: pp[2], sx: exitMul * sq[0], sy: exitMul * sq[1] };
    }
    const landY = restY(endRot);
    if (t < tl) {
      const q = clamp01((t - ts) / airDur(i));
      const sp = pilePose(i, ts);
      const x = sp[0] + (landX - sp[0]) * (calm ? ease.outCubic(q) : ease.out(q));
      const rot = sp[2] + (endRot - sp[2]) * (calm ? ease.outCubic(q) : q);
      const yFloor = restY(rot) - 0.002;
      const yAir = sp[1] - (sp[1] - landY) * (q * q);
      return { x, y: Math.max(yAir, yFloor), rot, sx: exitMul, sy: exitMul };
    }
    const settleQ = clamp01((t - tl) / settleDur);
    const hopQ = clamp01((t - tl) / 0.24);
    const hop = calm ? 0 : 0.10 * Math.sin(Math.PI * hopQ) * (1 - 0.35 * hopQ);
    const rock = calm ? 0 : 0.10 * Math.exp(-5 * settleQ) * Math.sin(settleQ * Math.PI * 2.4) * (1 - settleQ);
    const rot = endRot + rock;
    const x = landX + slide * ease.outCubic(clamp01((t - tl) / 0.30));
    const sq = squash(t, tl, calm ? 0.3 : 0.5);
    return { x, y: restY(rot) - 0.002 + hop, rot, sx: exitMul * sq[0], sy: exitMul * sq[1] };
  };

  const glintAt = (i: number, t: number): number => {
    const s2 = (t - landTime(i)) / 0.22;
    if (s2 >= 0 && s2 <= 1) return s2;
    const s1 = (t - dropLand(i)) / 0.20;
    if (s1 >= 0 && s1 <= 1) return s1;
    return -1;
  };

  // Button faces rotate through primary, secondary and accent, so each carries a real share. The icon takes
  // whichever role of this palette contrasts most with the face, so it reads in any style.
  const faceRoles: readonly Role[] = ['primary', 'secondary', 'accent'];
  const rimRoles: readonly Role[] = ['secondary', 'primary', 'secondary'];
  const iconRoles: readonly Role[] = ['primary', 'secondary', 'accent', 'core'];
  const rgbDist = (a: Role, b: Role): number => {
    const ca = fx.look.rgb[a];
    const cb = fx.look.rgb[b];
    const dr = ca[0] - cb[0];
    const dg = ca[1] - cb[1];
    const db = ca[2] - cb[2];
    return dr * dr + dg * dg + db * db;
  };
  const iconFor = (face: Role): Role => {
    let best: Role = face === 'primary' ? 'core' : 'primary';
    let bestD = -1;
    for (const role of iconRoles) {
      if (role !== face) {
        const d = rgbDist(face, role);
        if (d > bestD) {
          bestD = d;
          best = role;
        }
      }
    }
    return best;
  };

  for (let i = 0; i < n; i += 1) {
    const which = i % faceRoles.length;
    const faceRole = faceRoles[which] ?? 'primary';
    const rimRole = rimRoles[which] ?? 'secondary';
    const iconRole = iconFor(faceRole);
    const at = dropStart(i);
    const dur = Math.max(0.01, D - at);
    const icon = ((order[i % order.length] ?? 0) + (i >= 6 ? 2 : 0)) % 6;
    fx.shape(buttonIcon, {
      name: 'buttons',
      at,
      dur,
      color: faceRole,
      color2: rimRole,
      color3: iconRole,
      glow: soft ? 0.32 : 0.12,
      alpha: (u: number) => exitVis(i, at + u * dur),
      size: [
        (u: number) => bw * stateAt(i, at + u * dur).sx,
        (u: number) => bh * stateAt(i, at + u * dur).sy,
      ],
      pos: (u: number) => {
        const st = stateAt(i, at + u * dur);
        return [st.x, st.y] as const;
      },
      rot: (u: number) => stateAt(i, at + u * dur).rot,
      p: { icon, glint: (u: number) => glintAt(i, at + u * dur) },
    });
  }

  // Ground area covered by the pile and the spilled buttons, used by the ring and the dust box.
  let minLand = PILE_X - hw;
  let maxLand = PILE_X + hw;
  for (let i = 0; i < n; i += 1) {
    const lx = landXs[i] ?? landBaseX;
    const sl = slides[i] ?? 0;
    minLand = Math.min(minLand, lx - hw);
    maxLand = Math.max(maxLand, lx + hw + sl);
  }
  const boxCx = (minLand + maxLand) / 2;
  const boxW = Math.max(0.4, maxLand - minLand);
  const emitTopple = Math.max(0.05, lastAir - tTopple);

  // Sparks kicked out along the floor as the buttons crash down.
  const sparkCount = Math.max(1, Math.round(sparks * n * k));
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: tTopple + 0.04,
    emit: emitTopple,
    count: sparkCount,
    from: { shape: 'box', w: boxW, h: 0.10, at: [boxCx, GROUND + 0.10] },
    dir: Math.PI / 2,
    spread: 1.5,
    speed: [1.3 * (calm ? 0.55 : 1), 3.2 * (calm ? 0.55 : 1)],
    drag: 2.0,
    gravity: 8.5,
    life: [0.26, 0.5],
    size: [0.055 * size, 0.11 * size],
    aspect: [1.8, 3.2],
    sizeOver: keys([0, 0.85], [0.18, 1], [1, 0]),
    alphaOver: fade(0.06, 0.55),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.85 : 0.3,
  });

  // Low dust puffs billowing where the toppled buttons hit the floor.
  const dustCount = Math.max(1, Math.round(dust * n * k));
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    at: tTopple + 0.03,
    emit: emitTopple,
    count: dustCount,
    from: { shape: 'box', w: boxW * 0.92, h: 0.07, at: [boxCx, GROUND + 0.06] },
    dir: Math.PI / 2,
    spread: 2.4,
    speed: [0.5 * (calm ? 0.7 : 1), 1.7 * (calm ? 0.7 : 1)],
    drag: 2.2,
    gravity: -0.45,
    life: [0.42, 0.68],
    size: [0.18 * size, 0.32 * size],
    aspect: [1.15, 1.5],
    rot: [0, TAU],
    spin: [-1.2, 1.2],
    sizeOver: keys([0, 0.45], [0.25, 1.0], [1, 1.35]),
    alphaOver: keys([0, 0], [0.1, 1], [0.5, 0.72], [1, 0]),
    color: ['primary', 'secondary', 'accent'],
    glow: soft ? 0.22 : 0.05,
  });

  // Small sparkles popping off as the buttons shrink away.
  const exitSparkCount = Math.max(1, Math.round((2 + sparks * 0.6) * n * 0.55 * k));
  const exitEmit = Math.max(0.02, exitSpan * 0.35);
  const exitLifeMax = Math.min(0.24, exitSpan * 0.45);
  fx.sprites({
    name: 'sparks',
    sprite: 'flare',
    at: tExitStart,
    emit: exitEmit,
    count: exitSparkCount,
    from: { shape: 'box', w: boxW * 0.95, h: 0.42 * size, at: [boxCx, GROUND + 0.34 * size] },
    dir: Math.PI / 2,
    spread: 2.4,
    speed: [0.45, 1.5],
    drag: 2.4,
    gravity: -0.3,
    life: [exitLifeMax * 0.62, exitLifeMax],
    size: [0.04 * size, 0.075 * size],
    aspect: [1.3, 2.2],
    rot: [0, TAU],
    spin: [-2, 2],
    sizeOver: keys([0, 0.7], [0.2, 1.05], [1, 0]),
    alphaOver: fade(0.08, 0.6),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0.35,
  });

  // Floor shock ring under the collapse.
  const shockX = PILE_X + hw * 0.7 + span * 0.18;
  const shockR = (0.95 + 0.4 * spread) * size * (0.86 + 0.14 * kS);
  fx.shape(ring, {
    name: 'shock',
    space: 'ground',
    at: tTopple + 0.10,
    dur: 0.5,
    pos: [shockX, GROUND + 0.03],
    size: shockR,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.85 : 0.25,
    alpha: keys([0, 1], [0.62, 1], [1, 0]),
    p: {
      radius: ramp(0.14, 0.9, ease.outCubic),
      width: ramp(0.16, 0.0, ease.outCubic),
      bloom: soft ? 1 : 0.15,
    },
  });

  // Sounds: a click for every drop, a whoosh for the topple, ticks for the landings and pops on dismissal.
  fx.sound('whoosh', { at: tTopple, pitch: 1.15, volume: 0.45 });
  fx.sound('sparkle', { at: tExitStart + 0.02, pitch: 1.35, volume: 0.25 });
  for (let i = 0; i < n; i += 1) {
    fx.sound('tick', { at: dropLand(i), pitch: 1.1 + 0.05 * i, volume: 0.22 });
    fx.sound('click', { at: landTime(i), pitch: 0.78 + 0.045 * i, volume: 0.3 });
    fx.sound('pop', { at: exitStart(i) + exitDur * 0.35, pitch: 1.05 + 0.06 * i, volume: 0.16 });
  }
  fx.feel({ at: tTopple + 0.28, shake: calm ? 0.04 : 0.16, zoom: calm ? 0 : 0.025 });
}

export default defineEffect({
  id: 'ui.button-pile-topple',
  title: 'Button icons pile and topple',
  category: 'ui',
  use: 'Play over a menu, clicker or UI panel when a stack of icon buttons piles up and topples across the screen.',
  find: {
    en: [
      'button icons piling then toppling',
      'ui buttons piling up and toppling',
      'stack of icon buttons collapsing',
      'button pile tumble',
      'buttons piling and falling over',
    ],
    zh: ['按钮图标堆积后倒下', '按钮堆叠倾倒', '界面按钮堆积塌落', '图标按钮翻倒'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: 3.5,
  center: [2.0, 0.3],
  extent: 3.3,
  extentMax: 5.2,
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 6, min: 3, max: 7, about: 'Number of icon buttons that pile up before toppling.' },
    size: { default: 1, min: 0.72, max: 1.22, about: 'Size of each button relative to the usual button.' },
    spread: { default: 1, min: 0.45, max: 1.25, about: 'How far the toppled buttons scatter to the right.' },
    tumble: { default: 1, min: 0.4, max: 1.8, about: 'How many times each button spins as the pile falls.' },
    zigzag: { default: 0.5, min: 0.1, max: 1, about: 'Sideways stagger of the stacked buttons; larger leans the pile from side to side.' },
    stagger: { default: 1, min: 0.65, max: 1.25, about: 'Spacing of the button drops across the pile phase.' },
    sparks: { default: 5, min: 2, max: 10, about: 'Sparks kicked out per button as the pile hits the floor.' },
    dust: { default: 3, min: 1, max: 6, about: 'Dust puffs raised per button where the toppled buttons land.' },
  },
  variants: {
    mini: {
      about: 'Small, light buttons pile high and scatter only a short way, in cool cyan and gold.',
      params: { count: 7, size: 0.74, spread: 0.55, zigzag: 0.8, tumble: 0.8, sparks: 4, dust: 2 },
      colors: ['#39d8ff', '#1f6bff', '#ffe066'],
    },
    heavy: {
      about: 'A few oversized buttons crash down in a heavy, wide spill, in hot red and gold.',
      params: { count: 4, size: 1.2, spread: 1.25, zigzag: 0.2, tumble: 1.5, stagger: 1.15, sparks: 9, dust: 5 },
      colors: ['#ff6a2b', '#a81d1d', '#ffd23f'],
    },
    arcade: {
      about: 'A quick violet arcade cascade with extra spins, a strong zigzag pile and bright sparks.',
      params: { count: 7, size: 0.95, spread: 1.15, zigzag: 1, tumble: 1.25, sparks: 10, dust: 2 },
      colors: ['#c04dff', '#5a1fbf', '#39ffd0'],
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
