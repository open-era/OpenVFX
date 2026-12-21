import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { charmPendant, wristBangle } from '../../shapes/wrist-charm-snap-back.ts';

type Knob =
  | 'radius'
  | 'reach'
  | 'charmSize'
  | 'cord'
  | 'coilTurns'
  | 'tension'
  | 'bounce'
  | 'spin'
  | 'sparks'
  | 'motes'
  | 'pulse';

/** Total one-shot length in seconds. */
const DUR = 1.25;
/** Seconds the charm takes to whip from the strained reach back to the clasp. */
const SNAP_DUR = 0.22;
/** Maximum seconds the tether spends wrapping round the bangle. */
const COIL_DUR = 0.3;
/** Angle of the clasp mount on the bangle ellipse, matching the shape's loop ring. */
const CLASP_ANGLE = -0.22;
/** Ellipse flattening of the bangle (width over height ratio), matching the shape's `flat`. */
const BANGLE_FLAT = 0.6;
/** Outer x radius of the bangle in shape uv space, matching the shape's `radius`. */
const BANGLE_UV = 0.79;

/** Shared builder for standard and reduced-motion plays so parts, timings and sounds stay aligned. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { radius, reach, charmSize, cord, coilTurns, tension, bounce, spin, sparks, motes, pulse } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const reachK = reach * k;
  const cSize = charmSize * k;
  const cordW = cord * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();
  const aim = -0.08 + fx.rand.range(-0.05, 0.05);
  const ca = Math.cos(aim);
  const sa = Math.sin(aim);
  // Outward perpendicular to the tether axis, for its whip bow.
  const px = -sa;
  const py = ca;

  const T = tension;
  const tLand = T + SNAP_DUR;
  const settle = Math.max(0.24, Math.min(0.5, DUR - tLand - 0.02));
  const tailDone = DUR - 0.08;
  const coilEnd = Math.min(tLand + COIL_DUR, tailDone - 0.14);
  const tailStart = Math.min(coilEnd + 0.10, tailDone - 0.08);
  // Clasp anchor on the bangle's right edge, where the shape draws its link ring.
  const ax = 0.976 * R;
  const ay = -0.131 * R;

  /** Scale of the standing props: quick pop in at the start, squash hit on landing, clean shrink to zero at the end. */
  const propScale = (t: number): number => {
    const open = t < 0.06 ? 0.86 + 0.14 * ease.outCubic(clamp01(t / 0.06)) : 1;
    const r = t - tLand;
    const hit = r > 0 ? 1 + 0.07 * pulse * Math.exp(-8 * r) : 1;
    const shut = 1 - ease.in(clamp01((t - (DUR - 0.2)) / 0.2));
    return open * hit * shut;
  };

  /** Signed distance of the charm's bail along the tether axis from the clasp anchor. */
  const alongAt = (t: number): number => {
    if (calm) {
      const pull = reachK * (0.55 + 0.10 * ease.outCubic(clamp01(t / T)));
      if (t < T) {
        return pull + 0.012 * reachK * Math.sin(t * 9 + phase * TAU) * clamp01(t / T);
      }
      if (t < tLand) {
        return pull * (1 - ease.inOut(clamp01((t - T) / SNAP_DUR)));
      }
      const r = t - tLand;
      const u = clamp01(r / settle);
      return -0.05 * cSize * bounce * Math.sin((r / settle) * Math.PI) * (1 - u);
    }
    if (t < T) {
      const p = clamp01(t / T);
      const strain = 0.045 * reachK * Math.sin(t * 24 + phase * TAU) * p;
      return reachK * (0.84 + 0.16 * ease.outCubic(p)) + strain;
    }
    if (t < tLand) {
      const q = clamp01((t - T) / SNAP_DUR);
      return reachK * (1 - ease.inCubic(q));
    }
    const r = t - tLand;
    const u = clamp01(r / settle);
    const amp = bounce * cSize * 1.7;
    return -amp * Math.sin(r * 21) * Math.exp(-5.5 * r) * (1 - u) * (1 - u);
  };

  /** Rotation of the charm: hangs outward while taut, spins home, settles upright. */
  const rotAt = (t: number): number => {
    const hang = Math.PI / 2 + aim;
    if (t < T) {
      const sway = (calm ? 0.03 : 0.09) * Math.sin(t * 11 + phase * TAU) * (0.4 + 0.6 * clamp01(t / T));
      return hang + sway;
    }
    if (t < tLand) {
      const q = clamp01((t - T) / SNAP_DUR);
      const extra = (calm ? spin * 0.25 : spin) * TAU;
      const e = calm ? ease.inOut(q) : ease.inCubic(q);
      return hang - (hang + extra) * e;
    }
    const r = t - tLand;
    const u = clamp01(r / settle);
    const wig = (calm ? 0.03 : 0.13) * (0.4 + 0.6 * bounce) * Math.sin(r * 19) * Math.exp(-5.2 * r) * (1 - u) * (1 - u);
    return -wig;
  };

  /** Charm placement: `bail` is where the tether ties on, `center` is the gem's quad centre. */
  const stateAt = (t: number): { sc: number; bail: Vec2; rot: number; center: Vec2 } => {
    const sc = propScale(t);
    const along = alongAt(t);
    const bail: Vec2 = [ax + along * ca, ay + along * sa];
    const rot = rotAt(t);
    const off = 0.66 * cSize * sc;
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    const center: Vec2 = [bail[0] + sr * off, bail[1] - cr * off];
    return { sc, bail, rot, center };
  };

  /** Point on the coil spiral wrapped around the bangle band. */
  const coilPoint = (s: number): Vec2 => {
    const ang = CLASP_ANGLE + s * coilTurns * TAU;
    const rr = 1.0 + 0.26 * s;
    return [R * rr * Math.cos(ang), BANGLE_FLAT * R * rr * Math.sin(ang)];
  };

  const tetherPath = (s: number, u: number): Vec2 => {
    const t = u * DUR;
    if (t < tLand) {
      const B = stateAt(t).bail;
      let bow = 0;
      if (calm) {
        bow = 0.025 * reachK * Math.sin(t * 6 + phase * TAU);
      } else if (t < T) {
        bow = 0.035 * reachK * Math.sin(t * 19 + phase * TAU) * (0.3 + 0.7 * clamp01(t / T));
      } else {
        const q = clamp01((t - T) / SNAP_DUR);
        bow = 0.34 * reachK * Math.sin(Math.PI * q) * (1 - 0.35 * q);
      }
      const wave = bow * Math.sin(Math.PI * s);
      return [ax + s * (B[0] - ax) + wave * px, ay + s * (B[1] - ay) + wave * py];
    }
    return coilPoint(s);
  };

  const tetherHead = (u: number): number => {
    const t = u * DUR;
    if (t < tLand) return 1;
    return ease.outCubic(clamp01((t - tLand) / Math.max(0.05, coilEnd - tLand)));
  };

  const tetherTail = (u: number): number => {
    const t = u * DUR;
    if (t <= tailStart) return 0;
    return ease.inOut(clamp01((t - tailStart) / Math.max(0.05, tailDone - tailStart)));
  };

  const tetherWidth = (u: number): number => {
    const t = u * DUR;
    const shut = t >= tailDone ? 0 : 1 - ease.in(clamp01((t - (tailDone - 0.08)) / 0.08));
    let w = cordW * 0.9;
    if (t < T) {
      w = cordW * (0.88 + 0.16 * clamp01(t / T));
    } else if (t < tLand) {
      w = cordW * (1.04 + 0.10 * Math.sin(Math.PI * clamp01((t - T) / SNAP_DUR)));
    }
    return w * shut;
  };

  const taper = (s: number): number => 0.68 + 0.32 * Math.sin(Math.PI * clamp01(s));

  const gleamAt = (t: number): number => {
    const pre = t < T ? 0.55 * clamp01(t / T) : 0;
    const r = t - tLand;
    const hit = r >= 0 ? pulse * 1.15 * Math.exp(-6.5 * r) : 0;
    return 0.45 + pre + hit;
  };

  const shineAt = (t: number): number => {
    const pre = t < T ? 0.45 + 0.55 * clamp01(t / T) : 0.45;
    const r = t - tLand;
    const hit = r >= 0 ? pulse * 0.75 * Math.exp(-7 * r) : 0;
    const shut = 1 - clamp01((t - (DUR - 0.2)) / 0.2);
    return clamp01((pre + hit + 0.12 * Math.sin(t * 17 + phase * TAU)) * shut) * 1.25;
  };

  const bangleHaloAlpha = (t: number): number => {
    const base = 0.2 + 0.16 * clamp01(t / T);
    const r = t - tLand;
    const hit = r >= 0 ? 0.55 * pulse * Math.exp(-6 * r) : 0;
    const shut = 1 - clamp01((t - (DUR - 0.25)) / 0.25);
    return clamp01(base + hit) * shut;
  };

  const charmHaloAlpha = (t: number): number => {
    const open = clamp01(t / 0.08);
    const grow = 0.55 + 0.3 * clamp01(t / T);
    const r = t - tLand;
    const hit = r >= 0 ? 0.6 * pulse * Math.exp(-6 * r) : 0;
    const shut = 1 - clamp01((t - (DUR - 0.24)) / 0.24);
    return clamp01(open * (grow + hit)) * shut;
  };

  const bangleWobble = (t: number): number => {
    if (calm || t < tLand) return 0;
    const r = t - tLand;
    const u = clamp01(r / settle);
    return 0.03 * Math.sin(r * 20) * Math.exp(-5 * r) * (1 - u) * (1 - u);
  };

  // ---- 1. Soft halo behind the standing bangle (soft themes only; flat themes keep the solid bangle).
  if (soft) {
    fx.shape(glow, {
      name: 'bracelet',
      size: R * 1.35 * (0.92 + 0.12 * pulse),
      color: 'accent',
      color2: 'primary',
      glow: 1,
      alpha: (u) => bangleHaloAlpha(u * DUR),
      p: { radius: 0.86, power: 2 },
    });
  }

  // ---- 2. Braided cord bangle with beads and clasp link (`bracelet`).
  fx.shape(wristBangle, {
    name: 'bracelet',
    rot: (u) => bangleWobble(u * DUR),
    size: (u) => (R / BANGLE_UV) * propScale(u * DUR),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.35 : 0,
    p: { radius: BANGLE_UV, flat: BANGLE_FLAT, band: 1, wraps: 12, gleam: (u) => gleamAt(u * DUR), phase },
  });

  // ---- 3. Glowing tether cord: strains taut, whips back and coils around the bangle.
  if (soft) {
    fx.ribbon({
      name: 'tether',
      dur: DUR,
      path: tetherPath,
      head: tetherHead,
      tail: tetherTail,
      width: (u) => tetherWidth(u) * 2.8,
      taper,
      color: 'primary',
      alpha: 0.3,
      glow: 1,
      segments: 36,
    });
  }
  fx.ribbon({
    name: 'tether',
    dur: DUR,
    path: tetherPath,
    head: tetherHead,
    tail: tetherTail,
    width: tetherWidth,
    taper,
    color: ['primary', 'accent', 'core'],
    glow: 0.85,
    segments: 36,
  });

  // ---- 4. Soft halo around the glowing charm (soft themes only).
  if (soft) {
    fx.shape(glow, {
      name: 'charm',
      pos: (u) => stateAt(u * DUR).center,
      size: (u) => cSize * 1.05 * (0.85 + 0.15 * pulse) * (0.6 + 0.4 * stateAt(u * DUR).sc),
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: (u) => charmHaloAlpha(u * DUR),
      p: { radius: 0.8, power: 2 },
    });
  }

  // ---- 5. Faceted glowing pear charm that rides the tether back to the wrist (`charm`).
  fx.shape(charmPendant, {
    name: 'charm',
    pos: (u) => stateAt(u * DUR).center,
    rot: (u) => stateAt(u * DUR).rot,
    size: (u) => cSize * stateAt(u * DUR).sc,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? 0.55 : 0,
    p: { shine: (u) => shineAt(u * DUR) },
  });

  // ---- 6. Snap burst and expanding rings where the charm lands at the clasp (`snapRing`).
  const snapBase = (0.55 + 0.45 * pulse) * cSize * 1.8;
  fx.shape(burst, {
    name: 'snapRing',
    at: tLand,
    dur: 0.3,
    pos: [ax, ay],
    size: (u) => snapBase * Math.sin(Math.PI * Math.sqrt(clamp01(u))),
    rot: (u) => phase * TAU + u * 0.35,
    color: 'core',
    color2: 'accent',
    glow: soft ? 0.9 : 0,
    p: { spikes: 8, sharp: 2.1, inner: 0.22, jitter: 0.35, radius: 0.92 },
  });
  if (!flat) {
    fx.shape(ring, {
      name: 'snapRing',
      at: tLand,
      dur: 0.44,
      pos: [ax, ay],
      size: R * 1.5 * (0.8 + 0.2 * pulse),
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: 0.95,
      alpha: keys([0, 0], [0.12, 0.95], [1, 0]),
      p: { radius: ramp(0.12, 0.88, ease.outCubic), width: ramp(0.16 * (0.72 + 0.28 * pulse), 0.02, ease.out), bloom: 0.85 },
    });
    fx.shape(ring, {
      name: 'snapRing',
      at: tLand + 0.07,
      dur: 0.42,
      pos: [ax, ay],
      size: R * 1.7 * (0.8 + 0.2 * pulse),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.9,
      alpha: keys([0, 0], [0.14, 0.85], [1, 0]),
      p: { radius: ramp(0.14, 0.86, ease.outCubic), width: ramp(0.1 * (0.72 + 0.28 * pulse), 0.015, ease.out), bloom: 0.8 },
    });
    fx.shape(glow, {
      name: 'snapRing',
      at: tLand,
      dur: 0.32,
      pos: [ax, ay],
      size: R * 1.05 * (0.7 + 0.3 * pulse),
      color: 'core',
      color2: 'accent',
      glow: 1,
      alpha: keys([0, 0], [0.1, 0.95], [1, 0]),
      p: { radius: 0.84, power: 2 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'snapRing',
      at: tLand,
      dur: 0.36,
      pos: [ax, ay],
      size: R * 1.5 * (0.82 + 0.18 * pulse),
      color: 'core',
      color2: 'accent',
      glow: 0,
      p: { radius: ramp(0.16, 0.86, ease.outCubic), width: ramp(0.17 * Math.sqrt(chunk) * (0.72 + 0.28 * pulse), 0) },
    });
    fx.shape(solidRing, {
      name: 'snapRing',
      at: tLand + 0.06,
      dur: 0.34,
      pos: [ax, ay],
      size: R * 1.7 * (0.82 + 0.18 * pulse),
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: { radius: ramp(0.14, 0.84, ease.outCubic), width: ramp(0.12 * Math.sqrt(chunk), 0) },
    });
  }

  // Brief light cast by the snap at the wrist.
  fx.light({
    name: 'snapRing',
    at: tLand,
    dur: 0.44,
    pos: [ax, ay],
    color: 'accent',
    intensity: keys([0, 0], [0.1, 1.6 * pulse], [1, 0]),
    radius: R * 3.2,
  });

  // ---- 7. Sparks popping off the wrist on impact (`sparks`).
  if (sparks > 0) {
    const sparkLife = Math.min(0.34, Math.max(0.14, (DUR - tLand - 0.1) * 0.8));
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      at: tLand,
      count: Math.max(1, Math.round(sparks * fx.intensity)),
      emit: 0.04,
      life: [sparkLife * 0.6, sparkLife],
      from: { shape: 'ring', r: R * 0.16, at: [ax, ay] },
      speed: calm ? [0.8, 1.6] : [1.4, 3.0],
      gravity: 3.4,
      drag: 3.0,
      rot: 'velocity',
      size: [0.055 * k, 0.09 * k],
      aspect: [2.0, 3.2],
      sizeOver: keys([0, 0.65], [0.15, 1], [0.8, 0.75], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.32),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.1,
    });
  }

  // ---- 8. Buoyant glowing motes rising from the bracelet after the snap (`motes`).
  if (motes > 0) {
    const moteAt = Math.max(0, tLand - 0.02);
    const moteLife = Math.min(0.62, Math.max(0.2, (DUR - moteAt - 0.1) * 0.85));
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: moteAt,
      count: Math.max(1, Math.round(motes * fx.intensity)),
      emit: 0.08,
      life: [moteLife * 0.55, moteLife],
      from: { shape: 'ring', r: R * 0.55, at: [0, 0] },
      dir: Math.PI / 2,
      spread: 2.6,
      speed: calm ? [0.2, 0.45] : [0.3, 0.75],
      gravity: -0.55,
      drag: 0.8,
      wobble: calm ? { amp: 0.03, freq: 0.6 } : { amp: 0.08, freq: 1.2 },
      size: [0.05 * k, 0.09 * k],
      sizeOver: keys([0, 0.65], [0.18, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.12, 0.36),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.9 : 0.1,
    });
  }

  // ---- Tactile feel and timed sounds.
  fx.feel({ at: 0.02, shake: 0.05 });
  fx.feel({ at: tLand, shake: 0.18 + 0.1 * bounce, zoom: 0.025 });
  fx.sound('charge', { at: 0.01, pitch: 1.35, volume: 0.26 });
  fx.sound('whoosh', { at: T, pitch: 1.55, volume: 0.42 });
  fx.sound('hit', { at: tLand, pitch: 1.55, volume: 0.5 });
  fx.sound('pop', { at: tLand, pitch: 1.5, volume: 0.3 });
  fx.sound('sparkle', { at: tLand + 0.04, pitch: 1.25, volume: 0.3 * Math.min(1.4, pulse) });
}

