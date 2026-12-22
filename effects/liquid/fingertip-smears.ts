import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { fingertipPad, smudgePrint } from '../../shapes/liquid-fingertip-smears.ts';

type Param =
  | 'fingers'
  | 'sinkDistance'
  | 'fingerWidth'
  | 'spacing'
  | 'arch'
  | 'waver'
  | 'drips'
  | 'sheen';

interface FingerPlan {
  i: number;
  x0: number;
  startY: number;
  sink: number;
  w: number;
  waver: number;
  splay: number;
  phase: number;
  at: number;
  printDur: number;
  smearAt: number;
  smearDur: number;
  padDur: number;
  slipDelayU: number;
}

const DOWN = -Math.PI / 2;
const DURATION = 1.22;

function smoothstep01(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

/** Point along one fingertip's heavy downward sinking smear path (s = 0 top press, s = 1 bottom end). */
function smearPoint(
  baseX: number,
  startY: number,
  sink: number,
  waver: number,
  splay: number,
  phase: number,
  s: number,
): Vec2 {
  const drift = splay * s * s + waver * Math.sin(s * Math.PI * 1.55 + phase * 6.2831853) * smoothstep01(s * 1.4);
  const x = baseX + drift;
  const y = startY - sink * s;
  return [x, y];
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function buildSmears(fx: Fx<Param>, calm: boolean): void {
  const count = Math.max(2, Math.round(fx.p.fingers));
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  const sinkBase = (calm ? fx.p.sinkDistance * 0.48 : fx.p.sinkDistance) * k;
  const fingerW = fx.p.fingerWidth * k;
  const spacing = fx.p.spacing * k;
  const arch = fx.p.arch * k;
  const waverBase = (calm ? fx.p.waver * 0.25 : fx.p.waver) * k;

  const mid = (count - 1) * 0.5;
  // Natural off-centre hand arch: middle finger peaks highest, pinky sits lower and slightly narrower.
  const archPeak = (count - 1) * 0.42;
  // All fingertips touch down nearly together, then slip downward with a subtle natural stagger.
  const pressStagger = calm ? 0 : Math.min(0.008, 0.025 / Math.max(1, count - 1));
  const slipStagger = calm ? 0 : Math.min(0.022, 0.065 / Math.max(1, count - 1));

  // Vertically centre the full downward sink nicely inside the effect bounds.
  const baseTopY = sinkBase * 0.49;
  const halfSpanX = Math.max(0.32 * k, mid * spacing + fingerW * 0.65);

  const fingers: FingerPlan[] = [];
  for (let i = 0; i < count; i += 1) {
    const rel = i - mid;
    const normPeak = count > 1 ? (i - archPeak) / Math.max(0.6, count - 1 - archPeak) : 0;
    const archDrop = Math.min(1, normPeak * normPeak);
    const isOuter = i === count - 1 && count >= 4;

    const x0 = rel * spacing + fx.rand.range(-0.02, 0.02) * k;
    const startY = baseTopY + arch * (0.48 - archDrop) + fx.rand.range(-0.025, 0.025) * k;
    const sink = sinkBase * (isOuter ? 0.84 : 1.04 - 0.12 * archDrop) * fx.rand.range(0.95, 1.05);
    const w = fingerW * (isOuter ? 0.85 : 1.03 - 0.09 * archDrop);
    // Alternate drift signs gently across fingers so smears sink vertically rather than leaning together.
    const waver = waverBase * (i % 2 === 0 ? 1 : -1) * fx.rand.range(0.75, 1.15);
    const splay = rel * 0.04 * k;
    const phase = fx.rand.next();

    const at = i * pressStagger;
    const slipOffset = i * slipStagger;
    const printDur = Math.min(0.62, DURATION - at - 0.25);
    const smearAt = at + (calm ? 0.02 : 0.03) + slipOffset * 0.5;
    const smearDur = Math.min(1.06, DURATION - smearAt - 0.05);
    const padDur = Math.min(1.09, DURATION - at - 0.04);
    const slipDelayU = clamp01((0.08 + slipOffset) / padDur);

    fingers.push({
      i, x0, startY, sink, w, waver, splay, phase,
      at, printDur, smearAt, smearDur, padDur, slipDelayU,
    });
  }

  // ---- 1. Top touchdown smudge prints (`prints`): pressed contact blotches that blend into the smears.
  for (const f of fingers) {
    const printSizeCurve = (u: number): number => {
      const press = 0.64 + 0.36 * ease.outCubic(clamp01(u / 0.14));
      const drain = flat
        ? keys([0, 1], [0.46, 0.88], [0.70, 0.48], [0.78, 0])(u)
        : keys([0, 1], [0.44, 0.88], [0.86, 0.34], [1, 0])(u);
      return f.w * 0.84 * press * drain;
    };

    fx.shape(smudgePrint, {
      name: 'prints',
      at: f.at,
      dur: f.printDur,
      pos: [f.x0, f.startY, 0],
      facing: 'upright',
      size: printSizeCurve,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.48 : 0,
      alpha: flat ? 1 : keys([0, 0.45], [0.14, 0.92], [0.58, 0.70], [0.98, 0]),
      p: {
        scale: 0.80,
        drag: ramp(0.14, 0.92, ease.outCubic),
        phase: f.phase,
      },
    });
  }

  // ---- 2. Dragged downward paint smear streaks (`smears`): grouped ribbons batch cleanly in one draw pass.
  const headCurve = (u: number): number => {
    const t = clamp01((u - 0.04) / 0.78);
    return 0.05 + 0.95 * ease.inOut(t);
  };
  const tailCurve = (u: number): number => {
    if (u <= 0.34) return 0;
    const t = clamp01((u - 0.34) / (flat ? 0.56 : 0.64));
    return ease.in(t);
  };
  const widthEnv = flat
    ? keys([0, 0.66], [0.12, 1], [0.68, 0.86], [0.84, 0.44], [0.90, 0])
    : keys([0, 0.60], [0.14, 1], [0.72, 0.80], [1, 0]);

  for (const f of fingers) {
    const mainWidth = f.w * 1.04 * (flat ? Math.min(1.10, Math.sqrt(fx.look.chunk)) : 1.0);
    fx.ribbon({
      name: 'smears',
      at: f.smearAt,
      dur: f.smearDur,
      segments: 16,
      path: (s) => {
        const [px, py] = smearPoint(f.x0, f.startY, f.sink, f.waver, f.splay, f.phase, s);
        return [px, py, 0.03];
      },
      head: headCurve,
      tail: tailCurve,
      width: (u) => mainWidth * widthEnv(u),
      taper: (s) => 0.76 + 0.24 * Math.sin(Math.min(1, s * 1.05) * Math.PI * 0.62),
      color: ['secondary', 'primary', 'accent'],
      alpha: flat ? 1 : keys([0, 0.42], [0.14, 0.95], [0.74, 0.78], [1, 0]),
      glow: soft ? 0.58 : 0,
    });

    // Offset wet-paint ridge streak riding inside each smear for streaky dragged paint texture.
    const ridgeOffset = (f.i % 2 === 0 ? -0.18 : 0.18) * f.w;
    fx.ribbon({
      name: 'smears',
      at: f.smearAt + 0.02,
      dur: Math.max(0.2, f.smearDur - 0.04),
      segments: 14,
      path: (s) => {
        const [px, py] = smearPoint(f.x0, f.startY, f.sink, f.waver, f.splay, f.phase, s);
        return [px + ridgeOffset * (0.72 + 0.28 * s), py, 0.055];
      },
      head: headCurve,
      tail: tailCurve,
      width: (u) => mainWidth * (pix ? 0.40 : 0.36) * widthEnv(u),
      taper: (s) => 0.45 + 0.55 * s,
      color: ['primary', 'accent', 'core'],
      alpha: flat ? 1 : keys([0, 0.36], [0.16, 0.92], [0.72, 0.70], [1, 0]),
      glow: soft ? 0.78 : 0,
    });
  }

  // ---- 3. Sinking fingertip pads (`fingertips`): rounded wet fingertip heads pulling each smear downward.
  for (const f of fingers) {
    const padSlide = (u: number): number => {
      return ease.inOut(clamp01((u - f.slipDelayU) / Math.max(0.3, 0.88 - f.slipDelayU)));
    };
    const padSizeCurve = (u: number): number => {
      const press = 0.66 + 0.34 * ease.outCubic(clamp01(u / 0.12));
      const close = flat
        ? keys([0, 1], [0.72, 0.94], [0.84, 0.52], [0.88, 0])(u)
        : keys([0, 1], [0.74, 0.94], [0.94, 0.32], [1, 0])(u);
      return f.w * 0.90 * press * close;
    };

    fx.shape(fingertipPad, {
      name: 'fingertips',
      at: f.at,
      dur: f.padDur,
      facing: 'upright',
      pos: (u) => {
        const [px, py] = smearPoint(f.x0, f.startY, f.sink, f.waver, f.splay, f.phase, padSlide(u));
        return [px, py, 0.07];
      },
      size: padSizeCurve,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.62 : 0,
      alpha: flat ? 1 : keys([0, 0.50], [0.10, 0.98], [0.76, 0.92], [0.98, 0]),
      p: {
        scale: 0.82,
        sag: ramp(0.18, 1.0, ease.inOut),
        ridges: keys([0, 1.15], [0.35, 1.0], [0.85, 0.55], [1, 0.3]),
        phase: f.phase,
      },
    });
  }

  // ---- 4. Falling paint drips (`drips`): droplets breaking directly off each sinking smear under real gravity.
  const dripTotal = fx.p.drips * n;
  const dripsPerFinger = dripTotal >= 0.5 ? Math.max(1, Math.round(dripTotal / count)) : 0;
  if (dripsPerFinger > 0) {
    const dripSizeOver = flat
      ? keys([0, 0.52], [0.18, 1], [0.68, 0.52], [0.74, 0])
      : fall(0.36);
    const dripAlphaOver = flat ? fade(0, 0) : fade(0.08, 0.42);

    for (const f of fingers) {
      const dripFrom = smearPoint(f.x0, f.startY, f.sink, f.waver, f.splay, f.phase, 0.25);
      const dripTo = smearPoint(f.x0, f.startY, f.sink, f.waver, f.splay, f.phase, 0.82);
      fx.sprites({
        name: 'drips',
        sprite: 'drop',
        at: f.at + 0.20,
        emit: 0.38,
        count: dripsPerFinger,
        life: [0.32, 0.44],
        from: { shape: 'line', from: dripFrom, to: dripTo },
        depthOffset: (p) => 0.06 + (0.2 + 0.8 * p.r[3]) * 0.45 * p.u,
        dir: DOWN,
        spread: 0.20,
        speed: calm ? [0.12 * k, 0.34 * k] : [0.22 * k, 0.62 * k],
        gravity: (calm ? 2.1 : 3.5) * k,
        drag: 1.0,
        rot: 'velocity',
        size: [0.068 * k, 0.112 * k],
        aspect: [1.35, 2.05],
        sizeOver: dripSizeOver,
        alphaOver: dripAlphaOver,
        color: ['accent', 'primary', 'secondary'],
        glow: soft ? 0.65 : 0,
      });
    }
  }

  // ---- 5. Wet sheen specks (`sheen`): glistening moisture motes catching light right along each smear.
  const sheenTotal = fx.p.sheen * n;
  const sheenPerFinger = sheenTotal >= 0.5 ? Math.max(1, Math.round(sheenTotal / count)) : 0;
  if (sheenPerFinger > 0) {
    const sheenSizeOver = flat
      ? keys([0, 0.48], [0.22, 1], [0.66, 0.52], [0.72, 0])
      : bump(0.32);
    const sheenAlphaOver = flat ? fade(0, 0) : fade(0.10, 0.42);

    for (const f of fingers) {
      const sheenFrom = smearPoint(f.x0, f.startY, f.sink, f.waver, f.splay, f.phase, 0.08);
      const sheenTo = smearPoint(f.x0, f.startY, f.sink, f.waver, f.splay, f.phase, 0.88);
      fx.sprites({
        name: 'sheen',
        sprite: 'mote',
        at: f.at + 0.12,
        emit: 0.42,
        count: sheenPerFinger,
        life: [0.28, 0.42],
        from: { shape: 'line', from: sheenFrom, to: sheenTo },
        depthOffset: (p) => 0.07 + (p.r[3] - 0.5) * 0.18,
        dir: DOWN,
        spread: 0.65,
        speed: [0.08 * k, 0.26 * k],
        gravity: 1.3 * k,
        drag: 2.2,
        size: [0.062 * k, 0.100 * k],
        sizeOver: sheenSizeOver,
        alphaOver: sheenAlphaOver,
        color: ['core', 'accent', 'primary'],
        glow: soft ? 0.86 : 0,
      });
    }
  }

  // ---- 6. Soft drifting ambient light and tactile wet-drag audio.
  fx.light({
    name: 'light',
    at: 0.04,
    dur: DURATION - 0.12,
    pos: [0, baseTopY - sinkBase * 0.46],
    color: 'primary',
    radius: (1.9 + halfSpanX) * k,
    intensity: keys([0, 0], [0.22, 0.9 * k], [0.62, 0.85 * k], [1, 0]),
  });

  fx.sound('pop', { at: 0.02, volume: 0.40, pitch: 0.82 });
  fx.sound('sweep', { at: 0.14, volume: 0.44, pitch: 0.72 });
  fx.sound('rain', { at: 0.34, volume: 0.28, pitch: 0.95 });
}

export default defineEffect({
  id: 'liquid.fingertip-smears',
  title: 'Fingertip smears',
  category: 'liquid',
  use: 'Wet fingertip prints press onto a surface and smear heavily downward in parallel streaks with pooling tips and falling drips. Place where a hand drags down glass, a wall, or a screen.',
  find: {
    en: [
      'blue fingertip smears sinking down',
      'fingertip smears',
      'finger smears',
      'sinking smears',
      'dragging handprint',
      'wet finger streaks',
      'paint smears',
      'sliding fingertips',
      'hand drag marks',
      'ghostly finger marks',
    ],
    zh: [
      '蓝指尖涂抹下沉',
      '指尖涂抹',
      '手指拖痕',
      '下沉指痕',
      '湿漆划痕',
      '手印下滑',
      '指印拖尾',
    ],
  },
  events: ['enemy.alert', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.35,
  elemental: true,
  kind: 'drops',
  objects: [],
  params: {
    fingers: {
      default: 4,
      min: 2,
      max: 5,
      about: 'Number of parallel fingertip smears pressing and sinking down; rounded to a whole number.',
    },
    sinkDistance: {
      default: 2.05,
      min: 0.95,
      max: 2.55,
      about: 'How far downward in units the wet fingertip smears sink before clearing.',
    },
    fingerWidth: {
      default: 0.36,
      min: 0.20,
      max: 0.48,
      about: 'Width of each fingertip pad and its dragged smear streak, in units.',
    },
    spacing: {
      default: 0.54,
      min: 0.34,
      max: 0.70,
      about: 'Horizontal gap between neighbouring fingertip smears, in units.',
    },
    arch: {
      default: 0.40,
      min: 0.06,
      max: 0.70,
      about: 'How strongly the fingertips arch into a hand curve with middle fingers higher than outer ones.',
    },
    waver: {
      default: 0.10,
      min: 0.02,
      max: 0.34,
      about: 'Gentle sideways drift as the heavy fingertip smears sink downward, in units.',
    },
    drips: {
      default: 16,
      min: 0,
      max: 34,
      about: 'How many small wet drips fall off the sinking smears under gravity; 0 for none.',
    },
    sheen: {
      default: 12,
      min: 0,
      max: 28,
      about: 'How many fine wet sheen specks shimmer along the smeared streaks; 0 for none.',
    },
  },
  variants: {
    cobaltInk: {
      about: 'Deep cobalt-blue wet ink fingertip smears sinking slowly with heavy drips and rich sheen.',
      colors: ['#1e78ff', '#0b2c78', '#8ce4ff'],
      speed: 0.84,
      params: { sinkDistance: 2.35, fingerWidth: 0.42, drips: 26, sheen: 18 },
    },
    spectralPress: {
      about: 'A ghostly five-finger pale blue-violet smear dragging quietly across a wider span with no drips.',
      colors: ['#9ab8ff', '#3a3488', '#e6f4ff'],
      speed: 0.76,
      opacity: 0.9,
      params: { fingers: 5, spacing: 0.62, arch: 0.56, fingerWidth: 0.28, drips: 0 },
      parts: { drips: { off: true } },
    },
    crimsonDrag: {
      about: 'Urgent crimson paint smears dragging briskly downward with wide tracks and heavy falling droplets.',
      colors: ['#e8293b', '#5e0a16', '#ff9aa4'],
      speed: 1.2,
      params: { fingers: 4, sinkDistance: 2.4, fingerWidth: 0.44, waver: 0.22, drips: 30, sheen: 6 },
    },
    greyGrease: {
      about: 'A thick grease smudge drags a grey streak downward with a faint oily shine.',
      colors: ['#727372', '#373837', '#a5a59f'],
      speed: 0.88,
      glow: 0,
      params: { fingers: 2, spacing: 0.34, fingerWidth: 0.48, arch: 0.16, sinkDistance: 2.38, waver: 0.04, drips: 0, sheen: 0 },
      parts: {
        light: { off: true },
        prints: { size: 1.8 },
        smears: { size: 2.1 },
        fingertips: { size: 1.52, colors: ['#676763', '#555552', '#81817c'] },
      },
    },
    sweatSheen: {
      about: 'Tiny beads of sweat glint across four warm fingertip pads as they slide down together.',
      colors: ['#df896b', '#a75547', '#e2f9ff'],
      speed: 0.72,
      glow: 0.08,
      params: { fingers: 4, sinkDistance: 0.95, fingerWidth: 0.48, spacing: 0.64, arch: 0.48, waver: 0.02, drips: 0, sheen: 28 },
      parts: {
        light: { off: true },
        prints: { off: true },
        smears: { size: 1.95, colors: ['#bc6955', '#874438', '#df8969'] },
        fingertips: { size: 1.56 },
        sheen: { size: 1.04, colors: ['#ddf7ff', '#b8e8f5', '#ffffff'] },
      },
    },
    hardWaterMarks: {
      about: 'Chalky water spots fade from glass, leaving scattered flecks of mineral residue.',
      colors: ['#e5e3d6', '#fffdf0', '#899898'],
      speed: 0.48,
      glow: 0,
      opacity: 0.72,
      params: { fingers: 2, spacing: 0.70, fingerWidth: 0.46, arch: 0.70, sinkDistance: 0.95, waver: 0.32, drips: 0, sheen: 12 },
      parts: {
        light: { off: true },
        fingertips: { off: true },
        prints: { size: 2.1 },
        smears: { off: true },
        sheen: { size: 0.62 },
      },
    },
    compactSmudge: {
      about: 'Three short, tight teal-emerald fingertip smudges with minimal sink and subtle wet glints.',
      colors: ['#26d9a8', '#0d544c', '#c2ffec'],
      speed: 1.12,
      params: { fingers: 3, sinkDistance: 1.15, spacing: 0.40, fingerWidth: 0.30, arch: 0.22, drips: 8, sheen: 16 },
    },
    glossySmudge: {
      about: 'A single soft pale smudge sits and fades in place on a glossy tabletop with a few bright wet glints.',
      colors: ['#e7d2b0', '#8a6a45', '#fff8e8'],
      speed: 0.62,
      opacity: 0.85,
      glow: 0.1,
      params: { fingers: 2, sinkDistance: 0.95, fingerWidth: 0.48, spacing: 0.34, arch: 0.06, waver: 0.02, drips: 0, sheen: 6 },
      parts: {
        drips: { off: true },
        smears: { off: true },
        fingertips: { off: true },
        prints: { size: 3.5, colors: ['#d4bf9c', '#c4ab84', '#fff8e8'] },
        sheen: { size: 0.95, colors: ['#fff8e8', '#e7d2b0', '#ffffff'] },
      },
    },
    paintDrag: {
      about: 'Four thick wet paint fingertips drag long parallel tracks through fresh golden paint, leaving ridged prints, paint ridges and fat drips.',
      colors: ['#f5b31a', '#8a4a00', '#fff0a0'],
      speed: 0.9,
      glow: 0.1,
      params: { fingers: 4, sinkDistance: 2.3, fingerWidth: 0.46, spacing: 0.56, arch: 0.3, waver: 0.14, drips: 24, sheen: 8 },
      parts: {
        light: { off: true },
        prints: { size: 1.34, colors: ['#d99a00', '#f2bb1c', '#fff3b8'] },
        smears: { size: 1.24, colors: ['#e8a400', '#c47c00', '#ffe98a'] },
        fingertips: { size: 1.24, colors: ['#cf8d00', '#f2b818', '#fff0aa'] },
        sheen: { size: 0.9, colors: ['#fff8d4', '#f0c040', '#ffffff'] },
      },
    },
  },
  build(fx) {
    buildSmears(fx, false);
  },
  reduced(fx) {
    buildSmears(fx, true);
  },
});
