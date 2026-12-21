import { defineEffect, ease } from '../../core/index.ts';
import type { Role, Vec2 } from '../../core/types.ts';
import { burrPod, sleeveCuff } from '../../shapes/burr-snag.ts';

const TAU = Math.PI * 2;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export default defineEffect({
  id: 'ambient.burr-snag',
  title: 'Burr snagging sleeve fibers',
  category: 'ambient',
  use: 'Place at a sleeve hem where a hooked burr catches the loose fibers and pulls them into held loops.',
  find: {
    en: ['burr snagging sleeve fibers', 'burr caught on sleeve', 'hooked burr holding cloth fibers', 'burdock burr snagging cuff', 'seed burr tangled in fabric'],
    zh: ['苍耳勾住袖口纤维', '毛刺勾住衣袖', '刺球挂住布料', '衣袖被苍耳缠住'],
  },
  events: ['spawn', 'hit.light'],
  timing: 'once',
  duration: 2,
  extent: 2.05,
  center: [0.44, 0],
  extentMax: 2.7,
  kind: 'cord',
  objects: ['sleeve', 'burr'],
  params: {
    reach: { default: 1.5, min: 1.15, max: 1.9, about: 'Distance from the sleeve hem to the burr centre.' },
    pod: { default: 0.54, min: 0.42, max: 0.66, about: 'Radius of the hooked burr body.' },
    hooks: { default: 12, min: 7, max: 20, about: 'Number of hooked spines around the burr.' },
    count: { default: 5, min: 3, max: 8, about: 'Long fibers pulled from the hem and caught on the burr.' },
    slack: { default: 0.62, min: 0.22, max: 0.78, about: 'How loosely the drawn fibers and hem loops bow out.' },
    span: { default: 0.92, min: 0.76, max: 1.08, about: 'Half-height of the sleeve cuff.' },
    curl: { default: 0.72, min: 0.35, max: 1, about: 'How tightly the burr hooks curve at their tips.' },
    fuzz: { default: 16, min: 6, max: 30, about: 'Loose fiber flecks that shed from the snag.' },
  },
  variants: {
    bramble: {
      about: 'A dense dark burr with tightly curled hooks grips the cuff in a thick tangle of taut fibers.',
      colors: ['#8f3fb0', '#3c1b5c', '#f0b5ff'],
      params: { hooks: 20, curl: 0.95, count: 8, slack: 0.28, pod: 0.52, reach: 1.4, span: 0.82, fuzz: 26 },
      speed: 1.12,
    },
    woollen: {
      about: 'A large loose burr hangs off a chunky cream cuff, drawing out soft swinging loops.',
      colors: ['#e8c98f', '#7a5334', '#fff1c9'],
      params: { pod: 0.65, hooks: 9, curl: 0.45, count: 4, slack: 0.76, reach: 1.65, span: 1.06, fuzz: 30 },
      speed: 0.84,
    },
    tiny: {
      about: 'A small quick burr snags a narrow cuff in the blink of an eye.',
      colors: ['#4ad4b0', '#175c62', '#d8fff0'],
      params: { reach: 1.25, pod: 0.44, span: 0.78, hooks: 8, count: 4, slack: 0.45, curl: 0.55, fuzz: 8 },
      scale: 0.64,
      speed: 1.3,
    },
    silk: {
      about: 'A thin hooked burr catches a few long silky strands that hang in wide airy loops.',
      colors: ['#9ec6ff', '#3f4f9a', '#f2e4ff'],
      params: { reach: 1.85, pod: 0.45, span: 0.8, count: 3, slack: 0.74, hooks: 11, curl: 0.8, fuzz: 6 },
      speed: 0.78,
    },
    furCoat: {
      about: 'A spiny seed pod snags a tuft of warm brown animal coat fur and pulls its hairs into held loops.',
      colors: ['#96653e', '#482b19', '#e5cba0'],
      params: { reach: 1.38, pod: 0.48, hooks: 18, curl: 0.92, count: 8, slack: 0.58, span: 1.01, fuzz: 30 },
      parts: {
        sleeve: { off: true },
        loops: { colors: ['#d2b082', '#9d7248', '#ead6b4'], size: 1.08 },
        fibers: { colors: ['#8f5e37', '#5d3c22', '#b98a5c'], size: 1.12 },
        burr: { colors: ['#7f7a37', '#3d3a18', '#cfca86'] },
        fuzz: { colors: ['#e5d0ac', '#c4a072'] },
      },
      speed: 0.9,
    },
  },
  build(fx) {
    const { reach, pod, hooks, count, slack, span, curl, fuzz } = fx.p as Record<
      'reach' | 'pod' | 'hooks' | 'count' | 'slack' | 'span' | 'curl' | 'fuzz', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const motion = calm ? 0.35 : 1;
    const dur = fx.duration;
    const phase = fx.rand.angle();
    const bob = fx.rand.range(-0.04, 0.04);
    const bx = reach;
    const pocket = fx.look.theme.pixel > 0 ? 1.28 : 1;
    const sleeveW = 0.8;
    const sleeveCx = -sleeveW * 0.85;
    const env = (u: number) => {
      const rise = ease.smooth(clamp01(u / 0.1));
    const close = ease.smooth(clamp01((u - 0.79) / 0.17));
      return k * rise * (1 - close);
    };
    const veil = (u: number) => 1 - ease.smooth(clamp01((u - 0.79) / 0.15));
    const caught = (u: number) => ease.smooth(clamp01((u - 0.1) / 0.34));
    const pull = (u: number) => 0.2 + 0.8 * caught(u);
    const settle = (u: number) => Math.max(0, u - 0.44);
    const quiver = (u: number) => {
      if (calm) return 0;
      const t = settle(u);
      return Math.sin(t * 44) * Math.exp(-t * 6.5) * Math.min(1, t * 20);
    };
    const wave = (u: number) => phase + 2.4 * motion * u;
    const bellyAt = (yUv: number) => Math.exp(-yUv * yUv * 4.6);
    const edgeUv = (yUv: number, u: number) => 0.85 + pull(u) * 0.14 * bellyAt(yUv) * (0.8 + 0.2 * Math.sin(11 * yUv + wave(u)))
      + 0.009 * Math.sin(6 * yUv - wave(u)) + quiver(u) * 0.010 * Math.sin(22 * yUv + wave(u));
    const hemAt = (y: number, u: number): Vec2 => [sleeveCx + sleeveW * edgeUv(y / span, u), y];

    fx.shape(sleeveCuff, {
      name: 'sleeve',
      dur,
      glow: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      pos: (u: number): Vec2 => [sleeveCx * env(u), 0],
      size: [(u: number): number => sleeveW * env(u), (u: number): number => span * env(u)],
      p: { pull, wave, quiver, hem: 0.18 },
    });

    // Loose loops drawn out of the hem, bulging toward the burr before it closes over them.
    const loopPalette: readonly (readonly Role[])[] = [
      ['core', 'accent', 'primary', 'core', 'secondary'],
      ['accent', 'core', 'primary', 'secondary', 'accent'],
      ['primary', 'core', 'accent', 'secondary', 'core'],
    ];
    const loopY = [-0.4, 0, 0.4];
    for (let j = 0; j < 3; j++) {
      const yc = (loopY[j] ?? 0) * span;
      const spread = span * fx.rand.range(0.17, 0.25);
      const yA = yc - spread * 0.5;
      const yB = yc + spread * 0.5;
      const outAmp = (0.2 + 0.6 * slack) * fx.rand.range(0.85, 1.12) * k;
      const droop = outAmp * fx.rand.range(0.18, 0.36);
      const wPhase = fx.rand.angle();
      const gauge = fx.rand.range(0.06, 0.078) * pocket * k;
      const colors = loopPalette[j % loopPalette.length] ?? loopPalette[0]!;
      fx.ribbon({
        name: 'loops',
        dur,
        segments: 26,
        glow: 0,
        alpha: veil,
        color: colors,
        width: (u: number) => gauge * env(u),
        taper: (s: number) => 1 - 0.18 * s * s,
        path: (s, u) => {
          const A = hemAt(yA, u);
          const B = hemAt(yB, u);
          const arch = Math.sin(Math.PI * s);
          const tension = 1 - 0.3 * caught(u) + 0.08 * quiver(u);
          const belly = Math.pow(Math.max(arch, 0), 0.78);
          const x = A[0] + (B[0] - A[0]) * s + outAmp * tension * belly
            + 0.04 * outAmp * Math.sin(TAU * s + wPhase + motion * 2.2 * u) * arch;
          const y = A[1] + (B[1] - A[1]) * s - droop * tension * arch
            + 0.06 * outAmp * Math.sin(TAU * s + wPhase + 1.4 + motion * 2.2 * u) * arch;
          const e = env(u);
          return [x * e, y * e];
        },
      });
    }

    fx.shape(burrPod, {
      name: 'burr',
      dur,
      glow: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      pos: (u: number): Vec2 => [bx * env(u), bob * env(u)],
      size: (u: number): number => pod * 1.75 * env(u),
      p: {
        hooks,
        curl,
        phase,
        bristle: 1,
        rot: (u: number) => 0.06 * motion * Math.sin(wave(u) * 1.1) + 0.12 * quiver(u),
      },
    });

    // Long fibers drawn from the hem, bowed loose, then wrapped around the hooks that hold them.
    const fiberCount = Math.max(3, Math.round(count * k));
    const fiberPalette: readonly (readonly Role[])[] = [
      ['secondary', 'primary', 'accent', 'core'],
      ['primary', 'secondary', 'core', 'accent'],
      ['accent', 'primary', 'secondary', 'core'],
      ['core', 'primary', 'accent', 'secondary'],
    ];
    const sWrap = 0.74;
    for (let i = 0; i < fiberCount; i++) {
      const lane = fiberCount > 1 ? (i / (fiberCount - 1)) * 2 - 1 : 0;
      const rootY = lane * span * 0.62 * fx.rand.range(0.84, 1);
      const catchAng = Math.PI + lane * 1.16 + fx.rand.range(-0.16, 0.16);
      const catchR = pod * fx.rand.range(1.16, 1.44);
      const cx = bx + Math.cos(catchAng) * catchR;
      const cy = bob + Math.sin(catchAng) * catchR;
      const wrapR = pod * fx.rand.range(0.12, 0.19);
      const wrapDir = fx.rand.sign();
      const turns = fx.rand.range(0.75, 1.05);
      const bowFactor = fx.rand.range(0.7, 1);
      const wigAmp = fx.rand.range(0.5, 1);
      const wigPhase = fx.rand.angle();
      const wigFreq = fx.rand.range(3.6, 5.6);
      const gauge = fx.rand.range(0.062, 0.085) * pocket * k;
      const colors = fiberPalette[i % fiberPalette.length] ?? fiberPalette[0]!;
      fx.ribbon({
        name: 'fibers',
        dur,
        segments: 36,
        glow: 0,
        alpha: veil,
        color: colors,
        width: (u: number) => gauge * env(u),
        taper: (s: number) => 1 - 0.28 * s * s,
        path: (s, u) => {
          const R = hemAt(rootY, u);
          const phi = Math.atan2(R[1] - cy, R[0] - cx);
          const tension = 1 - 0.34 * caught(u) + 0.12 * quiver(u);
          const e = env(u);
          if (s <= sWrap) {
            const f = s / sWrap;
            const ax = cx + wrapR * Math.cos(phi);
            const ay = cy + wrapR * Math.sin(phi);
            const dx = ax - R[0];
            const dy = ay - R[1];
            const len = Math.hypot(dx, dy) || 1e-4;
            let px = -dy / len;
            let py = dx / len;
            if (py > 0) {
              px = -px;
              py = -py;
            }
            const arch = Math.sin(Math.PI * f);
            const bow = slack * bowFactor * len * tension * arch;
            const wig = slack * wigAmp * 0.12 * len * tension * arch
              * Math.sin(f * wigFreq * 2 + wigPhase + motion * 2.2 * u);
            const x = R[0] + dx * f + px * (bow + wig);
            const y = R[1] + dy * f + py * (bow + wig);
            return [x * e, y * e];
          }
          const g = (s - sWrap) / (1 - sWrap);
          const a = phi + wrapDir * g * turns * TAU;
          const rad = wrapR * (1 - 0.12 * g) * (1 + 0.08 * quiver(u));
          return [(cx + rad * Math.cos(a)) * e, (cy + rad * Math.sin(a)) * e];
        },
      });
    }

    fx.sprites({
      name: 'fuzz',
      sprite: 'spark',
      count: Math.max(4, Math.round(fuzz * fx.intensity)),
      at: 0.14 * dur,
      emit: 0.34 * dur,
      from: { shape: 'box', w: bx * 0.5 + 0.1, h: span * 0.72, at: [bx * 0.34, bob] },
      dir: 0.1,
      spread: 2.7,
      speed: [0.5 * motion * k, 1.85 * motion * k],
      gravity: 2.2,
      drag: 1.8,
      life: [0.42, 0.82],
      size: [0.032 * k, 0.06 * k],
      aspect: [1.7, 3.8],
      rot: [0, Math.PI],
      spin: [-5 * motion, 5 * motion],
      sizeOver: (t: number) => 1 - 0.18 * t,
      alphaOver: (t: number) => Math.min(1, t * 12, (1 - t) * 4.5),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: 0.12,
    });

    fx.sound('sweep', { at: 0.11 * dur, pitch: 1.58, volume: 0.22 });
    fx.sound('hit', { at: 0.43 * dur, pitch: 1.92, volume: 0.1 });
  },
});
