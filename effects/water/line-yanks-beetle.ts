import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { beetleHead, beetleLegs, beetleShell, fishingBobber, skidMark } from '../../shapes/line-yanks-beetle.ts';

type Controls = 'drag' | 'bodySize' | 'snap' | 'whip' | 'lineWidth' | 'floatSize' | 'sag' | 'splash' | 'dust';

const DUR = 1.9;
/** The line and its under-stroke stop just before the one-shot ends so nothing lingers in the last frame. */
const LINE_END = 1.82;
/** Rod tip: right, height, depth in view units. */
const TIP: Vec3 = [-2.0, 1.42, 0.26];
/** Beetle standing point at the start of the play. */
const BX0 = 0.86;
const ZB = 0.03;
/** Where the float rests on the water. */
const WX = 0.04;
const WZ = 0.05;
const WATER_H = -0.03;
/** Where the float is threaded along the line, from rod tip (0) to hook (1). */
const SF = 0.66;
/** Height of the line eye in the float's uv box, where uv spans [-1, 1] over half its body height. */
const EYE_UV = 0.64;

const floatGeometry = {
  kind: 'lathe' as const,
  segments: 14,
  profile: [
    [0, 0], [0.10, 0.04], [0.18, 0.14], [0.20, 0.26], [0.15, 0.42], [0.075, 0.54],
    [0.045, 0.60], [0.045, 0.78], [0.075, 0.84], [0.03, 0.97], [0, 1.0],
  ] as const,
};

const smooth = (v: number): number => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