export default defineEffect({
  id: 'arcane.wrist-charm-snap-back',
  title: 'Glowing wrist charm snaps back',
  category: 'arcane',
  kind: 'cord',
  objects: ['bracelet', 'charm'],
  use: 'Play at the wrist when a glowing charm on a stretched tether strains outward and snaps back onto its braided bangle with a burst of light.',
  find: {
    en: ['wrist charm snaps back', 'glowing charm returns to wrist', 'bracelet charm recoil', 'tether charm snap', 'glowing pendant snaps back'],
    zh: ['手腕吊坠回弹', '发光护符归位', '手链吊坠弹回'],
  },
  events: ['hit.blocked', 'shield.hit', 'pickup.item'],
  timing: 'once',
  duration: DUR,
  center: [1.08, 0],
  extent: 2.4,
  extentMax: 3.85,
  elemental: true,
  params: {
    radius: { default: 1, min: 0.72, max: 1.32, about: 'Radius of the braided bangle around the wrist, scaling the whole effect.' },
    reach: { default: 1.45, min: 0.85, max: 2.1, about: 'How far the charm strains out from the clasp on its tether before snapping back.' },
    charmSize: { default: 0.62, min: 0.42, max: 0.85, about: 'Half-size of the glowing pear charm pendant.' },
    cord: { default: 0.105, min: 0.065, max: 0.165, about: 'Thickness of the glowing tether cord in units.' },
    coilTurns: { default: 2.5, min: 1, max: 4, about: 'How many turns the tether wraps around the bangle after snapping back.' },
    tension: { default: 0.32, min: 0.16, max: 0.52, about: 'Seconds the charm strains at the end of the tether before the snap.' },
    bounce: { default: 0.35, min: 0.05, max: 0.7, about: 'How strongly the charm bounces past the clasp on landing.' },
    spin: { default: 1.5, min: 0, max: 3, about: 'Extra turns the charm spins as it whips back; 0 lets it turn gently without spinning.' },
    sparks: { default: 14, min: 0, max: 32, about: 'Sparks that burst from the wrist on impact; 0 for none.' },
    motes: { default: 12, min: 0, max: 28, about: 'Glowing motes that drift up after the snap; 0 for none.' },
    pulse: { default: 1, min: 0.35, max: 1.8, about: 'Brightness and reach of the glow burst, ring and sparkle at the snap.' },
  },
  variants: {
    gilded: {
      about: 'A warm golden charm whips home with extra spin, a thicker braided cord and three coil turns.',
      colors: ['#ffc44b', '#8a4a12', '#fff1a8'],
      params: { spin: 2.5, charmSize: 0.74, cord: 0.14, coilTurns: 3, pulse: 1.2 },
    },
    quickSnap: {
      about: 'A brisk icy-blue charm snaps back almost at once for rapid parries.',
      colors: ['#8ff7ff', '#2e5cff', '#ffffff'],
      speed: 1.35,
      params: { tension: 0.18, bounce: 0.55, reach: 1.7, coilTurns: 1.5, spin: 2.2 },
    },
    pocketCharm: {
      about: 'A small pink pocket charm makes one loose loop for tight UI slots.',
      colors: ['#ff6fb5', '#7a2a86', '#ffe3f2'],
      scale: 0.85,
      speed: 1.1,
      params: { radius: 0.82, reach: 0.85, charmSize: 0.46, coilTurns: 1, sparks: 7, motes: 7 },
    },
    ghostly: {
      about: 'A pale spectral charm with four tight coil turns and a drift of bright rising motes.',
      colors: ['#8cffd6', '#2b6cff', '#f1ffff'],
      glow: 1.7,
      params: { coilTurns: 4, motes: 24, sparks: 8, tension: 0.42, pulse: 1.35 },
    },
    heavyRelic: {
      about: 'A big bronze relic charm moves slowly and slams back onto the wrist with a heavy bounce.',
      colors: ['#d9a05b', '#5a3213', '#ffeaad'],
      scale: 1.12,
      speed: 0.9,
      params: { radius: 1.25, reach: 1.2, charmSize: 0.82, cord: 0.16, bounce: 0.65, spin: 0.4, tension: 0.45 },
      parts: { motes: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