function make(fx: Fx<Controls>, calm: number): void {
  const { drag, bodySize, snap, whip, lineWidth, floatSize, sag, splash, dust } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const ph = fx.rand.next() * TAU;
  const phLeg = fx.rand.range(0, TAU);
  const ts = snap * DUR;
  const dragStart = ts + 0.08;
  const dragDur = 0.70;
  const dragEnd = dragStart + dragDur;
  const eyeH = floatSize * 0.82;
  const bs = bodySize / 0.42;
  const hw = 0.46 * bs;
  const hh = 0.44 * bs;
  const yB = 0.345 * bs;
  // Everything settles and vanishes cleanly in the last moments of the one-shot.
  const endAt = (t: number): number => 1 - smooth((t - (DUR - 0.48)) / 0.38);
  const activity = (t: number): number => smooth((t - dragStart) / 0.08) * (1 - smooth((t - dragEnd) / 0.30));
  const slide = (t: number): number => ease.outCubic(clamp01((t - dragStart) / dragDur));
  const hr = (t: number): number => Math.sin(Math.PI * clamp01((t - ts) / 0.14));
  const hop = (t: number): number => 0.05 * bs * hr(t);

  // ---- The beetle: starts on the bank, hitches as the line tightens, then is hauled left.
  const bx = (t: number): number => BX0 - drag * slide(t) + 0.012 * Math.sin(TAU * 0.55 * t + ph);
  const since = (t: number): number => Math.max(0, t - ts);
  const beetleLean = (t: number): number => {
    const dt = since(t);
    const hit = 0.14 * smooth(clamp01((t - ts) / 0.10));
    const wob = calm * 0.10 * Math.exp(-2.4 * dt) * Math.sin(TAU * 3.2 * dt + 0.4);
    const scrap = activity(t) * 0.035 * Math.sin(TAU * 4.2 * (t - dragStart));
    const settle = 0.07 * smooth(clamp01((t - dragEnd) / 0.35));
    return 0.014 * Math.sin(TAU * 0.5 * t + ph) + hit + wob + scrap - settle * 0.5;
  };
  const hookAt = (t: number): Vec3 => {
    const lean = beetleLean(t);
    const lx = -0.22 * hw;
    const ly = 0.52 * hh;
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    return [bx(t) + lx * c - ly * s, yB + hop(t) + lx * s + ly * c, ZB + 0.02];
  };
  const stride = (t: number): number => 0.32 + 0.68 * activity(t);
  const legPhase = (t: number): number => TAU * 0.72 * t + TAU * 1.45 * slide(t) + phLeg;
  const gape = (t: number): number => clamp01(0.15 + 0.8 * activity(t) + (t > ts ? 0.75 * Math.exp(-2.4 * since(t)) : 0));

  // ---- Float: bobs at the water until the snap yanks it up onto the taut line, where it hangs and swings.
  const slackTilt = (t: number): number => calm * 0.05 * Math.sin(TAU * 0.9 * t + ph);
  const waterEye = (t: number): Vec3 => {
    const tr = slackTilt(t);
    const bH = WATER_H + 0.012 * Math.sin(TAU * 1.12 * t + ph * 0.7);
    return [WX + Math.sin(tr) * eyeH, bH + Math.cos(tr) * eyeH, WZ];
  };

  // ---- Fishing line as one 3D curve: rod tip -> float thread -> hook on the beetle's back.
  const quad = (a: Vec3, b: Vec3, c: Vec3, q: number): Vec3 => {
    const w = 1 - q;
    return [
      w * w * a[0] + 2 * w * q * b[0] + q * q * c[0],
      w * w * a[1] + 2 * w * q * b[1] + q * q * c[1],
      w * w * a[2] + 2 * w * q * b[2] + q * q * c[2],
    ];
  };
  const amp = whip * calm;
  const tautPoint = (s: number, t: number): Vec3 => {
    const H = hookAt(t);
    const dt = since(t);
    const dx = H[0] - TIP[0];
    const dy = H[1] - TIP[1];
    const dz = H[2] - TIP[2];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const w1 = amp * Math.sin(Math.PI * s) * Math.exp(-2.6 * dt) * Math.sin(TAU * 5.0 * dt + 2.4 * s);
    const w2 = amp * 0.32 * Math.sin(2 * Math.PI * s) * Math.exp(-4.2 * dt) * Math.sin(TAU * 8.2 * dt - 4.0 * s + 0.7);
    const off = w1 + w2;
    const wz = amp * 0.5 * Math.sin(Math.PI * s) * Math.exp(-3.4 * dt) * Math.sin(TAU * 4.2 * dt - 2.6 * s + 1.1);
    return [TIP[0] + s * dx + nx * off, TIP[1] + s * dy + ny * off, TIP[2] + s * dz + wz];
  };
  const slackPoint = (s: number, t: number): Vec3 => {
    const eye = waterEye(t);
    const H = hookAt(t);
    if (s <= SF) {
      const q = s / SF;
      const mid: Vec3 = [(TIP[0] + eye[0]) * 0.5 + 0.05, (TIP[1] + eye[1]) * 0.5 - sag, (TIP[2] + eye[2]) * 0.5 + 0.07];
      return quad(TIP, mid, eye, q);
    }
    const q = (s - SF) / (1 - SF);
    const mid: Vec3 = [(eye[0] + H[0]) * 0.5, (eye[1] + H[1]) * 0.5 - sag * 0.55, (eye[2] + H[2]) * 0.5 + 0.04];
    return quad(eye, mid, H, q);
  };
  const snapMix = (t: number): number => smooth(clamp01((t - ts) / 0.11));
  const linePoint = (s: number, t: number): Vec3 => {
    const m = snapMix(t);
    if (m <= 0) return slackPoint(s, t);
    if (m >= 1) return tautPoint(s, t);
    const a = slackPoint(s, t);
    const b = tautPoint(s, t);
    return [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, a[2] + (b[2] - a[2]) * m];
  };

  const floatTilt = (t: number): number => {
    const bob = slackTilt(t) * (1 - smooth(clamp01((t - ts) / 0.08)));
    const dt = since(t);
    const swing = -0.42 * calm * Math.exp(-2.3 * dt) * Math.sin(TAU * 2.3 * dt);
    const speed = (slide(t + 0.02) - slide(t - 0.02)) * drag / 0.04;
    const trail = clamp01(speed * dragDur / Math.max(0.001, 3 * drag));
    return bob + swing - 0.20 * calm * trail;
  };
  // Ground-local axes on the floor: x right, y away, z height. The float pivots at its bottom tip,
  // so its line eye (EYE_UV of the height above the tip) sits exactly on the line.
  const floatPos = (t: number): Vec3 => {
    const eye = linePoint(SF, t);
    const tilt = floatTilt(t);
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    return [eye[0] - eyeH * s, -eye[2], eye[1] - eyeH * c];
  };

  // ---- Ground marks: the scrape left behind, the beetle's contact shadow and the float's water rings.
  const skidAt = Math.max(0, dragStart - 0.01);
  fx.shape(skidMark, {
    name: 'skid', space: 'ground', pos: [BX0 - drag * 0.5, -ZB],
    size: [drag * 0.55, drag * 0.22], at: skidAt, dur: DUR - skidAt,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05, alpha: 1,
    p: {
      reveal: (u: number) => slide(skidAt + u * (DUR - skidAt)),
      fade: (u: number) => smooth((skidAt + u * (DUR - skidAt) - dragEnd - 0.02) / 0.42),
      spread: 0.5,
    },
  });
  fx.shape(disc, {
    name: 'beetle', space: 'ground', pos: (u: number): Vec2 => [bx(u * DUR), -ZB],
    size: [
      (u: number) => { const t = u * DUR; return hw * 0.88 * endAt(t) * (1 - 0.25 * hr(t)); },
      (u: number) => { const t = u * DUR; return hw * 0.46 * endAt(t) * (1 - 0.25 * hr(t)); },
    ],
    color: 'dark', color2: 'dark', alpha: 0.42, glow: 0,
    p: { radius: 0.92, hole: -0.1, bloom: 0.15 },
  });
  fx.shape(ring, {
    name: 'water', space: 'ground', pos: [WX, -WZ], at: 0, dur: ts + 0.04,
    size: [(u: number) => (0.12 + 0.34 * ease.outCubic(u)) * k, (u: number) => (0.12 + 0.34 * ease.outCubic(u)) * k],
    color: 'accent', color2: 'core', glow: 0.22,
    alpha: keys([0, 0], [0.12, 1], [0.7, 0.85], [1, 0]),
    p: { radius: 0.78, width: (u: number) => 0.16 * (0.35 + 0.65 * (1 - u)), bloom: 0.4 },
  });
  fx.shape(ring, {
    name: 'water', space: 'ground', pos: [WX, -WZ], at: ts - 0.02, dur: 0.66,
    size: [(u: number) => (0.18 + 0.40 * ease.outCubic(u)) * k, (u: number) => (0.18 + 0.40 * ease.outCubic(u)) * k],
    color: 'primary', color2: 'core', glow: 0.26,
    alpha: keys([0, 0], [0.1, 1], [0.5, 0.75], [1, 0]),
    p: { radius: 0.82, width: (u: number) => 0.17 * (0.3 + 0.7 * (1 - u)), bloom: 0.5 },
  });

  // ---- Dust kicked up along the dragged path, lifted in the air from the ground box.
  fx.field({
    name: 'dust', sprite: 'puff', at: dragStart, dur: DUR - dragStart,
    emit: Math.min(dragDur * 0.94, DUR - dragStart - 0.62),
    count: Math.round(dust * fx.intensity), life: [0.3, 0.5],
    from3d: { shape: 'box', at: [BX0 - drag * 0.5, 0.10, ZB], w: drag * 0.86, h: 0.1, d: 0.42 },
    speed: [0.12, 0.62], gravity: -0.55, drag: 1.5, dragZ: 1.35,
    size: [0.07 * k, 0.16 * k], sizeOver: keys([0, 0.5], [0.3, 1], [1, 1.35]),
    alphaOver: keys([0, 0], [0.1, 0.9], [0.6, 0.65], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.18,
  });

  // ---- Float solid: a lathe bobber threaded on the line. Flat hosts draw the drawn bobber
  // fallback, whose line eye is pinned to the same point on the line.
  const bobberHalf = 0.5 * floatSize;
  fx.mesh({
    name: 'float', geometry: floatGeometry, size: (u: number) => floatSize * endAt(u * DUR),
    pos: (u: number): Vec3 => floatPos(u * DUR), tilt: (u: number) => floatTilt(u * DUR),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.65, emissive: 0.32,
    fallback: {
      shape: fishingBobber,
      spec: {
        pos: (u: number): Vec2 => {
          const t = u * DUR;
          const eye = linePoint(SF, t);
          const tilt = floatTilt(t);
          return [eye[0] + Math.sin(tilt) * EYE_UV * bobberHalf, eye[1] - Math.cos(tilt) * EYE_UV * bobberHalf];
        },
        rot: (u: number) => floatTilt(u * DUR),
        size: bobberHalf,
        color: 'primary', color2: 'secondary', color3: 'accent',
        alpha: (u: number) => endAt(u * DUR),
      },
    },
  });

  // ---- Beetle in upright layers at different depths: far legs, shell, head, near legs.
  const partAlpha = (u: number): number => endAt(u * DUR);
  fx.shape(beetleLegs, {
    name: 'beetle', facing: 'upright',
    pos: (u: number): Vec3 => { const t = u * DUR; return [bx(t), yB + hop(t), ZB - 0.12]; },
    size: [hw * 0.97, hh * 0.97], rot: (u: number) => beetleLean(u * DUR), alpha: partAlpha, glow: 0.05,
    color: 'secondary', color2: 'secondary', color3: 'secondary',
    p: { stride: (u: number) => stride(u * DUR), phase: (u: number) => legPhase(u * DUR) + Math.PI },
  });
  fx.shape(beetleShell, {
    name: 'beetle', facing: 'upright',
    pos: (u: number): Vec3 => { const t = u * DUR; return [bx(t), yB + hop(t), ZB]; },
    size: [hw, hh], rot: (u: number) => beetleLean(u * DUR), alpha: partAlpha, glow: 0.07,
    color: 'primary', color2: 'secondary', color3: 'accent',
  });
  fx.shape(beetleHead, {
    name: 'beetle', facing: 'upright',
    pos: (u: number): Vec3 => { const t = u * DUR; return [bx(t), yB + hop(t), ZB + 0.055]; },
    size: [hw, hh], rot: (u: number) => beetleLean(u * DUR), alpha: partAlpha, glow: 0.07,
    color: 'accent', color2: 'secondary', color3: 'core',
    p: { gape: (u: number) => gape(u * DUR) },
  });
  fx.shape(beetleLegs, {
    name: 'beetle', facing: 'upright',
    pos: (u: number): Vec3 => { const t = u * DUR; return [bx(t), yB + hop(t), ZB + 0.12]; },
    size: [hw, hh], rot: (u: number) => beetleLean(u * DUR), alpha: partAlpha, glow: 0.07,
    color: 'primary', color2: 'accent', color3: 'core',
    p: { stride: (u: number) => stride(u * DUR), phase: (u: number) => legPhase(u * DUR) },
  });

  // ---- The fishing line: dark under-stroke, bright core, and the snap pulse racing down it.
  const linePath = (s: number, u: number): Vec3 => linePoint(s, u * LINE_END);
  fx.ribbon({
    name: 'line', dur: LINE_END, path: linePath, segments: 34, taper: () => 1, color: 'secondary', glow: 0.08,
    width: (u: number) => lineWidth * 2.5 * k * endAt(u * LINE_END),
  });
  fx.ribbon({
    name: 'line', dur: LINE_END, path: linePath, segments: 34, taper: () => 1, glow: 0.5,
    color: ['primary', 'primary', 'core', 'accent'],
    width: (u: number) => lineWidth * 0.95 * k * endAt(u * LINE_END),
  });
  const pulseAt = Math.max(0, ts - 0.015);
  fx.ribbon({
    name: 'line', at: pulseAt, dur: 0.36, segments: 34, glow: 0.95,
    path: (s: number, u: number): Vec3 => linePoint(s, pulseAt + u * 0.36),
    width: (u: number) => lineWidth * 2.4 * k * Math.sin(Math.PI * clamp01(u)) ** 0.45,
    head: (u: number) => smooth(clamp01(u / 0.52)),
    tail: (u: number) => smooth(clamp01((u - 0.4) / 0.56)),
    taper: (q: number) => Math.sin(Math.PI * q) ** 0.45,
    color: ['accent', 'core'],
  });

  // ---- Water flung off the float when it is torn from the surface.
  fx.sprites({
    name: 'water', sprite: 'mote', at: ts + 0.01, emit: 0.09,
    count: Math.round(splash * fx.intensity), life: [0.3, 0.58],
    from: { shape: 'disc', at: [WX, eyeH * 0.55], r: 0.09 },
    flight: { from3d: { shape: 'sphere', at: [WX, eyeH * 0.55, WZ], r: 0.09 }, tilt: 0.55, dragZ: 0.65 },
    dir: Math.PI / 2, spread: 1.0, speed: [0.85 * k, 2.05 * k], gravity: 5.4, drag: 0.4,
    size: [0.04 * k, 0.075 * k], sizeOver: keys([0, 0.55], [0.45, 1], [1, 0.3]),
    alphaOver: keys([0, 0], [0.06, 1], [0.65, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.45,
    each: (p) => { if (p.y < 0.02) p.alpha = 0; },
  });

  fx.sound('splash', { at: 0.03, volume: 0.3, pitch: 1.05 });
  fx.sound('whoosh', { at: Math.max(0, ts - 0.03), volume: 0.44, pitch: 1.3 });
  fx.sound('splash', { at: ts + 0.07, volume: 0.34, pitch: 1.3 });
  fx.sound('pop', { at: ts + 0.03, volume: 0.3, pitch: 0.9 });
  fx.feel({ at: ts, shake: 0.24, zoom: 0.03 });
}

export default defineEffect({
  id: 'water.line-yanks-beetle',
  title: 'Fishing line yanks beetle sideways',
  category: 'water',
  use: 'Play at the water edge when a slack cast snaps taut and drags a hooked beetle sideways across the bank.',
  find: {
    en: ['fishing line yanks beetle sideways', 'fishing line snaps taut and drags a beetle', 'hooked beetle dragged sideways', 'cast line yanks a beetle across the bank', 'float yanked line goes taut beetle'],
    zh: ['鱼线绷紧把甲虫拽向一边', '钓鱼线拽走甲虫', '鱼线拉紧拖甲虫', '浮漂被拽起', '甲虫被鱼线横向拖走'],
  },
  events: ['water.splash'],
  elemental: true,
  timing: 'once',
  duration: DUR,
  center: [-0.36, 0.55],
  extent: 1.85,
  extentMax: 2.05,
  kind: 'cord',
  objects: ['beetle', 'float'],
  params: {
    drag: { default: 1.38, min: 0.92, max: 1.9, about: 'Distance the taut line drags the beetle sideways along the bank.' },
    bodySize: { default: 0.46, min: 0.36, max: 0.58, about: 'Half-width of the beetle body in units.' },
    snap: { default: 0.24, min: 0.16, max: 0.33, about: 'Fraction of the play before the slack line snaps taut.' },
    whip: { default: 0.13, min: 0.05, max: 0.23, about: 'How hard the taut line thrashes and rings after the snap.' },
    lineWidth: { default: 0.042, min: 0.028, max: 0.064, about: 'Thickness of the fishing line.' },
    floatSize: { default: 0.64, min: 0.46, max: 0.86, about: 'Height of the float threaded on the line.' },
    sag: { default: 0.18, min: 0.06, max: 0.38, about: 'How low the slack line bows through the float before the snap.' },
    splash: { default: 24, min: 10, max: 36, about: 'Number of water droplets thrown up when the float is yanked.' },
    dust: { default: 44, min: 18, max: 66, about: 'Number of dust puffs kicked up along the dragged path.' },
  },
  variants: {
    bigCatch: {
      about: 'A heavy beetle on thick line is hauled far sideways by a big float.', speed: 1.08,
      params: { drag: 1.86, bodySize: 0.56, floatSize: 0.84, lineWidth: 0.06, splash: 34, dust: 60, whip: 0.21 },
    },
    fineTackle: {
      about: 'A small beetle on a hair-thin line barely skids on a delicate cast.', speed: 0.86,
      params: { drag: 0.96, bodySize: 0.37, floatSize: 0.48, lineWidth: 0.028, splash: 11, dust: 20, whip: 0.06, snap: 0.31 },
    },
    redFloat: {
      about: 'A scarlet-and-gold float on a dark line with a bigger splash and a quicker snap.',
      colors: ['#e2382b', '#5c1622', '#ffc84a', '#fff4d6'],
      params: { floatSize: 0.72, drag: 1.62, splash: 30, dust: 52, snap: 0.19, whip: 0.16, sag: 0.26 },
    },
  },
  build(fx) {
    make(fx, 1);
  },
  reduced(fx) {
    make(fx, 0.4);
  },
});
